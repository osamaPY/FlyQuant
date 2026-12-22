// The trained fly at work: its plan, one day told slowly, then all the years, then the honest question whether it worked.
// Every day comes from the server over /ws/demo, with the firing rates the model just computed for it.
import * as THREE from "/assets/vendor/three.js";
import * as M from "/assets/maths.js";
import { bubble } from "/assets/fly.js";
import { pile } from "/assets/props.js";
import { $, make } from "/assets/show.js";
import { bead, clamp, coin, mesh, PAINT, Ridge, Towers, toy } from "/assets/stage.js";
import { FLOOR, LEFT, RIGHT, STAGE_SHOT } from "/assets/story.js";

export const money = (value) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
export const longDate = (date) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const percent = (value, digits = 0) => { const text = Math.abs(value * 100).toFixed(digits); return `${Number(text) ? (value > 0 ? "+" : "−") : ""}${text}%`; };
export const moved = (change) => (Math.abs(change) < 0.0005 ? "stood still" : `${change > 0 ? "rose" : "fell"} ${Math.abs(change * 100).toFixed(Math.abs(change) < 0.0995 ? 1 : 0)}%`);
const count = (value) => value.toLocaleString("en-US"), even = (p) => p;

/* ---------- what the brain says ---------- */
export const VOTES = [["Buy", "gng", "#ffd23f"], ["Hold", "ips", "#7dffb0"], ["Sell", "sps", "#ff4668"]]; // name, group of neurons, colour
// How loud the three groups are at one step. At the end two groups that look equal get more digits.
export function loud(votes, step = 8) {
  const values = VOTES.map((_, i) => votes[(step - 1) * 3 + i] * 1000), winner = values.indexOf(Math.max(...values));
  let digits = 0;
  while (step === 8 && digits < 3 && values.some((value, i) => i !== winner && value.toFixed(digits) === values[winner].toFixed(digits))) digits += 1;
  return { values, winner, words: values.map((value) => value.toFixed(digits)) };
}
// One sentence for every step of a thought.
export function wave(brain, step) {
  const { eyes, middle, neck } = brain.parts, woken = (ids) => count(brain.woken(step, ids));
  if (step === 1) return `The news arrives in my eyes. ${woken(eyes)} neurons get louder than usual.`;
  return step < 5 ? `They wake up their neighbours${brain.woken(step, middle) ? `. ${woken(middle)} neurons in the middle join in` : ", one after the other"}.` : `The wave reaches my neck: ${woken(neck)} neurons there. Three groups of them vote.`;
}
const before = (days, index) => (index && days.split[index] === days.split[index - 1] ? days.position[index - 1] : "out"); // every term starts without any bet
// What the loudest group means for the money.
export function decision({ days, metrics }, index) {
  const vote = days.action[index], had = before(days, index);
  return `${VOTES[vote][0]} is the loudest group. ${[
    had === "long" ? "I own Bitcoin already, so I keep it." : "I buy Bitcoin.",
    `I change nothing${{ long: " and keep my Bitcoin", short: " and keep my bet on a fall", out: " and stay in cash" }[had]}.`,
    metrics.short ? (had === "short" ? "I keep my bet on a fall." : "I bet on a fall.") : had === "long" ? "I sell everything." : "But I own nothing, so there is nothing to sell.",
  ][vote]}`;
}

// The same three groups as bars in a panel. Call it with the votes of a thought and a step.
export function voteBars(place) {
  const rows = VOTES.map(([name]) => { const bar = make("i"), number = make("b"), row = make("div", { className: name.toLowerCase() }, make("span", { textContent: name }), make("span", { className: "bar" }, bar), number); return { row, bar, number }; });
  place.replaceChildren(make("h3", { textContent: "How loud is each group?" }), ...rows.map(({ row }) => row));
  return (votes, step) => {
    const now = loud(votes, step), most = Math.max(...votes, 0.001);
    rows.forEach(({ row, bar, number }, i) => { row.classList.toggle("won", step === 8 && i === now.winner); bar.style.width = `${(votes[(step - 1) * 3 + i] / most) * 100}%`; number.textContent = now.words[i]; });
  };
}

/* ---------- why it said so ---------- */
// The three numbers of a day as sliders, in words. 0 is a normal day.
const feel = (low, high) => (value) => (value <= -2 ? `very ${low}` : value <= -0.7 ? low : value < 0.7 ? "normal" : value < 2 ? high : `very ${high}`);
export const KNOBS = [{ label: "Today", show: feel("down", "up") }, { label: "Last 10 days", show: feel("down", "up") }, { label: "Wildness", show: feel("calm", "wild") }].map((knob) => ({ ...knob, min: -3, max: 3, step: 0.5, value: 0 }));
// Ask the same brain again, each time with one of the three numbers set back to normal. What changes is the reason.
export async function reasons(features) {
  const ask = async (values) => { const answer = await fetch(`/api/think?change=${values[0]}&trend=${values[1]}&wild=${values[2]}`); return loud(new Float32Array((await answer.arrayBuffer()).slice(-96))); };
  const [now, ...without] = await Promise.all([features, ...features.map((_, skip) => features.map((value, i) => (i === skip ? 0 : value)))].map(ask)), lead = ({ values }) => values[now.winner] - Math.max(...values.filter((_, i) => i !== now.winner));
  return { winner: now.winner, push: without.map((other) => lead(now) - lead(other)), instead: without.map(({ winner }) => winner) };
}
const list = (words, joint = "and") => (words.length > 1 ? `${words.slice(0, -1).join(", ")} ${joint} ${words.at(-1)}` : words[0]);
export function whyWords({ winner, instead }) {
  const tipped = [0, 1, 2].filter((i) => instead[i] !== winner), name = `“${VOTES[winner][0]}”`;
  if (!tipped.length) return `No single number decided this. If any one of them had been normal, I would still say ${name}.`;
  const names = list(tipped.map((i) => ["the move of that day", "the last 10 days", "the wildness"][i])), others = list([...new Set(tipped.map((i) => `“${VOTES[instead[i]][0]}”`))], "or");
  return `${names[0].toUpperCase()}${names.slice(1)} tipped it. ${tipped.length > 1 ? "If only one of them" : "If that"} had been normal, I would have said ${others}.`;
}
// One bar per number. To the right it pushed towards the decision, to the left it spoke against it.
function pushBars(place, { winner, push, instead }, info) {
  const most = Math.max(...push.map(Math.abs), 1), labels = [`That day: ${moved(info.change)}`, `10 days: ${moved(info.trend)}`, `Wildness: ${info.wild.toFixed(1)}× usual`];
  place.replaceChildren(make("h3", { textContent: `What pushed me to ${VOTES[winner][0]}?` }), ...push.map((value, i) => {
    const bar = make("i", { className: value < 0 ? "against" : "" }); bar.style.width = `${(Math.abs(value) / most) * 50}%`;
    return make("div", { className: "push" }, make("span", { textContent: labels[i] }), make("span", { className: "bar" }, bar), make("b", { textContent: instead[i] !== winner ? "tipped it" : Math.abs(value) < most * 0.08 ? "no matter" : value > 0 ? "for it" : "against it" }));
  }));
}

/* ---------- the account ---------- */
const BETS = { long: "Bitcoin rises", short: "Bitcoin falls", out: "none yet" };
// Stays on screen while the fly trades: what it began with, what it has, what it bets on, and what doing nothing would have made.
function wallet(t, { title = "My account", now, held, bet = "out" }) {
  const start = t.data.run.metrics.initial_cash, change = (value) => (Math.abs(value / start - 1) < 0.0005 ? "" : value / start >= 10 ? `${count(Math.round(value / start))}×` : percent(value / start - 1, 1));
  const row = (label, value, more = "", className = "") => make("div", { className }, make("dt", { textContent: label }), make("dd", {}, value, " ", make("small", { textContent: more })));
  $("wallet").replaceChildren(make("h2", { textContent: title }), row("Start", money(start)), row("Now", money(now), change(now), now < start ? "down" : now > start ? "up" : ""), row("My bet", BETS[bet], "", bet), row("Just holding", money(held), change(held)));
  $("wallet").hidden = false;
}

/* ---------- the plan ---------- */
let asked = null;
// What the brain says on 605 kinds of days: one map for every level of wildness, rows are "today", columns "the last 10 days".
const askPlan = () => (asked ??= fetch("/api/plan").then((answer) => (answer.ok ? answer.json() : Promise.reject(answer))).then(({ axis, wild, maps }) => {
  const days = maps.flatMap((map, w) => map.map((values, i) => { const winner = values.indexOf(Math.max(...values)); return { map: w, tile: i, features: [axis[Math.floor(i / axis.length)], axis[i % axis.length], wild[w]], values, winner, lead: values[winner] - Math.max(...values.filter((_, k) => k !== winner)) }; }));
  // The vote that wins most often on all days that pass a test.
  const usual = (test) => { const wins = [0, 0, 0]; days.forEach(({ features, winner }) => { if (test(...features)) wins[winner] += 1; }); return wins.indexOf(Math.max(...wins)); };
  return { axis, wild, days, up: usual((_, trend) => trend >= 1), down: usual((_, trend) => trend <= -1), falls: days.filter(({ winner }) => winner === 2).sort((a, b) => M.mean(a.features.map(Math.abs)) - M.mean(b.features.map(Math.abs))) };
}).catch(() => { asked = null; return null; }));
const DOES = ["I buy", "I change nothing", "I bet on a fall"];
const planWords = ({ up, down, falls }) => `When Bitcoin rose in the last 10 days, ${DOES[up]}. When it fell, ${DOES[down]}.${falls.length && down !== 2 ? ` And on ${falls.every(({ features }) => features[2] < 0) ? "calm days without much news" : "a few kinds of days"} I bet on a fall.` : ""}`;

// Three towers that grow with the votes. `show(step)` draws one step of the thought in the brain right now.
export function voteTowers(t, x, z, floor, high) {
  const bars = new Towers(3, 1.35, 1.35, floor), grey = new THREE.Color("#6f66b8"), hues = VOTES.map(([, , color]) => new THREE.Color(color));
  const tags = VOTES.map(([name], i) => { bars.put(i, x + i * 2.5, z); bars.raise(i, 0.05); bars.paint(i, grey); return t.tag(name, [x + i * 2.5, floor, z + 0.9], { className: "big" }); });
  t.group.add(bars.mesh);
  return {
    show(step) {
      const now = loud(t.brain.votes, step), most = Math.max(...loud(t.brain.votes).values, 1), over = step === 8;
      now.values.forEach((value, i) => { bars.raise(i, 0.05 + (value / most) * high); bars.paint(i, over && i !== now.winner ? grey : hues[i]); tags[i].at.y = bars.top(i).y + 0.7; tags[i].text(`${VOTES[i][0]} ${now.words[i]}`); tags[i].el.className = over && i === now.winner ? "big star" : "big"; });
    },
  };
}

/* ---------- the screen on the desk ---------- */
// The real candles of the last weeks. Lit from behind while the fly has a bet, with an arrow on every day it traded.
const SHOWN = 32;
export function drawMonitor(desk, data, cursor) {
  const { days } = data.run, { pen, texture, width, height } = desk.screen, start = data.dates.indexOf(days.execution_date[0]), from = Math.max(0, cursor - SHOWN + 1), shown = Array.from({ length: cursor - from + 1 }, (_, i) => from + i), step = (width - 60) / SHOWN;
  const day = (i) => start + i, low = Math.min(...shown.map((i) => data.low[day(i)])), high = Math.max(...shown.map((i) => data.high[day(i)])), y = (price) => height - 74 - ((price - low) / (high - low)) * (height - 270);
  pen.fillStyle = PAINT.ink; pen.fillRect(0, 0, width, height);
  shown.forEach((i, k) => {
    const x = 30 + (k + 0.5) * step, [open, top, bottom, close] = [data.open, data.high, data.low, data.bitcoin].map((list) => y(list[day(i)])), side = days.position[i], had = i ? days.position[i - 1] : "out";
    if (side !== "out") { pen.fillStyle = side === "long" ? "#33317a" : "#4d1650"; pen.fillRect(x - step / 2, 150, step + 1, height - 150); }
    pen.fillStyle = close <= open ? PAINT.lime : PAINT.strawberry; // higher on the screen is a higher price
    pen.fillRect(x - 2, top, 4, bottom - top); pen.fillRect(x - step * 0.34, Math.min(open, close), step * 0.68, Math.max(4, Math.abs(open - close)));
    if (side === had) return;
    const buys = side === "long" || (side === "out" && had === "short"), tip = buys ? bottom + 10 : top - 10, away = buys ? 1 : -1;
    pen.fillStyle = PAINT.banana; pen.beginPath(); pen.moveTo(x, tip); pen.lineTo(x - 17, tip + away * 32); pen.lineTo(x + 17, tip + away * 32); pen.fill();
  });
  pen.fillStyle = PAINT.milk; pen.font = "88px 'Bagel Fat One'"; pen.textBaseline = "top"; pen.textAlign = "left"; pen.fillText(money(data.bitcoin[day(cursor)]), 44, 36);
  texture.needsUpdate = true;
}

/* ---------- the replay ---------- */
// Ask the server for one day. It answers with the news, the firing of every neuron, the decision and the money.
function connect(t) {
  let socket = null, day = {}, wanted = 0, arrived = null, tries = 0, closed = false;
  const fail = (text) => { if (closed) return; closed = true; socket.close(); if (t.live()) t.lost(text); };
  const ask = () => { for (const command of [{ action: "seek", index: wanted }, { action: "step" }]) socket.send(JSON.stringify(command)); };
  const dial = () => {
    const mine = socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws/demo`);
    mine.binaryType = "arraybuffer";
    mine.addEventListener("open", () => { if (arrived && !closed) ask(); });
    mine.addEventListener("message", ({ data }) => {
      if (data instanceof ArrayBuffer) { day.firing = data; return; }
      const message = JSON.parse(data);
      if (message.type === "stream.error") fail(message.message);
      else if (message.type === "market.features") day = {};
      else if (message.type === "brain.decision") day.brain = message;
      else if (message.type === "portfolio.updated") { const give = arrived; arrived = null; tries = 0; give?.({ ...day, portfolio: message }); }
    });
    // A host may hang up after some minutes. Nobody notices: the next question dials again.
    mine.addEventListener("close", () => {
      if (closed || mine !== socket) return;
      if (!arrived) socket = null; else if ((tries += 1) < 3) dial(); else fail("I lost my connection. Try again in a moment.");
    });
  };
  dial();
  t.leaving(() => { closed = true; socket?.close(); });
  return (index) => t.until((done) => { wanted = index; arrived = done; if (!socket) dial(); else if (socket.readyState === WebSocket.OPEN) ask(); });
}

/* ---------- 1. my plan ---------- */
const MAP_SHOT = { at: [-0.2, -3.7, 0.4], w: 32, h: 14.4, yaw: 0.1, pitch: 0.86, tall: { at: [-0.3, -4.2, 0.4], w: 18.6, h: 17, yaw: 0.06, pitch: 0.98 } };
const planGame = {
  id: "plan", name: "My plan",
  async play(t) {
    const { run, bitcoin, returns } = t.data, cash = run.metrics.initial_cash, win = money(cash * 0.05), loading = askPlan();
    // All the money lies on one of three plates. A coin is worth $500.
    const plates = [[-4, "a bet that Bitcoin rises", PAINT.banana], [2.7, "cash", "#c9c2f2"], [9.4, "a bet that Bitcoin falls", PAINT.strawberry]].map(([x, text, color], i) => {
      const plate = mesh(new THREE.CylinderGeometry(2.5, 2.6, 0.24, 56), toy(color), [x, FLOOR + 0.02, 0]); t.group.add(plate);
      return { plate, coins: pile(t, x, 500, 20), sign: t.tag(text, [x, FLOOR - 0.3, 4.2], { className: ["star", "plain", "bad"][i] }) };
    });
    const arrow = new THREE.Group(), red = toy(PAINT.strawberry, { roughness: 0.35 }), token = coin("₿"); arrow.add(mesh(new THREE.ConeGeometry(1.05, 1.7, 40), red, [0, -1.1, 0], [1, 1, 1], [Math.PI, 0, 0]), mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.9, 24), red, [0, 0.5, 0]));
    arrow.position.set(12.6, 0.2, -2); token.position.set(-7, 0.2, -2); token.scale.setScalar(1.15); t.group.add(arrow, token);
    t.every((dt, clock) => { if (t.still) return; token.rotation.y = Math.sin(clock) * 0.5; arrow.position.y = 0.2 + Math.sin(clock * 1.6) * 0.25; });
    let on = 1;
    const put = async (to) => { if (to === on) return; const from = on; on = to; await Promise.all([plates[from].coins.to(0, 0.9), plates[to].coins.to(cash, 1.1)]); };
    const mine = (bet) => wallet(t, { now: cash, held: cash, bet });
    t.camera({ ...STAGE_SHOT, h: 15.5 }, 1.6); mine("out");
    plates[1].coins.to(cash, 1.4);
    t.look("The pile is all my money. Every coin is worth $500, so 20 coins are $10,000. The card with my account stays on the screen from now on, whenever I trade.");
    await t.next(`This is where I start: ${money(cash)} of pretend money. Every midnight I make one decision about all of it, and I can only say three words.`, "Which three?", "happy");
    let text = "Try them. Press one and watch where my money goes.";
    for (;;) {
      const pick = await t.next(text, ["Buy", "Hold", "Sell", "I get it"], "point");
      if (pick === 3) break;
      t.clear();
      if (pick !== 1) { mine(pick ? "short" : "long"); await put(pick); } else await t.wait(0.3);
      text = [`Buy: all my money goes into Bitcoin. If it rises 5% the next day, I win ${win}. If it falls 5%, I lose ${win}.`, "Hold: I touch nothing. Whatever I bet on yesterday, I still bet on today. That costs no fee.", `Sell: all my money is a bet on a fall. If Bitcoin falls 5% the next day, I win ${win}. If it rises 5%, I lose ${win}.`][pick];
    }
    t.clear();
    const plan = await loading;
    if (!plan) { t.lost("The server stopped answering. Is it still running?"); return; }

    const { axis, wild, days, up, falls } = plan, side = axis.length, signal = bitcoin.map((price, i) => (i < 10 ? null : price / bitcoin[i - 10] - 1)).slice(10, -1), { means } = M.fifths(signal, returns.slice(10));
    t.hint(`Remember the lesson Signal. We sorted all days by their last 10 days and looked at the next one. After the worst 10 days Bitcoin rose ${percent(means[0], 2).slice(1)} on average, after the best ones ${percent(means[4], 2).slice(1)}.`);
    const knew = await t.guess("But when do I say which word? That is my plan. Say Bitcoin rose for 10 days. What does my brain vote?", VOTES.map(([name]) => name), up);
    t.clear(); plates.forEach(({ plate, coins, sign }, i) => { if (i === on) coins.to(0, 0.7); plate.visible = false; sign.remove(); }); t.group.remove(arrow, token); $("wallet").hidden = true;

    // The map: one tile for every kind of day. Today runs from the front to the back, the last 10 days from left to right.
    const wide = t.tall() ? 1.42 : 2.35, edge = (side * wide) / 2, tiles = new Towers(side * side, wide - 0.14, 1.0), hues = VOTES.map(([, , color]) => new THREE.Color(color)), at = (i) => [0.4 + ((i % side) - (side - 1) / 2) * wide, ((side - 1) / 2 - Math.floor(i / side)) * 1.12], tall = (day) => 0.3 + 1.5 * clamp(day.lead / 110, 0, 1);
    let shown = wild.indexOf(0), grown = 0;
    const tile = (i, map = shown) => days[map * side * side + i], draw = () => { for (let i = 0; i < side * side; i += 1) { const day = tile(i), late = clamp(grown * 2 - (i % side) / side, 0.02, 1); tiles.raise(i, tall(day) * late); tiles.paint(i, hues[day.winner]); } };
    for (let i = 0; i < side * side; i += 1) tiles.put(i, ...at(i));
    draw(); t.group.add(tiles.mesh); t.camera(MAP_SHOT, 1.8);
    [["10 days: fell", [0.4 - edge * 0.7, FLOOR, 7.7]], ["10 days: rose", [0.4 + edge * 0.7, FLOOR, 7.7]], ["today: fell", [-0.4 - edge, FLOOR, 5.2]], ["today: rose", [-0.4 - edge, FLOOR, -5.4]]].forEach(([text, spot]) => t.tag(text, spot, { className: "plain" }));
    const names = VOTES.map(([name], vote) => { const own = Array.from({ length: side * side }, (_, i) => i).filter((i) => tile(i).winner === vote); return own.length > 8 ? t.tag(name, [M.mean(own.map((i) => at(i)[0])), FLOOR + 2.6, M.mean(own.map((i) => at(i)[1]))], { className: ["big star", "big good", "big bad"][vote] }) : null; });
    Object.assign(t.fly, { size: 0.2, airborne: true, speed: 8, turn: 0.2, gaze: null });
    const stand = (i) => { const spot = tiles.top(i); t.fly.goTo(spot.x, FLOOR + tall(tile(i)) + 2.6, spot.z); };
    stand(Math.floor((side * side) / 2)); t.sound.play("coin");
    await t.tween(1.8, (p) => { grown = p; draw(); });
    const map = `Every tile is one kind of day. Left to right: how Bitcoin did in the last 10 days. Front to back: how it did today. The colour is the vote of my real brain, asked tile by tile: yellow is Buy, green is Hold, red is Sell. A high tile means the vote was very clear. The ${tiles.count} tiles you see are for days as wild as usual.`; t.look(map);
    await t.next(`${knew ? "Right:" : "Look:"} ${VOTES[up][0]}. This map is my whole plan. Every tile is one kind of day, and its colour is what my brain votes on it.`, "What does it say?", knew ? "cheer" : "happy");
    const exam = run.days.action.filter((_, i) => run.days.split[i] === "exam"), many = [0, 1, 2].map((vote) => exam.filter((one) => one === vote).length);
    t.numbers(Object.fromEntries(VOTES.map(([name], vote) => [`${name} nights`, count(many[vote])]))); t.look(`${map} The numbers count how often each word won in the ${count(exam.length)} nights of my exam.`);
    await t.next(`${planWords(plan)}${up === 0 && plan.down !== 0 ? " Quants call this following the trend." : ""}`, "Let me walk on it", "proud");
    t.numbers();

    // Walk over the map with the sliders, or tap a tile.
    const says = t.tag("", new THREE.Vector3(), {}), sliders = KNOBS.map((knob, i) => (i < 2 ? { ...knob, min: axis[0], max: axis.at(-1) } : { ...knob, min: wild[0], max: wild.at(-1), step: 1 }));
    let found = !falls.length;
    const walk = (...values) => {
      const map = wild.indexOf(values[2]), i = Math.round((values[0] - axis[0]) * 2) * side + Math.round((values[1] - axis[0]) * 2), day = tile(i, map);
      if (map !== shown) { shown = map; draw(); }
      stand(i); says.text(`“${VOTES[day.winner][0]}!”`); says.el.className = ["big star", "big good", "big bad"][day.winner]; says.at.copy(t.fly.place).add({ x: 1.6, y: 2.4, z: 1 });
      if (!found && day.winner === 2) { found = true; t.sound.play("win"); t.say("You found one. On such a day I bet that Bitcoin will fall.", "cheer"); }
    };
    t.hint(falls.length ? `Red tiles are rare, so change the wildness first. One of them is here: ${sliders.map(({ label, show }, i) => `${label} “${show(falls[0].features[i])}”`).join(", ")}.` : "Move one slider at a time and watch how the colours change.");
    names.forEach((name) => name?.remove()); // from here on the fly says it
    t.say(falls.length ? "Walk over my map. Can you find a red tile, a kind of day on which I bet on a fall?" : "Walk over my map. Every colour is a real answer of my brain.", "point");
    const { glide } = t.knobs(sliders, walk);
    t.tap(tiles.mesh, (i) => glide([axis[Math.floor(i / side)], axis[i % side]], 0.5));
    await t.pads(["Next"]);
    t.clear(); t.lens.tap = null; says.remove();

    t.look(`Why it can work: news spreads slowly, and people like to join in when something goes up. So a rise often goes on for a while. In our own data the day after the best 10 days brought ${percent(means[4], 2)} on average, the day after the worst only ${percent(means[0], 2)}.`, "Show me the numbers");
    await t.next("Why can such a simple plan work? News spreads slowly, and people like to join in when a price rises. So a rise often goes on for a while.", "And why can it fail?", "think");
    const odd = days.filter(({ features, winner }) => features[1] <= -2.5 && winner === 0).length;
    t.look(`When a price just jumps up and down, I buy after it rose and sell after it fell. That is always too late, and each change of mind costs a fee.${odd ? ` And look at the left edge of my map: on ${odd} kinds of days I buy after a terrible fall. Nobody told me to. It came out of training, and nobody knows if it is clever or just luck.` : ""}`, "Tell me more");
    await t.next("When a price only jumps up and down, I am always too late, and I pay a fee every time. And a plan learned from old years can be wrong in new ones.", "I see", "worry");
    t.home();
    await t.finish("Nobody drew this map. It came out of training. But now you can read it, so you can doubt it. Come and watch me use it.", ["strategy"], "happy");
  },
};

/* ---------- 2. one day ---------- */
const DESK = { at: [3.2, -3.4, 0], w: 32, h: 20, yaw: -0.16, pitch: 0.12, tall: { at: [1.6, -2.6, 0], w: 24, h: 22 } };
// At night the brain floats next to the head in a thought bubble. On an upright phone there is only room above it.
const THOUGHT = { at: [6.4, 2.6, 0], w: 27, h: 13.4, yaw: -0.06, pitch: 0.03, tall: { at: [1.6, 7.4, 0], w: 17, h: 21 } };
function thoughtBubble(t) {
  const group = new THREE.Group(), up = t.tall(), at = up ? new THREE.Vector3(1.6, 13, 0) : new THREE.Vector3(13.2, 3.9, 0), from = up ? new THREE.Vector3(1.4, 5.2, 1) : new THREE.Vector3(5.4, 2.4, 1), seat = new THREE.Group();
  const glass = bubble([5.9, 4.2, 3.6], "#8f86ff"); seat.add(glass); seat.position.copy(at); group.add(seat);
  const small = [0.22, 0.38].map((share, i) => mesh(bead, new THREE.MeshStandardMaterial({ color: "#a79dff", emissive: "#6a5cff", emissiveIntensity: 0.7, roughness: 0.3 }), from.clone().lerp(at, share * (up ? 0.9 : 0.8)).toArray(), Array(3).fill(0.32 + i * 0.26)));
  group.add(...small); group.scale.setScalar(0.001); t.group.add(group);
  let on = 0;
  t.every((dt, clock) => { const now = group.scale.x + (on - group.scale.x) * (t.still ? 1 : Math.min(1, dt * 7)); group.scale.setScalar(Math.max(0.001, now)); group.visible = now > 0.02; if (!t.still) seat.position.y = at.y + Math.sin(clock * 1.2) * 0.15; });
  return (open) => { on = open ? 1 : 0; t.hologram(open ? seat : null); };
}
const dayGame = {
  id: "one-day", name: "One day", desk: true,
  async play(t) {
    const { data, desk, fly } = t, { days, metrics } = data.run, last = days.date.length - 1, first = days.split.indexOf("exam"), ask = connect(t), cash = metrics.initial_cash;
    t.focus(true);
    // What I had on the evening before. Every school, practice and exam starts with fresh money and no bet.
    const eve = (index) => (index && days.split[index] === days.split[index - 1] ? { now: days.equity[index - 1], held: days.buy_hold[index - 1], bet: days.position[index - 1] } : { now: cash, held: cash, bet: "out" });
    const dreaming = thoughtBubble(t);
    const grown = (i) => days.equity[i] / eve(i).now - 1, picks = (test) => days.date.reduce((top, _, i) => (test(grown(i), grown(top)) ? i : top), 0);

    // The faces are cartoon, the reasons are not: every feeling answers to a real number of that day.
    const feel = (index, traded) => {
      const start = days.split.indexOf(days.split[index]), side = days.position[index], change = grown(index), move = days.price[index] / (data.bitcoin[data.dates.indexOf(days.date[index])]) - 1, top = Math.max(metrics.initial_cash, ...days.equity.slice(start, index + 1));
      const own = { long: "I owned it", short: "I had bet on a fall" }[side];
      if (side === "out") return Math.abs(move) < 0.01 ? ["calm", "I was not in. Nothing happened to my money."] : move > 0 ? ["worry", "I was not in, so I missed that."] : ["proud", "I was not in, so it did not hurt me."];
      if (change < -0.1) return ["shock", `${own}, and lost ${moved(change).slice(5)} in one day. Help!`];
      if (change < 0) return [change < -0.03 ? "sad" : "calm", `${own}, so I lost money.`];
      return [change > 0.04 ? "cheer" : "happy", `${own}, so I won money${days.equity[index] >= top && days.equity[index] > metrics.initial_cash * 1.05 ? ". I never had so much." : "."}`];
    };

    // One day in four steps. The first one waits for you at every step, the others run by themselves.
    const tell = async (index, slow) => {
      const step = (text, label, mood, seconds) => (slow ? t.next(text, label, mood) : (t.clear(), t.say(text, mood), t.wait(seconds))), info = t.about(index), why = reasons(info.features).catch(() => null), day = await ask(index), { traded, position } = day.portfolio;
      const last = eve(index); wallet(t, { title: t.longDate(info.date), ...last });
      t.night(false); drawMonitor(desk, data, Math.max(0, index - 1)); t.camera(DESK, 1.2);
      t.look("These three numbers are all I ever see: how much Bitcoin moved that day, how much in the last 10 days, and how wild it was. 1× is as wild as usual, 2× is twice as wild. On my screen are the real prices of the last weeks.");
      t.numbers({ "that day Bitcoin": moved(info.change), "in the last 10 days it": moved(info.trend), "how wild": `${info.wild.toFixed(1)}× usual` });
      await step(slow ? `It is midnight, and ${t.longDate(info.date)} is over. ${last.now === cash && last.bet === "out" ? `I still have all my ${money(cash)} and no bet yet. ` : ""}Here is all I know: three numbers.` : `Midnight after ${t.longDate(info.date)}. My three numbers:`, "What does your brain do?", "think", 2.6);

      t.numbers(); t.clear(); t.night(true); dreaming(true); t.camera(THOUGHT, 1.2);
      const bars = voteBars($("votes")); let shown = 0;
      t.steps((at) => { const now = Math.max(1, Math.round(at)); if (now === shown) return; if (now < 8 && wave(t.brain, now) !== wave(t.brain, Math.max(1, shown))) t.say(wave(t.brain, now), "think"); shown = now; bars(t.brain.votes, now); });
      await t.think(day.firing, slow ? 9 : 5, info);
      t.steps(null);
      t.look(`The bubble shows my brain. A line lights up when its neuron is louder than on a calm day. At the end three groups of neurons vote, and the longest bar wins.${metrics.short ? " When Sell wins, I bet that the price will fall." : ""}`);
      const reason = await t.until((done) => why.then(done));
      await step(decision(data.run, index), reason ? "Why?" : "And then?", "happy", 2.4);
      if (reason) {
        pushBars($("votes"), reason, info);
        t.look("I asked my brain three more times. Each time I set one of my three numbers back to a normal day and looked at what changed. A green bar means: this number pushed me towards my decision. A red one spoke against it. “Tipped it” means: without this number I would have decided something else.");
        await step(whyWords(reason), traded ? "Do it" : "And then?", "think", 3.4);
      }

      t.clear(); $("votes").replaceChildren(); t.night(false); dreaming(false); await t.camera(DESK, 1);
      wallet(t, { title: t.longDate(info.date), ...last, bet: position });
      if (traded) { fly.slam(position === "long" ? 0 : 1); desk.buttons[position === "long" ? "buy" : "sell"].down = 1.7; t.sound.play("coin"); await t.wait(0.9); }
      const [mood, text] = feel(index, traded), move = days.price[index] / data.bitcoin[data.dates.indexOf(days.date[index])] - 1;
      drawMonitor(desk, data, index); t.sound.play(grown(index) < 0 ? "wrong" : "right");
      wallet(t, { title: t.longDate(days.execution_date[index]), now: days.equity[index], held: days.buy_hold[index], bet: position });
      const won = days.equity[index] - last.now;
      t.numbers({ [`Bitcoin, ${t.longDate(days.execution_date[index])}`]: percent(move, 1), [won < 0 ? "I lost" : "I won"]: money(Math.abs(won)) });
      t.look(`My account shows what became of my ${money(cash)} since the start of these years, and what you would have if you had just bought Bitcoin and held it. On my desk screen, a yellow arrow marks every day on which I traded.${traded ? ` Changing my bet cost a fee of ${last.bet === "out" ? "0.1%" : "0.2%, because I turned from one side to the other"}. It is already in the result.` : ""}`);
      return [`The next day Bitcoin ${moved(move)}. ${text}${days.split[index] === "school" ? " But this is a school day, so I had seen it before." : ""}`, mood];
    };

    // Start with the first day of the exam on which the fly really does something.
    let index = Math.max(first, days.position.findIndex((side, i) => i >= first && side !== before(days, i)));
    let [text, mood] = await tell(index, true);
    for (;;) {
      const pick = await t.next(text, ["The next day", "A famous day", "I get it"], mood);
      if (pick === 2) break;
      if (pick === 1) {
        const { worst, best } = t.about, fame = [["The worst crash", worst], ["The biggest jump", best], ["My luckiest day", picks((a, b) => a > b)], ["My worst day", picks((a, b) => a < b)]];
        t.numbers();
        t.hint("The first two are famous days of Bitcoin. The other two are about my own money: the day I won most, and the day I lost most. With “Any day” you pick the date yourself.");
        const which = await t.choose("Which day do you want to see?", [...fame.map(([name]) => name), "Any day"], "happy");
        if (which < fame.length) [, index] = fame[which]; else { t.hint(`Pull the knob to any day since ${days.date[0].slice(0, 4)}: a birthday, or a day you remember from the news. Then I show you what I thought that night.`); const { values } = await t.slide("Pick a day. I replay it for you.", [{ label: "Day", min: 0, max: last, step: 1, value: index, show: (i) => t.longDate(days.date[i]) }], () => {}, "Show me this day"); [index] = values; }
      } else index = Math.min(last, index + 1);
      [text, mood] = await tell(index, false);
    }
    t.numbers();
    await t.finish("So that is my whole life: three numbers in, one vote out, every single night. Is it any good? Let us look at all the years.", [], "happy");
  },
};

/* ---------- 3. all the years ---------- */
const TERMS = [["school", 0, 0.4, "School", "I trained on these years, over and over."], ["practice", 0.41, 0.17, "Practice", "I never trained on these. But we used them to pick the best version of me."], ["exam", 0.6, 0.4, "Final exam", "Nobody looked at these years until everything was decided. Only this counts."]];
const yearsGame = {
  id: "all-years", name: "All years",
  async play(t) {
    const { days, metrics } = t.data.run, cash = metrics.initial_cash, terms = TERMS.map(([name, start, share, title, text]) => { const first = days.split.indexOf(name), length = days.split.lastIndexOf(name) - first + 1; return { name, start, share, title, text, first, length, lists: ["equity", "buy_hold"].map((key) => [cash, ...days[key].slice(first, first + length)]) }; });
    const all = terms.flatMap(({ lists }) => lists.flat()), low = Math.log(Math.max(100, Math.min(...all)) * 0.8), high = Math.log(Math.max(...all)), from = LEFT - 2, wide = RIGHT + 1.6 - from, y = (value) => FLOOR + 0.25 + (9 * (Math.log(Math.max(value, 100)) - low)) / (high - low);
    const token = coin("₿"); token.scale.setScalar(0.5); t.group.add(token);
    t.focus(true);
    for (const term of terms) {
      const { start, share, length, title } = term, x = (i) => from + wide * (start + (share * i) / length), stride = Math.max(1, Math.floor(length / 420)), points = Math.floor(length / stride) + 1;
      term.x = x; term.stride = stride; term.points = points;
      const ahead = term.lists[0].at(-1) > term.lists[1].at(-1) ? [-1.6, 1.5] : [1.5, -1.6]; // the lower one stands in front, or you would not see it
      term.ahead = ahead;
      term.ridges = [PAINT.strawberry, "#c9c2f2"].map((color, k) => { const z = ahead[k], ridge = new Ridge(points, { color, depth: 1.9 }); for (let i = 0; i < points; i += 1) ridge.set(i, x(Math.min(length, i * stride)), y(term.lists[k][Math.min(length, i * stride)]), z); t.group.add(ridge.done().mesh); ridge.grow(0); return ridge; });
      t.tag(title, [x(length / 2), FLOOR - 0.3, 4], { className: "big" });
    }
    for (const { x, lists } of terms) t.tag(money(cash), [x(0) + 0.2, y(lists[0][0]) + 0.9, 3.6], { className: "plain" });
    const names = [t.tag("me", new THREE.Vector3(0, 99, 0), { className: "bad" }), t.tag("just holding", new THREE.Vector3(0, 99, 0), { className: "plain" })], place = (term, i) => { const at = term.x(i), [mine, held] = term.lists.map((list) => y(list[i])), [z, back] = term.ahead; t.fly.goTo(at - 0.7, mine + 2, z); names[0].at.set(at - 0.7, mine + 4, z); token.position.set(at + 1.2, held + 0.8, back); names[1].at.set(at + 1.6, held - 0.7, back + 2); };
    const race = async (term) => {
      Object.assign(t.fly, { size: 0.17, airborne: true, speed: 14, gaze: null, turn: 0.6 });
      await t.tween(clamp(term.length / 260, 3.2, 8), (p) => { const i = Math.round(p * term.length); term.ridges.forEach((ridge) => ridge.grow(Math.max(0.004, p))); place(term, i); t.fly.mood = term.lists[0][i] >= term.lists[0][Math.max(0, i - 40)] ? "happy" : "worry"; wallet(t, { title: t.longDate(i ? days.execution_date[term.first + i - 1] : days.date[term.first]), now: term.lists[0][i], held: term.lists[1][i], bet: i ? days.position[term.first + i - 1] : "out" }); }, even);
    };
    const years = ({ first, length }) => `${days.date[first].slice(0, 4)} to ${days.date[first + length - 1].slice(0, 4)}`, SHOT = { at: [2, 0.6, 0], w: 27, h: 15.5, yaw: 0.14, pitch: 0.2, tall: { at: [2, 1.4, 0], w: 25, h: 19 } };
    t.camera(SHOT, 1.6);
    wallet(t, { now: cash, held: cash });
    t.look("The red hill is my money. The pale one belongs to somebody who just buys Bitcoin and holds it. Higher means more money, but the picture is squeezed: every step up multiplies the money. My account card shows the same in numbers.");
    await t.next("Here come all my days. Every time I start with $10,000, next to somebody who just buys Bitcoin and holds it.", "Start with school", "happy");
    for (const [k, term] of terms.entries()) {
      t.clear(); t.say(`${term.title}, ${years(term)}. ${term.text}`, "happy");
      await race(term);
      const [mine, held] = term.lists.map((list) => list.at(-1)), won = mine > held;
      t.numbers({ "my $10,000 became": money(mine), "just holding": money(held) });
      const words = [
        won ? `${money(mine)}. ${mine > held * 5 ? "Too good to be true, and it is." : "But that proves nothing."} I had trained on these very days, so I knew the answers by heart.` : "I trained on these very days and still did not beat just holding. Bitcoin rose so much that sitting still was the best plan.",
        won ? "Better than holding, on days I never trained on. That looks promising. But careful: we picked me out of all our flies because I was the best one here." : "Not better than holding. Practice is there to show you such things early.",
        won ? "I beat just holding on days nobody had looked at. Skill, or luck? One more lesson." : `This is the only honest number. On new days ${mine > cash ? "I made money, but just holding made more" : "I lost money, and just holding did better"}.`,
      ][k];
      await t.next(words, ["On to practice", "On to the exam", "Next"][k], won ? "proud" : k === 2 ? "sad" : "worry");
    }
    t.numbers(); $("wallet").hidden = true; t.home();
    await t.finish("Remember these three words: school, practice, exam. A test only counts on days that nobody has touched.", ["split"], "happy");
  },
};

/* ---------- 4. did it work? ---------- */
const resultGame = {
  id: "result", name: "Did it work?",
  async play(t) {
    const { report, metrics } = t.data.run, { exam } = metrics.splits, { trained: me, newborn, buy_hold: hold, real, scrambled } = report, cash = metrics.initial_cash, value = (fly) => fly.final_value;
    // Towers side by side. `show(numbers)` lets them grow or shrink to new heights.
    const row = (places, wide, colors) => {
      const towers = new Towers(places.length, wide, 2.4), tall = places.map(() => 0);
      places.forEach((x, i) => { towers.put(i, x, 0); towers.raise(i, 0); towers.paint(i, new THREE.Color(colors[i])); });
      t.group.add(towers.mesh);
      return { towers, show: (numbers, each = () => {}) => { const most = Math.max(...numbers), from = [...tall]; return t.tween(1.4, (p) => places.forEach((_, i) => { tall[i] = from[i] + (Math.max(0.1, (numbers[i] / most) * 8) - from[i]) * p; towers.raise(i, tall[i]); each(i, p, towers.top(i)); })); } };
    };
    t.camera(STAGE_SHOT, 1.6);
    const three = [["just holding", hold, PAINT.sky], ["me", me, PAINT.banana], ["a fly that never trained", newborn, PAINT.mint]], places = [-3.6, 2.7, 9], first = row(places, 3, three.map(([, , color]) => color));
    const names = three.map(([name], i) => t.tag(name, [places[i], FLOOR - 0.3, 4], { className: i === 1 ? "star" : "plain" })), tops = three.map(() => t.tag("", new THREE.Vector3(), { className: "big" }));
    first.show(three.map(([, fly]) => value(fly)), (i, p, top) => { tops[i].at.set(top.x, top.y + 0.8, 1.3); tops[i].text(money(value(three[i][1]) * p)); });
    t.sound.play("coin");
    const won = value(me) > value(hold);
    t.look("Three ways to use $10,000 in the same years. The taller the tower, the more money was left at the end. The yellow one is me.");
    await t.next(`The final exam, ${exam.start.slice(0, 4)} to ${exam.end.slice(0, 4)}. Everybody started with ${money(cash)}. ${won ? "I made more than just holding." : value(me) > cash ? "I made some money, but just holding made more." : "I lost money, and just holding did better."}`, "And the small one?", won ? "proud" : "worry");
    await t.next(value(newborn) > value(me) ? "Even a fly that never trained did better than me. It pressed random buttons." : `A fly that never trained ${newborn.trades < 2 && metrics.short ? "bet on a fall on the first day and never changed its mind" : "did worse than me"}. So did I learn something, or was I lucky?`, "How can we find out?", "think");

    if (real.length && scrambled.length) {
      const flies = [[me, ...real], scrambled].map((group) => [...group].sort((one, two) => value(two) - value(one))), all = flies.flat(), n = flies[0].length, pitch = (RIGHT - LEFT) / (all.length + 1), spot = all.map((_, i) => LEFT + (i + 0.5 + (i >= n ? 1 : 0)) * pitch), mean = (group, key) => M.mean(group.map((fly) => fly[key]));
      const better = (key) => { const [one, two] = flies.map((group) => mean(group, key)); return Math.abs(one - two) < 0.15 * Math.max(Math.abs(one), Math.abs(two)) ? 2 : one > two ? 0 : 1; };
      t.hint("The scrambled brains have the same neurons and just as many connections, but every connection is plugged in at random. If the wiring of a real fly helps, the real ones should win. If not, both should end up about the same.");
      const guess = await t.choose(`We trained more flies: ${n} with the real wiring, and ${scrambled.length} with scrambled wires, plugged in at random. Who did better in the exam?`, ["Real wiring", "Scrambled wiring", "About the same"], "think");
      t.clear(); [...names, ...tops].forEach((tag) => tag.remove()); t.group.remove(first.towers.mesh);
      const second = row(spot, pitch * 0.8, all.map((fly, i) => (fly === me ? PAINT.banana : i < n ? PAINT.mint : PAINT.strawberry))), mine = t.tag("me", new THREE.Vector3(), { className: "star" });
      ["real wiring", "scrambled wiring"].forEach((name, i) => t.tag(name, [M.mean(i ? spot.slice(n) : spot.slice(0, n)), FLOOR - 0.3, 4], { className: i ? "bad" : "good" }));
      const show = (key) => { t.sound.play("coin"); return second.show(all.map((fly) => fly[key]), (i, p, top) => { if (all[i] === me) mine.at.set(top.x, top.y + 0.8, 1.3); }); };
      await show("final_value");
      const truth = better("final_value"), [ours, theirs] = flies.map((group) => group.map(value)), clean = truth === 0 ? Math.min(...ours) > Math.max(...theirs) : truth === 1 && Math.min(...theirs) > Math.max(...ours);
      t.numbers({ "real wiring, average": money(M.mean(ours)), "scrambled, average": money(M.mean(theirs)) });
      t.look("Every tower is one fly, and its height is what it made of $10,000. The mint green ones have the real wiring, and the yellow one is me. The red ones have scrambled wiring.");
      await t.next(`${guess === truth ? "You are right." : "Look closely."} ${[`${clean ? `All ${n} real ones beat all ${scrambled.length} scrambled ones` : "The real ones did better on average"}. Is a fly born to trade?`, `${clean ? `All ${scrambled.length} scrambled ones beat all ${n} real ones` : "The scrambled ones did better on average"}. So the wiring of a fly is no secret weapon.`, "Hardly any difference. So the wiring of a fly is no secret weapon."][truth]}`, "Check it on other years", truth ? "worry" : "cheer");
      t.clear(); t.numbers(); await show("practice_score");
      const then = better("practice_score");
      t.numbers({ "real wiring, score": Math.round(mean(flies[0], "practice_score") * 100), "scrambled, score": Math.round(mean(flies[1], "practice_score") * 100) });
      t.look("The same flies again, but now the height is their score in the practice years. A higher score means more profit and smaller bumps.");
      await t.next(`The same flies in the practice years. ${["The real ones were better", "The scrambled ones were better", "Hardly any difference"][then]}${then === truth ? " again. A good hint, but still no proof." : "! One test says yes, the other says no."}`, "So what is true?", then === truth ? "happy" : "shock");
      t.numbers();
      await t.next(`${then === truth ? "It looks clear, but these are only a few flies." : "Nobody knows yet, and an honest quant says so."} Comparing with scrambled brains is called a control. Without it you would believe any nice story.`, "And your money?", "calm");
    }
    await t.finish("Would I give me your money? No. A good quant doubts such a result, and now you know why. Now it is your turn: your robot is waiting for an idea.", ["control"], "cheer");
  },
};

export const watching = [planGame, dayGame, yearsGame, resultGame];
