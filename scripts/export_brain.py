"""Turn the real FlyWire neuron skeletons into one compact file the browser can draw.

Usage:  python scripts/export_brain.py

Every line drawn is part of a traced neuron from FAFB v783. Nothing is invented: long
unbranched stretches are thinned to fewer points, and twigs shorter than MIN_TWIG are dropped.
"""

from __future__ import annotations

import gzip
import io
import json
import zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import polars as pl

ROOT = Path(__file__).resolve().parents[1]
PROCESSED = ROOT / "data" / "processed"
SKELETONS = ROOT / "data" / "unused" / "skeletons" / "sk_lod1_783_healed.zip"
MIN_TWIG = 6_000.0  # nm
SPACING = 5_000.0  # nm between kept points
MAX_SEGMENTS = 260  # per neuron; the shortest twigs go first
UNITS_PER_NM = 1e-5


def to_scene(points: np.ndarray, center: np.ndarray) -> np.ndarray:
    # FAFB axes: x runs left to right, y runs down, z runs front to back, and the volume is mirrored.
    # Negating all three gives up = +y, front = +z and puts the labelled left side on the fly's left.
    return (center - points) * UNITS_PER_NM


def thin(text: bytes) -> np.ndarray:
    """Segments (k, 2, 3) in nm for one SWC skeleton."""
    table = np.loadtxt(io.BytesIO(text), comments="#", ndmin=2)
    order = {int(number): row for row, number in enumerate(table[:, 0])}
    points = table[:, 2:5]
    parent = np.array([order.get(int(number), -1) for number in table[:, 6]])
    children: list[list[int]] = [[] for _ in parent]
    roots = []
    for node, above in enumerate(parent):
        (children[above] if above >= 0 else roots).append(node)
    order_down = []
    stack = list(roots)
    while stack:
        node = stack.pop()
        order_down.append(node)
        stack.extend(children[node])
    step = np.where(parent >= 0, np.linalg.norm(points - points[parent], axis=1), 0.0)
    reach = np.zeros(len(parent))  # longest cable below each node
    heavy = np.full(len(parent), -1)
    for node in reversed(order_down):
        for child in children[node]:
            if reach[child] + step[child] >= reach[node]:
                reach[node], heavy[node] = reach[child] + step[child], child
    branches = []
    starts = [(None, root) for root in roots]
    while starts:
        origin, node = starts.pop()
        trunk = origin is None
        path = [node] if trunk else [origin, node]
        length = reach[node] + step[node]
        while node >= 0:
            starts.extend((node, child) for child in children[node] if child != heavy[node])
            node = heavy[node]
            if node >= 0:
                path.append(node)
        if trunk or length >= MIN_TWIG:
            branches.append((length, points[path]))
    branches.sort(key=lambda branch: -branch[0])
    segments: list[np.ndarray] = []
    total = 0
    for length, path in branches:
        along = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        count = max(2, int(np.ceil(along[-1] / SPACING)) + 1)
        if total and total + count - 1 > MAX_SEGMENTS:
            continue
        keep = np.unique(np.searchsorted(along, np.linspace(0.0, along[-1], count)).clip(0, len(path) - 1))
        if len(keep) > 1:
            segments.append(np.stack([path[keep[:-1]], path[keep[1:]]], axis=1))
            total += len(keep) - 1
    return np.concatenate(segments) if segments else np.zeros((0, 2, 3))


def load(names: list[str]) -> list[np.ndarray]:
    with zipfile.ZipFile(SKELETONS) as archive:
        return [thin(archive.read(name)) for name in names]


def main() -> None:
    nodes = pl.read_parquet(PROCESSED / "selected_nodes.parquet")
    master = pl.read_parquet(PROCESSED / "neuron_master.parquet", columns=["root_id", "group", "nt_type_filled"])
    nodes = nodes.join(master, on="root_id", how="left", maintain_order="left")
    names = [f"{root}.swc" for root in nodes["root_id"]]
    chunks = [names[start : start + 48] for start in range(0, len(names), 48)]
    with ProcessPoolExecutor(max_workers=5) as pool:
        neurons = [neuron for chunk in pool.map(load, chunks) for neuron in chunk]

    # One marked point per neuron for the whole brain: 139,255 dots of anatomy, never lit.
    everyone = pl.read_csv(ROOT / "data" / "raw" / "coordinates.csv", columns=["root_id", "position"]).unique("root_id", keep="first", maintain_order=True)
    cloud = np.array([row.strip("[]").split() for row in everyone["position"]], dtype=np.float64)
    center = (np.percentile(cloud, 0.5, axis=0) + np.percentile(cloud, 99.5, axis=0)) / 2.0

    def pack(points: np.ndarray) -> np.ndarray:
        return np.round(to_scene(points, center) * 4000.0).clip(-32767, 32767).astype("<i2")

    counts = np.array([len(neuron) for neuron in neurons], dtype="<u2")
    lines = pack(np.concatenate(neurons).reshape(-1, 3))
    dots = pack(cloud)
    # Only the steps from point to point, first all x, then all y, then all z: that packs much smaller. brain.js adds them up again.
    steps = np.diff(lines, axis=0, prepend=np.zeros((1, 3), lines.dtype)).T
    (PROCESSED / "brain.bin.gz").write_bytes(gzip.compress(steps.tobytes() + dots.tobytes() + counts.tobytes(), 9, mtime=0))
    (PROCESSED / "brain.json").write_text(json.dumps({
        "scale": 1 / 4000.0,
        "line_points": len(lines),
        "dots": len(dots),
        "neurons": {
            "id": [str(root) for root in nodes["root_id"]],
            "name": nodes["name"].to_list(),
            "type": nodes["primary_type"].to_list(),
            "layer": nodes["layer"].to_list(),
            "pool": nodes["pool"].to_list(),
            "region": [(group or "").split(".")[0] or None for group in nodes["group"]],
            "transmitter": nodes["nt_type_filled"].to_list(),
        },
        "source": "FlyWire FAFB v783 skeletons, proofread connectome and annotations",
    }, ensure_ascii=False), encoding="utf-8")
    print(f"{len(neurons):,} neurons, {len(lines) // 2:,} segments, {len(dots):,} dots, {(PROCESSED / 'brain.bin.gz').stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
