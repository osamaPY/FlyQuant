// Run: node --test tests/test_maths.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import * as M from "../backend/flyquant/static/maths.js";
import * as R from "../backend/flyquant/static/rules.js";

const near = (actual, expected, gap = 1e-6) => assert.ok(Math.abs(actual - expected) <= gap, `${actual} is not ${expected}`);
const raw = (name) => new URL(`../data/raw/${name}`, import.meta.url);
const closes = (name) => readFileSync(raw(name), "utf8").trim().split("\n").slice(1).map((line) => line.split(",")).map((cells) => [cells[0].slice(0, 10), ...cells.slice(1, 5).map(Number)]); // date, close, high, low, open
const needsData = { skip: !existsSync(raw("bitcoin.csv")) || !existsSync(raw("ether.csv")) };

test("averages, wobble, quantiles and correlation", () => {
  near(M.mean([1, 2, 3, 4]), 2.5); near(M.sd([2, 4, 4, 4, 5, 5, 7, 9]), 2.138089935); near(M.quantile([4, 1, 3, 2], 0.5), 2.5);
  near(M.correlation([1, 2, 3], [2, 4, 6]), 1); near(M.correlation([1, 2, 3], [3, 2, 1]), -1);
  near(M.worstDrop([1, 2, 1, 3, 2.7]), -0.5); assert.deepEqual([...M.average([1, 2, 3, 4], 2)].slice(1), [1.5, 2.5, 3.5]);
});

test("a small edge repeated often beats almost everybody's luck", () => {
  const roll = M.dice(7), rolls = Float32Array.from({ length: 100 * 1000 }, roll);
  const ahead = (chance) => { const paths = M.flipCoins(rolls, 100, 1000, chance, 10); let count = 0; for (let p = 0; p < 100; p += 1) count += paths[p * 101 + 100] > 0; return count; };
  assert.ok(Math.abs(ahead(0.5) - 49) < 16); assert.ok(ahead(0.53) >= 90); assert.ok(ahead(0.47) <= 10);
});

test("groups by signal keep every day once and average the next day", () => {
  const { group, means } = M.fifths([5, 1, 4, 2, 3], [50, 10, 40, 20, 30]);
  assert.deepEqual([...group], [4, 0, 3, 1, 2]); assert.deepEqual(means, [10, 20, 30, 40, 50]);
});

test("the robot trades on yesterday's knowledge and pays its fees", () => {
  const { returns, sides } = M.robot([10, 10, 11, 12, 6, 6], 1, 2, 2, 5);
  assert.deepEqual(sides, [0, 1, 1, 0]); near(returns[1], 12 / 11 - 1 - M.FEE); near(returns[2], -0.5); near(returns[3], -M.FEE);
  assert.deepEqual(M.robot([10, 10, 11, 12, 6, 6], 1, 2, 2, 5, { off: -1, size: 2 }).sides, [-2, 2, 2, -2]);
});

test("a wiped-out account never comes back", () => assert.deepEqual([...M.grow([0.5, -0.5, 1], 2)], [1, 2, 0, 0]));

test("insurance priced by simulated futures agrees with Black-Scholes", () => {
  near(M.blackScholesPut(100, 100, 0.01, 100), 3.98776, 1e-3); near(M.blackScholesPut(100, 90, 0.02, 30), 0.92980, 1e-4);
  const roll = M.dice(3), days = [-0.02, 0.02], paths = M.futures(days, 20000, 30, roll);
  let paid = 0; for (let p = 0; p < 20000; p += 1) paid += Math.max(0, 1 - paths[p * 31 + 30]) / 20000;
  near(paid, M.blackScholesPut(1, 1, 0.02, 30), 0.0015);
});

test("the bell curve matches the printed tables, near the middle and far out", () => {
  near(M.tail(0), 0.5); near(M.tail(1.96), 0.0249979, 1e-6); near(M.tail(-1), 0.8413447, 1e-6); near(M.bell(1.6448536), 0.95, 1e-6);
  near(M.tail(6) / 9.865876e-10, 1, 1e-3); near(M.tail(10) / 7.619853e-24, 1, 1e-5);
  near(M.bellSpot(0.05), -1.6448536, 1e-5); near(M.luckiest(10), 1.5746, 1e-3); assert.equal(M.luckiest(1), 0);
  const roll = M.dice(11), many = Array.from({ length: 20000 }, () => M.normal(roll)); near(M.mean(many), 0, 0.03); near(M.sd(many), 1, 0.03);
  let best = 0; for (let i = 0; i < 400; i += 1) best += Math.max(...many.slice(i * 50, i * 50 + 50)) / 400; near(best, M.luckiest(50), 0.08);
});

test("growth punishes wobble, and cheating beats honest trading", () => {
  near(M.growth([0.5, -0.5], 1), Math.log(0.75) / 2); assert.equal(M.growth([0.5, -0.5], 2), -Infinity);
  const days = [0.1, 0.1, -0.1, -0.1, 0.1], roll = M.dice(1);
  near(10 ** M.peek(days, 0, roll), 1.1 * 0.999 * 0.9 * 1 * 0.999 * 1, 1e-9); near(10 ** M.peek(days, 1, roll), 1.1 * 0.999 * 0.999 * 1.1 * 0.999, 1e-9);
});

test("a big order pays more than a small one and never invents coins", () => {
  const book = { dollars: [100, 220, 360], coins: [1, 2, 3] };
  near(M.eatBook(book, 50).coins, 0.5); near(M.eatBook(book, 320).coins, 3); assert.equal(M.eatBook(book, 320).last, 1);
  near(M.eatBook(book, 1000).coins, 6); near(M.eatBook(book, 1000).left, 320);
});

test("a candle measures wildness, and wild days foretell wild days", () => {
  near(M.candleWobble(Math.exp(Math.sqrt(4 * Math.LN2)), 1), 1);
  const moves = [1, 2, 3, 4, 5, 6, 7, 8, 9]; // it keeps growing, so the past says exactly what comes next
  near(M.foresee(moves.map((x) => x * x), moves, 1, 2), 1); assert.ok(M.foresee([9, 8, 7, 6, 5, 4, 3, 2, 1].map((x) => x * x), moves, 2, 3) < -0.99);
});

test("three real candles know as much as eleven closing prices", needsData, () => {
  const rows = closes("bitcoin.csv"), { goal, scores, need } = M.candleTest({ returns: M.returnsOf(rows.map((row) => row[1])), high: rows.map((row) => row[2]), low: rows.map((row) => row[3]) });
  near(goal, 0.4999, 0.0005); near(scores[2], 0.4295, 0.0005); assert.equal(need, 11); // checked against pandas
});

test("the claims the games make are true for the real prices", needsData, () => {
  const bitcoin = closes("bitcoin.csv"), prices = bitcoin.map((row) => row[1]), returns = M.returnsOf(prices);
  near(returns.filter((r) => r > 0).length / returns.length, 0.522, 0.001);
  assert.equal(bitcoin[returns.indexOf(Math.min(...returns)) + 1][0], "2020-03-12");
  // Checked against pandas: the best robot on old years is ordinary on new ones, and 2.7x betting is ruin.
  const at = (date) => bitcoin.findIndex((row) => row[0] >= date), end = prices.length - 1;
  near(M.sharpe(M.robot(prices, 8, 25, at("2014-11-01"), at("2021-01-01") - 1).returns), 1.85, 0.06);
  near(M.sharpe(M.robot(prices, 8, 25, at("2021-01-01"), end).returns), 0.25, 0.03);
  assert.equal(M.grow(returns, 2.7).at(-1), 0); near(M.grow(returns, 1).at(-1), 98.4, 0.1); near(M.grow(returns, 1.25).at(-1), 131, 1);
  const trend = prices.map((price, i) => price / prices[i - 10] - 1), days = prices.map((_, i) => i).slice(10, -1);
  const { means } = M.fifths(days.map((i) => trend[i]), days.map((i) => returns[i])); near(means[4], 0.0049, 0.0001); near(means[0], 0.00024, 0.0001);
  const sure = (back) => M.proof(prices.slice(back, -1).map((price, i) => price / prices[i] - 1), returns.slice(back)); // corrected for wild days, no look-back reaches 2
  near(sure(20).plain, 2.58, 0.01); near(sure(20).careful, 1.72, 0.01); assert.ok(Array.from({ length: 60 }, (_, i) => sure(i + 1).careful).every((t) => t < 2));
  const ether = new Map(closes("ether.csv").map((row) => [row[0], row[1]])), both = bitcoin.filter((row) => ether.has(row[0])), a = both.map((row) => ether.get(row[0])), b = both.map((row) => row[1]);
  const trades = M.snapBacks(a, b, M.stretch(a, b, 60), 2, 40); assert.equal(trades.length, 50);
  near(trades.find((trade) => both[trade.day][0] === "2021-11-30").profit, 0.04, 0.001); near(M.mean(trades.map((trade) => trade.profit)), -0.0285, 0.0005);
});

/* ---------- rules made of blocks ---------- */
const USUAL = { any: false, then: "own", keep: 1, until: null, otherwise: "out", win: null, lose: null, size: 1 };
const calendar = (n, start = "2024-01-01") => Array.from({ length: n }, (_, i) => new Date(Date.parse(start) + i * 864e5).toISOString().slice(0, 10)); // 1 January 2024 was a Monday
const bets = (rule, bitcoin, from, to = bitcoin.length - 1) => R.follow({ ...USUAL, ...rule }, R.open({ dates: calendar(bitcoin.length), bitcoin }), from, to);
const EVERY = [
  { kind: "rose", percent: 5, days: 7 }, { kind: "fell", percent: 5, days: 7 }, { kind: "up", days: 2 }, { kind: "down", days: 2 }, { kind: "above", fast: 5, slow: 30 }, { kind: "below", fast: 1, slow: 20 },
  { kind: "high", days: 20 }, { kind: "low", days: 20 }, { kind: "dip", percent: 10, days: 30 }, { kind: "wild", times: 1.1 }, { kind: "calm", times: 0.9 }, { kind: "weekday", on: ["Monday", "Friday"] }, { kind: "month", on: ["March", "December"] },
];

test("a rule keeps its bet, ends it in time, and pays for every change", () => {
  const prices = [10, 11, 12, 11, 10, 9, 10, 12, 12, 13], twice = { when: [{ kind: "up", days: 2 }] };
  const { sides, returns, trades } = bets({ ...twice, keep: 2 }, prices, 3);
  assert.deepEqual(sides, [1, 1, 0, 0, 0, 1, 1]); assert.equal(trades, 3);
  near(returns[0], 11 / 12 - 1 - M.FEE); near(returns[1], 10 / 11 - 1); near(returns[2], -M.FEE); near(returns[3], 0);
  assert.deepEqual(bets({ ...twice, until: [{ kind: "down", days: 1 }] }, prices, 3).sides, [1, 0, 0, 0, 0, 1, 1]); // a day without change is not red
  const turned = bets({ ...twice, then: "fall", otherwise: "own", size: 2 }, prices, 3); assert.deepEqual(turned.sides, [-2, 2, 2, 2, 2, -2, 2]);
  near(turned.returns[0], (-2 * -1) / 12 - 2 * M.FEE); near(turned.returns[1], (2 * -1) / 11 - 4 * M.FEE);
});

test("after an early stop a rule waits until it starts anew", () => {
  const prices = [100, 95, 89, 100, 120, 130, 140, 150, 160], but = (day) => ({ when: [{ kind: "weekday", on: R.CALENDAR.weekday.filter((name) => name !== day) }] });
  assert.deepEqual(bets({ ...but("Saturday"), lose: 10 }, prices, 1).sides, [1, 1, 0, 0, 0, 1, 1, 1]); // out on Thursday, not true for Saturday, back in for Sunday
  assert.deepEqual(bets({ ...but("Saturday"), win: 30 }, prices, 1).sides, [1, 1, 1, 1, 0, 1, 1, 1]);
  assert.deepEqual(bets({ ...but(""), win: 20 }, prices, 1).sides, [1, 1, 1, 1, 0, 0, 0, 0]);
});

test("a rule starts as if it had always been running", () => {
  const prices = Array.from({ length: 40 }, (_, i) => 100 + i), monday = { when: [{ kind: "weekday", on: ["Monday"] }], keep: 7 };
  const { sides, returns, trades } = bets(monday, prices, 18); // a Friday, and it bought on Monday
  assert.ok(sides.every((side) => side === 1)); assert.equal(trades, 1); near(returns[0], 118 / 117 - 1 - M.FEE); assert.equal(R.blind(sides, returns), null);
});

test("no block ever looks at tomorrow", () => {
  const roll = M.dice(4), prices = [100]; for (let i = 1; i < 800; i += 1) prices.push(prices[i - 1] * (1 + M.normal(roll) * 0.04));
  const later = prices.map((price, i) => (i > 600 ? price * (0.2 + 3 * roll()) : price)); // the same past, another future
  for (const block of EVERY) {
    const rule = { when: [block], keep: 3, win: 8, lose: 6, until: null }, one = bets(rule, prices, 400), other = bets(rule, later, 400);
    assert.deepEqual(one.sides.slice(0, 202), other.sides.slice(0, 202), block.kind); // up to the bet for day 601, decided on evening 600
    assert.ok(new Set(one.sides).size > 1, `${block.kind} never changes`);
  }
});

test("every block means what it says", () => {
  const prices = [100, 104, 102, 101, 95, 96, 97, 108], d = R.open({ dates: calendar(8), bitcoin: prices });
  const evenings = (block) => R.follow({ ...USUAL, when: [block] }, d, 1, 7).sides.flatMap((side, i) => (side ? [i] : [])); // the evenings on which it is true
  assert.deepEqual(evenings({ kind: "fell", percent: 6, days: 2 }), [4]); assert.deepEqual(evenings({ kind: "rose", percent: 4, days: 1 }), [1]);
  assert.deepEqual(evenings({ kind: "down", days: 3 }), [4]); assert.deepEqual(evenings({ kind: "up", days: 2 }), [6]);
  assert.deepEqual(evenings({ kind: "low", days: 3 }), [3, 4]); assert.deepEqual(evenings({ kind: "high", days: 3 }), [6]);
  assert.deepEqual(evenings({ kind: "dip", percent: 8, days: 4 }), [4]); assert.deepEqual(evenings({ kind: "above", fast: 1, slow: 3 }), [6]); assert.deepEqual(evenings({ kind: "below", fast: 1, slow: 3 }), [3, 4, 5]);
  assert.deepEqual(evenings({ kind: "weekday", on: ["Wednesday"] }), [1]); assert.deepEqual(evenings({ kind: "month", on: ["February"] }), []);
  const calm = Array.from({ length: 60 }, (_, i) => 100 + (i % 2) + (i > 50 ? 9 * (i % 2) : 0)), wild = R.open({ dates: calendar(60), bitcoin: calm }).wild; near(wild[45], 1, 1e-9); assert.ok(wild[59] > 3);
});

test("a rule reads as a sentence, and every number in it has its place", () => {
  const rule = { ...USUAL, when: [{ kind: "dip", percent: 20, days: 30 }, { kind: "calm", times: 0.8 }], keep: 7, win: 15, lose: 5, size: 0.5 }, parts = R.sentence(rule);
  assert.equal(R.speak(parts), "When Bitcoin is 20% or more below its top of the last 30 days and Bitcoin is 0.8× as wild as usual, or less, own Bitcoin for 7 days. Otherwise stay out. Stop early after +15% or −5%. Bet size 0.5×.");
  assert.deepEqual(parts.filter((part) => part.name).map(({ name }) => name), ["percent", "days", "times", "then", "keep", "otherwise", "win", "lose", "size"]);
  for (const block of EVERY) assert.ok(!/[{}]|undefined/.test(R.saysBlock(block)), block.kind);
});

test("blind flies show whether a rule knew anything", () => {
  const roll = M.dice(6), moves = Array.from({ length: 1000 }, () => M.normal(roll) * 0.03);
  assert.equal(R.blind(moves.map(() => 1), moves), null);
  assert.ok(R.blind(moves.map((move) => (move > 0 ? 1 : 0)), moves).share === 1); assert.ok(R.blind(moves.map((move) => (move > 0 ? 0 : 1)), moves).share === 0);
  const shares = Array.from({ length: 40 }, () => R.blind(moves.map(() => (roll() > 0.5 ? 1 : 0)), moves, 200).share); near(M.mean(shares), 0.5, 0.12); // guessing lands in the middle
  near(R.luckyShare(3), 0.75);
});

test("the ideas of the final test, checked once against the real prices", needsData, () => {
  const rows = closes("bitcoin.csv"), d = R.open({ dates: rows.map((row) => row[0]), bitcoin: rows.map((row) => row[1]) }), at = (date) => rows.findIndex((row) => row[0] >= date);
  const end = (rule) => M.grow(R.follow({ ...USUAL, ...rule }, d, at("2015-01-01"), at("2022-12-31")).returns).at(-1);
  const plain = M.robot(rows.map((row) => row[1]), 10, 50, at("2015-01-01"), at("2022-12-31")); // the robot of the lesson Backtest is the same rule
  near(end({ when: [{ kind: "above", fast: 10, slow: 50 }] }) / M.grow(plain.returns).at(-1), 1, 1e-9);
});
