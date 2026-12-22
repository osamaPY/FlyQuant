// The maths behind every game: one rule, real numbers inside it, why it works, why it can fail, and one question.
// Numbers in the sentences are computed from the data too, so nothing here can quietly become wrong.
import * as THREE from "/assets/vendor/three.js";
import { bubble } from "/assets/fly.js";
import { formula } from "/assets/formula.js";
import * as M from "/assets/maths.js";
import { $, make } from "/assets/show.js";
import { ball, Candles, clamp, Fan, mesh, PAINT, Ridge, toy, Towers } from "/assets/stage.js";
import { FLOOR, LEFT, percent, RIGHT, STAGE_SHOT } from "/assets/story.js";

const UP = new THREE.Color(PAINT.lime), DOWN = new THREE.Color(PAINT.strawberry), GOLD = new THREE.Color(PAINT.banana), BLUE = new THREE.Color(PAINT.sky), FAINT = new THREE.Color("#8d7fd0"), mix = new THREE.Color();
const count = (value) => Math.round(value).toLocaleString("en-US"), size = (value, digits = 1) => `${(Math.abs(value) * 100).toFixed(digits)}%`, signed = (value, digits = 2) => `${value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}`, plus = (value, digits = 2) => `${value < 0 ? "−" : "+"} ${Math.abs(value).toFixed(digits)}`, tiny = (value) => Math.abs(value).toFixed(Math.abs(value) < 0.01 ? 4 : 2);
const across = (p) => LEFT + (RIGHT - LEFT) * p;

// One lesson. `build(t)` draws the 3D part and returns (...slider values) => the worked lines: [formula or "", words].
// `plain` is the rule in plain words. `works` and `fails` are [what the fly says, the reason, where the sliders go to show it].
// `ask` is [question, answers, which one is right, why, hint].
const lab = ({ id, say, plain, rule, symbols, knobs, build, works, fails, ask, read }) => ({
  id: `${id}-maths`, name: "The maths",
  async play(t) {
    const names = Object.keys(symbols), inks = Object.fromEntries(names.map((symbol, i) => [symbol, "abcde"[i]])), lines = make("ol");
    $("board").replaceChildren(make("div", { className: "sum" }, make("div", { className: "rule" }, ...rule.map((text) => formula(text, inks))), make("dl", {}, ...names.map((symbol) => make("div", {}, make("dt", { textContent: symbol, className: `ink-${inks[symbol]}` }), make("dd", { textContent: symbols[symbol] })))), lines));
    t.home(); t.camera(STAGE_SHOT, 1.4);
    t.look(plain, "In plain words"); t.say(say, "point");
    const change = await build(t), of = (thing) => (typeof thing === "function" ? thing(t) : thing);
    const sliders = t.knobs(of(knobs), (...values) => lines.replaceChildren(...change(...values).map(([text, note]) => make("li", {}, ...(text ? [formula(text, inks)] : []), make("span", { textContent: note })))));
    await t.pads(["Why does it work?"]);
    const why = async (kind, title, [line, reason, goal], label, mood) => {
      const card = make("div", { className: `why ${kind}` }, make("b", { textContent: title }), make("p", { textContent: of(reason) }));
      $("board").append(card); card.scrollIntoView({ block: "nearest", behavior: t.still ? "auto" : "smooth" });
      t.say(line, mood);
      if (goal) sliders.glide(of(goal));
      await t.pads([label]);
    };
    await why("yes", "Why it works", works, "And when does it fail?", "happy");
    await why("no", "Why it can fail", fails, "Test me", "worry");
    const [question, options, right, answer, hint] = of(ask); t.hint(hint);
    const good = await t.guess(question, options, right);
    $("knobs").replaceChildren();
    $("board").append(make("p", { className: "read", textContent: `Read the original: ${read}` }));
    window.requestAnimationFrame(() => $("board").scrollTo({ top: $("board").scrollHeight, behavior: t.still ? "auto" : "smooth" })); // once the last words are in place
    await t.finish(`${good ? "Right." : "Not quite."} ${answer}`, [], good ? "cheer" : "think");
  },
});

// A marker that rides on a curve, with a label.
function pin(t, className = "star") {
  const dot = mesh(ball, toy(PAINT.banana, { roughness: 0.25 }), [0, 0, 0], [0.45, 0.45, 0.45]), tag = t.tag("", new THREE.Vector3(), { className });
  t.group.add(dot);
  return (x, y, z, text) => { dot.position.set(x, y + 0.4, z); tag.at.set(x, y + 1.7, z); tag.text(text); };
}
// A mountain range over a slider. `height(p)` and `color(p)` get the place from 0 (left) to 1 (right).
function range(t, points, depth = 4) {
  const ridge = new Ridge(points, { depth });
  t.group.add(ridge.mesh);
  return (height, color) => { for (let i = 0; i < points; i += 1) { const p = i / (points - 1); ridge.set(i, across(p), Math.max(FLOOR + 0.04, height(p)), 0); ridge.tint(i, color(p)); } ridge.done(); };
}
const under = (t, p, text) => t.tag(text, [across(p), FLOOR - 0.2, 4], { className: "plain" });

/* ---------- basics ---------- */
const priceLab = lab({
  id: "price",
  say: "The height shows how much you must win back after a loss. Look how steep it gets on the right.",
  plain: "1 − L is what is left of your money. Divide 1 by it and take away 1: that is how much you must win. An example: you lose half, so 0.5 is left. 1 divided by 0.5 is 2, minus 1 is 1, and that means 100%.",
  rule: ["W = [1/1 − L] − 1"],
  symbols: { L: "how much you lost", W: "what you must win to be back" },
  knobs: ({ data: { returns } }) => [{ label: "You lose", min: 0.01, max: 0.9, step: 0.001, value: Math.round(Math.abs(Math.min(...returns)) * 1000) / 1000, show: (loss) => size(loss) }],
  build(t) {
    const back = (loss) => 1 / (1 - loss) - 1, y = (loss) => FLOOR + 0.2 + back(loss) * 1.15, place = (loss) => (loss - 0.01) / 0.89, mark = pin(t);
    range(t, 80)((p) => y(0.01 + p * 0.89), (p) => mix.copy(UP).lerp(DOWN, p));
    under(t, 0.04, "lose 1%"); under(t, place(0.5), "lose 50%"); under(t, 0.95, "lose 90%");
    return (loss) => {
      const left = 1000 * (1 - loss);
      mark(across(place(loss)), y(loss), 0, `win ${size(back(loss), back(loss) < 0.1 ? 1 : 0)}`);
      return [
        [`W = [1/1 − #L{${size(loss)}}] − 1 = #W{${size(back(loss))}}`, "Then you are back where you began."],
        ["", `$1,000 falls to ${t.money(left)}. You need ${t.money(1000 - left)} to be back, and that is ${size(back(loss), 0)} of ${t.money(left)}.`],
      ];
    };
  },
  works: ["A percent is a percent of what is left.", "After a fall you own less, so every new percent is worth less too. The way back is always longer than the way down.", [0.5]],
  fails: ["It does not say how long it takes.", ({ data: { bitcoin, dates }, longDate }) => {
    let top = 0, longest = 0, from = 0;
    bitcoin.forEach((price, day) => { if (price >= bitcoin[top]) top = day; else if (day - top > longest) { longest = day - top; from = top; } });
    return `The rule knows how far, not how long. After its high on ${longDate(dates[from])}, Bitcoin needed ${count(longest)} days to come back. And many other coins never did.`;
  }, [0.8]],
  ask: ["You lose 20%. How much must you win to be back?", ["20%", "25%", "40%"], 1, "$100 falls to $80. You need $20 more, and 20 is a quarter of 80.", "Start with $100. How much is left after the loss? How many dollars are missing? And which part of the money you have left is that?"],
  read: "D. Bernoulli, Exposition of a New Theory on the Measurement of Risk, 1738, in English in 1954.",
});

const luckLab = lab({
  id: "luck",
  say: "The hill shows how likely it is that at least one of the guessers is right every single time.",
  plain: "q is the chance that one guesser is right every day: one half, and half of that again for every further day. 1 − q is the chance to fail. P asks how likely it is that not all N of them fail.",
  rule: ["q = [1/2^d]", "P = 1 − (1 − q)^N"],
  symbols: { d: "days in a row", q: "chance for one guesser", N: "how many people guess", P: "chance that somebody does it" },
  knobs: [{ label: "Days in a row", min: 1, max: 20, step: 1, value: 10 }, { label: "Guessers", min: 0, max: 20, step: 1, value: 10, show: (power) => count(2 ** power) }],
  build(t) {
    const POINTS = 90, draw = range(t, POINTS), mark = pin(t), somebody = (days, power) => 1 - Math.exp(2 ** power * Math.log1p(-(0.5 ** days))), y = (chance) => FLOOR + 0.1 + chance * 9;
    under(t, 0.04, "1 guesser"); under(t, 0.5, "1,024"); under(t, 0.94, "a million");
    return (days, power) => {
      const q = 0.5 ** days, N = 2 ** power, P = somebody(days, power), usual = N * q, part = (value) => (value >= 0.1 ? size(value, 0) : `${Number((value * 100).toPrecision(2))}%`);
      draw((p) => y(somebody(days, p * 20)), (p) => mix.copy(DOWN).lerp(UP, somebody(days, p * 20)));
      mark(across(power / 20), y(P), 0, P > 0.995 ? "almost sure" : part(P));
      return [
        [`q = [1/2^{#d{${days}}}] = #q{${part(q)}}`, `One guesser alone, right ${days === 1 ? "once" : `${days} times in a row`} by pure luck.`],
        [`P = 1 − (1 − #q{${part(q)}})^{#N{${count(N)}}} = #P{${P > 0.995 ? "almost 100%" : part(P)}}`, "At least one of them does it."],
        ["", `On average ${usual >= 10 ? count(usual) : Number(usual.toPrecision(2))} of ${count(N)} will be right every time, and look like a genius.`],
      ];
    };
  },
  works: ["Many tries beat a tiny chance.", "Each one of them will almost surely fail. But all of them failing together gets less and less likely with every new guesser. In a big crowd, a perfect record is normal.", [10, 15]],
  fails: ["Real people copy each other.", "The rule needs guessers who all flip their own coin. Traders read the same news, so they are right and wrong together, and there are fewer different guesses than heads. And sometimes a long record is real skill. The rule only tells you how easily luck could do it too.", null],
  ask: ["10,000 robots flip coins for ten days. How many are right every time, on average?", ["None", "About 10", "About 1,000"], 1, "10,000 divided by 1,024 is about 10. Ten geniuses, and not one of them knows anything.", "One robot alone does it once in 1,024 tries. Now 10,000 robots try. How many times does 1,024 fit into 10,000?"],
  read: "E. Fama, K. French, Luck versus Skill in the Cross-Section of Mutual Fund Returns, 2010.",
});

/* ---------- researcher ---------- */
const BIG = ["", " thousand", " million", " billion", " trillion", " quadrillion", " quintillion", " sextillion", " septillion"];
function rarely(chance) {
  const years = 1 / chance / M.YEAR;
  if (years < 1.5) return `every ${count(1 / chance)} days`;
  const step = Math.min(BIG.length - 1, Math.floor(Math.log10(years) / 3));
  return `once in ${count(years / 1000 ** step)}${BIG[step]} years`;
}
const returnsLab = lab({
  id: "returns",
  say: "Every peak is one real day, green up and red down. Pick a day, and I put it into the two rules.",
  plain: "r is the change of one day: the new price divided by the old one, minus 1. z says how strange that day was: how many usual wobbles it is away from an average day. A z of 1 is normal, a z of 10 is almost unbelievable.",
  rule: ["r = [P_{day}/P_{before}] − 1", "z = [r − μ/σ]"],
  symbols: { r: "return of that day", z: "how strange it was", μ: "average day", σ: "typical wobble" },
  knobs: ({ data, longDate }) => [{ label: "Day", min: 1, max: data.returns.length, step: 1, value: data.dates.indexOf("2020-03-12"), show: (day) => longDate(data.dates[day]) }],
  build(t) {
    const { returns, bitcoin, dates } = t.data, n = returns.length, middle = M.mean(returns), wobble = M.sd(returns), years = n / M.YEAR, high = (r) => FLOOR + 0.05 + Math.abs(r) * 20;
    const draw = range(t, n, 3), at = (p) => returns[Math.round(p * (n - 1))], mark = pin(t);
    draw((p) => high(at(p)), (p) => (at(p) > 0 ? UP : DOWN));
    under(t, 0.05, dates[0].slice(0, 4)); under(t, 0.95, dates.at(-1).slice(0, 4));
    return (day) => {
      const r = returns[day - 1], z = (r - middle) / wobble, chance = 2 * M.tail(Math.abs(z)), same = returns.filter((x) => Math.abs(x - middle) >= Math.abs(r - middle)).length;
      mark(across((day - 1) / (n - 1)), high(r), 1.6, percent(r, 1));
      return [
        [`r = [${t.money(bitcoin[day])}/${t.money(bitcoin[day - 1])}] − 1 = #r{${percent(r, 1)}}`, "The price that day, divided by the price the day before."],
        [`z = [#r{${percent(r, 1)}} − #μ{${size(middle, 2)}}/#σ{${size(wobble, 2)}}] = #z{${signed(z, 1)}}`, "So many typical wobbles away from an average day."],
        ["", `The bell curve expects a day this wild ${rarely(chance)}. It really happened ${same === 1 ? "once" : `${count(same)} times`} in ${years.toFixed(0)} years.`],
      ];
    };
  },
  works: ["Percentages are fair.", ({ data: { returns, bitcoin, dates }, money, longDate }) => { const early = returns.slice(0, 365), day = early.indexOf(Math.min(...early)), lost = bitcoin[day] - bitcoin[day + 1]; return `On ${longDate(dates[day + 1])} Bitcoin lost only ${money(lost)}, but that was ${size(returns[day], 0)} of its price. Today ${money(lost)} is ${size(lost / bitcoin.at(-1))}. In percent, every year uses the same ruler, so you can compare thousands of days.`; }, ({ data: { returns } }) => { const early = returns.slice(0, 365); return [early.indexOf(Math.min(...early)) + 1]; }],
  fails: ["The bell curve is far too calm.", ({ data: { returns } }) => { const middle = M.mean(returns), wild = 2 * M.sd(returns), next = (hot) => M.mean(returns.slice(1).filter((_, i) => Math.abs(returns[i] - middle) > wild === hot).map(Math.abs)); return `It gives every day the same wobble. But people panic together, so wild days come in groups: after a wild day the next one moves ${size(next(true))}, after a normal day only ${size(next(false))}.`; }, ({ data }) => [data.dates.indexOf("2020-03-12")]],
  ask: ["Up 50% on Monday, down 50% on Tuesday. What is left of $100?", ["$100", "$75", "$50"], 1, "100 × 1.5 × 0.5 = 75. Returns multiply. They do not simply add up.", "Go step by step. What do you have on Monday evening, after 50% more? And now take away half of that, not half of the first $100."],
  read: "B. Mandelbrot, The Variation of Certain Speculative Prices, 1963. R. Cont, Empirical Properties of Asset Returns, 2001.",
});

const candlesLab = lab({
  id: "candles",
  say: "Pick a day. The closing price tells you where it ended. The candle tells you how wild it was.",
  plain: "H divided by L says how far the price swung on that day. The rest of the rule only turns the swing into the same unit as an ordinary daily wobble, so that you can compare days with each other.",
  rule: ["σ = [ln([H/L])/√{4 ln 2}]"],
  symbols: { σ: "how wild the day was", H: "its highest price", L: "its lowest price" },
  knobs: ({ data: { dates }, longDate }) => [{ label: "Day", min: 15, max: dates.length - 16, step: 1, value: dates.indexOf("2020-03-20"), show: (day) => longDate(dates[day]) }],
  build(t) {
    const { returns, bitcoin, open, high, low } = t.data, SHOWN = 31, row = new Candles(SHOWN, 0.44), mark = pin(t), usual = Math.sqrt(M.mean(high.map((price, i) => M.candleWobble(price, low[i]) ** 2)));
    t.group.add(row.group); under(t, 0.06, "15 days before"); under(t, 0.93, "15 days after");
    return (day) => {
      const shown = Array.from({ length: SHOWN }, (_, i) => day - 15 + i), bottom = Math.min(...shown.map((d) => low[d])), top = Math.max(...shown.map((d) => high[d])), y = (price) => FLOOR + 0.3 + (9 * (price - bottom)) / (top - bottom), wild = M.candleWobble(high[day], low[day]);
      shown.forEach((d, i) => row.set(i, across((i + 0.5) / SHOWN), 0, { open: y(open[d]), high: y(high[d]), low: y(low[d]), close: y(bitcoin[d]) }, d === day ? GOLD : bitcoin[d] >= open[d] ? UP : DOWN));
      mark(across(15.5 / SHOWN), y(high[day]), 0, `line: ${size(high[day] / low[day] - 1)}`);
      return [
        [`[${t.money(bitcoin[day])}/${t.money(bitcoin[day - 1])}] − 1 = ${percent(returns[day - 1], 1)}`, "This is all the closing price can tell you."],
        [`σ = [ln([#H{${t.money(high[day])}}/#L{${t.money(low[day])}}])/1.67] = #σ{${size(wild)}}`, `The candle says: ${(wild / usual).toFixed(1)} times as wild as a typical day.`],
      ];
    };
  },
  works: ["The line saw the whole day.", ({ data }) => `A closing price is one photo at midnight. The highest and the lowest price come from the whole day. If prices wander smoothly, one candle is worth 2.5 to 5 closing prices. On our real days, 3 candles foretell the next week’s wildness as well as about ${M.candleTest(data).need} closing prices.`, null],
  fails: ["One wrong price ruins it.", "A single typing mistake on an exchange draws a giant line. Shares sleep at night and jump between two candles, and no line shows that jump. And it only says how far prices swing, never which way. My own brain still uses closing prices here, so there is room to improve.", ({ data: { high, low } }) => { const wild = high.map((price, i) => (i > 15 && i < high.length - 16 ? price / low[i] : 0)); return [wild.indexOf(Math.max(...wild))]; }],
  ask: ["A day starts at $100, falls to $80 and ends at $100. What does the closing price say?", ["Nothing happened", "It was a wild day", "It was a crash"], 0, "It says 0%. But the candle has a line from $80 to $100, so a quant knows better.", "A closing price only knows how a day ends. Compare the end of this day with its start. What is the difference?"],
  read: "M. Parkinson, The Extreme Value Method for Estimating the Variance of the Rate of Return, 1980.",
});

const edgeLab = lab({
  id: "edge",
  say: "The gold line is the edge. Nineteen of twenty players land between the blue lines: that is luck.",
  plain: "E is the edge: every bet earns a little on average, and n bets earn n times as much. L is the luck. It grows too, but only with the root of n. So with many bets, the edge leaves the luck behind.",
  rule: ["E = n × (2 p − 1)", "L = 2 √{p × (1 − p) × n}"],
  symbols: { E: "what the edge earns", L: "what luck adds or takes", p: "chance to win a dollar", n: "number of bets" },
  knobs: [{ label: "Chance to win", min: 0.5, max: 0.56, step: 0.005, value: 0.53, show: (value) => `${(value * 100).toFixed(1)}%` }, { label: "Bets", min: 50, max: 2000, step: 50, value: 1000, show: count }],
  build(t) {
    const PLAYERS = 40, FLIPS = 2000, EVERY = 40, steps = FLIPS / EVERY + 1, rolls = Float32Array.from({ length: PLAYERS * FLIPS }, M.dice(7)), y = (dollars) => clamp(-2.4 + dollars * 0.031, FLOOR + 0.05, 8);
    const crowd = new Fan(PLAYERS, steps, 0.07), lines = new Fan(3, steps, 0.2), wall = mesh(new THREE.BoxGeometry(0.08, 1, 6), new THREE.MeshBasicMaterial({ color: PAINT.milk, transparent: true, opacity: 0.35, depthWrite: false })), mark = pin(t);
    wall.castShadow = wall.receiveShadow = false;
    for (let i = 0; i < PLAYERS; i += 1) crowd.tint(i, FAINT);
    [GOLD, BLUE, BLUE].forEach((color, i) => lines.tint(i, color));
    t.group.add(crowd.mesh, lines.mesh, wall, mesh(new THREE.BoxGeometry(RIGHT - LEFT, 0.05, 7), toy(PAINT.ink, { transparent: true, opacity: 0.25 }), [(LEFT + RIGHT) / 2, y(0), 0]));
    under(t, 0.04, "0 bets"); under(t, 0.95, "2,000 bets"); t.tag("$0", [LEFT - 0.4, y(0), 3.6], { className: "plain" });
    return (p, n) => {
      const paths = M.flipCoins(rolls, PLAYERS, FLIPS, p, EVERY), edge = (bets) => bets * (2 * p - 1), luck = (bets) => 2 * Math.sqrt(p * (1 - p) * bets), x = (step) => across(step / (steps - 1));
      crowd.shape((player, step) => [x(step), y(paths[player * steps + step]), (player / (PLAYERS - 1) - 0.5) * 5]);
      lines.shape((line, step) => [x(step), y(edge(step * EVERY) + [0, 2, -2][line] * luck(step * EVERY)), 2.9]);
      const place = across(n / FLIPS), low = y(edge(n) - 2 * luck(n)), high = y(edge(n) + 2 * luck(n));
      wall.position.set(place, (low + high) / 2, 0); wall.scale.y = Math.max(0.1, high - low); mark(place, y(edge(n)), 2.9, `+$${count(edge(n))}`);
      return [
        [`E = #n{${count(n)}} × (2 × #p{${p.toFixed(3)}} − 1) = #E{$${count(edge(n))}}`, "Every bet adds a little."],
        [`L = 2 √{#p{${p.toFixed(3)}} × ${(1 - p).toFixed(3)} × #n{${count(n)}}} = #L{$${count(luck(n))}}`, "Good and bad luck cancel each other, but never completely."],
        [`[#E{${count(edge(n))}}/#L{${count(luck(n))}}] = ${(edge(n) / luck(n)).toFixed(1)}`, `Edge divided by luck. That puts about ${count(M.bell(edge(n) / luck(n)) * 100)} of 100 players ahead.`],
      ];
    };
  },
  works: ["The edge grows faster than the luck.", "Four times as many bets make the edge 4 times bigger, but the luck only 2 times: it grows with the square root. In the long run the edge wins.", [0.53, 2000]],
  fails: ["No edge, no miracle.", "At 50% more bets only bring more luck. The bets must also be different: 1,000 bets that all need Bitcoin to rise are really one big bet. And a fee of 6 cents per flip would eat the whole edge of a 53% coin.", [0.5, 2000]],
  ask: ["You find a way to make 4 times as many bets. How much bigger does the luck get?", ["2 times", "4 times", "16 times"], 0, "√4 = 2. The edge grows 4 times, the luck only 2 times. That is why quants love many small bets.", "Luck grows with the square root of the number of bets. Which number, times itself, makes 4?"],
  read: "J. Bernoulli, Ars Conjectandi, 1713. R. Grinold, The Fundamental Law of Active Management, 1989.",
});

const signalLab = lab({
  id: "signal",
  say: "I sort all days by what the last days did. Each tower is the average next day. How far should I look back?",
  plain: "ρ (you say: rho) measures how well one number foretells another. 0 is not at all, 1 is perfect. A tiny ρ can still be real if it holds on very many days. t puts both together: how good it is, and on how many days.",
  rule: ["ρ = [cov(x, y)/σ_x × σ_y]", "t = ρ × √{n}"],
  symbols: { ρ: "how well x predicts y: 0 is not at all, 1 is perfect", n: "number of days", t: "how strong the proof is" },
  knobs: [{ label: "Look back", min: 1, max: 60, step: 1, value: 10, show: (days) => (days === 1 ? "1 day" : `${days} days`) }],
  build(t) {
    const { bitcoin, returns } = t.data, towers = new Towers(5, 2.7, 2.7, FLOOR), centre = (group) => -5 + group * 3.9, tags = [0, 1, 2, 3, 4].map(() => t.tag("", new THREE.Vector3(), { className: "big" })), blank = new THREE.Color("#ffffff");
    for (let group = 0; group < 5; group += 1) { towers.put(group, centre(group), 0); towers.paint(group, blank); }
    t.group.add(towers.mesh); under(t, 0.11, "fell most"); under(t, 0.89, "rose most");
    return (back) => {
      const days = bitcoin.map((_, i) => i).slice(back, -1), x = days.map((day) => bitcoin[day] / bitcoin[day - back] - 1), y = days.map((day) => returns[day]), { link, plain: proof, careful } = M.proof(x, y), { means } = M.fifths(x, y);
      means.forEach((mean, group) => { towers.raise(group, Math.max(0.08, Math.abs(mean) * 1500)); towers.paint(group, mean > 0 ? UP : DOWN); tags[group].at.copy(towers.top(group)).add({ x: 0, y: 0.8, z: 1.3 }); tags[group].text(percent(mean, 2)); });
      return [
        [`ρ = #ρ{${signed(link, 3)}}`, `x is the last ${back === 1 ? "day" : `${back} days`}, y is the next day.`],
        [`t = #ρ{${signed(link, 3)}} × √{#n{${count(days.length)}}} = #t{${signed(proof, 1)}}`, `If all days were equally wild, luck would make a number this big in ${size(2 * M.tail(Math.abs(proof)), 0)} of all tries.`],
        ["", `But some days are much wilder. Corrected for that, t is only ${signed(careful, 1)}.`],
      ];
    };
  },
  works: ["People are slow, and they love company.", "News needs days to reach everybody, and people copy each other. So a trend often lasts a little longer. Researchers found this in 58 markets: shares, currencies, bonds and raw materials.", [10]],
  fails: ["This one looks proven. Is it?", ({ data: { bitcoin, returns } }) => { const x = bitcoin.slice(20, -1).map((price, i) => price / bitcoin[i] - 1), { plain, careful } = M.proof(x, returns.slice(20)); return `With 20 days t jumps to ${signed(plain, 1)}. But that rule expects calm days: corrected for the wild ones, it is only ${signed(careful, 1)}. We also tried 60 look-backs and showed you the best. And when a real signal gets famous, others use it too, and it fades.`; }, [20]],
  ask: ["A new signal has t = 1.4. What does a good quant do?", ["Bet the whole account", "Look for more proof", "Round it up to 2"], 1, `Pure luck gives 1.4 or more, up or down, about once in ${count(1 / (2 * M.tail(1.4)))} tries. Quants want at least 2, and some ask for 3.`, "t says how strong the proof is, and pure luck often reaches 1. Most quants only start to believe a signal at 2. Is 1.4 enough?"],
  read: "T. Moskowitz, Y. Ooi, L. Pedersen, Time Series Momentum, 2012. C. Harvey, Y. Liu, H. Zhu, … and the Cross-Section of Expected Returns, 2016. H. White, A Heteroskedasticity-Consistent Covariance Matrix Estimator, 1980.",
});

const backtestLab = lab({
  id: "backtest",
  say: "The golden hill is the robot’s money, the blue one is just holding. Try your own two averages.",
  plain: "Take the profit of an average day and divide it by how much the days jump around. That is the score of one day. The root of 365 turns it into the score of one year, so that you can compare robots.",
  rule: ["S = [μ/σ] × √{365}"],
  symbols: { μ: "average day, fees paid", σ: "typical wobble", S: "Sharpe ratio, the score" },
  knobs: [{ label: "Quick average", min: 2, max: 40, step: 1, value: 10, show: (days) => `${days} days` }, { label: "Slow average", min: 45, max: 200, step: 5, value: 50, show: (days) => `${days} days` }],
  build(t) {
    const { bitcoin, dates, returns } = t.data, from = 200, to = dates.indexOf("2021-01-01") - 1, POINTS = 260, day = (p, list) => list[Math.round(p * (list.length - 1))], held = returns.slice(from - 1, to), hold = M.grow(held), low = Math.log(0.4), high = Math.log(400), y = (money) => FLOOR + 0.2 + (9.5 * (Math.log(Math.max(money, 0.4)) - low)) / (high - low), dollars = (money) => `$${money < 10 ? money.toFixed(2) : count(money)}`;
    const ridges = [[GOLD, 1.6], [BLUE, -1.4]].map(([color, z]) => { const ridge = new Ridge(POINTS, { color, depth: 1.8 }); t.group.add(ridge.mesh); return (money) => { for (let i = 0; i < POINTS; i += 1) { const p = i / (POINTS - 1); ridge.set(i, across(p), y(day(p, money)), z); } ridge.done(); }; }), mark = pin(t);
    ridges[1](hold); under(t, 0.04, dates[from].slice(0, 4)); under(t, 0.95, dates[to].slice(0, 4));
    return (quick, slow) => {
      const run = M.robot(bitcoin, quick, slow, from, to), money = M.grow(run.returns), trades = run.sides.filter((side, i) => side !== (i ? run.sides[i - 1] : 0)).length;
      ridges[0](money); mark(across(0.92), y(day(0.92, money)), 1.6, `$1 became ${dollars(money.at(-1))}`);
      return [
        [`S = [#μ{${percent(M.mean(run.returns), 2)}}/#σ{${size(M.sd(run.returns), 2)}}] × ${Math.sqrt(365).toFixed(1)} = #S{${signed(M.sharpe(run.returns))}}`, "The average day, divided by its wobble. The root turns a day into a year."],
        ["", `Just holding scores ${signed(M.sharpe(held))} and makes ${dollars(hold.at(-1))}.`],
        ["", `The robot traded ${count(trades)} times. Its deepest fall was ${size(M.worstDrop(money), 0)}, holding fell ${size(M.worstDrop(hold), 0)}.`],
      ];
    };
  },
  works: ["Courage does not change it.", "Bet double, and both the profit and the wobble double. The score stays the same. So it grades the idea, not how brave you are.", [10, 50]],
  fails: ["It calls good surprises danger too.", "A sudden jump up makes the wobble bigger, so the score goes down. It also looks perfect for people who sell insurance, year after year, until the one day they have to pay. And a score from old days is no promise.", null],
  ask: ["Robot A earns 10% a year with a wobble of 10%. Robot B earns 30% with a wobble of 60%. Who scores better?", ["A", "B", "Both the same"], 0, "10 divided by 10 is 1. 30 divided by 60 is only one half.", "Divide the profit by the wobble, for both of them: 10 divided by 10, and 30 divided by 60. Which result is bigger?"],
  read: "W. Sharpe, The Sharpe Ratio, 1994.",
});

const overfittingLab = lab({
  id: "overfitting",
  say: "These robots know nothing. I rolled dice for each one. Look how clever the tallest seems.",
  plain: "S is the score of one robot. B is the score that the luckiest of N useless robots reaches by pure luck. More robots push B up, because one of them always gets lucky. More years push it down, because luck does not last.",
  rule: ["S = [\"average\" r/σ] × √{365}", "B = [1/√{T}] × x_N"],
  symbols: { S: "Sharpe ratio of one robot", B: "best score by pure luck", T: "years of testing", N: "robots tried", x: "how far out the luckiest of N lands" },
  knobs: [{ label: "Robots", min: 1, max: 400, step: 1, value: 221, show: count }, { label: "Years", min: 1, max: 20, step: 0.1, value: 5.7, show: (value) => value.toFixed(1) }],
  build(t) {
    const towers = new Towers(400, 0.72), roll = M.dice(5), luck = Array.from({ length: 400 }, () => M.normal(roll)), mark = pin(t);
    for (let i = 0; i < 400; i += 1) towers.put(i, 2.7 + ((i % 20) - 9.5) * 0.9, (Math.floor(i / 20) - 9.5) * 0.5);
    t.group.add(towers.mesh);
    t.camera({ at: [2.7, 0.6, 0], w: 22, h: 17, yaw: 0.4, pitch: 0.42, tall: { at: [2.7, 1.8, 0], w: 24, h: 18.5, yaw: 0.32, pitch: 0.36 } }, 1.6);
    return (robots, years) => {
      const wobble = 1 / Math.sqrt(years), far = M.luckiest(robots), scores = luck.map((value) => value * wobble), best = scores.slice(0, robots).indexOf(Math.max(...scores.slice(0, robots)));
      scores.forEach((score, i) => { towers.raise(i, i < robots ? clamp((score + 1.1) * 2.6, 0.12, 9.5) : 0); towers.paint(i, i === best ? GOLD : mix.copy(DOWN).lerp(UP, clamp((score + 0.6) / 1.6, 0, 1)).multiplyScalar(0.8)); });
      const top = towers.top(best); mark(top.x, top.y, top.z, `luckiest: ${signed(scores[best])}, skill: 0`);
      return [
        [`[1/√{#T{${years.toFixed(1)}}}] = ${wobble.toFixed(2)}`, "How far pure luck usually pushes a Sharpe ratio."],
        [`B = ${wobble.toFixed(2)} × ${far.toFixed(1)} = #B{${(wobble * far).toFixed(2)}}`, `What the luckiest of ${count(robots)} useless robots scores on average.`],
      ];
    };
  },
  works: ["Luck does not repeat.", "Every extra year shrinks luck. And if you lock some years away and test on them only once, a lucky robot falls back to zero there, while real skill stays.", [221, 20]],
  fails: ["Every look costs you.", "Look at the locked years ten times and keep the best, and they are not locked any more. And sometimes the world really changes. Then even an honest test is old news.", [400, 2]],
  ask: () => ["You test 221 robots over 5.7 years. All of them are useless. What does the best one score?", ["About 0", `About ${(M.luckiest(221) / Math.sqrt(5.7)).toFixed(1)}`, "Below 0"], 1, "The luckiest of many always looks clever. So always ask: how many did you try?", "All of them are useless, but you only look at the best of 221. Is the tallest of 221 people as tall as the average person?"],
  read: "D. Bailey, J. Borwein, M. López de Prado, Q. Zhu, Pseudo-Mathematics and Financial Charlatanism, 2014. A. Lo, The Statistics of Sharpe Ratios, 2002.",
});

/* ---------- developer ---------- */
const dollars = (power) => (power < 6 ? `$${10 ** power < 10 ? (10 ** power).toFixed(2) : count(10 ** power)}` : `$10^{${Math.round(power)}}`);
const cheating = (data) => (share) => M.peek(data.returns, share, M.dice(4));
const dataLab = lab({
  id: "data",
  say: "This robot buys after a good day. But on some days it cheats and looks at the answer first.",
  plain: "s is 1 on days when the robot owns Bitcoin, and 0 on the others. The honest robot decides with the return of yesterday. The cheating one decides with the return of today, and in the morning nobody can know that yet.",
  rule: ["\"honest:\" s_t = 1 \"if\" r_{t − 1} > 0", "\"cheating:\" s_t = 1 \"if\" r_t > 0"],
  symbols: { s: "own Bitcoin that day: 1 is yes, 0 is no", r: "return of that day" },
  knobs: [{ label: "Days it cheats", min: 0, max: 1, step: 0.01, value: 0, show: (value) => size(value, 0) }],
  build(t) {
    const powers = cheating(t.data), y = (power) => FLOOR + 0.3 + power * 0.52, mark = pin(t);
    range(t, 51)((p) => y(powers(p)), (p) => mix.copy(UP).lerp(DOWN, clamp(p * 4, 0, 1)));
    under(t, 0.05, "honest"); under(t, 0.93, "cheats every day");
    return (share) => {
      const power = powers(share);
      mark(across(share), y(power), 0, `$1 → ${power < 6 ? dollars(power) : `a 1 with ${Math.round(power)} zeros`}`);
      return [
        ["\"money\" = (1 + s_1 r_1)(1 + s_2 r_2)(1 + s_3 r_3) …", `One bracket for each of ${count(t.data.returns.length - 1)} days, minus the fees.`],
        [`\"$1 became\" ${dollars(power)}`, share === 0 ? "Honest and not very impressive. That is what real backtests look like." : "Each step up the hill is ten times more money, and all of it is fake."],
      ];
    };
  },
  works: ["One day back. Always.", "At the close you know today’s return, so you may trade on it from tomorrow. Moving every signal one day back keeps the future out of your test.", [0]],
  fails: ["Leaks are quiet.", ({ data }) => { const powers = cheating(data); return `Cheating on 1 day in 20 already turns ${dollars(powers(0))} into ${dollars(powers(0.05))}. Real leaks are just as quiet: prices that were corrected later, or a list of coins that leaves out the dead ones.`; }, [0.05]],
  ask: ({ data }) => ["Your backtest wins on 95% of all days. What do you do first?", ["Order a yacht", "Look for a leak", "Bet everything"], 1, `Bitcoin rises on ${size(data.returns.filter((r) => r > 0).length / data.returns.length, 0)} of all days. A robot that guesses up or down and wins on 95% has seen the answers.`, "Bitcoin rises on only about half of all days. So how could a robot be right on 95 days out of 100?"],
  read: "M. López de Prado, Advances in Financial Machine Learning, 2018.",
});

const modelLab = lab({
  id: "brain",
  say: "The white one is a single neck neuron on the worst Bitcoin day in our data. Let’s redo its sum, step by step.",
  plain: "First the neuron adds up what its partners send: how loud each one is, times how strong the connection is. If the sum is below zero, it stays silent. Then it keeps 65% of its old rate and takes 35% of the new one.",
  rule: ["s = 4 × Σ w × r_{partner} + b", "r_{new} = 0.65 × r_{old} + 0.35 × tanh(max(0, s))"],
  symbols: { s: "everything it hears", w: "strength of one connection", b: "its own base level", r: "rate: how hard a neuron fires" },
  knobs: [{ label: "Step", min: 1, max: 8, step: 1, value: 8, show: (step) => `${step} of 8` }],
  async build(t) {
    const { brain, data: { run: { days } } } = t, index = days.date.indexOf("2020-03-12"), features = days.features[index], winner = days.votes[index].indexOf(Math.max(...days.votes[index])), pool = ["gng", "ips", "sps"][winner];
    const seat = new THREE.Group(); seat.position.set(2.7, 0.4, 0); seat.scale.setScalar(1.75);
    seat.add(bubble([5.7, 4, 3.5], "#8f86ff")); t.group.add(seat); t.hologram(seat);
    const { body } = await t.get(`/api/firing?day=${index}`, "arrayBuffer"), rates = new Uint8Array(body, 7 * brain.count), ask = (id, step) => t.get(`/api/neuron/${id}?change=${features[0]}&trend=${features[1]}&wild=${features[2]}&step=${step}`);
    // The voter that fires hardest and hears enough partners to be interesting.
    const voters = brain.meta.neurons.pool.flatMap((mine, id) => (mine === pool ? [id] : [])).sort((a, b) => rates[b] - rates[a]).slice(0, 24), sums = await Promise.all(voters.map((id) => ask(id, 8))), star = voters[sums.reduce((top, { body: sum }, i) => (sum.after * Math.min(12, sum.senders) > sums[top].body.after * Math.min(12, sums[top].body.senders) ? i : top), 0)];
    const steps = (await Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map((step) => ask(star, step)))).map((answer) => answer.body);
    t.think(body, 1.6, { date: days.date[index], features });
    brain.focus(star, steps[7].loudest.map(({ id, weight }) => [id, weight]));
    t.camera({ at: [2.7, 0.6, 0], w: 24, h: 18, yaw: 0.1, pitch: 0.1, tall: { at: [2.7, 2, 0], w: 23, h: 19, yaw: 0.06, pitch: 0.08 } }, 1.6);
    return (step) => {
      const sum = steps[step - 1], heard = sum.loudest.slice(0, 3), rest = sum.heard - heard.reduce((total, { push }) => total + push, 0), all = sum.heard + sum.bias + sum.input, names = heard.map(({ id }) => brain.describe(id).title);
      t.freeze(step);
      return [
        ...heard.map(({ weight, rate, push, synapses }, i) => [`4 × #w{${signed(weight)}} × #r{${rate.toFixed(2)}} = ${signed(push)}`, `From ${names[i]}, over ${count(synapses)} real synapses.`]),
        [`s = ${signed(heard[0]?.push ?? 0)} ${heard.slice(1).map(({ push }) => plus(push)).join(" ")} ${plus(rest)} ${sum.bias < 0 ? "−" : "+"} #b{${tiny(sum.bias)}} = #s{${signed(all)}}`, `All ${sum.senders} partners together, and its own base level.`],
        [`r_{new} = 0.65 × #r{${sum.before.toFixed(2)}} + 0.35 × ${all > 0 ? `tanh(#s{${signed(all)}})` : "0"} = #r{${sum.after.toFixed(2)}}`, all > 0 ? "tanh keeps every rate below 1, however loud the partners are." : "Below zero a neuron stays silent, and its old rate fades."],
      ];
    };
  },
  works: ["Simple parts, clever crowd.", ({ brain }) => `In our model a neuron only adds and squashes. ${count(brain.count)} of them together turn three numbers into a choice. Scientists used the same wiring map to compute which neurons react to sugar, and experiments with real flies confirmed it.`, [4]],
  fails: ["It was built to find fruit.", ({ data: { run } }) => `This wiring never grew for Bitcoin, and three numbers bring no news. With ${count(run.connections)} adjustable connections but only ${count(run.days.split.filter((split) => split === "school").length)} school days, it can also learn the past by heart.`, [8]],
  ask: ["A silent neuron hears +0.5 and −0.7. How much does it fire now?", ["−0.2", "Not at all", "1.2"], 1, "The sum is −0.2, and nobody can fire less than never.", "Add the two numbers it hears. Is the sum above zero? A neuron can be loud or silent, but not less than silent."],
  read: "P. Shiu and others, A Drosophila Computational Brain Model, Nature 2024. J. Lappalainen and others, Connectome-Constrained Networks, Nature 2024.",
});

const trainingLab = lab({
  id: "training",
  say: "The hill is the school score for one single number: how much to bet. The balls climb it, 12 steps.",
  plain: "S is the school score for one number w, the bet. The second rule is one step of learning: look which way is uphill, and move w a little in that direction. η (you say: eta) is the size of the step.",
  rule: ["S(w) = 365 × (w μ − w^2 σ^2)", "w_{new} = w + η × [ΔS/Δw]"],
  symbols: { w: "the number it learns", η: "size of a step", μ: "average school day", σ: "typical wobble" },
  knobs: [{ label: "Step size", min: 0.05, max: 2.2, step: 0.05, value: 0.3, show: (value) => value.toFixed(2) }],
  build(t) {
    const { returns, dates } = t.data, school = returns.slice(0, dates.indexOf("2021-01-01") - 1), middle = M.mean(school), wobble = M.sd(school), LOW = -0.4, HIGH = 2.2, STEPS = 12;
    const score = (w) => 365 * (w * middle - w * w * wobble * wobble), slope = (w) => 365 * (middle - 2 * w * wobble * wobble), y = (w) => 1.4 + score(w) * 9.5, x = (w) => across((w - LOW) / (HIGH - LOW));
    range(t, 80)((p) => y(LOW + p * (HIGH - LOW)), (p) => mix.copy(DOWN).lerp(UP, clamp(0.35 + score(LOW + p * (HIGH - LOW)) * 1.6, 0, 1)));
    const balls = Array.from({ length: STEPS + 1 }, (_, i) => mesh(ball, toy(PAINT.banana, { roughness: 0.25 }), [0, 0, 0], new Array(3).fill(0.28 + (i / STEPS) * 0.3))), mark = pin(t);
    t.group.add(...balls); under(t, (0 - LOW) / (HIGH - LOW), "bet nothing"); under(t, (1 - LOW) / (HIGH - LOW), "bet all"); under(t, (2 - LOW) / (HIGH - LOW), "bet double");
    return (step) => {
      const path = [0];
      for (let i = 0; i < STEPS; i += 1) path.push(clamp(path[i] + step * slope(path[i]), -99, 99));
      const end = path.at(-1), lost = end < LOW || end > HIGH;
      balls.forEach((item, i) => { item.visible = path[i] >= LOW && path[i] <= HIGH; item.position.set(x(path[i]), y(path[i]) + item.scale.x * 0.8, 0); });
      mark(x(clamp(end, LOW, HIGH)), lost ? 4 : y(end), 0, lost ? "gone!" : `after ${STEPS} steps: ${signed(end)}`);
      return [
        [`[ΔS/Δw] = 365 × (#μ{${size(middle, 2)}} − 2 × #w{0} × #σ{${size(wobble)}}^2) = ${slope(0).toFixed(2)}`, "The slope at the start. It points up the hill."],
        [`w_{new} = #w{0} + #η{${step.toFixed(2)}} × ${slope(0).toFixed(2)} = #w{${path[1].toFixed(2)}}`, "The first step. Then it feels the new slope and steps again."],
        ["", lost ? "It jumps over the top, a bit farther every time." : `After ${STEPS} steps it is at ${signed(end)}. The top is at ${(middle / (2 * wobble * wobble)).toFixed(2)}.`],
      ];
    };
  },
  works: ["Feel the slope, take a step.", ({ data: { run, lessons } }) => `You do not need to see the top. The slope under your feet tells you which way is up. Our fly does this for ${count(run.connections)} connections at once, ${count(lessons.lessons.at(-1).iteration)} rounds long, with a smarter step called Adam.`, [0.6]],
  fails: ["Too big, and you fly off.", "A big step jumps over the top. And the hill is made of old days only. Climb it for too long, and the fly learns their noise by heart.", [2]],
  ask: ["The school score still rises, but the practice score falls. What now?", ["Train longer", "Go back to the earlier brain", "Train on the practice years too"], 1, "It has probably started to memorise. And practice years are only honest while nobody trains on them.", "The practice score comes from days the fly has never trained on. If that one falls, is the fly still learning something useful?"],
  read: "A. Cauchy, Méthode générale pour la résolution des systèmes d’équations simultanées, 1847. D. Kingma, J. Ba, Adam, 2014.",
});

const short = (value) => (value >= 1e6 ? `$${(value / 1e6).toFixed(value < 1e7 ? 1 : 0)}M` : value >= 1000 ? `$${count(value / 1000)}K` : `$${count(value)}`);
let book = null;
const extra = (spend) => { const { coins } = M.eatBook(book.asks, spend); return { coins, price: spend / coins, slip: spend / coins / book.price - 1, cost: spend - coins * book.price }; };
const ordersLab = lab({
  id: "orders",
  say: "The hill shows how much too much you pay, for orders of every size. It comes from the real order book.",
  plain: "P is what one coin cost you on average: all your dollars divided by all your coins. Slippage says how much that is above the middle price, in percent. It is the price of being in a hurry.",
  rule: ["P = [D/C]", "\"slippage\" = [P/M] − 1"],
  symbols: { P: "average price you paid", D: "dollars you spent", C: "coins you got", M: "middle price before you came" },
  knobs: () => [{ label: "Buy for", min: 3, max: 7, step: 0.05, value: 6, show: (power) => short(10 ** power) }],
  async build(t) {
    ({ body: book } = await t.get("/api/book"));
    const most = extra(1e7).slip, y = (slip) => FLOOR + 0.2 + (slip / most) * 10.5, mark = pin(t);
    range(t, 60)((p) => y(extra(10 ** (3 + p * 4)).slip), (p) => mix.copy(UP).lerp(DOWN, p));
    under(t, 0.04, "$1K"); under(t, 0.5, "$100K"); under(t, 0.95, "$10M");
    return (power) => {
      const spend = 10 ** power, { coins, price, slip, cost } = extra(spend);
      mark(across((power - 3) / 4), y(slip), 0, size(slip, 2));
      return [
        [`P = [#D{${t.money(spend)}}/#C{${coins < 10 ? coins.toFixed(3) : coins.toFixed(1)}}] = #P{${t.money(price)}}`, "Cheap sellers first, then the expensive ones."],
        [`[#P{${t.money(price)}}/#M{${t.money(book.price)}}] − 1 = ${size(slip, 3)}`, spend > book.asks.dollars[0] ? `You paid ${t.money(cost)} too much.` : `You paid at most ${t.money(Math.ceil(cost))} too much. The book is saved in steps of ${size(book.bucket, 2)}, so tiny orders are rounded up.`],
      ];
    };
  },
  works: ["Small bites stay cheap.", "After a bite, new sellers come back to the good prices. Many small bites buy from them again and again, so you pay the low price many times.", [5]],
  fails: ["But the clock is a danger too.", ({ data: { returns } }) => `While you wait, the price moves: ${size(M.mean(returns.slice(-365).map(Math.abs)))} on an average day. That is more than the ${size(extra(1e7).slip)} you want to save. So quants look for the best speed, not the slowest.`, [7]],
  ask: () => { const times = extra(1e7).cost / extra(5e6).cost; return ["You double the order from $5M to $10M. How much more do you overpay, in dollars?", ["The same", "2 times as much", `${times.toFixed(1)} times as much`], 2, "You buy about twice as many coins, and the last ones are the most expensive.", "Two things happen at once. You buy about twice as many coins. And the last ones come from towers that are more expensive. So is it exactly double?"]; },
  read: "R. Almgren, N. Chriss, Optimal Execution of Portfolio Transactions, 2001.",
});

/* ---------- trader ---------- */
const kelly = ({ returns }) => { let best = 0; for (let f = 0; f < 2.6; f += 0.01) if (M.growth(returns, f) > M.growth(returns, best)) best = f; return best; };
const sizeLab = lab({
  id: "size",
  say: "The height is how fast your money grows, for every bet size, on all real days. Mind the cliff.",
  plain: "f μ is what your bet earns on an average day. The part after the minus is what the wobble costs you, and it grows with the square of the bet. So a bigger bet helps at first, and then it hurts.",
  rule: ["G = f μ − [f^2 σ^2/2]", "f_{best} = [μ/σ^2]"],
  symbols: { f: "your bet size", μ: "average day", σ: "typical wobble", G: "growth per day" },
  knobs: [{ label: "Bet size", min: 0, max: 3.5, step: 0.05, value: 0.5, show: (value) => `${value.toFixed(2)}×` }],
  build(t) {
    const { returns, dates } = t.data, middle = M.mean(returns), wobble = M.sd(returns), worst = returns.indexOf(Math.min(...returns)), ruin = -1 / returns[worst], TOP = 3.5, y = (g) => (g === -Infinity ? FLOOR : -1.6 + g * 4600), mark = pin(t);
    range(t, 141)((p) => y(M.growth(returns, p * TOP)), (p) => { const g = M.growth(returns, p * TOP); return g === -Infinity ? DOWN : mix.copy(GOLD).lerp(g > 0 ? UP : DOWN, clamp(Math.abs(g) * 1100, 0, 1)); });
    under(t, 0.03, "no bet"); under(t, 1 / TOP, "1×"); under(t, 2 / TOP, "2×"); under(t, 3 / TOP, "3×");
    t.tag("wiped out", [across((ruin + 0.42) / TOP), FLOOR + 0.9, 2.4], { className: "bad" });
    return (f) => {
      const real = M.growth(returns, f), rule = f * middle - (f * wobble) ** 2 / 2;
      mark(across(f / TOP), y(real), 0, real === -Infinity ? "$0" : `$1 → ${dollars((real * returns.length) / Math.LN10)}`);
      return [
        [`G = #f{${f.toFixed(2)}} × #μ{${size(middle, 3)}} − [#f{${f.toFixed(2)}}^2 × #σ{${size(wobble, 2)}}^2/2] = #G{${signed(rule * 100, 3)}%}`, real === -Infinity ? `On the real days: wiped out on ${t.longDate(dates[worst + 1])}. The rule does not see the cliff.` : `On the real days it was ${signed(real * 100, 3)}% per day.`],
        [`f_{best} = [#μ{${size(middle, 3)}}/#σ{${size(wobble, 2)}}^2] = #f{${(middle / wobble ** 2).toFixed(2)}}`, "The top of the hill, if the future looks like the past."],
      ];
    };
  },
  works: ["Money multiplies.", "Lose 50%, and you need +100% to get back. So wobble costs growth. When you double the bet, the gain doubles, but the cost of the wobble grows 4 times.", ({ data }) => [Math.round(kelly(data) * 20) / 20]],
  fails: ["Nobody knows the true average.", ({ data }) => { const { returns } = data, middle = M.mean(returns), wobble = M.sd(returns), doubt = (2 * wobble) / Math.sqrt(returns.length), best = kelly(data); return `Even ${(returns.length / M.YEAR).toFixed(0)} years of days only say: μ is somewhere between ${size(middle - doubt, 2)} and ${size(middle + doubt, 2)}. So the best size lies anywhere from ${((middle - doubt) / wobble ** 2).toFixed(1)} to ${((middle + doubt) / wobble ** 2).toFixed(1)}. Too small is only slow, too big is deadly. Half of the best size keeps ${size(M.growth(returns, best / 2) / M.growth(returns, best), 0)} of the growth.`; }, [3]],
  ask: ["You lost 50%. How much must you win to be back where you were?", ["+50%", "+100%", "+150%"], 1, "$100 falls to $50. From $50 back to $100 is a doubling.", "$100 falls to $50. How many dollars do you need to be back? And how much is that of the $50 you have now?"],
  read: "J. L. Kelly, A New Interpretation of Information Rate, 1956.",
});

const pairs = ({ ether, bitcoin }) => { const both = ether.flatMap((price, i) => (price === null ? [] : [i])); return [M.returnsOf(both.map((i) => ether[i])), M.returnsOf(both.map((i) => bitcoin[i]))]; };
const hedgeLab = lab({
  id: "hedge",
  say: "You own $1 of Ether. Now sell some Bitcoin short against it. The lower the valley, the calmer you sleep.",
  plain: "E and B say how much each coin wobbles alone. The part after the minus is what cancels when you own one and short the other. The more they move together (ρ, you say: rho), the more disappears. V is the wobble that is left.",
  rule: ["V^2 = E^2 + h^2 B^2 − 2 h ρ E B", "h_{best} = ρ × [E/B]"],
  symbols: { h: "dollars of Bitcoin sold short", E: "wobble of Ether", B: "wobble of Bitcoin", ρ: "how much they move together", V: "wobble that is left" },
  knobs: [{ label: "Short Bitcoin", min: 0, max: 2, step: 0.05, value: 0, show: (value) => `$${value.toFixed(2)}` }],
  build(t) {
    const [a, b] = pairs(t.data), E = M.sd(a), B = M.sd(b), link = M.correlation(a, b), left = (h) => Math.sqrt(E * E + h * h * B * B - 2 * h * link * E * B), y = (value) => FLOOR + 0.2 + value * 205, mark = pin(t);
    range(t, 61)((p) => y(left(p * 2)), (p) => mix.copy(UP).lerp(DOWN, clamp((left(p * 2) - left(link * E / B)) * 62, 0, 1)));
    under(t, 0.05, "no hedge"); under(t, 0.5, "$1"); under(t, 0.95, "$2");
    return (h) => {
      mark(across(h / 2), y(left(h)), 0, `${size(left(h))} a day`);
      const part = (value) => `${(value * 100).toFixed(3)}%`;
      return [
        [`V = √{#E{${size(E)}}^2 + #h{${h.toFixed(2)}}^2 × #B{${size(B)}}^2 − ${part(2 * h * link * E * B)}} = #V{${size(left(h), 2)}}`, "The last part is what the hedge cancels."],
        [`h_{best} = #ρ{${link.toFixed(2)}} × [#E{${size(E, 2)}}/#B{${size(B, 2)}}] = #h{${((link * E) / B).toFixed(2)}}`, "The bottom of the valley."],
      ];
    };
  },
  works: ["The shared fear cancels.", ({ data }) => { const [a, b] = pairs(data), link = M.correlation(a, b); return `Both coins react to the same news. Own one, short the other, and the shared part disappears. The daily wobble falls from ${size(M.sd(a))} to ${size(M.sd(a) * Math.sqrt(1 - link * link))}.`; }, ({ data }) => { const [a, b] = pairs(data); return [Math.round(((M.correlation(a, b) * M.sd(a)) / M.sd(b)) * 20) / 20]; }],
  fails: ["Moving together is not staying together.", ({ data }) => { const both = data.ether.flatMap((price, i) => (price === null ? [] : [i])), e = both.map((i) => data.ether[i]), b = both.map((i) => data.bitcoin[i]), worst = M.snapBacks(e, b, M.stretch(e, b, 60), 2, 40).reduce((low, trade) => (trade.profit < low.profit ? trade : low)); return `They agree on most single days, but small differences add up. In ${data.dates[both[worst.day]].slice(0, 4)} they drifted ${size(worst.profit, 0)} apart in ${worst.end - worst.day} days. And a short has no floor: a price can double, and double again.`; }, [2]],
  ask: ["You own $1,000 of Ether and fear a crash of the whole market. What cancels that fear?", ["Buy Bitcoin too", "Short Bitcoin", "Buy more Ether"], 1, "If everything falls, the short wins about what your Ether loses.", "You need a second bet that wins in a crash. Which of these three makes money when prices fall?"],
  read: "L. Ederington, The Hedging Performance of the New Futures Markets, 1979. E. Gatev, W. Goetzmann, K. Rouwenhorst, Pairs Trading, 2006.",
});

const riskLab = lab({
  id: "risk",
  say: "I shuffled the real days into 1,500 futures and sorted them by result. Red is what your limit misses.",
  plain: "Take the wobble of one day and multiply it by the root of the number of days: that is the wobble of the whole time. z says how careful you are: 1.64 for 95%, 2.33 for 99%. The result is a loss you should pass only rarely.",
  rule: ["\"VaR\" = z × σ × √{T} − T × μ"],
  symbols: { z: "how sure you want to be", σ: "typical wobble", T: "days", μ: "average day" },
  knobs: [{ label: "Days", min: 1, max: 90, step: 1, value: 30 }, { label: "How sure", min: 0.9, max: 0.99, step: 0.01, value: 0.95, show: (value) => size(value, 0) }],
  build(t) {
    const { returns } = t.data, FUTURES = 1500, BARS = 44, LOW = -0.75, HIGH = 1.45, middle = M.mean(returns), wobble = M.sd(returns), towers = new Towers(BARS, ((RIGHT - LEFT) / BARS) * 0.88, 3.4), mark = pin(t, "bad"), where = (change) => clamp((change - LOW) / (HIGH - LOW), 0, 0.999);
    for (let i = 0; i < BARS; i += 1) towers.put(i, across((i + 0.5) / BARS), 0);
    t.group.add(towers.mesh); under(t, where(-0.5), "−50%"); under(t, where(0), "0%"); under(t, where(1), "+100%");
    return (days, sure) => {
      const paths = M.futures(returns, FUTURES, days, M.dice(5)), ends = Array.from({ length: FUTURES }, (_, path) => paths[path * (days + 1) + days] - 1), limit = M.quantile(ends, 1 - sure), piles = new Array(BARS).fill(0), z = M.bellSpot(sure);
      ends.forEach((end) => { piles[Math.floor(where(end) * BARS)] += 1; });
      const most = Math.max(...piles);
      piles.forEach((pile, i) => { towers.raise(i, (pile / most) * 8.6); towers.paint(i, LOW + ((i + 0.5) / BARS) * (HIGH - LOW) < limit ? DOWN : UP); });
      mark(across(where(limit)), FLOOR + 1.6, 2.2, `${percent(limit)} or worse: ${count((1 - sure) * 100)} in 100`);
      return [
        [`"VaR" = #z{${z.toFixed(2)}} × #σ{${size(wobble, 2)}} × √{#T{${days}}} − #T{${days}} × #μ{${size(middle, 2)}} = ${size(z * wobble * Math.sqrt(days) - days * middle)}`, `The rule. The shuffled days say ${size(limit)}.`],
        ["", `And if it does break the limit, the average loss is ${size(M.mean(ends.filter((end) => end <= limit)))}.`],
      ];
    };
  },
  works: ["Wobble grows slower than time.", ({ data: { returns, bitcoin } }) => `Good and bad days cancel a part of each other. So 30 days should wobble √30 = 5.5 times as much as one day, not 30 times. That holds if no day copies another. On our real days it was ${(M.sd(bitcoin.slice(30).map((price, i) => Math.log(price / bitcoin[i]))) / M.sd(returns.map(Math.log1p))).toFixed(1)} times: close, not perfect.`, [30, 0.95]],
  fails: ["It counts how often, not how bad.", ({ data: { returns, bitcoin } }) => { const paths = M.futures(returns, 1500, 30, M.dice(5)), limit = M.quantile(Array.from({ length: 1500 }, (_, path) => paths[path * 31 + 30] - 1), 0.05), real = bitcoin.slice(30).map((price, i) => price / bitcoin[i] - 1); return `In real history ${size(real.filter((change) => change < limit).length / real.length)} of all 30-day stretches broke the 95% limit, so the odds were about right. But the worst one lost ${size(Math.min(...real), 0)}. The rule never warned how deep the hole is.`; }, [30, 0.99]],
  ask: ["One day wobbles 3%. How much do 4 days wobble?", ["12%", "6%", "3%"], 1, "√4 = 2, so 2 × 3% = 6%.", "Good and bad days cancel a part of each other, so wobble only grows with the square root of the days. What is the square root of 4?"],
  read: "J.P. Morgan, RiskMetrics Technical Document, 1996.",
});

const AGES = [1, 10, 25, 45, 70, 95, 120], last = ({ bitcoin, returns }) => ({ K: bitcoin.at(-1), wobble: M.sd(returns.slice(-365)) });
const optionsLab = lab({
  id: "options",
  say: "Each ridge is the price of crash insurance. In front one day is left, at the back 120 days.",
  plain: "The insurance costs what it pays in the bad futures, times how likely they are. N gives these chances, read from the bell curve. W says how far the price may wobble until the last day. More W, more bad futures.",
  rule: ["P = K N(−d_2) − S N(−d_1)", "d_1 = [ln([S/K])/W] + [W/2]", "d_2 = d_1 − W"],
  symbols: { S: "price of Bitcoin", K: "price you insure", W: "wobble until the end: σ√T", N: "chance under the bell curve", P: "price of the insurance" },
  knobs: ({ data, money }) => [{ label: "Bitcoin at", min: 0.6, max: 1.4, step: 0.01, value: 1, show: (value) => money(last(data).K * value) }, { label: "Days left", min: 1, max: 120, step: 1, value: 30 }],
  build(t) {
    const { K, wobble } = last(t.data), y = (value) => FLOOR + 0.15 + (value / K) * 19, z = (days) => { const k = Math.max(1, AGES.findIndex((age) => age >= days)); return 4.4 - (8.8 * (k - 1 + (days - AGES[k - 1]) / (AGES[k] - AGES[k - 1]))) / (AGES.length - 1); }, mark = pin(t), POINTS = 60;
    AGES.forEach((days, k) => {
      const ridge = new Ridge(POINTS, { depth: 1.2, color: mix.copy(DOWN).lerp(BLUE, k / (AGES.length - 1)) });
      for (let i = 0; i < POINTS; i += 1) { const p = i / (POINTS - 1); ridge.set(i, across(p), y(M.blackScholesPut(K * (0.6 + 0.8 * p), K, wobble, days)), z(days)); }
      t.group.add(ridge.done().mesh);
    });
    t.camera({ at: [2.7, 0, 0], w: 24, h: 16, yaw: 0.3, pitch: 0.3, tall: { at: [2.7, 1.7, 0], w: 24, h: 18.5, yaw: 0.26, pitch: 0.28 } }, 1.6);
    t.tag("Bitcoin falls", [LEFT + 0.6, FLOOR - 0.2, 5.4], { className: "plain" }); t.tag("Bitcoin rises", [RIGHT - 1.4, FLOOR - 0.2, 5.4], { className: "plain" });
    return (level, days) => {
      const S = K * level, W = wobble * Math.sqrt(days), d1 = Math.log(level) / W + W / 2, d2 = d1 - W, price = M.blackScholesPut(S, K, wobble, days);
      mark(across((level - 0.6) / 0.8), y(price), z(days) + 0.6, t.money(price));
      return [
        [`W = ${size(wobble, 2)} × √{${days}} = #W{${W.toFixed(3)}}`, "One day’s wobble, stretched to the days that are left."],
        [`d_1 = [ln([#S{${t.money(S)}}/#K{${t.money(K)}}])/#W{${W.toFixed(3)}}] + [#W{${W.toFixed(3)}}/2] = ${signed(d1)}`, "How far the price is from the insured price, measured in wobbles."],
        [`P = #K{${t.money(K)}} × ${M.bell(-d2).toFixed(3)} − #S{${t.money(S)}} × ${M.bell(-d1).toFixed(3)} = #P{${t.money(price)}}`, "What you get, minus what you give, each with its chance."],
      ];
    };
  },
  works: ["Because you can copy it.", "Keep the right mix of cash and Bitcoin, change it a little every day, and you end up with the same payout. A copy and the original must cost the same, whatever Bitcoin does next. That is why the rule needs no trend.", [1, 30]],
  fails: ["Markets jump.", ({ data }) => `The copy needs smooth prices and steady wobble. On 12 March 2020 Bitcoin fell ${size(Math.min(...data.returns), 0)} in one day, too fast to keep up. Since the crash of 1987 traders charge more for crash insurance than this rule says.`, [0.63, 5]],
  ask: ({ data, money }) => { const { K, wobble } = last(data); return ["The market gets twice as wild. What happens to the price of insurance at today’s price?", ["Nothing", "It about doubles", "It gets cheaper"], 1, `Near today’s price it is almost 0.4 × price × wobble. Here ${money(M.blackScholesPut(K, K, wobble, 30))} becomes ${money(M.blackScholesPut(K, K, 2 * wobble, 30))}.`, "A market that is twice as wild has falls that are about twice as deep. And the insurance has to pay for all of them."]; },
  read: "F. Black, M. Scholes, The Pricing of Options and Corporate Liabilities, 1973.",
});

/* ---------- does the trained fly work? ---------- */
const average = (list, key) => M.mean(list.map((item) => item[key]));
const watchLab = lab({
  id: "result",
  say: "Here are the honest results of the final exam. Is that skill or luck? There is a rule for that.",
  plain: "S is my score for one year. t is the proof: my score times the root of the years I was tested. If the score is small, you need very many years before you can believe it.",
  rule: ["S = [\"average\" r/σ] × √{365}", "t = S × √{Y}"],
  symbols: { S: "Sharpe ratio of this fly", Y: "years of testing", t: "proof: 2 or more is good" },
  knobs: ({ data }) => { const { exam } = data.run.metrics.splits; return [{ label: "Years of exam", min: 1, max: 50, step: 0.1, value: Math.round((exam.decision_days / M.YEAR) * 10) / 10, show: (value) => value.toFixed(1) }]; },
  build(t) {
    const { report } = t.data.run, rows = [["Just holding", report.buy_hold.sharpe], ["This fly", report.trained.sharpe], ["Untrained fly", report.newborn.sharpe], ...(report.real.length ? [[`${report.real.length + 1} trained flies`, average([report.trained, ...report.real], "sharpe")]] : []), ...(report.scrambled.length ? [[`${report.scrambled.length} scrambled brains`, average(report.scrambled, "sharpe")]] : [])];
    const towers = new Towers(rows.length, 2.5, 2.5), step = (RIGHT - LEFT) / rows.length, S = report.trained.sharpe;
    rows.forEach(([name, sharpe], i) => { towers.put(i, LEFT + (i + 0.5) * step, 0); towers.raise(i, Math.max(0.1, sharpe * 9)); towers.paint(i, i === 1 ? GOLD : sharpe > 0.05 ? UP : DOWN); const top = towers.top(i); t.tag(signed(sharpe), [top.x, top.y + 0.9, 1.3], { className: "big" }); t.tag(name, [top.x, FLOOR - 0.2 - (i % 2) * 1.3, 4], { className: i === 1 ? "star" : "plain" }); });
    t.group.add(towers.mesh);
    return (years) => [
      [`t = #S{${signed(S)}} × √{#Y{${years.toFixed(1)}}} = #t{${signed(S * Math.sqrt(years))}}`, S * Math.sqrt(years) >= 2 ? "Above 2. Now luck is a weak excuse." : "Below 2. This could be pure luck."],
      S > 0.02 ? [`"years needed" = ([2/#S{${signed(S)}}])^2 = ${count((2 / S) ** 2)}`, "So long you would have to watch it, to be fairly sure."] : ["", "With a score this close to zero, no number of years would prove any skill."],
    ];
  },
  works: ["What works: the thinking is real.", ({ data: { lessons: { lessons, best, hold }, run } }) => `Every thought you see is computed from the real wiring. Training moved its school score from ${signed(lessons[0].school)} to ${signed(lessons[best].school)}. ${lessons[best].school > hold ? `That beats just holding, which gets ${signed(hold)}, but only on days it had seen before.` : `But just holding gets ${signed(hold)} there.`} And nobody used the exam years to choose it.`, null],
  fails: ["What does not: beating Bitcoin.", ({ data: { run: { report } }, money }) => {
    const { trained, buy_hold: hold, real, scrambled } = report, won = trained.final_value > hold.final_value;
    const both = [[trained, ...real], scrambled], [exam, practice] = ["sharpe", "practice_score"].map((key) => average(both[0], key) - average(both[1], key));
    const wiring = real.length && scrambled.length ? ` Does the real wiring help? In the exam it did ${exam > 0 ? "better" : "worse"} than scrambled wiring, in the practice years ${practice > 0 ? "better" : "worse"}. ${exam > 0 === practice > 0 ? "A hint, no proof." : "So nobody knows."}` : "";
    return `$10,000 became ${money(trained.final_value)}. Just holding made ${money(hold.final_value)}.${won ? " It won here, but one lucky stretch proves nothing." : ""}${wiring} Three numbers about old prices say almost nothing about tomorrow, and no brain can hear what is not there.`;
  }, null],
  ask: ["So, should you give this fly your money?", ["Yes, all of it", "No", "Maybe half"], 1, "It is honest fun, not a money machine. If a robot really printed money, nobody would show it to you for free.", "Read the numbers on this page again. Did I beat just holding? And is t above 2?"],
  read: "A. Lo, The Statistics of Sharpe Ratios, 2002. S. Dorkenwald and others, Neuronal Wiring Diagram of an Adult Brain, Nature 2024.",
});

export const LABS = Object.fromEntries([["price", priceLab], ["luck", luckLab], ["backtest", backtestLab], ["returns", returnsLab], ["candles", candlesLab], ["edge", edgeLab], ["signal", signalLab], ["overfitting", overfittingLab], ["data", dataLab], ["brain", modelLab], ["training", trainingLab], ["orders", ordersLab], ["size", sizeLab], ["hedge", hedgeLab], ["risk", riskLab], ["options", optionsLab], ["result", watchLab]]);
