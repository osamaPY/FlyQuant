// The trader: how much to bet, how to cancel a danger, how bad it can get, and what protection costs.
import * as THREE from "/assets/vendor/three.js";
import * as M from "/assets/maths.js";
import { clamp, coin, Fan, mesh, PAINT, Ridge, toy } from "/assets/stage.js";
import { checkpoint, FLOOR, LEFT, percent, RIGHT, STAGE_SHOT } from "/assets/story.js";

const UP = new THREE.Color(PAINT.lime), DOWN = new THREE.Color(PAINT.strawberry), GOLD = new THREE.Color(PAINT.banana), MILK = new THREE.Color(PAINT.milk), BLUE = new THREE.Color(PAINT.sky);
const even = (p) => p, pane = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
const flat = (...args) => { const item = mesh(...args); item.castShadow = item.receiveShadow = false; return item; };

/* ---------- 1. bet size ---------- */
const sizeGame = {
  id: "size", name: "Bet size",
  async play(t) {
    const { returns, dates } = t.data, STRIDE = 9, points = Math.floor(returns.length / STRIDE) + 1, crash = dates.indexOf("2020-03-12");
    const x = (day) => LEFT + ((RIGHT - LEFT) * day) / returns.length, y = (value) => Math.max(FLOOR + 0.06, -2.6 + Math.log10(Math.max(value, 1e-3)) * 2.9), deep = (size) => -5 + (size - 0.5) * 3.3; // big bets stand in front, where you can see them fall
    const shape = (ridge, size, z) => { const money = M.grow(returns, size); for (let i = 0; i < points; i += 1) ridge.set(i, x(i * STRIDE), y(money[Math.min(returns.length, i * STRIDE)]), z); ridge.done(); return money; };
    const SIZES = Array.from({ length: 7 }, (_, i) => 0.5 + i * 0.5), hills = SIZES.map((size) => {
      const ridge = new Ridge(points, { depth: 0.74, color: PAINT.milk }), money = shape(ridge, size, deep(size)), end = money.at(-1), color = end < 1 ? DOWN : new THREE.Color().copy(BLUE).lerp(UP, clamp(Math.log10(end) / 2.1, 0, 1));
      for (let i = 0; i < points; i += 1) ridge.tint(i, color);
      t.group.add(ridge.done().mesh); ridge.grow(0);
      return ridge;
    });
    const one = M.grow(returns).at(-1);
    t.camera({ at: [0.4, -0.6, 0], w: 28, h: 14.5, yaw: 0.42, pitch: 0.36, tall: { at: [2.9, 1.6, 0], w: 25, h: 19, yaw: 0.2 } }, 1.8);
    for (const size of [1, 2, 3]) t.tag(`${size}×`, [RIGHT + 0.7, FLOOR + 0.35, deep(size)], { className: "plain" });
    t.tween(3, (p) => hills.forEach((hill) => hill.grow(p)), even);
    t.look("Seven hills, seven bet sizes, the same real days for all. Time runs from left to right, and higher means more money. The hill at the back bets little, the one in front bets a lot. Red hills ended with less than they started.");
    await t.next("I am the trader. Every hill here is $1 in Bitcoin since 2014, each with a different bet size. 2× means you borrow as much as you own.", "Next", "point");
    t.hint(`3× means that you borrow, so every move counts three times. On good days that is wonderful. But on its worst day Bitcoin fell ${Math.round(-returns[crash - 1] * 100)}%. What is three times ${Math.round(-returns[crash - 1] * 100)}%?`);
    const right = await t.guess(`Betting 1× turned $1 into $${Math.round(one)}. What did 3× make?`, [`About $${Math.round(one * 3)}`, "Thousands of dollars", "Nothing at all"], 2);

    const worst = Math.round(-returns[crash - 1] * 100), cliff = new THREE.Vector3(x(crash), y(M.grow(returns, 3)[crash - 1]), deep(3));
    t.perch(t.fly, cliff.x - 2.4, cliff.y + 3.4, cliff.z + 1, 0.22, cliff);
    t.camera({ at: [cliff.x + 0.6, cliff.y - 0.6, cliff.z], w: 15, h: 10, yaw: 0.3, pitch: 0.24, tall: { w: 12, h: 12 } }, 2);
    const label = t.tag(`${t.longDate(dates[crash])}: $0`, [cliff.x + 1.2, cliff.y + 1, cliff.z], { className: "bad" });
    t.look("The cliff in the hill of the 3× bet. Until that day it was doing very well. Then one single day took everything, and with $0 you cannot win anything back.");
    await t.next(`${right ? "Right, nothing." : "Nothing."} On one day Bitcoin fell ${worst}%. Three times ${worst} is more than everything you have.`, "Next", "shock");
    label.remove(); t.home(); t.camera({ at: [0.4, -0.6, 0], w: 28, h: 14.5, yaw: 0.42, pitch: 0.36, tall: { at: [2.9, 1.6, 0], w: 25, h: 19, yaw: 0.2 } }, 1.6);

    const mine = new Ridge(points, { depth: 0.9, color: PAINT.banana }); t.group.add(mine.mesh);
    t.hint("Pull the knob slowly to the right and watch “$1 became”. At first it grows, because you bet more. Then it shrinks, because the falls hurt more and more. Stop where the number is highest.");
    const { values: [picked] } = await t.slide("Move the golden hill. Which bet size grows money fastest?", [{ label: "Bet size", min: 0.25, max: 3.5, step: 0.05, value: 0.5, show: (value) => `${value.toFixed(2)}×` }], (size) => {
      const money = shape(mine, size, deep(size)), end = money.at(-1);
      t.numbers({ "$1 became": end < 0.01 ? "$0" : `$${end < 10 ? end.toFixed(2) : Math.round(end)}`, "worst drop on the way": percent(M.worstDrop(money)) });
    }, "This one");
    const best = Array.from({ length: 66 }, (_, i) => 0.25 + i * 0.05).reduce((top, size) => (M.grow(returns, size).at(-1) > M.grow(returns, top).at(-1) ? size : top)), money = shape(mine, best, deep(best));
    t.numbers({ "your size": `${picked.toFixed(2)}×`, "fastest size": `${best.toFixed(2)}×`, "its worst drop": percent(M.worstDrop(money)) });
    t.look("The golden hill now shows the fastest bet size of all. It ends highest, but look at its deep valleys. In the deepest one nearly all of the money was gone.");
    await t.next(`${Math.abs(picked - best) < 0.16 ? "You found it." : `The fastest was ${best.toFixed(2)}×.`} It is called the Kelly size. But look at that drop. Could you sleep?`, "No way", Math.abs(picked - best) < 0.16 ? "cheer" : "worry");
    await t.finish("Nobody knows the perfect size in advance, and too big is deadly. So careful quants bet half of Kelly, or less.", ["leverage", "kelly", "drawdown"], "proud");
  },
};

/* ---------- 2. hedge ---------- */
const hedgeGame = {
  id: "hedge", name: "Hedge",
  async play(t) {
    const { data } = t, both = data.ether.map((_, i) => i).filter((i) => data.ether[i] !== null), [ether, bitcoin, dates] = [data.ether, data.bitcoin, data.dates].map((list) => both.map((i) => list[i])); // only days that both coins have
    const z = M.stretch(ether, bitcoin, 60), trades = M.snapBacks(ether, bitcoin, z, 2, 40), at = (date) => trades.find((trade) => dates[trade.day] === date);
    const BEFORE = 60, band = mesh(new THREE.CylinderGeometry(1, 1, 1, 20), toy(PAINT.lime, { roughness: 0.3 })), coins = [coin("Ξ", "#8fa3ff", "#28307a"), coin("₿")];
    coins.forEach((token) => token.scale.setScalar(0.62)); t.group.add(band, ...coins);
    let lines = null, scene = null;
    // Two real price lines, both starting at 0%, with the coins riding at the front.
    const stage = (trade) => {
      if (lines) { t.group.remove(lines.mesh); lines.mesh.geometry.dispose(); }
      const start = trade.day - BEFORE, days = trade.end - start + 1, paths = [ether, bitcoin].map((list) => Array.from({ length: days }, (_, i) => list[start + i] / list[start] - 1)), low = Math.min(...paths.flat()), high = Math.max(...paths.flat());
      const x = (i) => LEFT + ((RIGHT - 1 - LEFT) * i) / (days - 1), y = (change) => -4.1 + (8.8 * (change - low)) / (high - low);
      lines = new Fan(2, days, 0.24); lines.shape((path, i) => [x(i), y(paths[path][i]), path ? 1.2 : -0.6]); lines.tint(0, new THREE.Color("#a9b8ff")); lines.tint(1, GOLD); t.group.add(lines.mesh);
      scene = { trade, start, days, x, y, paths };
    };
    const move = (i) => {
      const { x, y, paths, days, start } = scene, spots = [0, 1].map((path) => new THREE.Vector3(x(i) + 0.4, y(paths[path][i]), path ? 1.2 : -0.6));
      lines.grow(i / (days - 1)); coins.forEach((token, path) => { token.position.copy(spots[path]); token.rotation.y = Math.sin(i * 0.2) * 0.5; });
      const gap = spots[0].distanceTo(spots[1]), pull = Math.abs(z[start + i] || 0);
      band.position.lerpVectors(spots[0], spots[1], 0.5); band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), spots[0].clone().sub(spots[1]).normalize()); band.scale.set(0.1 + 0.2 / (0.6 + gap), gap, 0.1 + 0.2 / (0.6 + gap));
      band.material.color.copy(UP).lerp(DOWN, clamp(pull / 2.2, 0, 1));
    };
    const run = (first, last, seconds, each = () => {}) => t.tween(seconds, (p) => { const i = Math.round(first + (last - first) * p); move(i); each(i); }, even);
    const value = ({ day, side }, i) => side * (ether[i] / ether[day] - 1) - side * (bitcoin[i] / bitcoin[day] - 1);

    const good = at("2021-11-30"), bad = at("2025-07-15");
    stage(good); move(0); t.camera(STAGE_SHOT, 1.6);
    run(0, BEFORE, 3);
    t.look("Two lines, two coins: blue is Ether, gold is Bitcoin. Both start at the same height, and the higher a line, the more its coin has gained since then. The band is green when they are close, and red when one has run away.");
    await t.next("Two real coins, Ether and Bitcoin. They usually move together, like balloons on a rubber band.", "Next", "point");
    t.hint("The band usually pulls them together again. So Ether should fall back, or Bitcoin should catch up. Buy the one that should rise. And short the one that should fall: a short bet wins when the price falls.");
    const right = await t.guess(`${t.longDate(dates[good.day])}: the band is stretched. Ether ran far ahead of Bitcoin. Your trade?`, ["Buy both", "Buy Bitcoin, short Ether", "Sell both"], 1);
    await t.next(`${right ? "Right." : "Better: buy Bitcoin, short Ether."} Short means: borrow it, sell it, buy it back later. You win when the band snaps back.`, "Open the trade", "happy");
    const play = async (trade, seconds) => { t.clear(); t.sound.play("coin"); await run(BEFORE, BEFORE + trade.end - trade.day, seconds, (i) => { const day = trade.day + i - BEFORE, now = value(trade, day); t.numbers({ Bitcoin: percent(bitcoin[day] / bitcoin[trade.day] - 1), Ether: percent(ether[day] / ether[trade.day] - 1), "your pair": percent(now, 1) }); t.fly.mood = now > 0.01 ? "happy" : now < -0.08 ? "worry" : "calm"; }); };
    t.say("Here we go…", "calm"); await play(good, 4);
    t.look("Both coins fell. You lost money with the Bitcoin you owned. But Ether fell even more, so your short bet on Ether won more than you lost. Together that is a small profit in the middle of a crash.");
    await t.next(`Bitcoin crashed ${percent(1 - bitcoin[good.end] / bitcoin[good.day]).slice(1)}, and you still made ${percent(good.profit, 1)}. You did not bet on the market, only on the gap. That is a hedge.`, "Free money?", "cheer");

    t.numbers(); t.clear(); stage(bad); t.say(`Same trick again, ${t.longDate(dates[bad.day])}.`, "happy"); await run(0, BEFORE, 1.6); await play(bad, 4);
    t.sound.play("fall");
    t.look("This time Ether climbed and climbed, while Bitcoin stood nearly still. A short bet loses when the price rises. So your short bet on Ether lost a lot, and Bitcoin could not make up for it.");
    await t.next(`The band did not snap back. Ether just kept running, and you lost ${percent(Math.abs(bad.profit)).slice(1)}.`, "How often does it work?", "shock");

    // Every trade this rule ever made.
    t.group.remove(lines.mesh, band, ...coins); t.numbers();
    const bars = trades.map((trade, i) => { const tall = Math.max(0.12, Math.abs(trade.profit) * 9), bar = mesh(new THREE.BoxGeometry(0.29, 1, 1.4), toy(trade.profit > 0 ? PAINT.lime : PAINT.strawberry), [LEFT + 0.2 + (i * (RIGHT - LEFT)) / trades.length, 0, 0]); t.group.add(bar); return { bar, tall, up: trade.profit > 0 }; });
    t.group.add(flat(new THREE.BoxGeometry(RIGHT - LEFT + 0.6, 0.06, 2.4), pane(PAINT.ink, 0.4), [(LEFT + RIGHT) / 2, 0.6, 0]));
    t.tween(1.6, (p) => bars.forEach(({ bar, tall, up }, i) => { const now = tall * clamp(p * 2 - i / bars.length, 0.01, 1); bar.scale.y = now; bar.position.y = 0.6 + (up ? now / 2 : -now / 2); }), even);
    const share = trades.filter(({ snapped }) => snapped).length / trades.length, average = M.mean(trades.map(({ profit }) => profit));
    t.numbers({ [`trades since ${dates[trades[0].day].slice(0, 4)}`]: trades.length, "snapped back in time": percent(share).slice(1), "average result": percent(average, 1) });
    t.look("Every bar is one trade of this rule. Green bars point up: the trade won money. Red bars point down: it lost. The longer the bar, the more money.");
    await t.next("All the trades of this simple rule. It works about half of the time, and the losers are bigger.", "So we drop it?", "think");
    await t.finish("We drop it, and that is a good day at work. Hedging removes one danger. It does not make a bad idea good.", ["short", "hedge"], "proud");
  },
};

/* ---------- 3. risk ---------- */
const PATHS = 500, DAYS = 30;
// Possible futures as a fan. `grown` gives the value of one path on one day, 1 means no change.
function futuresFan(t, perPercent) {
  const fan = new Fan(PATHS, DAYS + 1, 0.055), y = (value) => clamp(0.4 + (value - 1) * 100 * perPercent, FLOOR + 0.1, 7.2);
  fan.mesh.material.transparent = true; fan.mesh.material.opacity = 0.75; t.group.add(fan.mesh);
  return { fan, y, shape: (grown) => fan.shape((path, day) => [LEFT + ((RIGHT - LEFT) * day) / DAYS, y(grown(path, day)), (path / (PATHS - 1) - 0.5) * 9]) };
}

const riskGame = {
  id: "risk", name: "Risk",
  async play(t) {
    const paths = M.futures(t.data.returns, PATHS, DAYS, M.dice(5)), end = (path) => paths[path * (DAYS + 1) + DAYS], { fan, y, shape } = futuresFan(t, 0.105);
    const order = Array.from({ length: PATHS }, (_, path) => path).sort((a, b) => end(a) - end(b)), calm = MILK;
    order.forEach((path, rank) => fan.tint(path, rank < PATHS / 20 ? DOWN : calm));
    let size = 1, border = null;
    const draw = () => shape((path, day) => 1 + size * (paths[path * (DAYS + 1) + day] - 1)), danger = () => size * (M.quantile(order.map(end), 0.05) - 1);
    draw(); fan.grow(0);
    t.camera({ ...STAGE_SHOT, yaw: 0.3, pitch: 0.18 }, 1.6);
    t.look("In a moment you see 500 lines. Each one is a future that could happen: I take real Bitcoin days and draw them in a new order, like cards from a deck.");
    await t.next("What will Bitcoin do in the next 30 days? Nobody knows. So I roll the dice: 500 pretend futures from shuffled real days.", "Roll the dice", "think");
    t.clear(); t.sound.play("coin"); t.say("So many futures…", "happy");
    await t.tween(3, (p) => fan.grow(p), even);
    border = flat(new THREE.PlaneGeometry(9.6, RIGHT - LEFT), pane(PAINT.strawberry, 0.3), [(LEFT + RIGHT) / 2, y(1 + danger()), 0], [1, 1, 1], [-Math.PI / 2, 0, Math.PI / 2]); t.group.add(border);
    const sign = t.tag(percent(danger()), [RIGHT + 0.6, y(1 + danger()), 4.8], { className: "bad" });
    t.look("Every line is one possible future for the next 30 days. Up means you win, down means you lose. The red lines are the 25 worst of the 500, and the red plate shows where they begin.");
    await t.next(`Red marks the worst 5% of futures. They all lose more than ${percent(Math.abs(danger())).slice(1)}. That border is called Value at Risk.`, "Next", "worry");

    const limit = -0.1, rule = flat(new THREE.PlaneGeometry(9.6, RIGHT - LEFT), pane(PAINT.banana, 0.42), [(LEFT + RIGHT) / 2, y(1 + limit), 0], [1, 1, 1], [-Math.PI / 2, 0, Math.PI / 2]); t.group.add(rule);
    t.tag("my limit: −10%", [LEFT + 5, y(1 + limit) - 0.1, 4.8], { className: "star" });
    const full = danger();
    let text = "My rule: in 19 of 20 futures I lose less than 10%. How much of our money may go into Bitcoin?", start = 1;
    for (;;) {
      t.hint(`Less Bitcoin makes every future calmer, so the red plate climbs. With all our money in Bitcoin it lies at ${percent(full)}, with half of it at ${percent(full / 2)}. Go on until it lies just above my yellow limit.`);
      const { values: [share] } = await t.slide(text, [{ label: "In Bitcoin", min: 0.05, max: 1.5, step: 0.05, value: start, show: (value) => `${Math.round(value * 100)}%` }], (value) => { size = value; draw(); border.position.y = sign.at.y = y(1 + danger()); sign.text(percent(danger())); t.numbers({ "Value at Risk, 30 days": percent(danger(), 1) }); }, "Check", "think");
      start = share;
      if (danger() < limit) { text = "Too risky. The red border is below my limit. Try less."; t.sound.play("wrong"); } else if (danger() < limit + 0.022) break; else { text = "Safe, but we could take a little more."; t.sound.play("tap"); }
    }
    await t.finish("Good. This is how a trader decides how big a bet may be. But 1 future in 20 is still worse than the limit, so never call it safe.", ["montecarlo", "var"], "cheer");
  },
};

/* ---------- 4. options ---------- */
const optionGame = {
  id: "options", name: "Options",
  async play(t) {
    const { bitcoin, returns } = t.data, price = bitcoin.at(-1), year = returns.slice(-365), wobble = M.sd(year), rolled = M.futures(year, PATHS, DAYS, M.dice(9), M.mean(year)), { fan, y, shape } = futuresFan(t, 0.15);
    const end = (path) => rolled[path * (DAYS + 1) + DAYS], losers = Array.from({ length: PATHS }, (_, path) => path).filter((path) => end(path) < 1), calm = MILK;
    const paid = (losers.reduce((sum, path) => sum + 1 - end(path), 0) / PATHS) * price, formula = M.blackScholesPut(price, price, wobble, DAYS), round = (value) => t.money(Math.round(value / 100) * 100);
    for (let path = 0; path < PATHS; path += 1) fan.tint(path, end(path) < 1 ? DOWN : calm);
    shape((path, day) => rolled[path * (DAYS + 1) + day]); fan.grow(0);
    t.group.add(flat(new THREE.PlaneGeometry(9.6, RIGHT - LEFT), pane(PAINT.banana, 0.35), [(LEFT + RIGHT) / 2, y(1), 0], [1, 1, 1], [-Math.PI / 2, 0, Math.PI / 2]));
    t.tag(`today: ${t.money(price)}`, [LEFT + 4.4, y(1) + 0.1, 4.8], { className: "star" });
    t.camera({ ...STAGE_SHOT, yaw: 0.3, pitch: 0.18 }, 1.6);
    t.look("The yellow plate is the price of Bitcoin today. If the price lies below it in 30 days, you pay me the difference. If it lies above, you pay nothing. In both cases you keep what I paid you for the insurance.");
    await t.next("I own one Bitcoin and I am scared. Sell me insurance: if it is cheaper in 30 days, you pay me the difference.", "Hmm, for how much?", "worry");
    t.hint(`In about half of all futures Bitcoin rises, and you pay nothing. In the other half it falls, on average by about ${round((paid * PATHS) / losers.length)}, and you pay that. So what do you pay on average, over all futures?`);
    const right = await t.guess("What is a fair price for 30 days of insurance?", [round(paid / 10), round(paid), round(paid * 6)], 1);
    t.clear(); t.sound.play("coin"); t.say("Roll 500 pretend futures, with the trend taken out. In the red ones, you pay me.", "happy");
    await t.tween(3, (p) => fan.grow(p), even);
    t.numbers({ "futures where you pay": percent(losers.length / PATHS).slice(1), "average payment": t.money(paid) });
    t.look("500 possible futures. The pale lines end above today’s price: you pay nothing. The red lines end below it, and you pay the difference.");
    await t.next(`${right ? "You have a nose for this." : "It is only an average."} Add up all payments, divide by 500: that is the fair price.`, "Next", "cheer");
    t.numbers({ "500 dice futures": t.money(paid), "Black-Scholes formula": t.money(formula) });
    await t.next("This insurance is an option, a put. The famous Black-Scholes formula finds nearly the same price without any dice.", "Play with it", "proud");
    t.hint("Move one knob at a time. More days leave more time for a crash. More wildness makes every jump bigger. Watch how far the lines spread, and what that does to the price.");
    await t.slide("What makes insurance expensive?", [{ label: "Days", min: 5, max: 120, step: 5, value: 30 }, { label: "Wildness", min: 0.25, max: 3, step: 0.25, value: 1, show: (value) => `${value}×` }], (days, wild) => {
      const stretch = Math.sqrt(days / DAYS) * wild;
      shape((path, day) => rolled[path * (DAYS + 1) + day] ** stretch);
      t.numbers({ "fair price": t.money(M.blackScholesPut(price, price, wobble * wild, days)) });
    }, "I get it");
    await t.finish("More time and more wildness cost more. Many quants do nothing else all day than price this.", ["option", "blackscholes"], "happy");
  },
};

const check = checkpoint({
  id: "trader-check", part: 3, gift: "arms", hello: "Checkpoint. The last three questions. The prize: two strong arms, and then your robot is complete.",
  questions: [
    ["You win 60% of your bets. Do you put in all your money every time?", ["Yes, I usually win", "No"], 1, "The first loss would take everything. Survive first, then win.", "Winning 60% also means losing 40%. If all your money is in every bet, what is left after the first loss?"],
    ["What does a hedge do?", ["It cancels a danger", "It doubles the profit", "It hides the losses"], 0, "It is a second bet that wins when the first one meets the danger you do not want.", "Think of the two coins. Bitcoin crashed, and you still won a little. What did the second bet do for you?"],
    ["The market gets wilder. What happens to the price of crash insurance?", ["It gets cheaper", "Nothing", "It gets more expensive"], 2, "More wildness means more ways to crash, so the one who insures you wants more.", "Think of the two sliders of the insurance, days and wildness. What happened to the price when you made it wilder?"],
  ],
  bye: "Wheels, body, head and arms: your robot is complete. Soon it will race the fly with the trained brain. So first have a look at how that fly trades.",
});

export const trader = [sizeGame, hedgeGame, riskGame, optionGame, check];
