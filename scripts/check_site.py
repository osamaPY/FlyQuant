"""Is a FlyQuant site complete, does it answer, and does it keep private things private?

Usage:  python scripts/check_site.py https://your-site.example
"""

import gzip
import json
import sys
import time
import urllib.error
import urllib.request

from websockets.exceptions import InvalidStatus
from websockets.sync.client import connect

SITE = sys.argv[1].rstrip("/")
LIMIT = 4_500_000  # more than this a Vercel function may not send at once
PARTS = {
    "/": b"<!doctype html>", "/assets/app.js": b"import", "/assets/vendor/three.js": None, "/assets/sounds/tap.wav": b"RIFF",
    "/api/health": b'"ready"', "/api/brain": b"neurons", "/api/brain/shape": None, "/api/run/demo": b"report", "/api/lessons": b"best",
    "/api/prices": b"bitcoin", "/api/plan": b"maps", "/api/book": None, "/api/firing?day=5": None, "/api/think?change=0&trend=0&wild=0": None,
    "/api/neuron/5?change=0&trend=0&wild=0": b"loudest", "/api/idea": b"blocks",
}
PRIVATE = ("/.env", "/.git/config", "/README.md", "/LEARN.md", "/pyproject.toml", "/data/raw/bitcoin.csv", "/runs/trained-001/training.npz", "/assets/../idea.py", "/assets/%2e%2e/api.py")
problems = []


def get(path: str) -> tuple[int, bytes]:
    try:
        with urllib.request.urlopen(urllib.request.Request(SITE + path, headers={"User-Agent": "site-check", "Accept-Encoding": "gzip"}), timeout=60) as answer:
            return answer.status, answer.read()
    except urllib.error.HTTPError as error:
        return error.code, b""


def unpack(body: bytes) -> bytes:
    return gzip.decompress(body) if body[:2] == b"\x1f\x8b" else body


def note(fine: bool, text: str) -> None:
    print("ok  " if fine else "BAD ", text)
    if not fine:
        problems.append(text)


for path, inside in PARTS.items():
    started = time.perf_counter()
    status, body = get(path)
    plain = unpack(body)
    note(status == 200 and len(body) < LIMIT and (inside is None or inside in plain), f"{path}  {status}, {len(body):,} bytes, {time.perf_counter() - started:.1f} s")
for path in PRIVATE:
    status, _ = get(path)
    note(status in (400, 403, 404), f"{path} is not public ({status})")
with connect(SITE.replace("http", "ws", 1) + "/ws/demo", origin=SITE, open_timeout=60) as line:
    for command in ({"action": "seek", "index": 100}, {"action": "step"}):
        line.send(json.dumps(command))
    heard = [line.recv(timeout=30) for _ in range(6)]
    note(any(isinstance(part, bytes) for part in heard) and '"portfolio.updated"' in heard[-1], "the live connection replays a day")
try:
    with connect(SITE.replace("http", "ws", 1) + "/ws/demo", origin="https://another-site.example", open_timeout=60):
        note(False, "another website can use the live connection")
except InvalidStatus:
    note(True, "another website cannot use the live connection")
try:
    urllib.request.urlopen(urllib.request.Request(SITE + "/api/idea", b'{"words": "buy after three red days"}', {"Content-Type": "application/json", "User-Agent": "site-check"}), timeout=60)
    note(False, "a script can ask the language model")
except urllib.error.HTTPError as error:
    note(error.code == 403, f"a simple script cannot ask the language model ({error.code})")
status, idea = get("/api/idea")
print("The language model is", "connected." if json.loads(unpack(idea))["on"] else "NOT connected (DEEPSEEK_API_KEY is missing). The final test then offers ready ideas only.")
raise SystemExit(f"{len(problems)} problems" if problems else None)
