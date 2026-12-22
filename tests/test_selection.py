import json
from pathlib import Path

import numpy as np
import polars as pl
import pytest
import yaml
from scipy import sparse

PROJECT = Path(__file__).resolve().parents[1]
PROCESSED = PROJECT / "data" / "processed"


def test_saved_selection_invariants():
    required = [
        PROCESSED / "selected_nodes.parquet",
        PROCESSED / "selected_edges.parquet",
        PROCESSED / "selection.json",
    ]
    if not all(path.is_file() for path in required):
        pytest.skip("local connectome selection assets are not included in a fresh checkout")

    config = yaml.safe_load((PROJECT / "configs" / "default.yaml").read_text(encoding="utf-8"))
    nodes = pl.read_parquet(required[0])
    edges = pl.read_parquet(required[1])
    report = json.loads(required[2].read_text(encoding="utf-8"))
    node_count = nodes.height
    pre = edges["pre"].to_numpy()
    post = edges["post"].to_numpy()

    assert 1000 <= node_count <= 5000
    assert node_count == report["result"]["neurons"]
    assert edges.height == report["result"]["edges"]
    assert nodes["index"].to_list() == list(range(node_count))
    assert pre.min() >= 0 and post.min() >= 0
    assert pre.max() < node_count and post.max() < node_count
    assert np.all(pre != post)
    assert edges["log_weight"].min() > 0
    degree = np.bincount(pre, minlength=node_count) + np.bincount(post, minlength=node_count)
    assert np.all(degree > 0)

    pools = {}
    for side in ("input", "output"):
        for feature, pool in config["mapping"][side].items():
            members = nodes.filter(pl.col("pool") == pool)
            assert members.height > 0
            assert int(report["result"]["pools"][f"{side}.{feature}"]["neurons"]) == members.height
            pools[(side, feature)] = members["index"].to_numpy()

    layer_counts = nodes["layer"].value_counts()
    assert set(layer_counts["layer"].to_list()) == {"input", "relay", "output"}
    assert sum(pools[("input", key)].size for key in ("return", "momentum", "volatility")) == int(
        layer_counts.filter(pl.col("layer") == "input")["count"][0]
    )
    assert sum(pools[("output", key)].size for key in ("buy", "hold", "sell")) == int(
        layer_counts.filter(pl.col("layer") == "output")["count"][0]
    )

    hand = sparse.csr_matrix(
        (np.array([1.0, 2.0, 4.0], np.float32), (np.array([1, 2, 1]), np.array([0, 0, 2]))),
        shape=(3, 3),
    ).toarray()
    assert hand[1, 0] == 1.0 and hand[2, 0] == 2.0 and hand[1, 2] == 4.0
    assert hand[0, 1] == 0.0 and hand[1, 1] == 0.0

    weights = sparse.csr_matrix((np.ones(edges.height, np.float32), (post, pre)), shape=(node_count, node_count))
    assert weights.nnz == edges.height

    def downstream(start, hops):
        seen = np.zeros(node_count, dtype=bool)
        seen[start] = True
        frontier = seen.copy()
        for _ in range(hops):
            frontier = np.asarray((weights @ frontier.astype(np.float32)) > 0).ravel() & ~seen
            seen |= frontier
        return seen

    hops = config["selection"]["control_hops"]
    for feature in ("return", "momentum", "volatility"):
        reached = downstream(pools[("input", feature)], hops)
        for action in ("buy", "hold", "sell"):
            assert reached[pools[("output", action)]].any(), f"{feature} cannot reach {action} within {hops} hops"
