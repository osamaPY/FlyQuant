from __future__ import annotations

import asyncio
import ipaddress
import json
import math
from functools import lru_cache
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

import numpy as np
import pandas as pd
import polars as pl
from fastapi import FastAPI, HTTPException, Request, Response, WebSocket, WebSocketDisconnect
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from flyquant import idea
from flyquant.engine import ACTIONS, ALPHA, FEATURES, LEAK, PROPAGATION_STEPS, Brain, load_saved_run

ROOT = Path(__file__).resolve().parents[2]
PROCESSED = ROOT / "data" / "processed"
CONFIG = ROOT / "configs" / "default.yaml"
RUN_DIR = ROOT / "runs" / "trained-001"
STATIC = Path(__file__).resolve().parent / "static"
IDLE = 120.0  # seconds a silent live connection may stay open
BRAIN_FILES = ("selected_nodes.parquet", "selected_edges.parquet", "neuron_master.parquet", "brain.bin.gz", "brain.json")
RUN_FILES = ("events.jsonl", "metrics.json", "manifest.json", "training.npz", "peaks.npy", "lessons.json", "report.json")

app = FastAPI(title="FlyQuant", docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(GZipMiddleware, minimum_size=2048)
app.mount("/assets", StaticFiles(directory=STATIC), name="assets")


@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    # The same question always gets the same answer. So a host may keep it and does not have to wake the brain for every visitor.
    # Only the idea page depends on the key, and only health on the files.
    if request.method == "GET" and response.status_code == 200 and request.url.path not in ("/api/idea", "/api/health"):
        response.headers.setdefault("Cache-Control", "public, max-age=0, s-maxage=31536000")
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=()"
    response.headers["Content-Security-Policy"] = "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'"
    return response


@app.get("/", include_in_schema=False)
def home() -> FileResponse:
    return FileResponse(STATIC / "index.html")


def _require_data() -> None:
    missing = [name for folder, names in ((PROCESSED, BRAIN_FILES), (RUN_DIR, RUN_FILES)) for name in names if not (folder / name).is_file()]
    if missing:
        raise HTTPException(status_code=503, detail=f"Missing local files: {', '.join(missing)}. The README lists the scripts that build them.")


@lru_cache(maxsize=1)
def _load(run_dir: Path) -> dict[str, Any]:
    brain = Brain.load(PROCESSED / "selected_nodes.parquet", PROCESSED / "selected_edges.parquet", CONFIG)
    with np.load(run_dir / "training.npz") as file:
        training = {key: file[key] for key in file.files}
    return {
        **load_saved_run(run_dir),
        "lessons": json.loads((run_dir / "lessons.json").read_text(encoding="utf-8")),
        "report": json.loads((run_dir / "report.json").read_text(encoding="utf-8")),
        "peaks": np.load(run_dir / "peaks.npy"),
        "flies": [brain.trained(training, index) for index in range(len(training["iteration"]))],
        "best": int(training["best"]),
        "whole_brain": json.loads((PROCESSED / "selection.json").read_text(encoding="utf-8"))["source"]["neurons"],
        "synapses": pl.read_parquet(PROCESSED / "selected_edges.parquet", columns=["syn_count"])["syn_count"].to_numpy(),
    }


def _run() -> dict[str, Any]:
    _require_data()
    try:
        return _load(RUN_DIR)
    except (OSError, ValueError, KeyError) as error:
        raise HTTPException(status_code=503, detail="The saved run is invalid. Rebuild it with scripts/run_demo.py.") from error


def _firing(run: dict[str, Any], features: dict[str, float], fly: int) -> bytes:
    """Run the model now. First every neuron's rate at every step as a share of its own peak (0-255), then the three votes at every step (float32)."""
    brain = run["flies"][fly]
    rates = brain.propagate(features)
    share = np.divide(rates, run["peaks"], out=np.zeros_like(rates), where=run["peaks"] > 1e-4)
    votes = np.stack([rates[:, brain.outputs[action]].mean(axis=1) for action in ACTIONS], axis=1)
    return np.round(share.clip(0.0, 1.0) * 255.0).astype(np.uint8).tobytes() + votes.astype("<f4").tobytes()


def _fly(run: dict[str, Any], lesson: int | None) -> int:
    if lesson is not None and not 0 <= lesson < len(run["flies"]):
        raise HTTPException(status_code=404, detail="No such lesson.")
    return run["best"] if lesson is None else lesson


@app.get("/api/health")
def health() -> dict[str, Any]:
    graph_ready = all((PROCESSED / name).is_file() for name in BRAIN_FILES)
    run_ready = all((RUN_DIR / name).is_file() for name in RUN_FILES)
    return {
        "status": "ready" if graph_ready and run_ready else "needs_local_data",
        "graph_ready": graph_ready,
        "saved_run_ready": run_ready,
        "read_only": True,
    }


@app.get("/api/brain")
def brain_details() -> FileResponse:
    _require_data()
    return FileResponse(PROCESSED / "brain.json", media_type="application/json")


@app.get("/api/brain/shape")
def brain_shape() -> Response:
    """Packed once by export_brain.py: 4 MB, because some hosts send no more than 4.5 at once."""
    _require_data()
    return Response((PROCESSED / "brain.bin.gz").read_bytes(), media_type="application/octet-stream", headers={"Content-Encoding": "gzip"})


@app.get("/api/run/demo")
def demo_run() -> dict[str, Any]:
    run = _run()
    events = run["events"]
    return {
        "metrics": run["metrics"],
        "best": run["best"],
        "connections": len(run["flies"][0].base),
        "synapses": int(run["synapses"].sum()),
        "whole_brain": run["whole_brain"],
        "report": run["report"],
        "days": {
            "date": [event["date"] for event in events],
            "execution_date": [event["execution_date"] for event in events],
            "split": [event["split"] for event in events],
            "features": [[round(event["features"][name], 4) for name in FEATURES] for event in events],
            "votes": [[round(event["brain"]["raw_population_means"][action], 5) for action in ACTIONS] for event in events],
            "action": [ACTIONS.index(event["brain"]["action"]) for event in events],
            "position": [event["portfolio"]["position"] for event in events],
            "price": [round(event["portfolio"]["price"], 2) for event in events],
            "equity": [round(event["portfolio"]["equity"], 2) for event in events],
            "buy_hold": [round(event["portfolio"]["buy_hold_equity"], 2) for event in events],
        },
    }


@app.get("/api/lessons")
def lessons() -> dict[str, Any]:
    return _run()["lessons"]


@app.get("/api/firing")
def firing(day: int, lesson: int | None = None) -> Response:
    run = _run()
    if not 0 <= day < len(run["events"]):
        raise HTTPException(status_code=404, detail="No such market day.")
    return Response(_firing(run, run["events"][day]["features"], _fly(run, lesson)), media_type="application/octet-stream")


def _asked(change: float, trend: float, wild: float) -> dict[str, float]:
    if not all(math.isfinite(value) and abs(value) <= 3.0 for value in (change, trend, wild)):
        raise HTTPException(status_code=422, detail="Each input must be between -3 and 3.")
    return dict(zip(FEATURES, (change, trend, wild)))


@app.get("/api/think")
def think(change: float, trend: float, wild: float, lesson: int | None = None) -> Response:
    """Ask the trained brain, or an earlier one from its training, about any day you can imagine. Inputs are z-scores, like the ones it studied."""
    run = _run()
    return Response(_firing(run, _asked(change, trend, wild), _fly(run, lesson)), media_type="application/octet-stream")


@lru_cache(maxsize=1)
def _plan(run_dir: Path) -> dict[str, Any]:
    axis, levels = [step / 2 for step in range(-5, 6)], [-2.0, -1.0, 0.0, 1.0, 2.0]
    run = _load(run_dir)
    brain = run["flies"][run["best"]]
    maps = [brain.votes(np.array([(change, trend, wild) for change in axis for trend in axis])) for wild in levels]
    return {"axis": axis, "wild": levels, "maps": [np.round(votes * 1000, 2).tolist() for votes in maps]}


@app.get("/api/plan")
def plan() -> dict[str, Any]:
    """The whole strategy: what the trained brain votes on 605 kinds of days. One map per level of wildness, rows are "today", columns "the last 10 days"."""
    _run()
    return _plan(RUN_DIR)


@app.get("/api/neuron/{neuron}")
def neuron_sum(neuron: int, change: float, trend: float, wild: float, step: int = PROPAGATION_STEPS) -> dict[str, Any]:
    """Why one neuron fires as much as it does: its loudest partners, what each one adds, and the total."""
    run, features = _run(), _asked(change, trend, wild)
    brain = run["flies"][run["best"]]
    if not (0 <= neuron < len(brain.bias) and 1 <= step <= PROPAGATION_STEPS):
        raise HTTPException(status_code=404, detail="No such neuron or step.")
    parts, listeners = brain.explain(features, neuron, step), np.flatnonzero(brain.pre == neuron)
    wires, push = parts["wires"], parts["push"]
    synapses = run["synapses"][wires]
    loudest = np.lexsort((-synapses, -np.abs(push)))[:5]
    return {
        "step": step,
        "alpha": ALPHA,
        "leak": LEAK,
        **{key: parts[key] for key in ("bias", "input", "before", "after")},
        "heard": float(push.sum()),
        "senders": len(wires),
        "synapses_in": int(synapses.sum()),
        "listeners": len(listeners),
        "synapses_out": int(run["synapses"][listeners].sum()),
        "loudest": [{"id": int(brain.pre[wires[k]]), "synapses": int(synapses[k]), "weight": float(parts["weight"][k]), "rate": float(parts["rate"][k]), "push": float(push[k])} for k in loudest],
        "talks_to": brain.post[listeners[np.argsort(-run["synapses"][listeners])[:5]]].tolist(),
    }


def _raw(name: str) -> Path:
    path = ROOT / "data" / "raw" / name
    if not path.is_file():
        raise HTTPException(status_code=503, detail=f"Missing {name}. Run: python scripts/fetch_market.py --market {path.stem}")
    return path


@lru_cache(maxsize=1)
def _prices(bitcoin: Path, ether: Path) -> dict[str, Any]:
    coin = pd.read_csv(bitcoin).set_index("date").round(2)
    other = pd.read_csv(ether, usecols=["date", "close"]).set_index("date")["close"].reindex(coin.index)
    return {
        "date": coin.index.str[:10].tolist(), "bitcoin": coin["close"].tolist(),
        **{name: coin[name].tolist() for name in ("open", "high", "low")},
        "ether": [None if math.isnan(price) else round(price, 2) for price in other],
    }


@app.get("/api/prices")
def prices() -> dict[str, Any]:
    """Every real day the games are played on: Bitcoin with its first, highest, lowest and last price, and the last price of Ether."""
    return _prices(_raw("bitcoin.csv"), _raw("ether.csv"))


def _visitor(request: Request) -> str:
    """Who asks. Behind Vercel the first header is the real address, and visitors cannot fake it there. One home has a whole /64 of IPv6."""
    address = request.headers.get("x-forwarded-for", "").split(",")[0].strip() or (request.client.host if request.client else "")
    try:
        found = ipaddress.ip_address(address)
    except ValueError:
        return "unknown"
    return str(ipaddress.ip_network((found, 64), strict=False)) if found.version == 6 else str(found)


class Idea(BaseModel):
    words: str = Field(min_length=1, max_length=300)


@app.get("/api/idea")
def building_blocks() -> dict[str, Any]:
    """What a rule can say, how far every number may go, and whether a language model is there to turn words into rules."""
    return {"on": idea.ready(), "blocks": {kind: numbers for kind, (_, numbers) in idea.BLOCKS.items()}, "rule": idea.RULE}


@app.post("/api/idea")
def turn_into_a_rule(asked: Idea, request: Request) -> dict[str, Any]:
    """Words in, a rule out. See idea.py."""
    # Every idea costs a little, so only this page may ask. Browsers say which page a request comes from. A script can lie about it,
    # so the real protection are the limits in idea.py.
    if request.headers.get("sec-fetch-site") != "same-origin":
        raise HTTPException(status_code=403, detail="Only the FlyQuant page may ask.")
    if not idea.ready():
        raise HTTPException(status_code=503, detail="No language model is connected. The README says how to switch it on.")
    try:
        return idea.translate(asked.words, _visitor(request))
    except idea.Silent as reason:
        raise HTTPException(status_code=502, detail=str(reason)) from None


@app.get("/api/book")
def order_book() -> FileResponse:
    return FileResponse(_raw("book.json"), media_type="application/json")


@app.websocket("/ws/demo")
async def demo_stream(websocket: WebSocket) -> None:
    origin = websocket.headers.get("origin")
    if origin and urlsplit(origin).netloc != websocket.headers.get("host"):  # another website wants to use this server
        await websocket.close(code=1008)
        return
    await websocket.accept()
    try:
        run = _run()
    except HTTPException as error:
        await websocket.send_json({"type": "stream.error", "message": error.detail})
        await websocket.close(code=1013)
        return
    try:
        index = int(websocket.query_params.get("from_index", "0"))
    except ValueError:
        index = 0
    index = min(max(index, 0), len(run["events"]))
    await websocket.send_json({"type": "stream.ready", "index": index, "total": len(run["events"])})

    async def send_event(event: dict[str, Any]) -> None:
        await websocket.send_json({"type": "market.features", "date": event["date"], "features": event["features"]})
        # Binary frame: the firing and the votes of every step, computed right now for this day.
        await websocket.send_bytes(_firing(run, event["features"], run["best"]))
        await websocket.send_json({"type": "brain.decision", "date": event["date"], **event["brain"]})
        await websocket.send_json({"type": "portfolio.updated", "date": event["execution_date"], **event["portfolio"]})

    total = len(run["events"])
    playing = False
    interval = 0.1
    try:
        while True:
            message = None
            try:
                message = await asyncio.wait_for(websocket.receive_json(), timeout=interval if playing else IDLE)
                action = message.get("action") if isinstance(message, dict) else None
            except TimeoutError:
                if not playing:  # nobody asks any more; the page dials again when it needs a day
                    await websocket.close()
                    return
                action = "step"
            if action in ("play", "step"):
                playing = playing or action == "play"
                wanted = message.get("interval") if message else None
                if type(wanted) in (int, float) and math.isfinite(wanted):
                    interval = min(max(wanted, 0.03), 10.0)
                if action == "step" and index < total:
                    await send_event(run["events"][index])
                    index += 1
                if index == total:
                    playing = False
                    await websocket.send_json({"type": "simulation.completed", "index": index})
            elif action == "pause":
                playing = False
                await websocket.send_json({"type": "stream.paused", "index": index})
            elif action == "reset":
                playing = False
                index = 0
                await websocket.send_json({"type": "stream.reset", "index": index})
            elif action == "seek" and type(message.get("index")) is int:
                playing = False
                index = min(max(message["index"], 0), total)
                await websocket.send_json({"type": "stream.seeked", "index": index})
            else:
                await websocket.send_json({"type": "stream.error", "message": "Use play, pause, step, reset, or seek with an integer index."})
    except WebSocketDisconnect:
        return
    except (ValueError, KeyError):
        await websocket.close(code=1003)
