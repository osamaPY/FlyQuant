import importlib.util
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from flyquant.engine import Brain, prepare_market, run_backtest


def market_frame(rows=90):
    index = np.arange(rows, dtype=float)
    close = 100.0 * np.exp(np.cumsum(0.001 * np.sin(index * 0.31) + 0.0002))
    return pd.DataFrame(
        {
            "date": pd.date_range("2022-01-03", periods=rows, freq="B"),
            "open": close * (1.0 + 0.001 * np.cos(index * 0.17)),
            "high": close * 1.01,
            "low": close * 0.99,
            "close": close,
            "volume": 1_000_000 + index,
        }
    )


class StubbornBrain:
    """Always gives the same answer, or runs through a list of answers."""

    def __init__(self, *answers):
        self.answers, self.inputs = answers, []

    def decide(self, values):
        action = self.answers[min(len(self.inputs), len(self.answers) - 1)]
        self.inputs.append(values)
        return {"action": action, "propagation_ms": 0.01, "activations": {}, "step_activity": []}


def tiny_brain():
    # return -> buy (excites), momentum -> hold (excites), volatility -> buy (inhibits)
    return Brain(
        pre=np.array([0, 1, 2]),
        post=np.array([3, 4, 3]),
        base=np.array([0.5, 0.5, -0.5], dtype=np.float32),
        inputs={"return": np.array([0]), "momentum": np.array([1]), "volatility": np.array([2])},
        outputs={"buy": np.array([3]), "hold": np.array([4]), "sell": np.array([5])},
        log_gain=np.zeros(3, dtype=np.float32),
        bias=np.zeros(6, dtype=np.float32),
        input_gain=np.array([1, 1, 1, 0, 0, 0], dtype=np.float32),
    )


def test_signals_only_travel_along_connections_and_respect_their_sign():
    brain = tiny_brain()
    rates = brain.propagate({"return": 1.0, "momentum": 0.0, "volatility": 0.0})
    assert rates.shape == (8, 6)
    assert rates.min() >= 0.0 and rates.max() < 1.0
    assert rates[0, 3] == 0.0 and rates[1, 3] > 0.0  # one connection takes one step
    assert not rates[:, [1, 2, 4, 5]].any()
    quieted = brain.propagate({"return": 1.0, "momentum": 0.0, "volatility": 1.0})
    assert quieted[-1, 3] < rates[-1, 3]


def test_training_can_rescale_connections_but_never_flip_or_add_them():
    brain = tiny_brain()
    lesson = {"log_gain": np.array([[3.0, -3.0, 5.0]]), "bias": np.zeros((1, 6)), "input_gain": np.ones((1, 6))}
    trained = brain.trained(lesson, 0)
    assert np.array_equal(trained.weights.nonzero(), brain.weights.nonzero())
    assert np.array_equal(np.sign(trained.weights.data), np.sign(brain.weights.data))
    assert not np.allclose(trained.weights.data, brain.weights.data)


def test_brain_returns_normalized_population_outputs():
    result = tiny_brain().decide({"return": 0.5, "momentum": -0.2, "volatility": 0.1})
    assert result["action"] == "buy"
    assert set(result["activations"]) == {"buy", "hold", "sell"}
    assert sum(result["activations"].values()) == pytest.approx(1.0)
    assert result["propagation_ms"] >= 0
    assert len(result["step_activity"]) == 8


def test_market_features_are_finite_and_sorted_without_future_inputs():
    source = market_frame()
    prepared = prepare_market(source)
    assert len(prepared) > 20
    assert prepared["date"].is_monotonic_increasing
    for feature in ("z_return", "z_momentum", "z_volatility"):
        assert np.isfinite(prepared[feature]).all()
        assert prepared[feature].abs().max() <= 3.0
    changed_future = source.copy()
    changed_future.loc[len(changed_future) - 1, "close"] *= 1.5
    revised = prepare_market(changed_future)
    assert prepared.loc[0, ["z_return", "z_momentum", "z_volatility"]].to_list() == pytest.approx(
        revised.loc[0, ["z_return", "z_momentum", "z_volatility"]].to_list()
    )


def test_market_rejects_duplicate_dates_and_invalid_prices():
    duplicate = market_frame()
    duplicate.loc[1, "date"] = duplicate.loc[0, "date"]
    with pytest.raises(ValueError, match="unique"):
        prepare_market(duplicate)
    invalid = market_frame()
    invalid.loc[10, "close"] = 0
    with pytest.raises(ValueError, match="positive"):
        prepare_market(invalid)


def test_backtest_decides_at_the_close_and_buys_at_the_next_open():
    source = market_frame()
    prepared = prepare_market(source)
    brain = StubbornBrain("buy")
    result = run_backtest(source, brain)
    first = result["events"][0]
    assert first["date"] == prepared.loc[0, "date"].strftime("%Y-%m-%d")
    assert first["execution_date"] == prepared.loc[1, "date"].strftime("%Y-%m-%d")
    assert first["portfolio"]["position"] == "long" and first["portfolio"]["traded"]
    assert [trade["position"] for trade in result["trades"]] == ["long"]
    # Buying once and never selling is exactly what "just holding" does.
    for event in result["events"]:
        assert event["portfolio"]["equity"] == pytest.approx(event["portfolio"]["buy_hold_equity"])
    assert result["events"][-1]["portfolio"]["equity"] == pytest.approx(10_000 * 0.999 * prepared["close"].iloc[-1] / prepared["open"].iloc[1])
    assert result["metrics"]["decision_days"] == len(result["events"]) == len(brain.inputs)


def test_sell_means_short_only_when_shorting_is_allowed():
    source = market_frame()
    prepared = prepare_market(source)
    bars = list(prepared[["open", "close"]].itertuples(index=False))
    out = run_backtest(source, StubbornBrain("sell"))
    assert not out["trades"] and out["events"][-1]["portfolio"]["equity"] == 10_000
    result = run_backtest(source, StubbornBrain("sell", "hold", "buy"), short=True)
    assert [trade["position"] for trade in result["trades"]] == ["short", "long"]
    # Short for two days, then turn around: a short earns the opposite of the price move, and turning around costs double.
    (_, _), (open1, close1), (open2, close2), (open3, close3) = bars[:4]
    money = 10_000 * 0.999 * (1 - (close1 / open1 - 1))
    assert result["events"][0]["portfolio"]["equity"] == pytest.approx(money)
    money *= (1 - (open2 / close1 - 1)) * (1 - (close2 / open2 - 1))
    assert result["events"][1]["portfolio"]["equity"] == pytest.approx(money)
    money *= (1 - (open3 / close2 - 1)) * 0.998 * (close3 / open3)
    assert result["events"][2]["portfolio"]["equity"] == pytest.approx(money)


def test_school_practice_and_exam_never_share_days_or_money():
    source = market_frame(1_500)
    source["date"] = pd.date_range("2019-12-01", periods=len(source), freq="D")
    result = run_backtest(source, StubbornBrain("buy"))
    assert list(result["metrics"]["splits"]) == ["school", "practice", "exam"]
    for name, first, last in (("school", "2019", "2020"), ("practice", "2021", "2022"), ("exam", "2023", "2024")):
        days = [event for event in result["events"] if event["split"] == name]
        assert days[0]["date"][:4] == first and days[-1]["date"][:4] == last
        fill = next(trade for trade in result["trades"] if trade["split"] == name)
        assert fill["equity"] == pytest.approx(10_000 * 0.999)  # every split starts with a fresh account
    exam = run_backtest(source, StubbornBrain("buy"), only="exam")
    assert exam["metrics"]["splits"]["exam"] == result["metrics"]["splits"]["exam"]


def test_the_chosen_round_must_make_decisions():
    pytest.importorskip("torch")
    spec = importlib.util.spec_from_file_location("train", Path(__file__).resolve().parents[1] / "scripts" / "train.py")
    train = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(train)
    assert train.pick([0.0, -0.6, -0.3, 0.4], [1.0, 0.6, 0.7, 0.95]) == 2  # never trading and always holding are both skipped
    assert train.pick([0.0, 0.2], [1.0, 0.9]) == 1  # nobody decides anything: simply the best score
