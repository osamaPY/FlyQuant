// The final test: your own idea. It becomes a strict rule made of blocks. You try it on old days as often as you like,
// then it trades new days once, against the trained fly. At the end blind flies show how much of it was luck.
import * as THREE from "/assets/vendor/three.js";
import { swarm } from "/assets/fly.js";
import * as M from "/assets/maths.js";
import { buildRobot } from "/assets/props.js";
import * as R from "/assets/rules.js";
import { $, make } from "/assets/show.js";
import { Beads, clamp, coin, drawn, mesh, PAINT, Ridge, toy } from "/assets/stage.js";
import { FLOOR, LEFT, percent, RIGHT } from "/assets/story.js";
import { money } from "/assets/watch.js";

const CASH = 10000, FLIES = 300, HUES = { own: PAINT.lime, fall: PAINT.strawberry, out: "#c9c2f2" };
const USUAL = { any: false, then: "own", keep: 1, until: null, otherwise: "out", win: null, lose: null, size: 1, guessed: [] };
const READY = [
  ["Follow the trend", { when: [{ kind: "above", fast: 10, slow: 50 }] }],
  ["Buy the dip", { when: [{ kind: "dip", percent: 20, days: 30 }], until: [{ kind: "high", days: 20 }] }],
  ["Only calm days", { when: [{ kind: "calm", times: 1 }] }],
  ["After three red days", { when: [{ kind: "down", days: 3 }], keep: 5 }],
  ["Only Mondays", { when: [{ kind: "weekday", on: ["Monday"] }] }],
];
// Why an idea cannot be tested. The language model only picks one of these words, the sentences are ours.
const NO = {
  future: "Nobody can know that on the evening itself. A rule may only use what has already happened. When exactly would you buy?",
  news: "My blocks only see old prices and the calendar, no news and no people. What would you see in the price?",
  hold: "That is just holding. It is the rival you have to beat. Give your robot a reason to buy or to sell.",
  other: "Here we only have Bitcoin. Try an idea about its price.",
  blocks: "My blocks cannot say that exactly, and I do not want to bend your idea. Try it with rises, falls, averages, wild or calm days, weekdays or months.",
  unclear: "I found no rule in that. Say when to buy and when to sell, for example: buy after three red days, keep it for a week.",
};
const WORKSHOP = { at: [-1.4, 0.7, 0], w: 27, h: 14, yaw: 0.06, pitch: 0.12, tall: { at: [0.2, 1.7, 0], w: 19.5, h: 17 } };
const TRACK = { at: [0.6, 0.2, 0], w: 27, h: 15, yaw: -0.18, pitch: 0.26, tall: { at: [1.4, 0.8, 0], w: 24.5, h: 17, yaw: -0.1 } };

// Somebody may try fifty ideas, so what is gone also leaves the graphics memory.
const discard = (t, thing) => { t.group.remove(thing); thing.traverse((item) => { item.geometry?.dispose(); item.material?.map?.dispose(); if (item.isInstancedMesh) item.dispose(); }); };

/* ---------- the rule as toy blocks ---------- */
// Letters on a face, as big as they can be.
function letter({ pen, texture, width, height }, text, paper) {
  pen.fillStyle = paper; pen.fillRect(0, 0, width, height); pen.fillStyle = PAINT.ink; pen.textAlign = "center"; pen.textBaseline = "middle";
  let lines, size = 110;
  do {
    size -= 6; pen.font = `${size}px 'Bagel Fat One'`; lines = [""];
    for (const word of text.split(" ")) { const longer = `${lines.at(-1)} ${word}`.trim(); if (pen.measureText(longer).width > width - 70 && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = longer; }
  } while (size > 40 && lines.length * size * 1.12 > height - 30);
  lines.forEach((one, i) => pen.fillText(one, width / 2, height / 2 + (i - (lines.length - 1) / 2) * size * 1.12 + size * 0.05)); texture.needsUpdate = true;
}
// One block for every part of the sentence. Changing a number never changes how many there are.
const plan = (rule) => {
  const start = (text) => text[0].toUpperCase() + text.slice(1), end = rule.until ? `until ${rule.until.map(R.saysBlock).join(" or ")}` : R.inWords("keep", rule.keep), early = ["win", "lose"].filter((name) => rule[name]).map((name) => R.inWords(name, rule[name]));
  return [...rule.when.map((block, i) => [start(`${i ? (rule.any ? "or " : "and ") : "when "}${R.saysBlock(block)}`), PAINT.banana]), [start(`${R.DOES[rule.then]} ${end}`), HUES[rule.then]], ...(early.length ? [[`Stop early after ${early.join(" or ")}`, PAINT.milk]] : []), [start(`otherwise ${R.DOES[rule.otherwise]}`), HUES[rule.otherwise]], [`Bet size ${R.inWords("size", rule.size)}`, PAINT.milk]];
};
function buildBlocks(t, rule, x) {
  const group = new THREE.Group(), many = plan(rule).length, k = Math.min(1, 4 / many), spot = (i) => new THREE.Vector3(x, FLOOR + (1.12 + (many - 1 - i) * 2.34) * k, 0);
  const blocks = plan(rule).map((_, i) => {
    const face = drawn(1024, 280), skin = toy("#ffffff"), one = new THREE.Group();
    one.add(mesh(new THREE.RoundedBoxGeometry(8.3, 2.24, 2, 3, 0.26), skin), mesh(new THREE.PlaneGeometry(7.8, 2.13), new THREE.MeshStandardMaterial({ map: face.texture, roughness: 0.5 }), [0, 0, 1.005]));
    one.position.copy(spot(i)).setY(18); one.scale.setScalar(k); group.add(one);
    return { one, face, skin };
  });
  t.group.add(group);
  const write = () => plan(rule).forEach(([text, paper], i) => { blocks[i].skin.color.set(paper); letter(blocks[i].face, text, paper); });
  write();
  return {
    write,
    async drop() { for (let i = many - 1; i >= 0; i -= 1) { const { one } = blocks[i], { y } = spot(i); t.sound.play("tap"); await t.tween(0.34, (p) => { one.position.y = 18 + (y - 18) * p * p; one.scale.y = p < 1 ? k : 0.9 * k; }, (p) => p); one.scale.y = k; } },
    // One after another they jump into the head.
    async swallow(head) {
      const from = blocks.map(({ one }) => one.position.clone());
      await t.tween(1.3, (p) => blocks.forEach(({ one }, i) => { const own = clamp(p * 1.8 - (i / many) * 0.8, 0, 1); one.position.lerpVectors(from[i], head, own); one.position.y += Math.sin(own * Math.PI) * 3; one.scale.setScalar(Math.max(0.001, k * (1 - own * own * 0.98))); }), (p) => p);
      discard(t, group);
    },
    remove() { discard(t, group); },
  };
}

/* ---------- the rule as sentences ---------- */
const NAMES = { percent: "Percent", days: "Days", fast: "Quick average", slow: "Slow average", times: "Wildness", keep: "Keep the bet", win: "Stop after a win of", lose: "Stop after a loss of", size: "Bet size" };
// Whatever you can change is a button: a word switches when you press it, a number gets a slider. `changed` runs after every change.
function editor(t, rule, { blocks, rule: limits }, changed) {
  const card = make("p", { className: "idea" }), buttons = [];
  const refresh = () => buttons.forEach(({ button, part: { home, name } }) => { button.textContent = R.inWords(name, home[name]); button.classList.toggle("guessed", rule.guessed.includes(name)); });
  const slider = ({ home, name }) => {
    const list = R.CALENDAR[home.kind], [min, max, step] = list ? [0, list.length - 1, 1] : [...(blocks[home.kind] ?? limits)[name]], value = list ? list.indexOf(home.on[0]) : home[name];
    // The quick average must stay quicker than the slow one.
    t.knobs([{ label: list ? "Day or month" : NAMES[name], min: name === "slow" ? home.fast + 1 : min, max: name === "fast" ? Math.min(max, home.slow - 1) : max, step, value, show: (now) => (list ? list[now] : R.inWords(name, now)) }], (now) => {
      const next = list ? [list[now]] : now, same = list ? home.on[0] === next[0] : home[name] === next;
      if (same) return;
      home[name] = next; rule.guessed = rule.guessed.filter((one) => one !== name); refresh(); changed();
    });
  };
  const pick = (button, part) => {
    $("hint").hidden = true; // or there is no room for the slider
    buttons.forEach((other) => other.button.setAttribute("aria-pressed", String(other.button === button)));
    if (part.name !== "then" && part.name !== "otherwise") { slider(part); return; }
    const other = rule[part.name === "then" ? "otherwise" : "then"], sides = Object.keys(R.DOES).filter((side) => side !== other);
    rule[part.name] = sides[(sides.indexOf(rule[part.name]) + 1) % sides.length]; $("knobs").replaceChildren(); refresh(); changed();
  };
  for (const part of R.sentence(rule)) {
    if (typeof part === "string") {
      const mark = /^[,.]/.exec(part)?.[0] ?? "";
      if (mark) card.append(make("span", {}, card.lastChild, mark)); // a comma never starts a line
      card.append(part.slice(mark.length)); continue;
    }
    if (part.name === "on" && part.home.on.length > 1) { card.append(R.inWords("on", part.home.on)); continue; } // several days have no slider
    const button = make("button", { type: "button" }); button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => { t.sound.play("tap"); pick(button, part); });
    buttons.push({ button, part }); card.append(button);
  }
  refresh(); $("prize").replaceChildren(card);
}

/* ---------- the lesson ---------- */
export const finalTest = {
  id: "final-test", name: "Final test", beside: true,
  async play(t) {
    const { data, flies, fly } = t, { days } = data.run, { body: kit } = await t.get("/api/idea"), d = R.open(data), first = days.split.indexOf("exam"), at = (date) => data.dates.indexOf(date), tries = new Set();
    const OLD = { from: at("2015-01-01"), to: at("2022-12-31") }, NEW = { from: at(days.date[first]) + 1, to: at(days.date.at(-1)) + 1 }, moves = ({ from, to }) => data.returns.slice(from - 1, to), dollars = (returns) => Array.from(M.grow(returns), (value) => value * CASH);
    const { group: robot, parts } = buildRobot(), HEAD = new THREE.Vector3(6.2, FLOOR + 5.6, 0), token = coin("₿");
    let turning = false, thinking = false;
    t.every((dt, clock) => { if (t.still) return; if (turning) robot.rotation.y = -0.25 + Math.sin(clock * 0.8) * 0.4; parts[2].rotation.z = thinking ? Math.sin(clock * 13) * 0.07 : 0; });

    /* ----- find an idea and turn it into a rule ----- */
    async function invent(hello) {
      t.cast(fly); t.home(); t.numbers(); robot.position.set(HEAD.x, FLOOR, 0); robot.scale.setScalar(1); t.group.add(robot); turning = true;
      t.camera(WORKSHOP, 1.4);
      for (let text = hello; ;) {
        t.hint(kit.on ? "Write it as you would tell a friend, in any language. DeepSeek, a language model, turns your words into a rule made of blocks. That is all it does: it never trades and it never sees a result. Your text is sent to DeepSeek. No idea yet? Take one of the five below. You can change all of its numbers." : "Take one of the five. In the next step you can change all of its numbers. If you connect a language model, you can also type an idea in your own words. The README of this project says how.");
        const answer = kit.on ? await t.write(text, "buy after 3 red days, keep it a week", "Build it", READY.map(([name]) => name)) : await t.choose(text, READY.map(([name]) => name), "point");
        t.clear();
        let rule;
        if (typeof answer === "number") rule = structuredClone({ ...USUAL, ...READY[answer][1] });
        else {
          t.say("One moment. Your words become a rule…", "think"); thinking = true;
          const reply = await t.until(async (done) => { const response = await fetch("/api/idea", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ words: answer }) }).catch(() => null), body = await response?.json().catch(() => null); done(response?.ok && body ? body : { problem: typeof body?.detail === "string" ? body.detail : "The server did not answer." }); });
          thinking = false;
          if (!reply.rule) { t.sound.play("wrong"); text = reply.problem ? `${reply.problem} You can still take one of the five.` : NO[reply.no]; fly.mood = "worry"; continue; }
          ({ rule } = reply);
        }
        const blocks = buildBlocks(t, rule, t.tall() ? -2.2 : -1.9);
        t.perch(fly, ...(t.tall() ? [-6.4, 7.2] : [-10.4, 3.6]), -3, t.tall() ? 0.62 : 0.8); // out of the way of the stack
        t.say(typeof answer === "number" ? "This is the idea as a strict rule. Now a computer can test it on every day." : rule.guessed.length ? "Your idea as a strict rule. Your words do not say the red numbers, so they are guesses. Is this what you meant?" : "Your idea as a strict rule. Is this what you meant?", "happy");
        editor(t, rule, kit, () => blocks.write()); blocks.drop();
        t.look("An idea can only be tested when every word in it is clear. So each part is a block, and every number is fixed. Press anything yellow to change it.");
        const go = await t.pads(["Put it in the head", "Another idea"]);
        t.clear(); $("prize").replaceChildren();
        if (go) { blocks.remove(); text = "Then tell me another one. When should your robot own Bitcoin?"; continue; }
        await blocks.swallow(HEAD); t.sound.play("win"); await t.tween(0.5, (p) => parts[2].scale.setScalar(1 + Math.sin(p * Math.PI) * 0.25));
        return rule;
      }
    }

    /* ----- old days: try as often as you like ----- */
    async function practise(rule) {
      const scene = new THREE.Group(), n = OLD.to - OLD.from + 1, STRIDE = 5, points = Math.floor(n / STRIDE) + 1, held = dollars(moves(OLD)), low = Math.log(1500), high = Math.log(Math.max(...held) * 9), x = (i) => LEFT - 1 + ((RIGHT + 0.8 - LEFT) * i) / n, y = (value) => FLOOR + 0.12 + 10 * clamp((Math.log(Math.max(value, 1)) - low) / (high - low), 0, 1);
      const mine = new Ridge(points, { depth: 2.6 }), other = new Ridge(points, { depth: 1.8, color: "#a79be6" }), hues = Object.fromEntries(Object.entries({ 1: HUES.own, 0: "#efe8d6", [-1]: HUES.fall }).map(([side, hue]) => [side, new THREE.Color(hue)]));
      for (let i = 0; i < points; i += 1) other.set(i, x(i * STRIDE), y(held[i * STRIDE]), -1.9);
      scene.add(mine.mesh, other.done().mesh, token); t.group.add(scene); token.scale.setScalar(0.62); token.position.set(x(n) - 0.4, y(held.at(-1)) + 1, -1.9);
      const tags = [2015, 2017, 2019, 2021].map((year) => t.tag(String(year), [x(at(`${year}-01-01`) - OLD.from), FLOOR - 0.3, 3], { className: "plain" })), sign = t.tag("", new THREE.Vector3(), { className: "star" }); tags.push(sign, t.tag("just holding", [x(n) - 2.4, y(held.at(-1)) + 2.1, -1.9], { className: "plain" }));
      turning = false; robot.rotation.y = 0.5; robot.scale.setScalar(0.3); t.perch(fly, ...(t.tall() ? [-6.2, 8.2] : [-11, 5]), -2, 0.24);
      const test = () => {
        const run = R.follow(rule, d, OLD.from, OLD.to), list = dollars(run.returns), luck = R.blind(run.sides, moves(OLD), 200); tries.add(R.speak(R.sentence(rule)));
        for (let i = 0; i < points; i += 1) { const day = i * STRIDE; mine.set(i, x(day), y(list[day]), 1.2); mine.tint(i, hues[Math.sign(run.sides[Math.max(0, day - 1)])]); }
        mine.done(); robot.position.set(x(n) - 0.3, y(list.at(-1)), 1.2); sign.at.set(x(n) - 1.6, y(list.at(-1)) + 3.2, 1.2); sign.text("your robot"); fly.mood = list.at(-1) >= held.at(-1) ? "cheer" : list.at(-1) >= CASH ? "happy" : "worry";
        t.numbers({ "your $10,000 became": money(list.at(-1)), "just holding": money(held.at(-1)), "your worst drop": percent(M.worstDrop(list)) });
        $("talk").textContent = !run.trades ? "This never happened in eight years, so your robot did nothing. Change a number." : !luck ? "Your robot made the same bet every single day. That is no choice yet. Change something." : `Try ${tries.size}: better than ${Math.round(luck.share * 100)} of 100 blind flies.${tries.size > 1 ? ` After ${tries.size} tries, luck alone can reach ${Math.floor(R.luckyShare(tries.size) * 100)}.` : ""}`;
      };
      t.camera(TRACK, 1.6); mine.grow(0); other.grow(0); test(); t.say("The years 2015 to 2022. Your robot trades them now, day by day.", "happy");
      await t.tween(2.6, (p) => { mine.grow(Math.max(0.003, p)); other.grow(Math.max(0.003, p)); }, (p) => p);
      editor(t, rule, kit, test); test();
      t.look("The hill in front is your robot’s money, the violet one behind is just holding. Green: it owned Bitcoin. Red: it bet on a fall. White: it stayed out. Now press a yellow number and pull its slider. The blind flies bet just as often and just as long as your robot, but on random days. A rule that knows something beats most of them. But every change is another try, and the best of many tries always looks clever.");
      const pressed = await t.pads(["Lock it, then race", "Another idea"]);
      t.clear(); $("prize").replaceChildren(); t.numbers(); tags.forEach((tag) => tag.remove()); discard(t, scene);
      return pressed === 0;
    }

    /* ----- new days: once ----- */
    async function race(rule) {
      const run = R.follow(rule, d, NEW.from, NEW.to), mine = dollars(run.returns), n = mine.length - 1, scene = new THREE.Group(); t.group.add(scene);
      const roads = [["You", mine, PAINT.banana, robot], ["Trained fly", [CASH, ...days.equity.slice(first)], PAINT.strawberry, flies.trader], ["Just holding", [CASH, ...days.buy_hold.slice(first)], "#c9c2f2", token]], floor = 2500, high = Math.max(...roads.flatMap(([, list]) => list)) * 1.05, x = (i) => LEFT - 1 + ((RIGHT + 0.6 - LEFT) * i) / n, y = (value) => -4.7 + (7.4 * Math.log(Math.max(value, floor) / floor)) / Math.log(high / floor);
      // All start with the same money. The lowest finisher drives in front, so no road hides another.
      const finish = roads.map(([, list]) => list.at(-1)), lanes = roads.map(([name, list, color, rider], i) => {
        const z = 4.6 - finish.filter((value) => value < finish[i]).length * 4.4, ridge = new Ridge(n + 1, { color, depth: 1.9 });
        list.forEach((value, day) => ridge.set(day, x(day), y(value), z));
        scene.add(ridge.done().mesh); ridge.grow(0);
        return { name, list, ridge, z, rider, tag: t.tag(name, new THREE.Vector3(0, 99, 0), { className: ["star", "bad", "plain"][i] }) };
      });
      robot.rotation.y = 0.9; robot.scale.setScalar(0.34); token.scale.setScalar(0.66); scene.add(token);
      t.cast(fly, flies.trader); t.perch(fly, ...(t.tall() ? [-6, 9.4] : [-11, 4.6]), -3, 0.26); Object.assign(flies.trader, { size: 0.17, airborne: true, speed: 14, gaze: null, turn: 0.7 });
      t.camera({ at: [0.4, -0.2, 0], w: 27, h: 15.5, yaw: -0.3, pitch: 0.48, tall: { at: [1.6, 0.6, 0], w: 25, h: 18, yaw: -0.12 } }, 1.4);
      t.say(`Locked after ${tries.size === 1 ? "one try" : `${tries.size} tries`}. Now the years ${days.date[first].slice(0, 4)} to ${days.date.at(-1).slice(0, 4)}. Your robot has never seen them, and it gets one single run.`, "cheer");
      await t.tween(11, (p) => {
        const now = Math.min(n, Math.round(p * n));
        lanes.forEach(({ list, ridge, z, rider, tag }) => {
          ridge.grow(Math.max(0.002, now / n));
          const across = x(now), up = y(list[now]);
          if (rider === flies.trader) { rider.goTo(across, up + 1.5, z); if (now % 40 === 0) rider.mood = list[now] >= list[Math.max(0, now - 40)] ? "happy" : "worry"; } else { rider.position.set(across, up + (rider === token ? 1.05 : 0), z); if (rider === token) rider.rotation.y = now * 0.06; }
          tag.at.set(across, up + 3.5, z);
        });
        t.numbers({ date: t.longDate(data.dates[NEW.from - 1 + now]), ...Object.fromEntries(lanes.map(({ name, list }) => [name, money(list[now])])) });
      }, (p) => p);
      const place = 1 + finish.filter((value) => value > finish[0]).length, mood = finish[0] < 1 ? "shock" : ["cheer", "happy", "sad"][place - 1];
      flies.trader.mood = finish[1] >= Math.max(...finish) ? "proud" : "calm"; t.sound.play(place === 1 ? "win" : "coin");
      t.numbers({ "your $10,000 became": money(finish[0]), "the trained fly": money(finish[1]), "just holding": money(finish[2]), "your worst drop": percent(M.worstDrop(mine)) });
      t.look("Three roads through the same real days. Yellow is your robot, red is the trained fly, and the pale one is just holding. The higher the road, the more money. All three began with $10,000.");
      await t.next(finish[0] < 1 ? "Your robot went broke, because its bets were too big. Every quant learns this once. Here it was free." : [`Your robot won. ${tries.size > 1 ? "But was that skill or luck?" : "Skill or luck?"}`, "Second place. Did your rule know something, or was it luck?", "Third place. That happens to the best quants, and it is why they test before they bet."][place - 1], "Ask the blind flies", mood);
      t.clear(); lanes.forEach(({ tag }) => tag.remove()); discard(t, scene); t.cast(fly); t.numbers();
      return { run, mine };
    }

    /* ----- skill or luck? ----- */
    async function judge({ run, mine }) {
      const luck = R.blind(run.sides, moves(NEW), FLIES);
      if (!luck) { await t.next(run.trades ? "Your robot made the same bet on every single day. So it never chose anything, and there is nothing to compare." : "What your rule waits for never happened in these years. So your robot did nothing at all.", "I see", "think"); return; }
      const scene = new THREE.Group(), fees = Math.log(mine.at(-1) / CASH || 1e-9) - luck.mine, all = [luck.mine, ...luck.others], low = Math.min(...all), high = Math.max(...all), BINS = 24, bin = (value) => Math.min(BINS - 1, Math.floor(((value - low) / (high - low || 1)) * BINS)), x = (k) => LEFT + 0.2 + ((RIGHT - LEFT - 0.4) * k) / (BINS - 1), filled = Array(BINS).fill(0);
      const { geometry, material } = swarm(), crowd = new Beads(FLIES, 0.36, geometry, material), good = new THREE.Color("#b8f08a"), better = new THREE.Color("#ff9db0");
      luck.others.forEach((value, i) => { const k = bin(value), place = filled[k]; filled[k] += 1; crowd.now.set([x(k), 16, -1], i * 3); crowd.aim(i, x(k), FLOOR + 0.36 + Math.floor(place / 4) * 0.72, 1.6 - (place % 4) * 0.8, place / 60); crowd.paint(i, value < luck.mine ? good : better); });
      crowd.start(); crowd.move(0); scene.add(crowd.mesh); t.group.add(scene, robot);
      const spot = x(bin(luck.mine)); robot.scale.setScalar(0.42); robot.rotation.y = 0; robot.position.set(spot, FLOOR, 4.6); t.home();
      const tags = [t.tag("your robot", [spot, FLOOR + 4, 4.6], { className: "star" }), t.tag(money(CASH * Math.exp(low + fees)), [x(0), FLOOR - 0.3, 5], { className: "plain" }), t.tag(money(CASH * Math.exp(high + fees)), [x(BINS - 1), FLOOR - 0.3, 5], { className: "plain" })];
      t.camera({ at: [0, -0.6, 0], w: 28, h: 13.5, yaw: 0, pitch: 0.16, tall: { at: [2.4, 0.6, 0], w: 24, h: 17 } }, 1.4);
      t.say(`Here come ${FLIES} blind flies. They made the same bets as your robot, just as many and just as long, but on random days.`, "point");
      await t.tween(3, (p) => crowd.move(p, { spread: 0.7 }), (p) => p);
      const share = Math.round(luck.share * 100);
      t.numbers({ "your robot beat": `${share} of 100`, "quants ask for": "95 of 100" });
      t.look(`Every small fly is one blind fly. Far left ended with the least money, far right with the most. The green ones did worse than your robot, the red ones better. If your rule knows nothing, it lands somewhere in the middle, like any of them.`);
      await t.next(share >= 95 ? "Hardly any blind fly did better. That is a real hint that your rule knows something. But it is one test on one coin, so keep doubting." : share >= 60 ? "Better than most blind flies. But so many of them did better by pure chance that this can easily be luck." : share >= 40 ? "Right in the middle. Your rule picked its days about as well as a blind fly." : "Most blind flies did better, only by chance. On these days your rule was worse than guessing.", "I see", share >= 95 ? "cheer" : share >= 60 ? "think" : "worry");
      tags.forEach((tag) => tag.remove()); discard(t, scene); t.numbers();
    }

    let hello = "Your robot is finished, but its head is empty. Now you are the quant: when should it own Bitcoin?";
    for (;;) {
      let rule = await invent(hello);
      while (!(await practise(rule))) rule = await invent("What is your next idea? When should your robot own Bitcoin?");
      await judge(await race(rule));
      if (!(await t.next("Do you want to race again? You know these years now, so from here on it is only for fun.", ["Finish", "Another idea"], "happy"))) break;
      hello = "What is your next idea? When should your robot own Bitcoin?";
    }
    t.home(); robot.position.set(HEAD.x, FLOOR, 0); robot.scale.setScalar(1); t.group.add(robot); turning = true; t.camera(WORKSHOP, 1.4);
    await t.finish("An idea, a strict rule, old days to try it on, and one honest test. That is the whole job of a quant. The cleanest test of all starts tomorrow, because nobody has seen that day yet.", [], "cheer");
  },
};
