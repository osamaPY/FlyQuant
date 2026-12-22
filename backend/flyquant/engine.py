from __future__ import annotations

import hashlib
import json
import subprocess
import time
from dataclasses import dataclass, replace
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import polars as pl
import yaml
from scipy import sparse

FEATURES = ("return", "momentum", "volatility")
ACTIONS = ("buy", "hold", "sell")
POSITIONS = {1: "long", 0: "out", -1: "short"}
MARKET = "bitcoin"
DAYS_PER_YEAR = 365  # this market never closes
INITIAL_CASH = 10_000.0
SLIPPAGE_BPS = 10.0  # about what a crypto exchange charges per trade
PROPAGATION_STEPS = 8
ALPHA = 4.0
LEAK = 0.35
TEMPERATURE = 0.005
INHIBITORY = ("GABA", "GLUT")  # fly glutamate is mostly inhibitory; every other transmitter is treated as excitatory
SPLITS = (("school", "1900-01-01"), ("practice", "2021-01-01"), ("exam", "2023-01-01"))


def split_of(date: str) -> str:
    return [name for name, start in SPLITS if date >= start][-1]


@dataclass
class Brain:
    """Firing-rate model on a fixed connectome.

    rate <- (1 - LEAK) * rate + LEAK * tanh(relu(ALPHA * W @ rate + bias + input_gain * feature))

    W keeps the real connections and the sign of each neuron's transmitter. Training may only
    rescale existing connections (exp(log_gain) > 0), and set per-neuron bias and input gain.
    """

    pre: np.ndarray
    post: np.ndarray
    base: np.ndarray
    inputs: dict[str, np.ndarray]
    outputs: dict[str, np.ndarray]
    log_gain: np.ndarray
    bias: np.ndarray
    input_gain: np.ndarray

    def __post_init__(self) -> None:
        count = len(self.bias)
        self.strength = self.base.astype(float) * np.exp(self.log_gain.astype(float))
        self.weights = sparse.csr_matrix((self.strength, (self.post, self.pre)), shape=(count, count))

    @classmethod
    def load(cls, nodes_path: Path, edges_path: Path, config_path: Path) -> Brain:
        nodes = pl.read_parquet(nodes_path)
        edges = pl.read_parquet(edges_path)
        config = yaml.safe_load(config_path.read_text(encoding="utf-8"))
        count = nodes.height
        if not np.array_equal(nodes["index"].to_numpy(), np.arange(count)):
            raise ValueError("selected node indexes must be contiguous and ordered")
        pre = edges["pre"].to_numpy()
        post = edges["post"].to_numpy()
        strength = edges["log_weight"].to_numpy().astype(np.float32)
        if not len(pre) or min(pre.min(), post.min()) < 0 or max(pre.max(), post.max()) >= count:
            raise ValueError("selected edge endpoints are invalid")
        if np.any(pre == post) or not np.isfinite(strength).all() or np.any(strength <= 0):
            raise ValueError("selected edge weights are invalid")
        transmitters = pl.read_parquet(nodes_path.parent / "neuron_master.parquet", columns=["root_id", "nt_type_filled"])
        transmitter = nodes.select("root_id").join(transmitters, on="root_id", how="left", maintain_order="left")["nt_type_filled"]
        sign = np.where(transmitter.is_in(INHIBITORY).fill_null(False).to_numpy(), -1.0, 1.0).astype(np.float32)
        incoming = np.bincount(post, weights=strength, minlength=count)
        base = (sign[pre] * strength / incoming[post]).astype(np.float32)

        pools = nodes["pool"].to_numpy()

        def members(side: str) -> dict[str, np.ndarray]:
            found = {key: np.flatnonzero(pools == pool) for key, pool in config["mapping"][side].items()}
            if not all(len(indexes) for indexes in found.values()):
                raise ValueError(f"a configured {side} pool is empty")
            return found

        inputs = members("input")
        # An untrained fly: half of each input pool likes the feature going up, half likes it going down.
        input_gain = np.zeros(count, dtype=np.float32)
        for indexes in inputs.values():
            input_gain[indexes] = np.where(np.arange(len(indexes)) % 2 == 0, 1.0, -1.0)
        zeros = np.zeros(count, dtype=np.float32)
        return cls(pre, post, base, inputs, members("output"), np.zeros(len(pre), dtype=np.float32), zeros, input_gain)

    def trained(self, checkpoints: Any, index: int) -> Brain:
        return replace(self, **{key: checkpoints[key][index].astype(np.float32) for key in ("log_gain", "bias", "input_gain")})

    def propagate(self, values: dict[str, Any]) -> np.ndarray:
        """Firing rate of every neuron after each propagation step, shape (steps, neurons).

        With a list of numbers per feature it thinks about many days at once: (steps, neurons, days).
        """
        feature = np.zeros((len(self.bias), *np.shape(values[FEATURES[0]])))
        for name, indexes in self.inputs.items():
            feature[indexes] = values[name]
        drive = (self.bias + self.input_gain * feature.T).T
        rate = np.zeros_like(drive)
        rates = np.empty((PROPAGATION_STEPS, *rate.shape))
        for step in range(PROPAGATION_STEPS):
            rate = (1.0 - LEAK) * rate + LEAK * np.tanh(np.maximum(ALPHA * (self.weights @ rate) + drive, 0.0))
            rates[step] = rate
        return rates

    def votes(self, days: np.ndarray) -> np.ndarray:
        """How loud the three groups end up on many days: a row of three features in, a row of buy, hold and sell out."""
        last = self.propagate(dict(zip(FEATURES, np.asarray(days, dtype=float).T)))[-1]
        return np.stack([last[self.outputs[action]].mean(axis=0) for action in ACTIONS], axis=1)

    def explain(self, values: dict[str, float], neuron: int, step: int) -> dict[str, Any]:
        """The sum behind one neuron's rate at one step (1 is the first), connection by connection."""
        rates = self.propagate(values)
        before = rates[step - 2] if step > 1 else np.zeros_like(rates[0])
        wires = np.flatnonzero(self.post == neuron)
        weight = self.strength[wires]
        heard = before[self.pre[wires]]
        feature = next((values[name] for name, indexes in self.inputs.items() if neuron in indexes), 0.0)
        return {
            "wires": wires,
            "weight": weight,
            "rate": heard,
            "push": ALPHA * weight * heard,
            "bias": float(self.bias[neuron]),
            "input": float(self.input_gain[neuron] * feature),
            "before": float(before[neuron]),
            "after": float(rates[step - 1][neuron]),
        }

    def decide(self, values: dict[str, float]) -> dict[str, Any]:
        started = time.perf_counter()
        rates = self.propagate(values)
        propagation_ms = (time.perf_counter() - started) * 1000.0
        scores = np.array([rates[-1][self.outputs[action]].mean() for action in ACTIONS], dtype=np.float64)
        logits = scores / TEMPERATURE
        share = np.exp(logits - logits.max())
        share /= share.sum()
        return {
            "action": ACTIONS[int(np.argmax(scores))],
            "activations": dict(zip(ACTIONS, share.tolist())),
            "raw_population_means": dict(zip(ACTIONS, scores.tolist())),
            "propagation_ms": propagation_ms,
            "step_activity": rates.mean(axis=1).tolist(),
        }


def raw_features(close: pd.Series) -> dict[str, pd.Series]:
    """The only three things the fly ever sees: the move of the day, of the last 10 days, and how wild those days were."""
    daily = close.pct_change()
    return {"return": daily, "momentum": close.pct_change(periods=10), "volatility": daily.rolling(10, min_periods=10).std(ddof=0)}


def prepare_market(frame: pd.DataFrame) -> pd.DataFrame:
    market = frame.copy()
    if isinstance(market.columns, pd.MultiIndex):
        market.columns = market.columns.get_level_values(0)
    market.columns = [str(column).strip().lower().replace(" ", "_") for column in market.columns]
    if "date" not in market.columns:
        market.index.name = "date"
        market = market.reset_index()
        market.columns = [str(column).strip().lower().replace(" ", "_") for column in market.columns]
    required = {"date", "open", "high", "low", "close", "volume"}
    missing = required.difference(market.columns)
    if missing:
        raise ValueError(f"market data is missing columns: {', '.join(sorted(missing))}")
    market = market.loc[:, ["date", "open", "high", "low", "close", "volume"]].copy()
    market["date"] = pd.to_datetime(market["date"], utc=True, errors="coerce").dt.tz_convert(None)
    for column in ("open", "high", "low", "close", "volume"):
        market[column] = pd.to_numeric(market[column], errors="coerce")
    market = market.dropna().sort_values("date").reset_index(drop=True)
    if len(market) < 30 or market["date"].duplicated().any():
        raise ValueError("market data needs at least 30 unique, valid daily rows")
    prices = market[["open", "high", "low", "close"]].to_numpy(dtype=float)
    if not np.isfinite(prices).all() or np.any(prices <= 0):
        raise ValueError("market prices must be finite and positive")

    for feature, series in raw_features(market["close"]).items():
        rolling = series.rolling(DAYS_PER_YEAR, min_periods=20)
        mean = rolling.mean()
        deviation = rolling.std(ddof=0).replace(0.0, np.nan)
        market[f"z_{feature}"] = ((series - mean) / deviation).clip(-3.0, 3.0)
    return market.dropna(subset=[f"z_{feature}" for feature in FEATURES]).reset_index(drop=True)


def summarize(values: list[float], held: list[bool] | None = None) -> dict[str, float]:
    curve = np.asarray([INITIAL_CASH, *values], dtype=np.float64)
    daily = np.diff(curve) / curve[:-1]
    spread = float(daily.std())
    result = {
        "final_value": float(curve[-1]),
        "total_return": float(curve[-1] / INITIAL_CASH - 1.0),
        "yearly_return": float((curve[-1] / INITIAL_CASH) ** (DAYS_PER_YEAR / len(values)) - 1.0),
        "max_drawdown": float(np.min(curve / np.maximum.accumulate(curve) - 1.0)),
        "sharpe": float(daily.mean() / spread * np.sqrt(DAYS_PER_YEAR)) if spread > 0 else 0.0,
    }
    if held is not None:
        result["time_in_market"] = float(np.mean(held))
    return result


def _simulate(market: pd.DataFrame, brain: Any, split: str, slippage: float, short: bool) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """One $10,000 account, always fully in: decide after each close, fill at the next open.

    Buy means long. Sell means short if shorting is allowed, otherwise out. Hold keeps what you have.
    """
    equity, side = INITIAL_CASH, 0
    baseline = INITIAL_CASH * (1.0 - slippage) / float(market.iloc[1]["open"])
    events: list[dict[str, Any]] = []
    trades: list[dict[str, Any]] = []
    for index in range(len(market) - 1):
        row, execution = market.iloc[index], market.iloc[index + 1]
        date, execution_date = (item["date"].strftime("%Y-%m-%d") for item in (row, execution))
        values = {feature: float(row[f"z_{feature}"]) for feature in FEATURES}
        thought = brain.decide(values)
        opened, close = float(execution["open"]), float(execution["close"])
        equity = max(0.0, equity * (1.0 + side * (opened / float(row["close"]) - 1.0)))
        target = {"buy": 1, "hold": side, "sell": -1 if short else 0}[thought["action"]]
        traded = target != side
        if traded:
            equity *= 1.0 - slippage * abs(target - side)
            trades.append({"date": execution_date, "split": split, "position": POSITIONS[target], "price": opened, "equity": equity})
        side = target
        equity = max(0.0, equity * (1.0 + side * (close / opened - 1.0)))
        events.append({
            "type": "daily",
            "split": split,
            "date": date,
            "execution_date": execution_date,
            "features": values,
            "brain": thought,
            "portfolio": {
                "price": close,
                "equity": equity,
                "buy_hold_equity": baseline * close,
                "position": POSITIONS[side],
                "traded": traded,
            },
        })
    return events, trades


def run_backtest(market_frame: pd.DataFrame, brain: Any, slippage_bps: float = SLIPPAGE_BPS, only: str | None = None, short: bool = False) -> dict[str, Any]:
    market = prepare_market(market_frame)
    labels = market["date"].dt.strftime("%Y-%m-%d").map(split_of).to_numpy()
    events: list[dict[str, Any]] = []
    trades: list[dict[str, Any]] = []
    splits: dict[str, Any] = {}
    for split, _ in SPLITS:
        rows = np.flatnonzero(labels == split)
        if split != (only or split) or not len(rows):
            continue
        # The first session of the next split is only used to fill the last decision.
        window = market.iloc[rows[0] : rows[-1] + 2]
        if len(window) < 2:
            continue
        days, fills = _simulate(window, brain, split, slippage_bps / 10_000.0, short)
        splits[split] = {
            "start": days[0]["date"],
            "end": days[-1]["execution_date"],
            "decision_days": len(days),
            "trade_count": len(fills),
            "flyquant": summarize([day["portfolio"]["equity"] for day in days], [day["portfolio"]["position"] != "out" for day in days]),
            "buy_hold": summarize([day["portfolio"]["buy_hold_equity"] for day in days]),
        }
        events += days
        trades += fills
    if not events:
        raise ValueError("not enough feature-ready market rows to run a backtest")
    return {
        "events": events,
        "trades": trades,
        "metrics": {
            "initial_cash": INITIAL_CASH,
            "slippage_bps": slippage_bps,
            "short": short,
            "decision_days": len(events),
            "mean_propagation_ms": float(np.mean([event["brain"]["propagation_ms"] for event in events])),
            "splits": splits,
        },
    }


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def save_run(result: dict[str, Any], output_dir: Path, market_path: Path, nodes_path: Path, edges_path: Path) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    with (output_dir / "events.jsonl").open("w", encoding="utf-8", newline="\n") as file:
        for event in result["events"]:
            file.write(json.dumps(event, separators=(",", ":")) + "\n")
    pd.DataFrame([{
        "date": event["date"],
        "split": event["split"],
        "execution_date": event["execution_date"],
        "action": event["brain"]["action"],
        **{f"activation_{key}": value for key, value in event["brain"]["activations"].items()},
        **{f"feature_{key}": value for key, value in event["features"].items()},
    } for event in result["events"]]).to_csv(output_dir / "decisions.csv", index=False)
    pd.DataFrame(result["trades"], columns=("date", "split", "position", "price", "equity")).to_csv(output_dir / "trades.csv", index=False)
    pd.DataFrame([{
        "date": event["execution_date"],
        "split": event["split"],
        "flyquant": event["portfolio"]["equity"],
        "buy_hold": event["portfolio"]["buy_hold_equity"],
    } for event in result["events"]]).to_csv(output_dir / "portfolio.csv", index=False)
    (output_dir / "metrics.json").write_text(json.dumps(result["metrics"], indent=2), encoding="utf-8")
    selection_path = nodes_path.parent / "selection.json"
    selection = json.loads(selection_path.read_text(encoding="utf-8")) if selection_path.exists() else {}
    try:
        commit = subprocess.run(["git", "rev-parse", "HEAD"], check=True, capture_output=True, text=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        commit = None
    manifest = {
        "market_source": "Yahoo Finance accessed through yfinance; local file, not included in the repository",
        "market_sha256": file_sha256(market_path),
        "market_rows": len(pd.read_csv(market_path)),
        "market_adjustment": "daily bars as provided",
        "connectome_sha256": {"selected_nodes": file_sha256(nodes_path), "selected_edges": file_sha256(edges_path)},
        "selected_counts": selection.get("result", {}),
        "mapping": selection.get("mapping", {}),
        "git_commit": commit,
        "rules": {"execution": "next session open", "position": "always the whole account; sell means " + ("short" if result["metrics"]["short"] else "out"), "slippage_bps": result["metrics"]["slippage_bps"]},
    }
    (output_dir / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")


def load_saved_run(run_dir: Path) -> dict[str, Any]:
    try:
        metrics = json.loads((run_dir / "metrics.json").read_text(encoding="utf-8"))
        events = [json.loads(line) for line in (run_dir / "events.jsonl").read_text(encoding="utf-8").splitlines() if line]
        manifest = json.loads((run_dir / "manifest.json").read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise FileNotFoundError("A saved demo run is not available") from error
    if not events or any(event.get("type") != "daily" for event in events):
        raise ValueError("The saved demo run is invalid")
    return {"metrics": metrics, "events": events, "manifest": manifest}
