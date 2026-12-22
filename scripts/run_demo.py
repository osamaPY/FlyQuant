"""Replay every market day through the trained fly and save what happened.

Usage:  python scripts/run_demo.py       needs runs/trained-001/training.npz from scripts/train.py

Flies saved by scripts/train.py under runs/controls/ are scored on the exam too: same plan, other
seeds, and scrambled wiring.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd

from flyquant.engine import DAYS_PER_YEAR, FEATURES, MARKET, SLIPPAGE_BPS, Brain, prepare_market, run_backtest, save_run, split_of

ROOT = Path(__file__).resolve().parents[1]
RUN = ROOT / "runs" / "trained-001"


def main() -> None:
    processed = ROOT / "data" / "processed"
    market_path = ROOT / "data" / "raw" / f"{MARKET}.csv"
    nodes_path, edges_path = processed / "selected_nodes.parquet", processed / "selected_edges.parquet"
    missing = [path.relative_to(ROOT).as_posix() for path in (market_path, nodes_path, edges_path, RUN / "training.npz", RUN / "training.json") if not path.is_file()]
    if missing:
        raise SystemExit("Missing local inputs: " + ", ".join(missing))
    market = pd.read_csv(market_path)
    newborn = Brain.load(nodes_path, edges_path, ROOT / "configs" / "default.yaml")
    with np.load(RUN / "training.npz") as file:
        training = {key: file[key] for key in file.files}
    best = int(training["best"])
    meta = json.loads((RUN / "training.json").read_text(encoding="utf-8"))
    trained = newborn.trained(training, best)

    result = run_backtest(market, trained, short=meta["short"])
    save_run(result, RUN, market_path, nodes_path, edges_path)

    # Brightness in the viewer is each neuron's rate divided by its own busiest moment.
    peak, final, days = np.zeros(len(trained.bias), dtype=np.float32), [], prepare_market(market)
    for _, row in days.iterrows():
        steps = trained.propagate({name: float(row[f"z_{name}"]) for name in FEATURES})
        np.maximum(peak, steps.max(axis=0), out=peak)
        final.append(steps[-1].astype(np.float16))
    np.save(RUN / "peaks.npy", peak)
    # Every neuron's rate at the moment of each decision, for anyone who wants to check the show.
    np.savez_compressed(RUN / "activity.npz", rates=np.array(final), date=days["date"].dt.strftime("%Y-%m-%d").to_numpy(dtype=str))

    lessons = [{
        "iteration": int(iteration),
        "synapses_changed": int((np.abs(np.exp(training["log_gain"][index]) - 1.0) > 0.05).sum()),
        "school": round(float(training["school_score"][index]), 4),
        "practice": round(float(training["practice_score"][index]), 4),
        "one_side": round(float(training["practice_one_side"][index]), 3),
    } for index, iteration in enumerate(training["iteration"])]
    # What just holding scores at school, by the trainer's own rule: filled at the next open, one fee, mean minus variance.
    opens = days["open"].to_numpy()
    held = (opens[2:] / opens[1:-1] - 1.0)[[split_of(date.strftime("%Y-%m-%d")) == "school" for date in days["date"][:-2]]]
    held[0] -= SLIPPAGE_BPS / 10_000.0
    hold = round(float(DAYS_PER_YEAR * (held.mean() - held.var(ddof=1))), 4)
    (RUN / "lessons.json").write_text(json.dumps({"best": best, "hold": hold, "lessons": lessons, "training": meta}), encoding="utf-8")

    def exam(fly: Brain) -> dict:
        split = run_backtest(market, fly, only="exam", short=meta["short"])["metrics"]["splits"]["exam"]
        return {**split["flyquant"], "trades": split["trade_count"]}

    report = {"trained": {"practice_score": meta["practice_score"], **exam(trained)}, "newborn": exam(newborn), "buy_hold": result["metrics"]["splits"]["exam"]["buy_hold"], "real": [], "scrambled": []}
    for path in sorted((ROOT / "runs" / "controls").glob("*.npz")):
        with np.load(path) as file:
            control = {key: file[key] for key in file.files}
        about = json.loads(path.with_suffix(".json").read_text(encoding="utf-8"))
        fly = Brain(control["pre"], control["post"], control["base"], newborn.inputs, newborn.outputs, *(control[key][int(control["best"])] for key in ("log_gain", "bias", "input_gain")))
        report[about["wiring"]].append({"seed": about["seed"], "practice_score": about["practice_score"], **exam(fly)})
    (RUN / "report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(json.dumps(result["metrics"]["splits"], indent=2))
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
