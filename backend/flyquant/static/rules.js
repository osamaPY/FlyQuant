// What a rule can say, and what it does on real days. Plain functions, no drawing, tested in tests/test_maths.mjs.
// How far each number may go stands in idea.py, on the server, which also turns words into rules.
import { average, dice, FEE, mean, returnsOf, sd } from "./maths.js";

const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], YEAR = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const CALENDAR = { weekday: [...WEEK.slice(1), WEEK[0]], month: YEAR };

// Everything a rule may look at, worked out once. Day i stands for the evening of that day, when its last price is known.
export function open({ dates, bitcoin: price }) {
  const averages = new Map(), returns = returnsOf(price), spread = price.map((_, i) => (i < 10 ? NaN : sd(returns.slice(i - 10, i)))), noon = dates.map((date) => new Date(`${date}T12:00:00Z`));
  return {
    price, weekday: noon.map((date) => WEEK[date.getUTCDay()]), month: noon.map((date) => YEAR[date.getUTCMonth()]),
    average: (days) => averages.get(days) ?? averages.set(days, average(price, days)).get(days),
    wild: spread.map((now, i) => now / mean(spread.slice(Math.max(10, i - 364), i + 1))), // 1 is as wild as usual in the last year
  };
}
const row = ({ price }, i, days, way) => { for (let day = i; day > i - days; day -= 1) if (!(way * (price[day] - price[day - 1]) > 0)) return false; return true; };
const edge = ({ price }, i, days, best) => (i < days - 1 ? NaN : best(...price.slice(i - days + 1, i + 1)));

// One line per block: what it says, and whether it is true on the evening of day i. The calendar is known in advance, prices are not.
const BLOCKS = {
  rose: ["Bitcoin rose {percent} or more in {days}", (d, i, { percent, days }) => d.price[i] >= d.price[i - days] * (1 + percent / 100)],
  fell: ["Bitcoin fell {percent} or more in {days}", (d, i, { percent, days }) => d.price[i] <= d.price[i - days] * (1 - percent / 100)],
  up: ["Bitcoin rose {days} in a row", (d, i, { days }) => row(d, i, days, 1)],
  down: ["Bitcoin fell {days} in a row", (d, i, { days }) => row(d, i, days, -1)],
  above: ["Bitcoin’s {fast} is above its {slow}", (d, i, { fast, slow }) => d.average(fast)[i] > d.average(slow)[i]],
  below: ["Bitcoin’s {fast} is below its {slow}", (d, i, { fast, slow }) => d.average(fast)[i] < d.average(slow)[i]],
  high: ["Bitcoin is at its highest price in {days}", (d, i, { days }) => d.price[i] >= edge(d, i, days, Math.max)],
  low: ["Bitcoin is at its lowest price in {days}", (d, i, { days }) => d.price[i] <= edge(d, i, days, Math.min)],
  dip: ["Bitcoin is {percent} or more below its top of the last {days}", (d, i, { percent, days }) => d.price[i] <= edge(d, i, days, Math.max) * (1 - percent / 100)],
  wild: ["Bitcoin is {times} as wild as usual, or more", (d, i, { times }) => d.wild[i] >= times],
  calm: ["Bitcoin is {times} as wild as usual, or less", (d, i, { times }) => d.wild[i] <= times],
  weekday: ["the next day is a {on}", (d, i, { on }) => on.includes(d.weekday[i + 1])],
  month: ["the next day is in {on}", (d, i, { on }) => on.includes(d.month[i + 1])],
};

/* ---------- a rule in words ---------- */
const plural = (n) => `${n} day${n === 1 ? "" : "s"}`, line = (n) => (n === 1 ? "price" : `${n}-day average`);
export const DOES = { own: "own Bitcoin", fall: "bet on a fall", out: "stay out" };
const WORDS = { percent: (n) => `${n}%`, days: plural, fast: line, slow: line, times: (n) => `${n}×`, on: (list) => list.join(" or "), then: (side) => DOES[side], otherwise: (side) => DOES[side], keep: (n) => (n === 1 ? "as long as that is true" : `for ${plural(n)}`), win: (n) => `+${n}%`, lose: (n) => `−${n}%`, size: (n) => `${n}×` };
export const inWords = (name, value) => WORDS[name](value);
// The rule as sentences, cut into plain text and { home, name }: the places in it that you can change.
export function sentence(rule) {
  const cut = (text, home) => text.split(/\{(\w+)\}/).map((part, i) => (i % 2 ? { home, name: part } : part)).filter((part) => part !== ""), early = [["win", "won"], ["lose", "lost"]].filter(([name]) => rule[name]);
  const blocks = (list, joint) => list.flatMap((block, i) => [...(i ? [joint] : []), ...cut(BLOCKS[block.kind][0], block)]);
  return [
    "When ", ...blocks(rule.when, rule.any ? " or " : " and "), ", ", { home: rule, name: "then" }, " ", ...(rule.until ? ["until ", ...blocks(rule.until, " or ")] : [{ home: rule, name: "keep" }]), ". Otherwise ", { home: rule, name: "otherwise" }, ".",
    ...(early.length ? [" Stop early after ", ...early.flatMap(([name], i) => [...(i ? [" or "] : []), { home: rule, name }]), "."] : []), " Bet size ", { home: rule, name: "size" }, ".",
  ];
}
export const speak = (parts) => parts.map((part) => (typeof part === "string" ? part : inWords(part.name, part.home[part.name]))).join("");
export const saysBlock = (block) => BLOCKS[block.kind][0].replace(/\{(\w+)\}/g, (_, name) => inWords(name, block[name]));

/* ---------- a rule at work ---------- */
const SIDE = { own: 1, out: 0, fall: -1 };
// Follow a rule from day `from` to day `to`. It decides in the evening, earns on the next day, and every change costs a fee.
// It warms up for a year first, so on the first day it stands where it would stand if it had always been running.
export function follow(rule, d, from, to) {
  const sides = [], returns = [], then = SIDE[rule.then], otherwise = SIDE[rule.otherwise];
  let on = false, left = 0, entry = 0, wait = false, before = 0;
  for (let day = Math.max(1, from - 365); day <= to; day += 1) {
    const evening = day - 1, now = d.price[evening], is = (block) => BLOCKS[block.kind][1](d, evening, block), yes = rule.when[rule.any ? "some" : "every"](is);
    const won = on ? (then * 100 * (now - entry)) / entry : 0; // in percent
    if (on && ((rule.win && won >= rule.win) || (rule.lose && won <= -rule.lose))) { on = false; wait = true; } // after an early stop it waits until the rule starts anew
    if (!yes) wait = false;
    if (rule.until?.some(is)) on = false; else if (yes && !wait) { if (!on) entry = now; on = true; left = rule.keep; } else if (on && !rule.until) { left -= 1; on = left > 0; }
    if (day < from) continue;
    const side = rule.size * (on ? then : otherwise);
    returns.push(side * (d.price[day] / now - 1) - FEE * Math.abs(side - before));
    sides.push(side);
    before = side;
  }
  return { sides, returns, trades: sides.filter((side, i) => side !== (i ? sides[i - 1] : 0)).length };
}

// Blind flies make the same bets, just as many and just as long, but on random days: the whole row of bets slides along the calendar.
// What a bet earns is counted in logarithms and without fees, because everybody pays the same.
export function blind(sides, moves, flies = 300, seed = 9) {
  if (sides.every((side) => side === sides[0])) return null; // the same bet every day: nothing was chosen, so there is nothing to compare
  const n = sides.length, kinds = [...new Set(sides)], gains = new Map(kinds.map((side) => [side, moves.map((move) => Math.log(Math.max(1e-9, 1 + side * move)))])), roll = dice(seed);
  const earn = (shift) => { let sum = 0; for (let i = 0; i < n; i += 1) sum += gains.get(sides[(i + shift) % n])[i]; return sum; };
  const mine = earn(0), others = Array.from({ length: flies }, () => earn(1 + Math.floor(roll() * (n - 1))));
  return { mine, others, share: others.filter((other) => other < mine).length / flies };
}
// The best of n useless tries beats this share of all blind flies, on average.
export const luckyShare = (n) => n / (n + 1);
