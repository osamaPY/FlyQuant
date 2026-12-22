"""Turns an idea in plain words into a strict rule that can be tested. This is the only thing a language model does in FlyQuant.

It writes no text that anybody reads, it sees no result, and it never trades. Its answer is data: the building blocks below with
their numbers. Everything in it is checked here, and one wrong answer gets one more try. The test itself is plain maths, see static/rules.js.

It talks to DeepSeek, or to any server that understands the same requests. The key never leaves this program.
Try it from a terminal: python -m flyquant.idea "buy after three red days and keep it for a week"
"""

from __future__ import annotations

import json
import math
import os
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import deque
from pathlib import Path
from typing import Any

KEY_FILE = Path.home() / ".flyquant" / "deepseek.key"

# Every idea costs the owner a little, so strangers get little of it. These limits count per running server; the floor counts for all of them.
EACH_MINUTE, EACH_DAY = 4, 15  # for one visitor
PER_MINUTE, PER_DAY = 10, 150  # for all visitors together
FLOOR = 20.0  # US dollars. With less than this left in the account, nobody can ask. FLYQUANT_LLM_FLOOR changes it, 0 switches the check off
FLOOR_EVERY = 300  # seconds between two looks at the account
LONGEST = 350  # tokens in one answer; a rule needs about 70
asked: deque[tuple[float, str]] = deque(maxlen=PER_DAY)  # when, and by whom
answers: dict[str, dict[str, Any]] = {}  # the same idea again costs nothing
account = {"seen": -math.inf, "enough": False}
gate = threading.Lock()

# Everything a rule can say. A number has a lowest value, a highest value and a step, and the page builds its sliders from them.
WEEKDAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
MONTHS = ("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December")
PERCENT, DAYS, ROW, TIMES, FAST, SLOW = (0.5, 90, 0.5), (1, 365, 1), (1, 10, 1), (0.2, 5, 0.1), (1, 100, 1), (2, 300, 1)
BLOCKS: dict[str, tuple[str, dict[str, tuple[Any, ...]]]] = {
    "rose": ("the price rose by `percent` % or more in the last `days` days, counted from start to end; 100 means it doubled", {"percent": (0.5, 300, 0.5), "days": DAYS}),
    "fell": ("the price fell by `percent` % or more in the last `days` days, counted from start to end", {"percent": PERCENT, "days": DAYS}),
    "up": ("the price rose on each of the last `days` days (green days in a row)", {"days": ROW}),
    "down": ("the price fell on each of the last `days` days (red days in a row)", {"days": ROW}),
    "above": ("the average price of the last `fast` days is above the average of the last `slow` days; fast 1 is the price itself", {"fast": FAST, "slow": SLOW}),
    "below": ("the average price of the last `fast` days is below the average of the last `slow` days; fast 1 is the price itself", {"fast": FAST, "slow": SLOW}),
    "high": ("the price is the highest of the last `days` days", {"days": (2, 365, 1)}),
    "low": ("the price is the lowest of the last `days` days", {"days": (2, 365, 1)}),
    "dip": ("the price is `percent` % or more below its highest price of the last `days` days", {"percent": PERCENT, "days": (2, 365, 1)}),
    "wild": ("lately the price jumps around `times` times as much as usual, or more", {"times": TIMES}),
    "calm": ("lately the price jumps around `times` times as much as usual, or less", {"times": TIMES}),
    "weekday": ("the day on which the bet runs is one of these days of the week", {"on": WEEKDAYS}),
    "month": ("the day on which the bet runs is in one of these months", {"on": MONTHS}),
}
SIDES = ("own", "fall", "out")
RULE = {"keep": DAYS, "win": (1, 200, 1), "lose": (1, 90, 1), "size": (0.25, 3, 0.25)}
NUMBERS = ("percent", "days", "fast", "slow", "times", "keep", "win", "lose", "size")
NO = {
    "future": "it needs to know the future, like buying at the lowest point of the year or selling just before a crash",
    "news": "it needs something that is neither an old price nor the calendar, like news, tweets, interest rates or what other people do",
    "hold": "it is just buying once and holding for ever",
    "other": "it is about another coin, a stock or anything else that is not Bitcoin",
    "blocks": "it is about old Bitcoin prices or the calendar, but the blocks cannot say it, like the first day of every month",
    "unclear": "there is no idea in it for when to buy or sell",
}

PROMPT = f"""You translate a beginner's idea for trading Bitcoin, written in any language, into one strict rule. You never judge the idea and you never talk. You answer with JSON only.

A rule has exactly these fields:
- "when": a list of one to three blocks from the list below.
- "any": false if all blocks must be true together, true if one of them is enough.
- "then": the bet while it is true. "own" is owning Bitcoin, "fall" is a bet that the price falls (going short), "out" is no bet.
- "keep": for how many days the bet stays after the last evening on which "when" was true. 1 means only as long as it is true. A week is 7, a month is 30.
- "until": null, or a list of one or two blocks. Then the bet stays until one of these is true, and "keep" does not matter.
- "otherwise": the bet on all other days, again "own", "fall" or "out". It must not be the same as "then". Usually "out".
- "win": end the bet early after this profit in percent. "lose": end it early after this loss in percent. null if the idea does not ask for it.
- "size": how much of the money is in the bet. 1 is all of it, 0.5 half of it, 2 twice as much with borrowed money. Usually 1.
- "guessed": the names of all numbers you had to choose yourself because the idea does not say them, out of "percent", "days", "fast", "slow", "times", "keep", "win", "lose", "size". Leave out "keep" and "size" if they are 1.

The blocks, with the allowed numbers:
{chr(10).join(f'- {json.dumps({"kind": kind, **{name: [limits[0], "..."] if name == "on" else f"{limits[0]} to {limits[1]}" for name, limits in fields.items()}})}: {means}' for kind, (means, fields) in BLOCKS.items())}

How to read an idea:
- "Sell" means going to "out". It means "fall" only if the idea wants to earn from falling prices, like short, bet against it or bet on a fall.
- An idea that only says when to sell or stay away owns Bitcoin on all other days: "then" is "out" and "otherwise" is "own".
- "Buy when A, sell when B": A goes into "when" and B into "until". If B is just the opposite of A, leave "until" null and set "keep" to 1.
- "Sell when it is 10% up" after buying is "win": 10. "Stop loss 5%" is "lose": 5. If the idea names no other end, set "keep" to 365.
- If a feeling can be seen in the price, use the price: panic is a big fall within a few days, hype is a big rise, a quiet market is "calm".

- Never leave out a part of the idea and never bend it. If one of its numbers, days or conditions has no place in the blocks, answer {{"no": "blocks"}} instead.

If the idea cannot become such a rule, answer {{"no": "reason"}} with one of these reasons:
{chr(10).join(f'- "{name}": {means}' for name, means in NO.items())}

Examples:
"buy after three red days and keep it for a week" -> {{"rule": {{"when": [{{"kind": "down", "days": 3}}], "any": false, "then": "own", "keep": 7, "until": null, "otherwise": "out", "win": null, "lose": null, "size": 1, "guessed": []}}}}
"buy the dip with half my money, sell at 15% profit" -> {{"rule": {{"when": [{{"kind": "dip", "percent": 20, "days": 30}}], "any": false, "then": "own", "keep": 365, "until": null, "otherwise": "out", "win": 15, "lose": null, "size": 0.5, "guessed": ["percent", "days"]}}}}
"buy when it falls 8% in 3 days, sell after two green days" -> {{"rule": {{"when": [{{"kind": "fell", "percent": 8, "days": 3}}], "any": false, "then": "own", "keep": 1, "until": [{{"kind": "up", "days": 2}}], "otherwise": "out", "win": null, "lose": null, "size": 1, "guessed": []}}}}
"stay away when it gets twice as wild as normal" -> {{"rule": {{"when": [{{"kind": "wild", "times": 2}}], "any": false, "then": "out", "keep": 1, "until": null, "otherwise": "own", "win": null, "lose": null, "size": 1, "guessed": []}}}}
"buy when Elon tweets" -> {{"no": "news"}}"""

PROBLEMS = {401: "DeepSeek does not accept the key.", 402: "The DeepSeek account has no money left.", 429: "DeepSeek is busy right now. Try again in a moment."}


class Silent(Exception):
    """Why there is no answer, in words for the page."""


def settings() -> tuple[str, str, str]:
    # The key of this project comes first: a computer often has another, older one in its environment.
    key = KEY_FILE.read_text(encoding="utf-8") if KEY_FILE.is_file() else os.environ.get("DEEPSEEK_API_KEY", "")
    return os.environ.get("FLYQUANT_LLM_URL", "https://api.deepseek.com/chat/completions"), os.environ.get("FLYQUANT_LLM_MODEL", "deepseek-flash"), key.strip()


def ready() -> bool:
    return bool(settings()[2])


def _enough() -> bool:
    """Is there more money in the account than the floor? If nobody can tell, the answer is no."""
    floor = float(os.environ.get("FLYQUANT_LLM_FLOOR", FLOOR))
    if floor <= 0:
        return True
    if time.monotonic() - account["seen"] > FLOOR_EVERY:
        url, _, key = settings()
        request = urllib.request.Request(urllib.parse.urljoin(url, "/user/balance"), headers={"Authorization": f"Bearer {key}"})
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                left = sum(float(part["total_balance"]) for part in json.load(response)["balance_infos"] if part["currency"] == "USD")
        except (OSError, ValueError, KeyError, TypeError):
            left = 0.0
        account.update(seen=time.monotonic(), enough=left > floor)
    return account["enough"]


def _admit(who: str) -> None:
    """Count this idea, or say why it has to wait."""
    with gate:
        now = time.monotonic()
        day = [by for when, by in asked if now - when < 86_400]
        minute = [by for when, by in asked if now - when < 60]
        if len(minute) >= PER_MINUTE or minute.count(who) >= EACH_MINUTE:
            raise Silent("Those were a lot of ideas at once. Wait a minute, then go on.")
        if len(day) >= PER_DAY or day.count(who) >= EACH_DAY:
            raise Silent("No more new ideas today. Come back tomorrow.")
        if not _enough():
            raise Silent("Typing your own idea is switched off right now.")
        asked.append((now, who))


def _number(name: str, value: Any, limits: tuple[float, float, float]) -> float | int:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise ValueError(f'"{name}" must be a number')
    low, high, step = limits
    steps = round((min(max(value, low), high) - low) / step)
    return round(low + steps * step, 2) if isinstance(step, float) else int(low + steps * step)


def _block(block: Any) -> dict[str, Any]:
    if not isinstance(block, dict) or block.get("kind") not in BLOCKS:
        raise ValueError(f'every block needs a "kind" out of {", ".join(BLOCKS)}')
    clean: dict[str, Any] = {"kind": block["kind"]}
    for name, limits in BLOCKS[block["kind"]][1].items():
        if name == "on":
            chosen = block.get("on")
            if not isinstance(chosen, list) or not chosen or not set(map(str, chosen)) <= set(limits):
                raise ValueError(f'"on" must be a list of names out of {", ".join(limits)}')
            clean["on"] = [day for day in limits if day in chosen]
        else:
            clean[name] = _number(name, block.get(name), limits)
    if clean.get("fast", 0) >= clean.get("slow", math.inf):
        raise ValueError('"fast" must be smaller than "slow"')
    return clean


def check(answer: Any) -> dict[str, Any]:
    """Nothing the model sends is trusted. Returns {"rule": ...} or {"no": reason}, or says what is wrong."""
    if not isinstance(answer, dict):
        raise ValueError("the answer must be one JSON object")
    if answer.get("no") in NO:
        return {"no": answer["no"]}
    rule = answer.get("rule")
    if not isinstance(rule, dict):
        raise ValueError(f'the answer needs a "rule", or a "no" with one of {", ".join(NO)}')
    when, until = rule.get("when"), rule.get("until") or None
    if not isinstance(when, list) or not 1 <= len(when) <= 3:
        raise ValueError('"when" must be a list of one to three blocks')
    if until is not None and (not isinstance(until, list) or len(until) > 2):
        raise ValueError('"until" must be null or a list of one or two blocks')
    if rule.get("then") not in SIDES or rule.get("otherwise") not in SIDES or rule["then"] == rule["otherwise"]:
        raise ValueError(f'"then" and "otherwise" must be two different words out of {", ".join(SIDES)}')
    early = {name: None if rule.get(name) is None else _number(name, rule[name], RULE[name]) for name in ("win", "lose")}
    guessed = rule.get("guessed")
    return {"rule": {
        "when": [_block(block) for block in when],
        "any": rule.get("any") is True,
        "then": rule["then"],
        "keep": _number("keep", rule.get("keep", 1), RULE["keep"]),
        "until": until and [_block(block) for block in until],
        "otherwise": rule["otherwise"],
        **early,
        "size": _number("size", rule.get("size", 1), RULE["size"]),
        # Only names we know. Any other text would turn this into a free chatbot.
        "guessed": [name for name in NUMBERS if name in guessed] if isinstance(guessed, list) else [],
    }}


def _ask(messages: list[dict[str, str]]) -> str:
    url, model, key = settings()
    body = {"model": model, "messages": messages, "max_tokens": LONGEST, "temperature": 0, "response_format": {"type": "json_object"}, "thinking": {"type": "disabled"}}
    request = urllib.request.Request(url, json.dumps(body).encode(), {"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.load(response)["choices"][0]["message"]["content"] or ""
    except urllib.error.HTTPError as error:
        raise Silent(PROBLEMS.get(error.code, f"DeepSeek answered with error {error.code}.")) from None
    except (OSError, ValueError, KeyError, IndexError, TypeError):
        raise Silent("DeepSeek did not answer. Try again in a moment.") from None


def translate(words: str, who: str = "") -> dict[str, Any]:
    """Words in, a checked rule out: {"rule": ...}, or {"no": reason} if no rule can say it."""
    same = " ".join(words.split()).casefold()
    if same in answers:
        return answers[same]
    _admit(who)
    messages = [{"role": "system", "content": PROMPT}, {"role": "user", "content": words}]
    for _ in range(2):
        answer = _ask(messages)
        try:
            clean = check(json.loads(answer))
            if len(answers) >= 1000:
                answers.clear()
            answers[same] = clean
            return clean
        except ValueError as problem:  # broken JSON is one, too
            messages += [{"role": "assistant", "content": answer}, {"role": "user", "content": f"That is not valid: {problem}. Answer again with JSON only."}]
    return {"no": "unclear"}


if __name__ == "__main__":
    print(json.dumps(translate(" ".join(sys.argv[1:])), indent=2))
