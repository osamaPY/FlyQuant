// The developer: clean data, a model, honest training and careful orders. A good idea dies in a bad machine.
import * as THREE from "/assets/vendor/three.js";
import { bubble } from "/assets/fly.js";
import * as M from "/assets/maths.js";
import { plinth } from "/assets/props.js";
import { clamp, gloss, limb, mesh, metal, PAINT, Ridge, Towers, toy } from "/assets/stage.js";
import { checkpoint, FLOOR, LEFT, RIGHT, STAGE_SHOT } from "/assets/story.js";
import { KNOBS, loud, VOTES, voteTowers } from "/assets/watch.js";

const UP = new THREE.Color(PAINT.lime), DOWN = new THREE.Color(PAINT.strawberry), GOLD = new THREE.Color(PAINT.banana);
const count = (value) => value.toLocaleString("en-US");

/* ---------- 1. data ---------- */
const dataGame = {
  id: "data", name: "Data",
  async play(t) {
    const { bitcoin, dates, returns } = t.data, week = (date) => bitcoin.slice(dates.indexOf(date), dates.indexOf(date) + 5);
    const ROUNDS = [
      ["2023-10-01", (list) => list, 0, "Good. Real prices are always a little bumpy.", "Compare each day with its neighbour. Is one price suddenly ten times smaller? Is it the same number again and again? If not, it is probably just normal life."],
      ["2021-05-03", (list) => list.map((price, i) => (i === 2 ? price / 10 : price)), 1, "Broken. Somebody lost a digit on the way.", "Read the five prices. Could Bitcoin lose nine tenths of its price in one day, and have it all back on the next?"],
      ["2022-07-01", (list) => list.map(() => list[0]), 1, "Broken. The same price for five days: the feed froze.", "Read the five prices. People trade Bitcoin every second, day and night. Can it cost exactly the same for five days?"],
      ["2020-03-10", (list) => list, 0, "It is real: 12 March 2020. Delete it, and your robot never learns that crashes exist.", "That is a big fall. But look at the days after it, and at the date. A typing mistake would be gone on the next day. Is this one gone?"],
    ];
    const belt = new THREE.Group(), stripes = [];
    belt.add(mesh(new THREE.RoundedBoxGeometry(25, 1, 5, 4, 0.45), gloss("#241c5c"), [3.6, FLOOR + 0.5, 0]), ...[2.45, -2.45].map((z) => mesh(new THREE.RoundedBoxGeometry(25.3, 0.4, 0.34, 3, 0.16), metal("#c9d0f2"), [3.6, FLOOR + 1, z])));
    for (let i = 0; i < 14; i += 1) { stripes.push(mesh(new THREE.BoxGeometry(0.5, 0.06, 4.2), toy("#4b3fa8"), [0, FLOOR + 1.02, 0])); belt.add(stripes[i]); }
    let speed = 0, roll = 0;
    t.every((dt) => { roll = (roll + dt * speed) % 1.7; stripes.forEach((stripe, i) => { stripe.position.x = -8.2 + i * 1.7 + 1.7 - roll; }); });
    t.group.add(belt); t.camera(STAGE_SHOT, 1.6);
    t.look("This belt brings prices to my machine, five days at a time. Every yellow tower is one day: the taller it is, the higher the price. The price stands on top, the date below.");
    await t.next("I am the developer. My machines believe everything you feed them, so I check it first. I broke some of these prices on purpose. Find them.", "Start the belt", "point");

    let hits = 0;
    for (const [date, twist, broken, why, hint] of ROUNDS) {
      const prices = twist(week(date)), most = Math.max(...prices), crate = new THREE.Group(), first = dates.indexOf(date);
      prices.forEach((price, i) => { const tall = 0.25 + (price / most) * 6; crate.add(mesh(new THREE.RoundedBoxGeometry(2.1, tall, 2.1, 3, 0.18), gloss(PAINT.banana), [(i - 2) * 2.9, tall / 2, 0])); });
      crate.position.set(30, FLOOR + 1.05, 0); t.group.add(crate);
      const tags = prices.flatMap((price, i) => [t.tag(t.money(price), [(i - 2) * 2.9, 0.95 + (price / most) * 6, 1], { node: crate }), t.tag(t.longDate(dates[first + i]).replace(/ \d{4}$/, ""), [(i - 2) * 2.9, -0.55, 2.6], { node: crate, className: "plain" })]);
      t.clear(); speed = 9; t.say("Next five days…", "happy");
      await t.tween(1.5, (p) => { crate.position.x = 30 - 27.2 * p; }); speed = 0;
      t.hint(hint);
      const good = await t.guess(`Five days of Bitcoin, from ${t.longDate(date)}. Good data or broken data?`, ["Good", "Broken"], broken);
      hits += good; t.numbers({ "right so far": `${hits} of ${ROUNDS.length}` });
      if (broken) crate.children.forEach((box) => box.material.color.copy(DOWN));
      await t.next(why, "Next", good ? "happy" : "worry");
      tags.forEach((tag) => tag.remove()); t.clear(); speed = broken ? 0 : 9;
      if (broken) t.sound.play("fall");
      await t.tween(1, (p) => { if (broken) { crate.position.z = p * 16; crate.position.y = FLOOR + 1.05 - p * p * 26; crate.rotation.x = p * 2.4; } else { crate.position.x = 2.8 - p * 22; crate.scale.setScalar(1 - p * 0.98); } });
      t.group.remove(crate);
    }

    // The robot that knows tomorrow. Heights are on a log scale: every step is ten times more money.
    t.group.remove(belt); t.numbers(); t.home();
    const peek = returns.reduce((sum, r) => sum + Math.log10(1 + Math.max(0, r)), 0), hold = Math.log10(M.grow(returns).at(-1)), step = 1.7;
    // The same robot without the bug: own Bitcoin today only if it rose yesterday, and pay the fees.
    const honest = M.grow(returns.slice(1).map((r, i) => { const now = returns[i] > 0, before = returns[i - 1] > 0; return (now ? r : 0) - (now !== before ? M.FEE : 0); })).at(-1);
    const pair = [[hold, 0.6, PAINT.sky], [peek, 5.4, PAINT.banana]].map(([power, x, color]) => { const tower = mesh(new THREE.BoxGeometry(3, 1, 3), toy(color, { roughness: 0.35 }), [x, FLOOR, 0]); t.group.add(tower); return { tower, tall: power * step }; });
    const raise = ({ tower, tall }, p) => { tower.scale.y = Math.max(0.01, tall * p); tower.position.y = FLOOR + tower.scale.y / 2; };
    raise(pair[1], 0);
    t.tag("Just holding", [0.6, FLOOR + 0.6, 1.7]); t.tag("Magic robot", [5.4, FLOOR + 0.6, 1.7], { className: "star" });
    t.say("The data is clean. Now look at this new robot. We test it on the same old prices…", "happy");
    await t.tween(1.2, (p) => raise(pair[0], p));
    t.look("How much money $1 became. The scale is squeezed: every step up means ten times more money. So a tower that is only a little taller stands for very much more.");
    await t.next(`Holding Bitcoin turned $1 into $${Math.round(10 ** hold)}. And the new robot?`, "Run it", "point");
    t.clear(); t.sound.play("fall"); t.say("Wait. It does not stop. Why does it not stop?", "shock");
    const top = FLOOR + pair[1].tall;
    t.camera({ at: [3, top - 5, 0], w: 24, h: 14, yaw: 0.3, pitch: -0.12, tall: { at: [4.6, top - 5, 0], w: 16, h: 14 } }, 3.4);
    t.fly.speed = 1.6; t.fly.goTo(0.2, top - 2, 2);
    await t.tween(3.2, (p) => raise(pair[1], p));
    t.numbers({ "$1 became": `$${Math.round(10 ** (peek - 21))} sextillion` });
    t.hint("Look at what it did: it owned Bitcoin on every single day that went up, and never on a day that went down. How could anybody know that in the morning?");
    const right = await t.guess("That is more money than there is on Earth. What is its secret?", ["It is a genius", "It has a bug"], 1);
    await t.next(`${right ? "Right." : "No."} It read tomorrow’s price before it traded today. This bug is called look-ahead bias.`, "Fix the bug", "worry");
    t.clear(); t.home(); t.camera(STAGE_SHOT, 2.2); t.sound.play("fall");
    const real = Math.max(0.04, (Math.log10(Math.max(honest, 1e-3)) * step) / pair[1].tall);
    await t.tween(2, (p) => raise(pair[1], 1 + (real - 1) * p));
    t.numbers({ "just holding, $1 became": `$${Math.round(10 ** hold)}`, "fixed robot, $1 became": `$${honest < 10 ? honest.toFixed(2) : Math.round(honest)}` });
    await t.next(honest > 10 ** hold ? "Fixed: now it uses yesterday’s price only. Still fine, but no magic." : "Fixed: now it uses yesterday’s price only. The magic is gone, and it even loses to just holding.", "Next", "think");
    await t.finish("When a backtest looks like magic, do not celebrate. Look for the bug.", ["clean", "lookahead"], "proud");
  },
};

/* ---------- 2. one neuron ---------- */
// A real neuron with its loudest partners on a real day, built big. The sliders change how loud the partners are, and the sum follows the rule of the model.
const neuronGame = {
  id: "neuron", name: "One neuron",
  async play(t) {
    const { brain } = t, day = t.about(t.about.worst), [change, trend, wild] = day.features, ask = async (id) => (await t.get(`/api/neuron/${id}?change=${change}&trend=${trend}&wild=${wild}`)).body;
    const { body: bytes } = await t.get(`/api/firing?day=${day.index}`, "arrayBuffer"), loudness = new Uint8Array(bytes, 7 * brain.count, brain.count);
    // Look for a neuron that shows both sides well: at least two partners push it up, two hold it down, and none of the five is too quiet to see.
    const voters = brain.parts.neck.filter((one) => loudness[one] > 90), add = (list) => list.reduce((all, value) => all + value, 0);
    let best = null;
    for (let i = 0; i < voters.length && !(best?.fit > 0.1); i += 24) {
      const ids = voters.slice(i, i + 24), sums = await Promise.all(ids.map(ask));
      sums.forEach((sum, k) => {
        const pushes = sum.loudest.map(({ push }) => push), golds = pushes.filter((push) => push > 0), reds = pushes.filter((push) => push < 0), up = add(golds), down = add(reds), rest = sum.heard - up - down + sum.bias + sum.input;
        const fit = golds.length > 1 && reds.length > 1 && pushes.length === 5 && up + down + rest > 0 ? Math.min(...pushes.map(Math.abs)) : -1;
        if (!best || fit > best.fit) best = { id: ids[k], sum, up, down, rest, fit };
      });
    }
    const { id, sum, up, down, rest } = best, points = (value) => `${value < 0 ? "−" : ""}${Math.round(Math.abs(value) * 1000)}`, plus = (value) => `${value > 0 ? "+" : ""}${points(value)}`;

    const centre = new THREE.Vector3(3.8, 0.4, 0), big = new THREE.Group(), glow = (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.2, roughness: 0.35 }), core = mesh(new THREE.IcosahedronGeometry(1.25, 4), glow("#fff1c9"), centre.toArray()), shell = bubble([2, 2, 2], "#8f86ff");
    shell.position.copy(centre); big.add(core, shell); t.group.add(big);
    const base = t.tall() ? [0.8, 1.3, -1, 0] : [1, 0, 0, 0]; big.scale.setScalar(base[0]); big.position.set(...base.slice(1)); // on a phone the fly needs the corner above it
    // Little lights run along a cable, more of them when the sender is louder.
    const cable = (from, to, color, bend) => {
      const middle = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, bend, 0.6)), curve = new THREE.CatmullRomCurve3([from, middle, to]), sparks = Array.from({ length: 9 }, () => mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color })));
      big.add(mesh(limb([from.toArray(), middle.toArray(), to.toArray()], [0.2, 0.12, 0.2]), gloss(color, { roughness: 0.6 })), ...sparks);
      const line = { loud: 0 };
      t.every((dt, clock) => sparks.forEach((spark, i) => { const p = ((t.still ? 0 : clock * 0.45) + i / sparks.length) % 1; spark.visible = i < Math.round(line.loud * sparks.length); spark.position.copy(curve.getPointAt(p)); spark.scale.setScalar(0.6 + Math.sin(p * Math.PI) * 0.9); }));
      return line;
    };
    const friends = [...sum.loudest].sort((a, b) => b.push - a.push).map((friend, i) => {
      const color = friend.push > 0 ? "#ffc928" : "#ff4668", at = new THREE.Vector3(-3.7 + Math.abs(i - 2) * 0.5, 5.2 - i * 2.35, 0), ball = mesh(new THREE.IcosahedronGeometry(0.62, 3), glow(color), at.toArray()), toward = centre.clone().sub(at).normalize();
      big.add(ball);
      return { ...friend, ball, line: cable(at.clone().addScaledVector(toward, 0.6), centre.clone().addScaledVector(toward, -1.9), color, (2 - i) * 0.35), tag: t.tag(plus(friend.push), [at.x - 0.2, at.y + 1, 0.6], { className: friend.push > 0 ? "star" : "bad", node: big }) };
    });
    const voice = cable(centre.clone().add(new THREE.Vector3(1.9, 0, 0)), new THREE.Vector3(11.4, -1.2, 0), "#dfe6ff", 0.9), most = Math.max(...friends.map(({ rate }) => rate));
    const sign = t.tag("", [centre.x, centre.y + 2.6, 0.6], { className: "big", node: big }), after = (all) => (1 - sum.leak) * sum.before + sum.leak * Math.tanh(Math.max(0, all));
    let quiet = false;
    const feel = (gold, red) => {
      const all = up * gold + down * red + rest, now = all > 0 ? after(all) : 0;
      friends.forEach(({ ball, line, push, rate, tag }) => { const share = push > 0 ? gold : red; line.loud = Math.min(1, (rate / most) * share * 0.75 + (share && rate ? 0.12 : 0)); ball.material.emissiveIntensity = 0.1 + line.loud; tag.text(plus(push * share)); });
      quiet = all <= 0; voice.loud = quiet ? 0 : clamp(0.25 + now * 4, 0.2, 1); core.material.emissiveIntensity = quiet ? 0 : 0.35 + voice.loud; core.scale.setScalar(quiet ? 0.55 : 0.75 + voice.loud * 0.35);
      sign.text(quiet ? "silent" : "loud!"); sign.el.className = quiet ? "big" : "big star";
      return { all, gold: up * gold, red: down * red };
    };
    feel(1, 1); friends.forEach(({ tag }) => { tag.el.hidden = true; });
    t.camera({ at: [0.6, 0.6, 0], w: 30, h: 14, yaw: 0.06, pitch: 0.06, tall: { at: [2.4, 1.6, 0], w: 22, h: 18 } }, 1.6);
    t.look("The big ball is one neuron of my brain. The five small balls are the neurons it listens to most, and the cables are their connections. In a real fly all of this is far too small to see.");
    await t.next(`A brain is made of neurons, tiny living wires. This is one of mine, made very big. It is real, and its name is ${brain.describe(id).title}.`, "What does it do?", "point");
    friends.forEach(({ tag }) => { tag.el.hidden = false; });
    t.look("The number at each small ball says how strongly it pushes. Gold pushes the big neuron up, red holds it down. All of it is computed for one real day, the worst crash of Bitcoin.");
    await t.next("It listens to other neurons. Gold ones push it up, red ones hold it down. More little lights mean: louder.", "And then?", "happy");
    let won = false;
    t.hint("Watch the number “all together”. It is the gold ones, the red ones and the quiet rest in one sum. Turn the gold ones down, or the red ones up, until it falls below zero.");
    await t.slide("It adds everything up. Above zero, it gets loud and tells the next ones. Below zero, it goes silent. Can you silence it?", [{ label: "Gold ones", min: 0, max: 2, step: 0.1, value: 1, show: (value) => `${Math.round(value * 100)}%` }, { label: "Red ones", min: 0, max: 2, step: 0.1, value: 1, show: (value) => `${Math.round(value * 100)}%` }], (gold, red) => {
      const now = feel(gold, red), [ups, downs, all] = [now.gold, now.red, now.all].map((value) => Math.round(value * 1000) / 1000);
      t.numbers({ "gold ones": plus(ups), "red ones": plus(downs), "the quiet rest": plus(all - ups - downs), "all together": plus(all) }); // so that the rounded numbers add up too
      if (quiet && !won) { won = true; t.sound.play("win"); t.say("Silent. The sum is not above zero any more.", "cheer"); }
    }, "I get it");
    feel(1, 1); t.numbers();
    await t.next("That is all one neuron can do: add up, and be loud or quiet. It has no idea what a Bitcoin is. So how can a brain think?", "Tell me", "think");

    // From one neuron to all of them.
    t.clear(); for (const tag of [...t.tags()]) tag.remove();
    await t.tween(1.1, (p) => { big.scale.setScalar(base[0] * (1 - p * 0.97)); big.position.set(base[1] + centre.x * p * 0.9, base[2] + 1.4 * p, 0); });
    big.visible = false; const seat = hologram(t, [3.6, 1, 0], 1.2);
    t.tween(0.8, (p) => seat.scale.setScalar(Math.max(0.01, 1.2 * p)));
    t.say(`Wire ${count(brain.count)} of them together, exactly like in a real fruit fly…`, "cheer");
    await t.think(bytes, 6, day);
    await t.finish("…and when news comes in at the eyes, a wave runs through all of them, down to the neck. Nobody in there knows the answer. The wave is the thinking.", ["neuron"], "happy");
  },
};

/* ---------- 3. the brain is the model ---------- */
function hologram(t, at, size) {
  const seat = new THREE.Group();
  seat.position.set(...at); seat.scale.setScalar(size);
  seat.add(bubble([5.7, 4, 3.5], "#8f86ff")); t.group.add(seat); t.hologram(seat);
  const foot = plinth("#241c5c", 3.4 * size); foot.scale.y = 0.55; foot.position.set(at[0], FLOOR + 0.36, at[2]);
  t.group.add(foot, mesh(new THREE.CylinderGeometry(2.4 * size, 2.4 * size, 0.04, 56), new THREE.MeshBasicMaterial({ color: "#8f86ff" }), [at[0], FLOOR + 0.73, at[2]]));
  t.every((dt, clock) => { if (!t.still) seat.position.y = at[1] + Math.sin(clock * 1.3) * 0.14; });
  return seat;
}

const brainGame = {
  id: "brain", name: "The brain",
  async play(t) {
    const { brain } = t, seat = hologram(t, [1.4, 1, 0], 1.2), towers = voteTowers(t, 8.6, 1, FLOOR, 6.4);
    const ask = async (values) => { const { body: bytes } = await t.get(`/api/think?change=${values[0]}&trend=${values[1]}&wild=${values[2]}`, "arrayBuffer"); return { bytes, info: { features: values }, winner: loud(new Float32Array(bytes.slice(-96))).winner }; };
    const reveal = async ({ bytes, info }, seconds) => { t.steps((at) => towers.show(Math.max(1, Math.round(at)))); await t.think(bytes, seconds, info); };
    t.camera({ at: [0.4, 0.4, 0], w: 30, h: 14.5, yaw: 0.1, pitch: 0.12, tall: { at: [2.7, 2.6, 0], w: 24.5, h: 19 } }, 1.8);
    // What can this brain do? Ask it about 27 kinds of days, so the challenge below is always possible.
    const corners = [-2.5, 0, 2.5], kinds = await Promise.all(corners.flatMap((a) => corners.flatMap((b) => corners.map((c) => ask([a, b, c])))));
    const normal = kinds[13], often = [0, 1, 2].map((vote) => kinds.filter(({ winner }) => winner === vote).length), goal = [0, 1, 2].filter((vote) => vote !== normal.winner && often[vote]).sort((a, b) => often[a] - often[b])[0];
    reveal(normal, 1.6);
    t.look("My real brain in a glass bubble, seen from the front: an eye on each side, the middle between them, the neck below. Every thin line is one real neuron. It lights up when it is louder than on a calm day.");
    await t.next(`Here is my whole machine: ${count(brain.count)} neurons and ${count(t.data.run.connections)} connections. It is a real piece of a fruit fly’s brain, which has ${count(t.data.run.whole_brain)} neurons.`, "Next", "proud");

    // Where the three numbers go in, on the left half of the brain.
    const { pool } = brain.meta.neurons, doors = [["luminance", "today", 2.1], ["motion", "last 10 days", 0], ["on_off", "wildness", -2.1]].map(([name, text, lift]) => { const at = brain.middle(brain.parts.eyes.filter((id) => pool[id] === name), -1); at.y += lift; return t.tag(text, at, { node: seat }); });
    await t.next("Every night it gets three numbers, right into the eyes: what Bitcoin did today, in the last 10 days, and how wild it is.", "And what comes out?", "point");
    const vote = "At the end of the wave sit three groups of neurons. We named them Buy, Hold and Sell. The loudest group decides.";
    // Only the newest question matters: while one is on its way, remember just the last one asked.
    let busy = false, wanted = null, won = false;
    const fire = async (values) => {
      wanted = values;
      if (busy) return;
      busy = true;
      while (wanted) {
        const now = wanted; wanted = null;
        const answer = await ask(now);
        await reveal(answer, 0.7);
        if (!won && answer.winner === goal) { won = true; t.sound.play("win"); t.say(`Now “${VOTES[goal][0]}” is the loudest.`, "cheer"); }
      }
      busy = false;
    };
    await t.next(vote, "Let me try", "happy");
    const easy = kinds.filter(({ winner }) => winner === goal).map(({ info }) => info.features).sort((a, b) => a.filter(Boolean).length - b.filter(Boolean).length)[0];
    t.hint(`Each slider changes one of my three numbers. Move them one at a time and watch the three towers.${easy ? ` I tried 27 kinds of days before you came. “${VOTES[goal][0]}” won ${often[goal] > 1 ? `on ${often[goal]} of them, for example` : "on only one of them"}: ${KNOBS.map(({ label, show }, i) => `${label} “${show(easy[i])}”`).join(", ")}.` : ""}`);
    await t.slide(goal === undefined ? "Invent your own day. Every light is computed for your numbers, right now." : `Invent your own day and watch the wave. Can you make “${VOTES[goal][0]}” the loudest?`, KNOBS, (...values) => fire(values), "Next");
    doors.forEach((tag) => tag.remove());
    await t.finish("Something that turns numbers into a decision is called a model. The wiring of this one is real and the wave is computed. That a neuron means “buy” is our invention.", ["model"], "happy");
  },
};

/* ---------- 4. training ---------- */
const trainingGame = {
  id: "training", name: "Training",
  async play(t) {
    const { lessons: { lessons, best, training }, run } = t.data, n = lessons.length, years = (split) => `${run.days.date[run.days.split.indexOf(split)].slice(0, 4)} to ${run.days.date[run.days.split.lastIndexOf(split)].slice(0, 4)}`, points = (score) => Math.round(score * 100);
    hologram(t, [2.7, 3, -3.2], 0.72);
    const scores = lessons.flatMap((lesson) => [lesson.school, lesson.practice]), low = Math.min(...scores, 0), high = Math.max(...scores, 0.01), x = (i) => LEFT + ((RIGHT - LEFT) * i) / (n - 1), y = (score) => FLOOR + 0.4 + (5 * (score - low)) / (high - low);
    const ridges = [["school", GOLD, 1.6], ["practice", UP, 4]].map(([name, color, z]) => { const ridge = new Ridge(n, { color, depth: 1.1 }); lessons.forEach((lesson, i) => ridge.set(i, x(i), y(lesson[name]), z)); t.group.add(ridge.done().mesh); ridge.grow(0); return ridge; });
    const signs = [t.tag("school score", new THREE.Vector3(), { className: "star" }), t.tag("practice score", new THREE.Vector3(), { className: "good" })];
    signs.forEach((sign) => { sign.el.hidden = true; });
    const day = Math.max(0, run.days.date.indexOf("2020-03-12"));
    const look = (i) => { ridges.forEach((ridge) => ridge.grow(i / (n - 1))); signs[0].at.set(x(i), y(lessons[i].school) + 0.7, 1.6); signs[1].at.set(x(i), FLOOR - 0.2, 5.4); t.fly.size = (t.tall() ? 0.4 : 0.46) * (0.55 + (0.45 * i) / (n - 1)); };
    const visit = async (i, seconds) => { look(i); const [{ body }, { body: calm }] = await Promise.all([t.get(`/api/firing?day=${day}&lesson=${i}`, "arrayBuffer"), t.get(`/api/think?change=0&trend=0&wild=0&lesson=${i}`, "arrayBuffer")]); await t.think(body, seconds, null, calm); };
    t.camera({ at: [0.4, 0.2, 0], w: 30, h: 14.5, yaw: 0.12, pitch: 0.18, tall: { at: [2.7, 2.2, 0], w: 24, h: 19, yaw: 0.04 } }, 1.6);
    visit(0, 1.2);
    t.look("In the glass bubble is my brain before its first day at school. The lights show how it thinks about one real day, the crash of March 2020. You will see that change while I learn.");
    await t.next(`A new brain knows nothing. In training we make its ${count(run.connections)} connections a little stronger or weaker, see if the score gets better, and do it again and again.`, "Next", "calm");
    await t.next(`It goes to school on the years ${years("school")}. Its score is its profit, minus something for big bumps and fees. I will draw it in gold.`, "Next", "happy");
    t.hint("Do not watch gold: it climbs nearly all the time, because I learn those years by heart. Watch green. When it has climbed and then starts to fall, you have just passed a good moment. Nobody can be sure, not even real developers.");
    await t.next(`But a school score can be memorised. So I also test it on ${years("practice")}, which it never learns from. I will draw that in green. Press stop when green is at its best.`, "Start training", "point");

    t.look("Every step to the right is one more round of training. Gold is my score on the school years, green my score on the practice years. The higher, the better.");
    let stopped = -1, at = 0;
    signs.forEach((sign) => { sign.el.hidden = false; });
    t.say("Learning, learning, learning…", "type");
    t.pads(["Stop"]).then(() => { if (stopped < 0) stopped = at; });
    for (at = 1; at < n && stopped < 0; at += 1) {
      const { iteration, synapses_changed: changed } = lessons[at];
      t.numbers({ round: iteration, "changed by over 5%": count(changed), "school score": points(lessons[at].school), "practice score": points(lessons[at].practice) });
      await Promise.all([visit(at, 0.45), t.wait(0.62)]);
    }
    if (stopped < 0) stopped = n - 1;
    t.clear(); t.sound.play("coin");
    await t.tween(0.9, (p) => ridges.forEach((ridge) => ridge.grow(Math.max(stopped / (n - 1), p))));
    signs.forEach((sign) => sign.remove());
    // The highest green point is not always the brain we keep: the trainer skips rounds that sit on one side all the time.
    const peak = lessons.reduce((most, lesson, i) => (i > 1 && lesson.practice > lessons[most].practice ? i : most), 1);
    t.tag(`best: round ${lessons[peak].iteration}`, [x(peak), y(lessons[peak].practice) + 0.8, 4.6], { className: "good" });
    if (stopped !== peak) t.tag("you", [x(stopped), y(lessons[stopped].practice) + 1.9, 4.6]);
    visit(best, 1); look(best); ridges.forEach((ridge) => ridge.grow(1));
    const last = lessons[n - 1], top = lessons[peak], memorised = peak < n - 1 && last.school > top.school && last.practice < top.practice;
    t.numbers({ "you stopped at round": lessons[stopped].iteration, "best round": top.iteration });
    const habit = last.one_side < 0.95 ? "The brain was memorising the past." : `In the practice years it ${last.practice === 0 ? "did nothing at all" : last.one_side === 1 && !training.short ? "bought once and never sold" : "did nearly the same thing every day"}.`;
    await t.next(memorised ? `After that, the school score still climbed but the practice score fell. ${habit}` : "More rounds did not help on years it had never seen.", "Next", stopped === peak ? "cheer" : "happy");
    // One high round between low ones is what luck looks like. The exam has to tell.
    const beside = Math.max(...[peak - 1, peak + 1].map((i) => lessons[i]?.practice ?? -1));
    if (top.practice > 0 && beside < top.practice / 2) await t.next("But look: that best round stands all alone. The rounds right before and after it are much worse. That smells like luck. We will see in the exam.", "Remember that", "worry");
    if (top.practice <= 0) await t.next("And look: no round beat doing nothing. What worked at school did not work later. That happens to real quants too.", "I see", "worry");
    if (peak !== best) await t.next(`Round ${top.iteration} did almost the same thing every day. We keep round ${lessons[best].iteration}, the best one that really makes decisions. With pretend money.`, "Next", "calm");
    const minutes = Math.round(training.seconds / 60);
    await t.finish(`This was a real training run: ${minutes > 1 ? `${minutes} minutes` : "about a minute"} on ${training.device === "CPU" ? "a laptop processor" : `an ${training.device.replace("Laptop GPU", "laptop")}`}. Stopping at the right time is half the art.`, ["training", "stopping"], "proud");
  },
};

/* ---------- 5. orders ---------- */
const ordersGame = {
  id: "orders", name: "Orders",
  async play(t) {
    const { body: book } = await t.get("/api/book"), { asks, bids } = book, n = asks.dollars.length, all = asks.dollars.reduce((sum, value) => sum + value, 0), middle = (LEFT + RIGHT) / 2, step = (RIGHT - LEFT) / (2 * n + 2);
    const tallness = (dollars) => 0.06 + Math.min(8.5, dollars / 230000), walls = [bids, asks].map(({ dollars }, side) => {
      const wall = new Towers(n, step * 0.86, 3.2);
      dollars.forEach((value, i) => { wall.put(i, middle + (side ? 1 : -1) * (i + 1.2) * step, 0); wall.raise(i, 0); wall.paint(i, side ? DOWN : UP); });
      t.group.add(wall.mesh);
      return wall;
    });
    const eaten = new THREE.Color("#2d2570");
    // Show an order being filled: the cheapest offers disappear first. The extra cost is measured from the middle price.
    const eat = (spend) => {
      const { coins, last } = M.eatBook(asks, spend);
      let left = spend;
      asks.dollars.forEach((value, i) => { const taken = Math.min(left, value); left -= taken; walls[1].raise(i, tallness(value - taken)); walls[1].paint(i, taken >= value ? eaten : DOWN); });
      return { coins, last, average: spend / coins, extra: spend - coins * book.price };
    };
    t.camera({ ...STAGE_SHOT, yaw: 0.22, pitch: 0.2 }, 1.6);
    t.tween(1.8, (p) => walls.forEach((wall, side) => (side ? asks : bids).dollars.forEach((value, i) => wall.raise(i, tallness(value) * clamp(p * 2 - i / n, 0, 1)))));
    t.tag("waiting to buy", [LEFT + 3, 4.6, 1.7], { className: "good" }); t.tag("waiting to sell", [RIGHT - 3, 4.6, 1.7], { className: "bad" });
    t.tag(`about ${t.money(book.price)}`, [middle, FLOOR + 0.5, 3], { className: "plain" });
    t.look("Everybody here waits with an order. The green towers want to buy, the red ones want to sell. The taller a tower, the more money waits there. The further from the middle, the worse the price for you.");
    await t.next(`A real order book from ${t.longDate(book.time.slice(0, 10))}: everyone waiting to buy or sell Bitcoin. Each tower is a price step of ${(book.bucket * 100).toFixed(2)}%.`, "Next", "point");
    const size = (power) => { const value = 10 ** power, unit = 10 ** Math.floor(power - 0.5); return Math.round(value / unit) * unit; };
    const short = (value) => (value >= 1e6 ? `$${(value / 1e6).toFixed(value < 1e7 ? 1 : 0)}M` : value >= 1000 ? `$${Math.round(value / 1000)}K` : `$${Math.round(value)}`);
    t.hint("The red tower next to the middle is the cheapest offer. Pull the knob to the right and watch: when that tower is eaten up, you must go on to the next one, and it is more expensive.");
    await t.slide("You are buying. The cheapest sellers go first, then it gets more expensive. Try a bigger order.", [{ label: "Buy for", min: 3, max: Math.floor(Math.log10(all) * 10) / 10, step: 0.1, value: 4, show: (power) => short(size(power)) }], (power) => { const { average, extra } = eat(size(power)); t.numbers({ "average price": t.money(average), "paid too much": t.money(extra) }); }, "Next");
    const TOTAL = Math.min(1e7, Math.floor(all / 1e6) * 1e6), PIECES = 100;
    eat(0); t.numbers();
    t.hint("Remember the slider: a big order eats its way up to the expensive towers, a small one only takes the cheapest offer. And what may happen while you wait between two small orders?");
    const right = await t.guess(`You must buy for ${short(TOTAL)}. What is smarter?`, ["All at once", `${PIECES} small pieces`], 1);
    t.clear(); t.say("All at once: watch the wall fall.", "worry"); t.sound.play("fall");
    let big; await t.tween(1.6, (p) => { big = eat(TOTAL * p + 1); });
    t.numbers({ "all at once, paid too much": t.money(big.extra) }); await t.wait(1.2);
    t.say("Small pieces: a bite, then wait until new sellers come.", "happy");
    const { extra } = eat(TOTAL / PIECES);
    for (let bite = 0; bite < 6; bite += 1) { t.sound.play("tap"); await t.tween(0.22, (p) => eat((TOTAL / PIECES) * p + 1)); await t.tween(0.2, (p) => eat((TOTAL / PIECES) * (1 - p) + 1)); }
    t.numbers({ "all at once, paid too much": t.money(big.extra), [`${PIECES} pieces, paid too much`]: t.money(extra * PIECES) });
    await t.next(`${right ? "Right." : "Pieces win."} If the sellers come back between the bites, you save ${t.money(big.extra - extra * PIECES)}.`, "Next", "cheer");
    await t.finish("Your own order moves the price against you. That is slippage, and a careful machine keeps it tiny.", ["book", "slippage"], "proud");
  },
};

const check = checkpoint({
  id: "developer-check", part: 2, gift: "head", hello: "Checkpoint. Three questions about machines. The prize is the most important part: a head.",
  questions: [
    ["Your robot turned $1 into a billion, on old prices. What do you do first?", ["Buy a yacht", "Look for the bug"], 1, "Magic in a backtest almost always means that the robot could see the future.", "Think of the magic robot with the giant tower. How did it really make its money?"],
    ["How does a brain decide to sell?", ["One neuron gives the order", "The sell group is the loudest", "It reads the news"], 1, "Neurons only add up and get loud or quiet. The loudest group wins.", "Think of the end of the wave, at the neck. Three groups of neurons vote. What decides who wins?"],
    ["The school score still climbs, but the practice score falls. What is going on?", ["It is learning a lot", "It is memorising old days"], 1, "That is the moment to stop. What it learns now only works in the past.", "The school score comes from days it knows. The practice score comes from days it has never seen. Which one tells the truth?"],
  ],
  bye: "Your robot has a head. But it has no arms to bet with yet, and how much should it bet? That is the trader’s job.",
});

export const developer = [dataGame, neuronGame, brainGame, trainingGame, ordersGame, check];
