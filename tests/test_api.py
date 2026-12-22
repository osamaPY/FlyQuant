import json
import re
import subprocess
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from flyquant import api
from flyquant.api import ROOT, RUN_DIR, STATIC, app, health

client = TestClient(app)
SCRIPTS = sorted(path.name for path in STATIC.glob("*.js"))
needs_run = pytest.mark.skipif(health()["status"] != "ready", reason="the brain and saved run are not included in a fresh checkout")


def test_home_and_static_assets_are_served():
    response = client.get("/")
    assert response.status_code == 200
    assert "FlyQuant" in response.text and "vibe" not in response.text.lower()  # that story is told in the README
    for name in (*SCRIPTS, "app.css", "vendor/three.js", "vendor/bagel-fat-one.woff2", "vendor/figtree.woff2"):
        assert client.get(f"/assets/{name}").status_code == 200
    assert response.headers["x-content-type-options"] == "nosniff"
    assert "Content-Security-Policy" in response.headers


def test_scripts_page_and_words_fit_together():
    scripts = {name: (STATIC / name).read_text(encoding="utf-8") for name in SCRIPTS}
    page = (STATIC / "index.html").read_text(encoding="utf-8")
    used = set(re.findall(r'\$\("([\w-]+)"\)', "".join(scripts.values())))
    assert len(used) > 30 and used <= set(re.findall(r'id="([\w-]+)"', page))
    for text in scripts.values():
        assert {path.removeprefix("/assets/") for path in re.findall(r'from "(/assets/[^"]+)"', text)} <= {*SCRIPTS, "vendor/three.js"}
    # Every word in the collection can be won in a lesson, and no lesson hands out an unknown word.
    words = set(re.findall(r"^  (\w+): \[", scripts["words.js"], re.M))
    won = {word for name in ("basics.js", "researcher.js", "developer.js", "trader.js", "watch.js") for prize in re.findall(r'await t\.finish\(.*?, \[([^\]]*)\], "\w+"\);', scripts[name]) for word in re.findall(r'"(\w+)"', prize)}
    assert len(words) == 35 and won == words
    # Words that can be looked up again inside a sentence must be words of the collection.
    again = scripts["words.js"].split("export const AGAIN = {")[1].split("};")[0]
    assert set(re.findall(r"(\w+): \"", again)) <= words
    # Nobody gets stuck: before every question the lesson lays out a hint, and every maths page explains itself in plain words.
    for name in ("basics.js", "researcher.js", "developer.js", "trader.js", "watch.js", "idea.js"):
        for before in re.split(r"await t\.(?:guess|choose|slide)\(", scripts[name])[:-1]:
            assert "t.hint(" in "".join(before.splitlines()[-9:]), (name, before[-160:])
    assert scripts["labs.js"].count("plain: ") == scripts["labs.js"].count("ask: ") >= 17


def test_only_named_files_can_go_online():
    # What .vercelignore lets through, read by Git. Private folders lie next to the code.
    found = subprocess.run(["git", "ls-files", "-o", "--exclude-from=.vercelignore"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
    assert {path.split("/")[0] for path in found} <= {"app.py", "pyproject.toml", "vercel.json", ".python-version", "backend", "configs", "data", "runs"}
    assert {path for path in found if path.startswith("data/raw/")} <= {f"data/raw/{name}" for name in ("bitcoin.csv", "ether.csv", "book.json")}
    # A host may keep every answer but the two that can change.
    kept = {path: "s-maxage" in client.get(path).headers.get("cache-control", "") for path in ("/", "/api/idea", "/api/health")}
    assert kept == {"/": True, "/api/idea": False, "/api/health": False}


def test_health_reports_read_only_state():
    response = client.get("/api/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["read_only"] is True
    assert payload["status"] in {"ready", "needs_local_data"}


def receive_day(websocket):
    market = websocket.receive_json()
    firing = websocket.receive_bytes()
    decision, portfolio = websocket.receive_json(), websocket.receive_json()
    assert [market["type"], decision["type"], portfolio["type"]] == ["market.features", "brain.decision", "portfolio.updated"]
    return market["date"], decision["action"], portfolio["date"], round(portfolio["equity"], 2), firing


def recorded(days, index):
    return days["date"][index], ("buy", "hold", "sell")[days["action"][index]], days["execution_date"][index], days["equity"][index]


@needs_run
def test_run_endpoint_matches_its_own_metrics():
    payload = client.get("/api/run/demo").json()
    days = payload["days"]
    assert {len(column) for column in days.values()} == {payload["metrics"]["decision_days"]}
    for name, split in payload["metrics"]["splits"].items():
        rows = [index for index, label in enumerate(days["split"]) if label == name]
        assert len(rows) == split["decision_days"]
        assert days["equity"][rows[-1]] == pytest.approx(split["flyquant"]["final_value"], abs=0.01)
        assert days["buy_hold"][rows[-1]] == pytest.approx(split["buy_hold"]["final_value"], abs=0.01)
    exam = payload["metrics"]["splits"]["exam"]
    assert payload["report"]["trained"]["final_value"] == pytest.approx(exam["flyquant"]["final_value"])


@needs_run
def test_price_and_money_belong_to_the_day_after_the_decision():
    days, prices = client.get("/api/run/demo").json()["days"], client.get("/api/prices").json()
    close = dict(zip(prices["date"], prices["bitcoin"], strict=True))
    for index in (0, 1, 2000, len(days["date"]) - 1):
        assert days["date"][index] < days["execution_date"][index]
        assert days["price"][index] == pytest.approx(close[days["execution_date"][index]], rel=1e-3)


@needs_run
def test_streamed_firing_is_what_the_model_computes_and_explains_the_decision():
    brain = client.get("/api/brain").json()
    neurons = len(brain["neurons"]["id"])
    shape = client.get("/api/brain/shape").content
    assert len(shape) == brain["line_points"] * 6 + brain["dots"] * 6 + neurons * 2
    # The steps add up to lines whose pieces follow one another, and a host with a limit of 4.5 MB can send them.
    lines = np.cumsum(np.frombuffer(shape, "<i2", count=brain["line_points"] * 3).reshape(3, -1), axis=1, dtype=np.int16).T.reshape(-1, 2, 3)
    assert (lines[1:, 0] == lines[:-1, 1]).all(axis=1).mean() > 0.9
    assert (ROOT / "data" / "processed" / "brain.bin.gz").stat().st_size < 4_400_000
    peaks = np.load(RUN_DIR / "peaks.npy")
    pool = np.array([value or "" for value in brain["neurons"]["pool"]])
    days = client.get("/api/run/demo").json()["days"]
    with client.websocket_connect("/ws/demo?from_index=4000") as websocket:
        websocket.receive_json()
        for index in range(4000, 4012):
            websocket.send_json({"action": "step"})
            day = receive_day(websocket)
            assert day[:4] == recorded(days, index)
            assert day[4] == client.get(f"/api/firing?day={index}").content
            # Turning brightness back into rates must give the votes that were sent for every step, and the last ones decide.
            rate = np.frombuffer(day[4][: 8 * neurons], np.uint8).reshape(8, neurons) / 255.0 * peaks
            votes = np.frombuffer(day[4][8 * neurons :], "<f4").reshape(8, 3)
            assert votes == pytest.approx(np.stack([rate[:, pool == name].mean(axis=1) for name in ("gng", "ips", "sps")], axis=1), abs=2e-4)
            assert votes[-1] == pytest.approx(days["votes"][index], abs=1e-5) and ("buy", "hold", "sell")[votes[-1].argmax()] == day[1]
    assert client.get("/api/firing?day=0&lesson=999").status_code == 404
    assert client.get("/api/firing?day=-1").status_code == 404


@needs_run
def test_lessons_list_every_checkpoint():
    lessons = client.get("/api/lessons").json()
    assert lessons["lessons"][0]["iteration"] == 0 and lessons["lessons"][0]["synapses_changed"] == 0
    assert 0 <= lessons["best"] < len(lessons["lessons"])
    # "Just holding" on the page is graded like the fly. The same score from closing prices has to land next to it.
    days = client.get("/api/run/demo").json()["days"]
    held = np.array([10_000.0, *(value for value, split in zip(days["buy_hold"], days["split"]) if split == "school")])
    moves = held[1:] / held[:-1] - 1.0
    assert lessons["hold"] == pytest.approx(365 * (moves.mean() - moves.var()), abs=0.01)
    assert client.get("/api/firing?day=0&lesson=0").content != b""


@needs_run
def test_websocket_replays_recorded_days_from_an_index():
    days = client.get("/api/run/demo").json()["days"]
    total = len(days["date"])
    with client.websocket_connect(f"/ws/demo?from_index={total - 2}") as websocket:
        assert websocket.receive_json() == {"type": "stream.ready", "index": total - 2, "total": total}
        websocket.send_json({"action": "play", "interval": 0.03})
        assert [receive_day(websocket)[:4] for _ in range(2)] == [recorded(days, total - 2), recorded(days, total - 1)]
        assert websocket.receive_json() == {"type": "simulation.completed", "index": total}

    def until(websocket, wanted):
        portfolios = 0
        while True:
            message = websocket.receive()
            if "text" not in message or message["text"] is None:
                continue
            kind = json.loads(message["text"])
            assert kind["type"] != "stream.error"
            if kind["type"] == wanted:
                return kind, portfolios
            portfolios += kind["type"] == "portfolio.updated"

    with client.websocket_connect("/ws/demo?from_index=100") as websocket:
        websocket.receive_json()
        websocket.send_json({"action": "play", "interval": 0.03})
        assert receive_day(websocket)[:4] == recorded(days, 100)
        websocket.send_json({"action": "pause"})
        message, extra = until(websocket, "stream.paused")
        assert message["index"] == 101 + extra
        websocket.send_json({"action": "play"})
        websocket.send_json({"action": "seek", "index": 500})
        assert until(websocket, "stream.seeked")[0]["index"] == 500
        websocket.send_json({"action": "step"})
        assert receive_day(websocket)[:4] == recorded(days, 500)
        websocket.send_json({"action": "seek", "index": "bad"})
        assert websocket.receive_json()["type"] == "stream.error"


@needs_run
@pytest.mark.parametrize("send", [lambda ws: ws.send_text("not json"), lambda ws: ws.send_bytes(b"x")])
def test_websocket_closes_cleanly_on_malformed_messages(send):
    with client.websocket_connect("/ws/demo") as websocket:
        websocket.receive_json()
        send(websocket)
        with pytest.raises(WebSocketDisconnect) as closed:
            websocket.receive_json()
        assert closed.value.code == 1003


@needs_run
def test_asking_the_brain_about_a_day_gives_the_replayed_answer():
    total = client.get("/api/health").json()["saved_run_ready"] and 4000
    with client.websocket_connect(f"/ws/demo?from_index={total}") as websocket:
        websocket.receive_json()
        for index in range(total, total + 5):
            websocket.send_json({"action": "step"})
            features = websocket.receive_json()["features"]
            websocket.receive_bytes()
            decision = websocket.receive_json()["action"]
            websocket.receive_json()
            answer = client.get("/api/think", params={"change": features["return"], "trend": features["momentum"], "wild": features["volatility"]})
            assert answer.content == client.get(f"/api/firing?day={index}").content
            assert ("buy", "hold", "sell")[np.frombuffer(answer.content[-12:], "<f4").argmax()] == decision
    for bad in ("9", "nan", "inf", "up"):
        assert client.get(f"/api/think?change=0&trend=0&wild={bad}").status_code == 422
    # The training lesson shows how the brain thought in an earlier round, compared with a calm day in that same round.
    calm = "/api/think?change=0&trend=0&wild=0"
    lessons = client.get("/api/lessons").json()
    assert client.get(f"{calm}&lesson={lessons['best']}").content == client.get(calm).content != client.get(f"{calm}&lesson=0").content
    assert client.get(f"{calm}&lesson=999").status_code == 404


@needs_run
def test_the_map_of_the_plan_is_what_the_brain_really_says():
    plan = client.get("/api/plan").json()
    side = len(plan["axis"])
    assert [len(votes) for votes in plan["maps"]] == [side * side] * len(plan["wild"])
    for level, row, column in ((0, 0, 0), (1, 5, 3), (2, 10, 7), (4, 2, 10)):
        answer = client.get("/api/think", params={"change": plan["axis"][row], "trend": plan["axis"][column], "wild": plan["wild"][level]})
        assert np.frombuffer(answer.content[-12:], "<f4") * 1000 == pytest.approx(plan["maps"][level][row * side + column], abs=0.01)


@needs_run
def test_a_neuron_explains_the_rate_it_really_has():
    asked = {"change": -3.0, "trend": -1.2, "wild": 0.8}
    brain = client.get("/api/brain").json()["neurons"]
    shares = np.frombuffer(client.get("/api/think", params=asked).content[: 8 * len(brain["layer"])], np.uint8).reshape(8, -1) / 255.0
    peaks = np.load(RUN_DIR / "peaks.npy")
    voters = [index for index, pool in enumerate(brain["pool"]) if pool == "gng"]
    eyes = [index for index, pool in enumerate(brain["pool"]) if pool == "luminance"]
    middle = [index for index, layer in enumerate(brain["layer"]) if layer == "relay"]
    for neuron in (voters[0], voters[-1], eyes[0], eyes[1], middle[5], middle[900]):
        for step in (1, 4, 8):
            part = client.get(f"/api/neuron/{neuron}", params={**asked, "step": step}).json()
            total = part["heard"] + part["bias"] + part["input"]
            assert part["after"] == pytest.approx((1 - part["leak"]) * part["before"] + part["leak"] * np.tanh(max(0.0, total)), abs=1e-5)
            if peaks[neuron] > 1e-3:  # the picture on the page shows the same rate
                assert min(1.0, part["after"] / peaks[neuron]) == pytest.approx(shares[step - 1][neuron], abs=0.003)
            for partner in part["loudest"]:
                assert partner["push"] == pytest.approx(part["alpha"] * partner["weight"] * partner["rate"], abs=1e-5)
                assert partner["synapses"] > 0
                assert (partner["weight"] < 0) == (brain["transmitter"][partner["id"]] in ("GABA", "GLUT"))
    assert client.get("/api/neuron/999999", params=asked).status_code == 404
    assert client.get("/api/neuron/5", params={**asked, "step": 9}).status_code == 404
    assert client.get("/api/neuron/5", params={**asked, "wild": 7}).status_code == 422


@pytest.mark.skipif(not all((ROOT / "data" / "raw" / name).is_file() for name in ("bitcoin.csv", "ether.csv", "book.json")), reason="prices are not included in a fresh checkout")
def test_games_get_the_real_prices_and_order_book():
    prices = client.get("/api/prices").json()
    source = pd.read_csv(ROOT / "data" / "raw" / "bitcoin.csv")
    assert prices["date"] == source["date"].str[:10].tolist()
    assert prices["bitcoin"] == pytest.approx(source["close"].tolist(), abs=0.006)
    assert all(low <= min(first, last) and max(first, last) <= high for first, high, low, last in zip(*(prices[name] for name in ("open", "high", "low", "bitcoin"))))
    ether = pd.read_csv(ROOT / "data" / "raw" / "ether.csv")
    known = {date: price for date, price in zip(prices["date"], prices["ether"]) if price is not None}
    assert min(known) == ether["date"].min()[:10] and len(known) == len(ether)
    book = client.get("/api/book").json()
    for side in ("bids", "asks"):
        assert len(book[side]["dollars"]) == len(book[side]["coins"]) == 50
        for dollars, coins in zip(book[side]["dollars"], book[side]["coins"]):
            assert dollars < 1000 or dollars / coins == pytest.approx(book["price"], rel=0.021)  # dollars are rounded


def test_invalid_api_paths_do_not_expose_server_traces():
    response = client.get("/api/run/not-a-valid-run")
    assert response.status_code == 404
    assert "Traceback" not in response.text
    assert str(Path.home()) not in response.text


@needs_run
def test_the_live_connection_is_only_for_our_own_page_and_not_for_ever(monkeypatch):
    with pytest.raises(WebSocketDisconnect), client.websocket_connect("/ws/demo", headers={"origin": "https://another-site.example"}) as websocket:
        websocket.receive_json()
    monkeypatch.setattr(api, "IDLE", 0.2)
    with client.websocket_connect("/ws/demo", headers={"origin": "http://testserver"}) as websocket:
        assert websocket.receive_json()["type"] == "stream.ready"
        with pytest.raises(WebSocketDisconnect):
            websocket.receive_json()
