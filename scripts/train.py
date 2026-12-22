"""Send the fly to school: train the real connectome on daily Bitcoin.

Usage:  python scripts/train.py                      real wiring, one seed
        python scripts/train.py --wiring scrambled   control: same neurons, connections shuffled
        python scripts/train.py --device cuda        same thing on an NVIDIA GPU
        python scripts/train.py --benchmark          time real training steps, then stop

Progress is saved next to --out at every checkpoint; run the same command again to resume.

Only existing connections are rescaled; none are added, removed, or flipped in sign.
School days (before 2021) set the weights. Practice days (2021-2022) pick the checkpoint
by the trades it would actually have made. A fly that always holds or never buys makes no decisions,
so a round that spends over 80% of the practice days on one side cannot win.
Exam days (2023 on) are scored for the report and never influence training or selection.
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import time
from pathlib import Path

import numpy as np
import pandas as pd
import torch

from flyquant.engine import ACTIONS, ALPHA, DAYS_PER_YEAR, FEATURES, LEAK, MARKET, PROPAGATION_STEPS, SLIPPAGE_BPS, Brain, prepare_market, split_of

ROOT = Path(__file__).resolve().parents[1]
RISK_AVERSION = 2.0  # half-Kelly, the caution many real quants use
# Softer than the vote the page shows (0.005). That sharp, "hold" hits 100% within ten steps,
# the learning signal dies and the fly never trades again.
SOFTNESS = 0.05
CHECKPOINTS = (0, 1, 2, 3, 5, 7, 10, 14, 19, 25, 32, 40, 50, 60, 75, 90, 110, 130, 150, 175, 200, 225, 250, 275, 300)
WINDOW_DAYS = 64
ONE_SIDE = 0.8  # fixed before the real runs
TOO_HOT = 84  # Celsius; training waits for the GPU to fall 10 degrees below this


def gpu_status() -> str:
    """Temperature, power and memory as nvidia-smi reports them; waits while the GPU is too hot."""
    query = ["nvidia-smi", "--query-gpu=temperature.gpu,power.draw,memory.used", "--format=csv,noheader,nounits"]
    limit = TOO_HOT
    while True:
        temperature, power, memory = subprocess.run(query, check=True, capture_output=True, text=True).stdout.splitlines()[0].split(", ")
        if int(temperature) < limit:
            return f"{temperature}C {power}W {memory}MiB"
        print(f"      GPU at {temperature}C, cooling down", flush=True)
        limit = TOO_HOT - 10
        time.sleep(15)


def scrambled(brain: Brain, seed: int) -> Brain:
    """Keep every neuron's number of inputs and outputs, but shuffle who talks to whom."""
    post = np.random.default_rng(seed).permutation(brain.post)
    strength = np.abs(brain.base) * np.bincount(brain.post, minlength=len(brain.bias))[brain.post]
    incoming = np.bincount(post, weights=strength, minlength=len(brain.bias))
    base = (np.sign(brain.base) * strength / incoming[post]).astype(np.float32)
    return Brain(brain.pre, post, base, brain.inputs, brain.outputs, brain.log_gain, brain.bias, brain.input_gain)


def pick(scores: list[float], one_side: list[float]) -> int:
    """The best practice score among rounds that make decisions; if none does, simply the best score."""
    allowed = [score if share <= ONE_SIDE else -np.inf for score, share in zip(scores, one_side)]
    return int(np.argmax(allowed if np.isfinite(max(allowed)) else scores))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--device", default="cuda" if torch.cuda.is_available() else "cpu")
    parser.add_argument("--wiring", choices=("real", "scrambled"), default="real")
    parser.add_argument("--seed", type=int, default=1701)
    parser.add_argument("--reward", choices=("profit", "timing"), default="timing", help="timing subtracts the average school day, so always buying earns nothing")
    parser.add_argument("--short", action="store_true", help="sell means bet on a fall instead of stepping out")
    parser.add_argument("--windows", type=int, default=16, help="64-day stretches per training step")
    parser.add_argument("--iterations", type=int, default=CHECKPOINTS[-1])
    parser.add_argument("--threads", type=int, default=0)
    parser.add_argument("--benchmark", action="store_true")
    parser.add_argument("--out", type=Path, default=ROOT / "runs" / "trained-001" / "training.npz")
    args = parser.parse_args()
    if args.threads:
        torch.set_num_threads(args.threads)
    device = torch.device(args.device)
    floor = -1.0 if args.short else 0.0
    torch.manual_seed(args.seed)
    rng = np.random.default_rng(args.seed)

    processed = ROOT / "data" / "processed"
    brain = Brain.load(processed / "selected_nodes.parquet", processed / "selected_edges.parquet", ROOT / "configs" / "default.yaml")
    if args.wiring == "scrambled":
        brain = scrambled(brain, args.seed)
    market = prepare_market(pd.read_csv(ROOT / "data" / "raw" / f"{MARKET}.csv"))
    opens = market["open"].to_numpy()
    # Decide after close t, fill at open t+1, earn until open t+2.
    earned = torch.tensor(opens[2:] / opens[1:-1] - 1.0, dtype=torch.float32, device=device)
    days = len(earned)
    split = np.array([split_of(date.strftime("%Y-%m-%d")) for date in market["date"]])[:days]
    feature = torch.zeros((len(brain.bias), days), device=device, dtype=torch.float64)
    for name, indexes in brain.inputs.items():
        feature[indexes] = torch.tensor(market[f"z_{name}"].to_numpy()[:days], device=device)

    pre, post = (torch.tensor(side, dtype=torch.long, device=device) for side in (brain.pre, brain.post))
    base = torch.tensor(brain.base, device=device)
    is_input = torch.zeros(len(brain.bias), device=device)
    is_input[np.concatenate(list(brain.inputs.values()))] = 1.0
    log_gain = torch.zeros(len(base), device=device, requires_grad=True)
    bias = torch.zeros(len(brain.bias), device=device, requires_grad=True)
    input_gain = torch.tensor(brain.input_gain, device=device, requires_grad=True)
    optimizer = torch.optim.Adam([{"params": [log_gain], "lr": 0.02}, {"params": [bias], "lr": 0.002}, {"params": [input_gain], "lr": 0.02}])

    def choose(columns: torch.Tensor, exact: bool = False) -> torch.Tensor:
        """Buy, hold and sell population rates for each day, shape (days, 3).

        Training wants speed: a full matrix in single precision, three times faster on a GPU than a sparse one.
        Grading wants the brain of the replay: double precision, because scrambled wiring blows up rounding errors until they change trades.
        """
        kind, shape = torch.float64 if exact else torch.float32, (len(bias),) * 2
        values = base.to(kind) * log_gain.to(kind).exp()
        drive = bias.to(kind)[:, None] + (input_gain * is_input).to(kind)[:, None] * columns.to(kind)
        # Shuffling can connect the same two neurons twice, and both connections must count.
        wires = torch.sparse_coo_tensor(torch.stack((post, pre)), values, shape).to_sparse_csr() if exact else torch.zeros(shape, device=device).index_put((post, pre), values, accumulate=True)
        rate = torch.zeros_like(drive)
        for _ in range(PROPAGATION_STEPS):
            rate = (1.0 - LEAK) * rate + LEAK * torch.tanh(torch.relu(ALPHA * (wires @ rate) + drive))
        return torch.stack([rate[brain.outputs[action]].mean(0) for action in ACTIONS], 1)

    def score(shares: torch.Tensor, reward: torch.Tensor) -> torch.Tensor:
        """Yearly risk-adjusted return when buy, hold, sell are followed in proportion."""
        shares, reward = shares.cpu(), reward.cpu()  # many tiny steps one after another: a GPU only slows them down
        position = torch.zeros(len(shares))
        result = []
        for day in range(shares.shape[1]):
            target = shares[:, day, 0] + floor * shares[:, day, 2] + shares[:, day, 1] * position
            result.append(target * reward[:, day] - (target - position).abs() * SLIPPAGE_BPS / 10_000.0)
            position = target
        profit = torch.stack(result, 1)
        return DAYS_PER_YEAR * (profit.mean() - RISK_AVERSION / 2.0 * profit.var())

    def graded(picks: np.ndarray, reward: np.ndarray) -> tuple[float, float]:
        """The same score for the trades the fly would really make, not for its soft preferences, and the share of days on its favourite side."""
        side = pd.Series(np.select([picks == 0, picks == 2], [1.0, floor], np.nan)).ffill().fillna(0.0).to_numpy()
        profit = side * reward - np.abs(np.diff(side, prepend=0.0)) * SLIPPAGE_BPS / 10_000.0
        return float(DAYS_PER_YEAR * (profit.mean() - RISK_AVERSION / 2.0 * profit.var(ddof=1))), max(float((side == one).mean()) for one in (-1, 0, 1))

    def all_rates() -> torch.Tensor:
        with torch.no_grad():
            return torch.cat([choose(columns, exact=True) for columns in feature.split(1024, dim=1)])

    def check_against_numpy() -> None:
        """The replay uses the NumPy engine, so prove it computes the same brain."""
        now = {"log_gain": log_gain, "bias": bias, "input_gain": input_gain * is_input}
        replay = brain.trained({key: value.detach().cpu().numpy()[None] for key, value in now.items()}, 0)
        expected = all_rates().cpu().numpy()
        for day in range(0, days, days // 20):
            values = {name: float(market[f"z_{name}"].iloc[day]) for name in FEATURES}
            actual = np.array(list(replay.decide(values)["raw_population_means"].values()))
            if not np.allclose(actual, expected[day], rtol=0, atol=1e-6):
                raise SystemExit(f"NumPy and PyTorch brains disagree on day {day}: {actual} vs {expected[day]}")
        print("NumPy and PyTorch agree on 21 sampled days", flush=True)

    school, practice = (np.flatnonzero(split == name) for name in ("school", "practice"))
    lesson = earned - (earned[torch.tensor(school, device=device)].mean() if args.reward == "timing" else 0.0)
    saved: dict[str, list] = {key: [] for key in ("iteration", "school_score", "practice_score", "practice_one_side", "log_gain", "bias", "input_gain")}
    params = (log_gain, bias, input_gain)
    state_path = args.out.with_suffix(".state.pt")
    settings = {"market": MARKET, "short": args.short, "wiring": args.wiring, "seed": args.seed, "reward": args.reward, "windows": args.windows, "softness": SOFTNESS, "alpha": ALPHA}
    first, spent, signal = 0, 0.0, 0.0
    if state_path.is_file() and not args.benchmark:
        state = torch.load(state_path, map_location=device, weights_only=False)
        if state["settings"] != settings:
            raise SystemExit(f"{state_path} belongs to a different experiment: {state['settings']}")
        with torch.no_grad():
            for param, value in zip(params, state["params"]):
                param.copy_(value)
        optimizer.load_state_dict(state["optimizer"])
        rng.bit_generator.state = state["rng"]
        saved, first, spent = state["saved"], state["iteration"], state["seconds"]
        print(f"resuming at iteration {first}", flush=True)
    on_gpu = device.type == "cuda"
    started = time.time() - spent
    for iteration in range(first, args.iterations + 1):
        if args.benchmark and iteration == 2:
            if on_gpu:
                torch.cuda.synchronize()
            timer = time.perf_counter()
        if not args.benchmark and iteration not in saved["iteration"] and (iteration in CHECKPOINTS or iteration == args.iterations):
            picks, paid = all_rates().argmax(1).cpu().numpy(), earned.cpu().numpy()
            (school_score, _), (practice_score, one_side) = (graded(picks[days_in], paid[days_in]) for days_in in (school, practice))
            for key, value in (("iteration", iteration), ("school_score", school_score), ("practice_score", practice_score), ("practice_one_side", one_side), ("log_gain", log_gain), ("bias", bias), ("input_gain", input_gain * is_input)):
                saved[key].append(value.detach().cpu().numpy().copy() if isinstance(value, torch.Tensor) else value)
            votes = np.bincount(picks[practice], minlength=3)
            print(f"{iteration:4d}  school {school_score:+.4f}  practice {practice_score:+.4f}  one side {one_side:.0%}  buy/hold/sell {votes.tolist()}  signal {signal:.0e}  {time.time() - started:.0f}s  {gpu_status() if on_gpu else ''}", flush=True)
            args.out.parent.mkdir(parents=True, exist_ok=True)
            partial = state_path.with_suffix(".tmp")
            torch.save({"settings": settings, "iteration": iteration, "seconds": time.time() - started, "params": params, "optimizer": optimizer.state_dict(), "rng": rng.bit_generator.state, "saved": saved}, partial)
            os.replace(partial, state_path)
        if iteration == args.iterations:
            break
        starts = rng.choice(len(school) - WINDOW_DAYS, args.windows, replace=False)
        batch = torch.tensor((starts[:, None] + np.arange(WINDOW_DAYS)).ravel(), device=device)
        shares = torch.softmax(choose(feature[:, batch]) / SOFTNESS, 1).reshape(args.windows, WINDOW_DAYS, 3)
        loss = -score(shares, lesson[batch].reshape(args.windows, WINDOW_DAYS)).to(device) + 0.01 * log_gain.square().mean() + 0.1 * bias.square().mean()
        optimizer.zero_grad()
        loss.backward()
        signal = float(bias.grad.norm())  # near zero means the fly has stopped learning
        optimizer.step()
        if args.benchmark and iteration == 11:
            if on_gpu:
                torch.cuda.synchronize()
            step_ms = (time.perf_counter() - timer) * 100.0
            name = torch.cuda.get_device_name(device) if on_gpu else f"CPU, {torch.get_num_threads()} threads"
            print(f"{name}: {step_ms:.0f} ms per training step ({args.windows * WINDOW_DAYS} market days, {len(base):,} connections)")
            if on_gpu:
                print(f"peak memory {torch.cuda.max_memory_allocated(device) / 2**20:.0f} MiB; {gpu_status()}")
            check_against_numpy()
            return

    best = pick(saved["practice_score"], saved["practice_one_side"])
    arrays = {key: np.asarray(value, dtype=np.int32 if key == "iteration" else np.float32) for key, value in saved.items()}
    check_against_numpy()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(args.out, **arrays, best=best, pre=brain.pre, post=brain.post, base=brain.base)
    args.out.with_suffix(".json").write_text(json.dumps({
        "market": MARKET, "short": args.short, "wiring": args.wiring, "reward": args.reward, "windows": args.windows, "seed": args.seed, "practice_score": float(arrays["practice_score"][best]), "one_side": round(float(arrays["practice_one_side"][best]), 3), "device": torch.cuda.get_device_name(device) if on_gpu else "CPU", "seconds": round(time.time() - started, 1),
        "connections": len(base), "neurons": len(bias), "best_iteration": int(arrays["iteration"][best]),
    }, indent=2), encoding="utf-8")
    print(f"best on practice: iteration {arrays['iteration'][best]}; saved {args.out}")


if __name__ == "__main__":
    main()
