// The first chapter, for people who start from zero: what a price is, what a bet is, what luck is, and why a rule beats a feeling.
import * as THREE from "/assets/vendor/three.js";
import { swarm } from "/assets/fly.js";
import * as M from "/assets/maths.js";
import { pile } from "/assets/props.js";
import { Beads, clamp, coin, mesh, PAINT, Ridge, toy, Towers } from "/assets/stage.js";
import { checkpoint, FLOOR, LEFT, percent, RIGHT, STAGE_SHOT, team } from "/assets/story.js";
import { moved } from "/assets/watch.js";

const UP = new THREE.Color(PAINT.lime), DOWN = new THREE.Color(PAINT.strawberry), GOLD = new THREE.Color(PAINT.banana), MILK = new THREE.Color(PAINT.milk);
const count = (value) => value.toLocaleString("en-US"), even = (p) => p;

/* ---------- 1. price and percent ---------- */
const priceGame = {
  id: "price", name: "Price",
  async play(t) {
    const { bitcoin, dates, returns } = t.data, n = bitcoin.length - 1, STRIDE = 10, points = Math.floor(n / STRIDE) + 1, most = Math.max(...bitcoin), x = (day) => LEFT + ((RIGHT - LEFT) * day) / n, y = (price) => FLOOR + 0.25 + (8 * price) / most;
    const hill = new Ridge(points, { color: PAINT.banana, depth: 3.4 }), token = coin("₿");
    for (let i = 0; i < points; i += 1) hill.set(i, x(i * STRIDE), y(bitcoin[i * STRIDE]));
    t.group.add(hill.done().mesh, token); hill.grow(0); token.scale.setScalar(0.62);
    const years = [2016, 2018, 2020, 2022, 2024, 2026].map((year) => t.tag(String(year), [x(dates.indexOf(`${year}-01-01`)), FLOOR - 0.3, 3], { className: "plain" })), sign = t.tag("", new THREE.Vector3(), { className: "big" });
    const ride = (day) => { const at = x(day), high = y(bitcoin[day]); token.position.set(at, high + 1.05, 2); token.rotation.y = day * 0.02; t.fly.goTo(at, high + 3.7, 2); sign.at.set(at, high + 6.4, 2); sign.text(t.money(bitcoin[day])); };
    Object.assign(t.fly, { size: 0.2, airborne: true, turn: 0.4 });
    ride(0); t.camera({ ...STAGE_SHOT, at: [1.6, 0.6, 0], h: 16 }, 1.6);
    await t.tween(3.2, (p) => { hill.grow(p); ride(Math.round(p * n)); }, even);
    t.look(`The golden mountain is the price of one Bitcoin. Left is ${dates[0].slice(0, 4)}, right is today. The higher the mountain, the more one coin cost on that day. The sign above me shows the price of the day I am on.`);
    await t.next(`Hello! Bitcoin is digital money. This golden mountain is its price: what people paid for one coin, day by day, since ${dates[0].slice(0, 4)}.`, "Let me walk on it", "wave");
    t.hint("Pull the round white knob to the right. The date next to it changes, and I walk to that day. The sign above me shows what one Bitcoin cost then.");
    await t.slide("Drag the slider and ride with me. What did one Bitcoin cost on your last birthday?", [{ label: "Day", min: 0, max: n, step: 1, value: 0, show: (day) => t.longDate(dates[day]) }], ride, "Next", "happy");

    // The same change in dollars can be a lot or almost nothing.
    const TWO = ["2020-04-29", "2025-07-06"].map((date, k) => { const i = dates.indexOf(date); return { date, x: k ? 8.6 : -1.2, before: bitcoin[i - 1], after: bitcoin[i], change: returns[i - 1] }; });
    t.group.remove(hill.mesh, token); sign.remove(); years.forEach((tag) => tag.remove()); t.home(); t.clear();
    t.camera({ ...STAGE_SHOT, at: [1.4, 0, 0], w: 27, h: 13.5 }, 1.4);
    const piles = TWO.map(({ x: at }) => pile(t, at)), notes = TWO.map(({ date, x: at, before, after }) => t.tag(`${t.longDate(date)}: ${t.money(before)} to ${t.money(after)}`, [at, FLOOR - 0.3, 3], { className: "plain" }));
    t.say("Two days. Both times the price went up by about $1,000.", "point");
    await Promise.all(piles.map((one) => one.to(1000)));
    t.look("Each pile is your money after that day. It began with $1,000. The label on top says by how many percent it grew, and how much you have now.");
    t.hint(`You bought a piece of a coin, so what counts is how big the jump is next to the price. Both days added about $1,000. But the first time a whole coin cost ${t.money(TWO[0].before)}, the second time ${t.money(TWO[1].before)}. For which of them is $1,000 the bigger jump?`);
    const right = await t.guess("The evening before, you put $1,000 of pretend money into Bitcoin. On which day did you win more?", [...TWO.map(({ date }) => t.longDate(date)), "Both the same"], 0);
    t.say("Watch your money grow.", "happy");
    await Promise.all(piles.map((one, k) => one.to(1000 * (1 + TWO[k].change), 1.4)));
    TWO.forEach(({ x: at, change }, k) => t.tag(`${percent(change, 1)} makes ${t.money(1000 * (1 + change))}`, [at, piles[k].top(1000 * (1 + change)) + 0.9, 1.6], { className: k ? "big" : "big good" }));
    await t.next(`${right ? "Right." : "It was the first one."} $1,000 is a lot when a coin costs ${t.money(TWO[0].before)}, and next to nothing when it costs ${t.money(TWO[1].before)}. So quants count in percent: the change, compared with where it started.`, "Next", right ? "cheer" : "happy");

    // The trap: percent down and percent up are not the same thing.
    for (const tag of [...t.tags()]) tag.remove();
    piles.forEach((one) => one.to(0, 0.6)); t.clear();
    const own = pile(t, 3.6), label = t.tag("$1,000", [3.6, own.top(1000) + 0.9, 1.6], { className: "big" }), set = async (dollars, seconds) => { label.at.y = own.top(dollars) + 0.9; label.text(t.money(dollars)); await own.to(dollars, seconds); };
    t.say("Now a trap that catches almost everybody.", "think"); await set(1000, 1);
    t.sound.play("fall"); t.say("Then comes a crash. Half of it is gone: minus 50%.", "shock"); await set(500, 1.2);
    t.hint("A percent always counts from the money you have now, and now you have $500. So 50% is only $250. Is $500 plus $250 back to $1,000?");
    const knew = await t.guess("How much must your $500 rise now, to be $1,000 again?", ["50%", "75%", "100%"], 2);
    t.say("Plus 50% of $500 is only $250…", "think"); await set(750, 1); await t.wait(1);
    t.say("…so it has to double: plus 100%.", "happy"); await set(1000, 1);
    const crash = dates.indexOf("2020-03-12"), back = bitcoin.findIndex((price, i) => i > crash && price > bitcoin[crash - 1]);
    await t.finish(`${knew ? "You saw the trap." : "Everybody falls for it once."} It really happens: on ${t.longDate(dates[crash])} Bitcoin ${moved(returns[crash - 1])}. It had to rise ${Math.round((bitcoin[crash - 1] / bitcoin[crash] - 1) * 100)}% to recover, and that took ${back - crash} days.`, ["price", "trap"], "happy");
  },
};

/* ---------- 2. a bet with a feeling ---------- */
const betGame = {
  id: "bet", name: "First bet",
  async play(t) {
    const { bitcoin, dates, returns } = t.data, DAYS = 10, start = 400 + Math.floor(Math.random() * (bitcoin.length - 420)), x = (i) => LEFT + 0.4 + i * 1.92, y = (price) => clamp(-0.9 + (price / bitcoin[start] - 1) * 24, FLOOR + 0.3, 5.4);
    const blocks = new Towers(DAYS + 1, 1.7, 3);
    for (let i = 0; i <= DAYS; i += 1) { blocks.put(i, x(i), 0); blocks.raise(i, 0); blocks.paint(i, MILK); }
    blocks.raise(0, y(bitcoin[start]) - FLOOR); t.group.add(blocks.mesh);
    let mine = 10000, right = 0, inside = false;
    const stand = (i, high = y(bitcoin[start + i])) => { if (inside) { t.fly.goTo(x(i), high + 2.75, 0.2); Object.assign(t.fly, { size: 0.24, airborne: true, turn: 0.35, speed: 9 }); } else { t.fly.goTo(Math.max(x(i) - 1.4, t.tall() ? -4.8 : -99), 7, 1.5); Object.assign(t.fly, { size: 0.24, airborne: true, turn: 0.35, speed: 5 }); } };
    const board = (i) => t.numbers({ "your money": t.money(mine), day: `${i} of ${DAYS}` });
    stand(0); board(0);
    t.camera({ ...STAGE_SHOT, at: [2.2, 0.7, 0], w: 27, h: 15.2, yaw: 0.16 }, 1.6);
    t.look("Every day adds one block, and its height is the price of Bitcoin. Green: the price rose that day. Red: it fell. When I stand on the blocks, you own Bitcoin. When I hover above them, you stay out.");
    await t.next("Your turn. You get $10,000 of pretend money and ten real Bitcoin days. I will not tell you which ones.", "Let’s play", "cheer");
    let text = "Tomorrow the price goes up or down. Do you want to own Bitcoin tomorrow, or stay out? Trust your feeling.", mood = "think";
    for (let i = 1; i <= DAYS; i += 1) {
      t.hint("Nobody can know this, so there is no wrong button. Own it: you win if the price rises, and lose if it falls. Stay out: nothing happens to your money. After ten days we count how often you were right.");
      inside = (await t.choose(text, ["Own it", "Stay out"], mood)) === 0;
      const change = returns[start + i - 1], from = y(bitcoin[start + i - 1]), to = y(bitcoin[start + i]), win = mine * change;
      t.clear(); blocks.paint(i, change > 0 ? UP : DOWN); stand(i, from);
      await t.tween(0.75, (p) => { const high = from + (to - from) * p; blocks.raise(i, high - FLOOR); stand(i, high); });
      if (inside) mine += win;
      right += inside === change > 0; board(i); t.sound.play(inside === change > 0 ? "right" : "wrong");
      text = `${inside ? `It ${moved(change)}. You ${win < 0 ? "lose" : "win"} ${t.money(Math.abs(win))}.` : `It ${moved(change)}, and you ${change > 0 ? "missed it" : "were safe"}.`} And tomorrow?`;
      mood = inside === change > 0 ? "happy" : inside ? "sad" : "worry";
    }
    const held = 10000 * (bitcoin[start + DAYS] / bitcoin[start]);
    t.numbers({ "your money": t.money(mine), "just holding": t.money(held), "you were right": `${right} of ${DAYS}` });
    t.tag(`${t.longDate(dates[start])} to ${t.longDate(dates[start + DAYS])}`, [x(5), FLOOR - 0.3, 3], { className: "plain" });
    await t.next(`You were right on ${right} of ${DAYS} days. Your $10,000 became ${t.money(mine)}. Just holding, which means buy once and do nothing, made ${t.money(held)}.`, "Next", mine >= held ? "cheer" : "calm");
    await t.finish("Just holding is the simple rival that every clever idea has to beat. And you: did you know something, or were you lucky? After ten days nobody can tell. I show you why.", ["hold"], "think");
  },
};

/* ---------- 3. luck ---------- */
const luckGame = {
  id: "luck", name: "Luck",
  async play(t) {
    const FLIES = 1024, DAYS = 10, WIDE = 32, { dates, returns } = t.data, start = dates.indexOf("2024-01-02"), up = (day) => returns[start + day - 1] > 0;
    // Everybody flips a coin every day. This looks for dice where exactly one is right ten times, which is also what happens on average.
    const play = (seed) => { const roll = M.dice(seed), rounds = [[...Array(FLIES).keys()]]; for (let day = 0; day < DAYS; day += 1) rounds.push(rounds.at(-1).filter(() => (roll() < 0.5) === up(day))); return { rounds, later: Array.from({ length: DAYS }, (_, day) => (roll() < 0.5) === up(DAYS + day)) }; };
    let seed = 1, game = play(seed); while (game.rounds.at(-1).length !== 1) { seed += 1; game = play(seed); }
    const { rounds, later } = game, [genius] = rounds.at(-1), { geometry, material } = swarm(), crowd = new Beads(FLIES, 0.27, geometry, material), spot = (i) => [LEFT + 0.2 + ((i % WIDE) / (WIDE - 1)) * (RIGHT - LEFT - 0.4), FLOOR + 0.3, -6 + (Math.floor(i / WIDE) / (WIDE - 1)) * 12];
    for (let i = 0; i < FLIES; i += 1) { const [sx, sy, sz] = spot(i); crowd.now.set([sx + (i % 7) - 3, 18, sz], i * 3); crowd.aim(i, sx, sy, sz, ((i * 37) % 100) / 100); }
    crowd.start(); crowd.move(0); t.group.add(crowd.mesh);
    t.camera({ at: [2.2, -3, 0], w: 25, h: 13.5, yaw: 0.12, pitch: 0.42, tall: { at: [2.6, -1.4, 0], w: 23, h: 17 } }, 1.6);
    t.tween(2.2, (p) => crowd.move(p, { spread: 0.6 }), even);
    t.look("Every dot on the table is one small fly. Each of them flips its own coin every day. The coin says up or down, and the real price of Bitcoin shows who was right.");
    await t.next(`Here are ${count(FLIES)} flies. Not one of them knows anything about Bitcoin. Every day each of them flips a coin: up or down?`, "Next", "point");
    t.hint(`After the first day about half of them are right: ${FLIES / 2}. After the second day half of those: ${FLIES / 4}. Keep halving, ten times in all. How many are left?`);
    const knew = await t.guess("How many of them will be right ten days in a row?", ["None", "About 1", "About 100"], 1);
    t.clear(); t.say("Whoever is wrong has to fly home.", "happy"); t.numbers({ day: `0 of ${DAYS}`, "always right so far": count(FLIES) });
    for (let day = 0; day < DAYS; day += 1) {
      const stay = new Set(rounds[day + 1]);
      crowd.start();
      for (const i of rounds[day]) if (!stay.has(i)) { const [sx, , sz] = spot(i); crowd.aim(i, sx * 2.4 + 4, 22, sz - 14, ((i * 53) % 100) / 100); }
      t.sound.play("tap");
      await t.tween(day < 4 ? 1.05 : 0.8, (p) => crowd.move(p, { spread: 0.4 }), even);
      t.numbers({ day: `${day + 1} of ${DAYS}`, "always right so far": count(stay.size) });
    }
    const [gx, gy, gz] = spot(genius); t.sound.play("win");
    t.perch(t.fly, gx + (gx > 2 ? -3 : 3), -9, gz, 0.2, new THREE.Vector3(gx, gy + 1, gz));
    t.camera({ at: [gx + (gx > 2 ? -1.4 : 1.4), gy + 1.9, gz], w: 10, h: 5.4, yaw: 0.15, pitch: 0.12, tall: { w: 8, h: 8 } }, 1.8);
    crowd.start(); for (const i of rounds.at(-1)) crowd.aim(i, gx, gy + 0.75, gz);
    t.tween(1.8, (p) => { crowd.radius = 0.27 + p * 0.75; crowd.move(p, { spread: 0 }); }); // fame makes it grow
    t.tag("10 of 10!", [gx, gy + 2.6, gz], { className: "big star" });
    t.hint("Remember how it decides: it flips a coin. Can a coin know what Bitcoin does tomorrow, only because it was right ten times?");
    const trust = await t.choose(`${knew ? "You knew it: one is left." : "One is left."} Right ten times in a row. The newspapers call it a genius. Would you give it your money?`, ["Yes, it is a genius", "No, never"], "shock");
    const good = later.filter(Boolean).length;
    t.clear(); t.say("Then watch its next ten days…", trust ? "happy" : "think");
    for (let day = 0; day < DAYS; day += 1) { const hits = later.slice(0, day + 1).filter(Boolean).length; t.sound.play(later[day] ? "right" : "wrong"); t.numbers({ "the genius now": `${hits} right, ${day + 1 - hits} wrong` }); await t.wait(0.42); }
    t.look(`The big fly is the only one of ${count(FLIES)} that was right ten days in a row. Then it flipped its coin for ten more days. The numbers show how often it was right this time.`);
    await t.next(`Right ${good} times out of ten, like any coin. It was never a genius. Halve ${count(FLIES)} flies ten times, and on average one is left.`, "Next", "proud");
    await t.finish("When enough people guess, somebody is always right. So do not ask who was right. Ask how many have tried.", ["luck"], "happy");
  },
};

/* ---------- 4. a rule ---------- */
const NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ruleGame = {
  id: "rule", name: "A rule",
  async play(t) {
    const { dates, returns } = t.data, cut = "2021-01-01", weekday = dates.map((date) => new Date(`${date}T12:00:00Z`).getUTCDay()), by = (test) => NAMES.map((_, day) => M.mean(returns.filter((_, i) => weekday[i + 1] === day && test(dates[i + 1]))));
    const old = by((date) => date < cut), fresh = by((date) => date >= cut), top = (list) => list.indexOf(Math.max(...list)), best = top(old), rank = 1 + fresh.filter((value) => value > fresh[best]).length, week = [1, 2, 3, 4, 5, 6, 0]; // people start their week on Monday
    const towers = new Towers(7, 1.9, 2.6), zero = -2.2, tall = (value) => value * 900, x = (k) => LEFT + 0.9 + k * 2.95, set = (k, value) => { const high = tall(value); towers.mesh.instanceMatrix.array[k * 16 + 13] = zero + Math.min(0, high); towers.raise(k, Math.max(0.06, Math.abs(high))); };
    week.forEach((_, k) => { towers.put(k, x(k), 0); set(k, 0); towers.paint(k, MILK); });
    t.group.add(towers.mesh, mesh(new THREE.BoxGeometry(RIGHT - LEFT + 1, 0.12, 3.2), toy(PAINT.ink), [(LEFT + RIGHT) / 2, zero - 0.06, 0]));
    const names = week.map((day, k) => t.tag(NAMES[day].slice(0, 3), [x(k), FLOOR + 0.1, 2.4], { className: "plain" })), values = week.map(() => t.tag("", new THREE.Vector3(0, 99, 0), { className: "big" }));
    const draw = (list) => week.forEach((day, k) => { set(k, list[day]); values[k].at.set(x(k), zero + Math.max(0, tall(list[day])) + 0.75, 1.4); values[k].text(percent(list[day], 2)); });
    const shine = (day) => week.forEach((one, k) => { towers.paint(k, one === day ? GOLD : MILK); names[k].el.className = one === day ? "star" : "plain"; });
    values.forEach((tag) => { tag.el.hidden = true; });
    t.camera(STAGE_SHOT, 1.6);
    t.look("Seven places, one for every day of the week. In a moment a tower will grow on each. It shows how much Bitcoin rose on that weekday, on average.");
    await t.next("You cannot test a feeling, but you can test a rule. Here is mine: own Bitcoin only on the best day of the week.", "Which day is that?", "proud");
    t.hint("You cannot know this, so just guess. I took all the Mondays of these years and worked out how much the price changed on an average Monday. Then I did the same for every other day of the week.");
    const others = [5, 0, 1, 3].filter((day) => day !== best).slice(0, 2), options = [best, ...others].sort((a, b) => week.indexOf(a) - week.indexOf(b)), right = await t.guess(`I looked at every day until the end of ${Number(cut.slice(0, 4)) - 1}. On which weekday did Bitcoin rise most, on average?`, options.map((day) => NAMES[day]), options.indexOf(best));
    t.sound.play("coin"); values.forEach((tag) => { tag.el.hidden = false; });
    await t.tween(1.8, (p) => draw(old.map((value) => value * p))); shine(best);
    t.look("Every tower is one weekday. The number on top says how much Bitcoin rose on that day, on average. The golden tower is the best one. Below the dark line the price fell.");
    t.hint(`I looked at seven days and picked the one that was best in the past. Is there any reason why ${NAMES[best]}s should be special? And how could we find out whether it goes on, without losing real money?`);
    const eager = await t.choose(`${right ? "Yes," : "It was"} ${NAMES[best]}. ${percent(old[best], 2)} on an average ${NAMES[best]}. So from now on we buy every ${NAMES[(best + 6) % 7]} night and sell every ${NAMES[best]} night?`, ["Yes, let’s get rich", "Wait, test it first"], "cheer");
    await t.next(eager ? "That is how a quant talks. I kept some years hidden from you, so that we can test the rule." : "Slow down. I kept some years hidden from you. Let us test the rule on them first.", `Show me ${cut.slice(0, 4)} until today`, eager ? "proud" : "think");
    t.clear(); t.sound.play("fall");
    await t.tween(2.4, (p) => draw(old.map((value, day) => value + (fresh[day] - value) * p))); shine(top(fresh));
    t.numbers({ [`${NAMES[best]}s until ${Number(cut.slice(0, 4)) - 1}`]: percent(old[best], 2), [`${NAMES[best]}s since ${cut.slice(0, 4)}`]: percent(fresh[best], 2) });
    await t.next(rank === 1 ? `${NAMES[best]} is still on top, but look how much smaller it is. Would you bet your savings on it?` : `Now ${NAMES[top(fresh)]} is the best day, and ${NAMES[best]} is only number ${rank}. I had seven days to choose from and picked the luckiest one, just like the lucky fly.`, "Oh!", "shock");
    await t.finish("And that is what a quant does all day: have an idea, write it down as a rule, and test it on days it has never seen. Most ideas die here, and that costs nothing.", ["rule", "fresh"], "happy");
  },
};

const check = checkpoint({
  id: "basics-check", part: 0, gift: "wheels", hello: "Checkpoint. Answer three questions, and I give you the first part of your own trading robot.",
  questions: [
    ["One Bitcoin goes from $50,000 to $55,000. How much is that in percent?", ["5%", "10%", "50%"], 1, "$5,000 more, and it started at $50,000. That is one tenth: 10%.", "How many dollars more is it? Compare them with the price at the start: how many times does $5,000 fit into $50,000?"],
    ["Your neighbour was right about Bitcoin five days in a row. What do you say?", ["A genius", "How many people guessed?"], 1, "If 32 people flip coins, one of them is right five times in a row.", "Think of the flies with their coins. One of them was right ten times in a row. Did it know anything?"],
    ["What does a quant do with a new idea?", ["Follow the feeling", "Write a rule and test it", "Ask a famous person"], 1, "A rule can be tested on every day in history. A feeling cannot.", "Think of the weekdays. What did we do with my idea before we believed it?"],
  ],
  bye: "Your robot has wheels. Now you know what a price, a bet, luck and a rule are. That is all you need for the first job: the researcher.",
});

export const basics = [priceGame, betGame, luckGame, ruleGame, team, check];
