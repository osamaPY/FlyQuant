"""A language model turns words into a rule. A small fake one on this computer plays its part here, so no test costs money or needs the internet."""

import json
import re
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest
from fastapi.testclient import TestClient

from flyquant import idea
from flyquant.api import STATIC, app

client = TestClient(app)
RULE = {"when": [{"kind": "down", "days": 3}], "any": False, "then": "own", "keep": 7, "until": None, "otherwise": "out", "win": None, "lose": None, "size": 1, "guessed": []}


@pytest.fixture
def model(monkeypatch, tmp_path):
    """A fake language model. Put what it should say into `lines`, and read what it was sent from `sent`."""
    lines, sent = [], []

    class Answer(BaseHTTPRequestHandler):
        def do_POST(self):
            sent.append({"key": self.headers["Authorization"], **json.loads(self.rfile.read(int(self.headers["Content-Length"])))})
            line = lines.pop(0)
            self.send_response(line if isinstance(line, int) else 200)
            self.end_headers()
            if not isinstance(line, int):
                self.wfile.write(json.dumps({"choices": [{"message": {"content": line if isinstance(line, str) else json.dumps(line)}}]}).encode())

        def log_message(self, *_):
            pass

    server = HTTPServer(("127.0.0.1", 0), Answer)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    (tmp_path / "key").write_text("test-key\n", encoding="utf-8")
    monkeypatch.setattr(idea, "KEY_FILE", tmp_path / "key")
    monkeypatch.setenv("FLYQUANT_LLM_URL", f"http://127.0.0.1:{server.server_port}/")
    idea.asked.clear()
    yield lines, sent
    server.shutdown()
    idea.asked.clear()


def ask(words="buy after three red days and keep it for a week", **more):
    return client.post("/api/idea", json={"words": words}, **more)


def test_without_a_key_the_page_offers_its_own_ideas(monkeypatch, tmp_path):
    monkeypatch.setattr(idea, "KEY_FILE", tmp_path / "nothing")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    kit = client.get("/api/idea").json()
    assert kit["on"] is False and set(kit["blocks"]) == set(idea.BLOCKS) and set(kit["rule"]) == {"keep", "win", "lose", "size"}
    assert ask().status_code == 503


def test_words_become_a_rule_and_the_key_stays_here(model):
    lines, sent = model
    lines.append({"rule": RULE})
    answer = ask()
    assert answer.json() == {"rule": RULE} and "test-key" not in answer.text + client.get("/api/idea").text
    assert sent[0]["key"] == "Bearer test-key" and "test-key" not in json.dumps(sent[0]["messages"])
    assert sent[0]["response_format"] == {"type": "json_object"} and sent[0]["temperature"] == 0
    assert [message["role"] for message in sent[0]["messages"]] == ["system", "user"] and "three red days" in sent[0]["messages"][1]["content"]


def test_numbers_are_kept_within_their_limits():
    rule = idea.check({"rule": {**RULE, "when": [{"kind": "dip", "percent": 500, "days": 0}, {"kind": "wild", "times": 1.234}], "keep": 9999, "size": 50, "win": 0, "lose": 12.6, "guessed": ["days", 7]}})["rule"]
    assert rule["when"] == [{"kind": "dip", "percent": 90, "days": 2}, {"kind": "wild", "times": 1.2}]
    assert (rule["keep"], rule["size"], rule["win"], rule["lose"], rule["guessed"]) == (365, 3, 1, 13, ["days"])


@pytest.mark.parametrize("wrong", [
    "", "I think you should buy!", "[]", {"rule": None}, {"no": "bad idea"}, {"rule": {**RULE, "when": []}}, {"rule": {**RULE, "when": [{"kind": "moon"}]}},
    {"rule": {**RULE, "when": [{"kind": "down", "days": "three"}]}}, {"rule": {**RULE, "when": [{"kind": "down", "days": True}]}}, {"rule": {**RULE, "when": [{"kind": "above", "fast": 50, "slow": 10}]}},
    {"rule": {**RULE, "when": [{"kind": "weekday", "on": ["Funday"]}]}}, {"rule": {**RULE, "then": "out"}}, {"rule": {**RULE, "then": "steal"}}, {"rule": {**RULE, "until": "soon"}}, '{"rule": {"when": NaN}}',
])
def test_a_wrong_answer_gets_one_more_try_and_never_reaches_the_page(model, wrong):
    lines, sent = model
    lines += [wrong, {"rule": RULE}, wrong, wrong]
    assert ask().json() == {"rule": RULE} and "not valid" in sent[1]["messages"][-1]["content"]
    assert ask().json() == {"no": "unclear"} and not lines


def test_an_idea_without_a_rule_gets_a_reason_from_our_own_list(model):
    lines, _ = model
    lines += [{"no": reason} for reason in idea.NO]
    assert [ask().json() for _ in idea.NO] == [{"no": reason} for reason in idea.NO]


def test_only_the_page_may_ask_and_not_too_often(model):
    lines, sent = model
    assert ask(headers={"sec-fetch-site": "cross-site"}).status_code == 403
    assert client.post("/api/idea", content='{"words": "Hi?"}', headers={"content-type": "text/plain"}).status_code == 422
    assert ask("x" * 301).status_code == ask("").status_code == 422
    assert not sent
    lines += [402, *[{"rule": RULE}] * idea.PER_MINUTE]
    broke = ask()
    assert broke.status_code == 502 and "no money" in broke.json()["detail"]
    assert [ask().status_code for _ in range(idea.PER_MINUTE)] == [200] * (idea.PER_MINUTE - 1) + [502]


def test_page_and_server_know_the_same_blocks_and_reasons():
    rules, lesson = ((STATIC / name).read_text(encoding="utf-8") for name in ("rules.js", "idea.js"))
    blocks = dict(re.findall(r'^  (\w+): \["([^"]+)", \(d, i, \{', rules, re.M))
    assert {kind: set(re.findall(r"\{(\w+)\}", text)) for kind, text in blocks.items()} == {kind: set(numbers) for kind, (_, numbers) in idea.BLOCKS.items()}
    assert set(re.findall(r"^  (\w+): ", lesson.split("const NO = {")[1].split("};")[0], re.M)) == set(idea.NO)
    assert set(re.findall(r'kind: "(\w+)"', lesson)) <= set(idea.BLOCKS)
