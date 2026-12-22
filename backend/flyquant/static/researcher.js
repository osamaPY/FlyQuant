// The researcher: find something that looks like an edge, then try hard to prove it wrong.
import * as THREE from "/assets/vendor/three.js";
import * as M from "/assets/maths.js";
import { Beads, Candles, clamp, coin, Fan, mesh, PAINT, Ridge, toy, Towers } from "/assets/stage.js";
import { checkpoint, FLOOR, LEFT, percent, RIGHT, STAGE_SHOT } from "/assets/story.js";

const UP = new THREE.Color(PAINT.lime), DOWN = new THREE.Color(PAINT.strawberry), GOLD = new THREE.Color(PAINT.banana), BLUE = new THREE.Color(PAINT.sky);
const count = (value) => value.toLocaleString("en-US"), even = (p) => p;

/* ---------- 1. returns ---------- */
const returnsGame = {
  id: "returns", name: "Returns",
  async play(t) {
    const { bitcoin, dates, returns } = t.data, n = returns.length, beads = new Beads(n, 0.088), across = (i) => LEFT + ((RIGHT - LEFT) * i) / (n - 1);
    const low = Math.log(Math.min(...bitcoin)), high = Math.log(Math.max(...bitcoin)), worst = returns.indexOf(Math.min(...returns)), middle = M.mean(returns), wobble = M.sd(returns);
    const up = Math.round((returns.filter((r) => r > 0).length / n) * 100), wild = (r) => Math.abs(r - middle) > 4 * wobble, wildDays = returns.filter(wild).length;
    const height = (price) => -4.2 + (9.2 * (Math.log(price) - low)) / (high - low);
    returns.forEach((r, i) => { beads.now.set([across(i), FLOOR - 1.2, 0], i * 3); beads.aim(i, across(i), height(bitcoin[i + 1]), (((i * 7) % 9) - 4) * 0.1, i / n); beads.paint(i, r > 0 ? UP : DOWN); });
    beads.start(); beads.move(0); t.group.add(beads.mesh);
    t.camera(STAGE_SHOT, 1.6);
    const ends = [t.tag(`${dates[0].slice(0, 4)}: ${t.money(bitcoin[0])}`, [LEFT + 0.6, -2.7, 1], { className: "plain" }), t.tag(`${dates.at(-1).slice(0, 4)}: ${t.money(bitcoin.at(-1))}`, [RIGHT - 1.4, height(bitcoin.at(-1)) + 1.3, 1], { className: "plain" })];
    t.tween(2.6, (p) => beads.move(p, { spread: 0.7 }), even);
    t.look("Every little ball is one day. Time runs from left to right, and the higher the ball, the higher the price. Green: the price rose that day. Red: it fell.");
    await t.next(`I am the researcher, and this is my raw material. Every bead is one real Bitcoin day, ${count(n)} in all. Green went up, red went down.`, "Next", "point");
    await t.next("A quant does not study the price. A quant studies the change from one day to the next, in percent. It is called the return.", "Sort the days by return", "think");

    // One column of beads for every 0.6% of change.
    const STEP = 0.006, DEEP = 12, columns = new Map(), place = (r) => 4.4 + r * 28.5;
    returns.forEach((r, i) => { const column = Math.floor(r / STEP), k = columns.get(column) || 0; columns.set(column, k + 1); beads.aim(i, place((column + 0.5) * STEP), FLOOR + 0.09 + Math.floor(k / DEEP) * 0.172, ((k % DEEP) - 5.5) * 0.175, i / n); });
    ends.forEach((tag) => tag.remove()); t.clear(); beads.start(); t.sound.play("coin");
    t.say("Big falls to the left, big jumps to the right.", "happy");
    await t.tween(3.2, (p) => beads.move(p, { spread: 0.55, arc: 3.5 }), even);
    for (const change of [-0.3, -0.2, -0.1, 0, 0.1, 0.2]) t.tag(change ? percent(change) : "0%", [place(change), FLOOR, 2.4], { className: "plain" });
    t.look("The same days, now sorted by how much the price moved. In the middle it hardly moved. Far to the left are the big falls, far to the right the big jumps. A tall pile means: this happened often.");
    t.hint("Every little ball is one day. Compare the green side with the red side. If both are about the same size, it is half of all days. At 65% green would be nearly twice as big as red, at 80% four times as big.");
    const right = await t.guess("Green days went up, red days went down. How many of all days went up?", [`${up}%`, "65%", "80%"], 0);
    t.numbers({ "days up": `${up}%`, "days down": `${100 - up}%` });
    await t.next(`${right ? "Yes, only" : "No, only"} ${up}%. The green side is hardly bigger than the red one. That is almost a coin flip, and that is why nobody can simply see tomorrow.`, "Next", "happy");

    // Out to the loneliest bead.
    const lonely = beads.spot(worst);
    t.perch(t.fly, lonely.x + 2.1, -1.2, 0.6, 0.15, lonely);
    t.camera({ at: [lonely.x + 1.1, lonely.y + 1.6, 0], w: 9, h: 4.6, yaw: 0.2, pitch: 0.12, tall: { w: 7, h: 7 } }, 2);
    const label = t.tag(`${t.longDate(dates[worst + 1])}: ${percent(returns[worst])}`, [lonely.x - 0.2, lonely.y + 0.55, 0.3], { className: "bad" });
    t.numbers(); t.daydream(dates[worst + 1]);
    t.look(`We flew to the far left, to the worst day of all.${dates[worst + 1] === "2020-03-12" ? " One day earlier the new virus, COVID-19, had been called a pandemic, and the stock markets crashed too." : ""}`);
    await t.next("See this lonely bead? On that day Bitcoin lost more than a third of its value.", "Next", "shock");

    // The bell curve: how tall each column would be if days were well behaved.
    label.remove(); t.home(); t.camera(STAGE_SHOT, 1.6);
    const bell = new Fan(1, 100, 0.17), tallness = (r) => FLOOR + 0.12 + ((n * STEP * Math.exp(-0.5 * ((r - middle) / wobble) ** 2)) / (wobble * Math.sqrt(2 * Math.PI)) / DEEP) * 0.172;
    bell.shape((_, i) => { const r = -0.17 + (i / 99) * 0.34; return [place(r), tallness(r), 1.3]; }); bell.tint(0, BLUE); t.group.add(bell.mesh);
    t.tween(1.8, (p) => bell.grow(p));
    t.hint("The blue line shows how tall each pile would be if prices behaved like the height of people. Look far out to the left and right, where it already lies flat on the ground. How many days are out there: one, a handful, or quite a few?");
    const knew = await t.guess(`The blue bell is how ordinary things spread, like the height of people. It says: no day should be more than ${Math.round(wobble * 400)}% away from the average. How many really were?`, ["1", "9", String(wildDays)], 2);
    returns.forEach((r, i) => { if (wild(r)) beads.paint(i, GOLD); beads.aim(i, beads.now[i * 3], beads.now[i * 3 + 1], beads.now[i * 3 + 2]); });
    beads.mesh.instanceColor.needsUpdate = true; beads.start();
    t.tween(1.2, (p) => { beads.move(p); returns.forEach((r, i) => { if (wild(r)) beads.mesh.instanceMatrix.array[i * 16 + 13] += Math.sin(p * Math.PI) * 1.6; }); }, even);
    await t.finish(`${knew ? "Right," : "It was"} ${wildDays}. People get scared all at once, so wild days come far more often than the bell says. Quants call that fat tails. Never trust anyone who calls a crash impossible.`, ["return", "tails"], "happy");
  },
};

/* ---------- 2. candles ---------- */
const candlesGame = {
  id: "candles", name: "Candles",
  async play(t) {
    const { dates, returns, bitcoin, open, high, low } = t.data, SHOWN = 24, from = dates.indexOf("2020-03-02"), days = Array.from({ length: SHOWN }, (_, i) => from + i), color = (d) => (bitcoin[d] >= open[d] ? UP : DOWN);
    const bottom = Math.log(Math.min(...days.map((d) => low[d]))), top = Math.log(Math.max(...days.map((d) => high[d]))), y = (price) => FLOOR + 0.4 + (8.8 * (Math.log(price) - bottom)) / (top - bottom), x = (i) => LEFT + ((RIGHT - LEFT) * (i + 0.5)) / SHOWN;
    const row = new Candles(SHOWN, 0.6), build = (p) => {
      const at = p * (SHOWN + 3);
      days.forEach((d, i) => { if (i >= at) return; const zero = y(open[d]), reach = (price) => zero + (y(price) - zero) * clamp((at - i) / 3, 0, 1); row.set(i, x(i), 0, { open: zero, high: reach(high[d]), low: reach(low[d]), close: reach(bitcoin[d]) }, color(d)); });
      row.show(clamp(Math.ceil(at), 0, SHOWN));
    };
    build(0); t.group.add(row.group); t.camera(STAGE_SHOT, 1.6);
    const ends = [0, SHOWN - 1].map((i) => t.tag(t.longDate(dates[days[i]]), [x(i), FLOOR - 0.2, 2], { className: "plain" }));
    t.tween(3, build, even);
    t.look(`${SHOWN} days in March 2020. The thick box goes from the first price of a day to its last price. Green: the day ended higher than it began. Red: it ended lower. The thin line shows how far the price went in between.`);
    await t.next("Every candle is one real Bitcoin day. The box goes from the first price to the last. Green ended higher, red lower.", "Next", "point");
    const crash = days.indexOf(dates.indexOf("2020-03-12")), d = days[crash], notes = [["highest", high[d], 0.9], ["lowest", low[d], -0.6]].map(([name, price, up]) => t.tag(`${name}: ${t.money(price)}`, [x(crash) - 0.2, y(price) + up, 0.6], { className: "star" }));
    ends.forEach((tag) => tag.remove());
    if (t.tall()) t.perch(t.fly, x(crash) - 3.4, y(high[d]) + 2.6, 0, 0.2); // close up, a phone has no room for the whole fly
    t.camera({ at: [x(crash) - 0.6, (y(high[d]) + y(low[d])) / 2 + 0.4, 0], w: 15, h: 11.5, yaw: 0.42, pitch: 0.06, tall: { w: 11, h: 14 } }, 1.8);
    t.look("One single day from very close. The box is long because the price fell so far between the first and the last trade. Where the thin line sticks out, the price was even higher or lower for a moment.");
    await t.next("The thin line shows the whole trip of that day, from the lowest price to the highest.", "Next", "think");
    t.home();

    // Two days that look the same if you only know their closing prices: the calmest and the wildest of them.
    const span = (day) => high[day] / low[day] - 1, flat = dates.map((_, day) => day).filter((day) => day && Math.abs(returns[day - 1]) < 0.003).sort((a, b) => span(a) - span(b)), pair = [flat[0], flat.at(-1)], spot = [-1.6, 6.4], LEVEL = -1.7;
    const two = new Candles(2, 1.7), grow = (p) => pair.forEach((day, k) => { const place = (price) => LEVEL + (price / open[day] - 1) * 55; two.set(k, spot[k], 0, { open: LEVEL, close: place(bitcoin[day]), high: LEVEL + (place(high[day]) - LEVEL) * p, low: LEVEL + (place(low[day]) - LEVEL) * p }, color(day)); });
    notes.forEach((tag) => tag.remove()); row.group.visible = false; grow(0); t.group.add(two.group); t.camera(STAGE_SHOT, 1.4);
    pair.forEach((day, k) => t.tag(`${t.longDate(dates[day])}: ${percent(returns[day - 1], 1)}`, [spot[k], FLOOR - 0.1, 2.4], { className: "big" }));
    t.look("The boxes are flat, but now you see the lines too. The longer the line, the wilder the day.");
    t.hint("You only see the boxes now, and both are flat. A box knows the first and the last price, but nothing about the hours in between. So you have to guess. One thing may help: what frightened the whole world in March 2020?");
    const saw = await t.guess("Two real days. Both ended almost where they began. Which one was wilder?", [t.longDate(dates[pair[0]]), t.longDate(dates[pair[1]]), "They were the same"], 1);
    t.sound.play("coin"); t.say("Now watch their lines.", "point");
    await t.tween(1.5, grow);
    pair.forEach((day, k) => t.tag(`line: ${(span(day) * 100).toFixed(1)}%`, [spot[k], LEVEL + (high[day] / open[day] - 1) * 55 + 1, 1], { className: k ? "bad" : "good" }));
    await t.next(`${saw ? "Right." : "It was the second one."} The closing price says nothing happened. The candle saw it swing ${(span(pair[1]) * 100).toFixed(0)}%.`, "Can I use that?", "shock");

    // The honest test: who knows more about the wildness of the next seven days?
    const { goal, scores, need } = M.candleTest(t.data), towers = new Towers(scores.length, 0.78, 1.6), bar = mesh(new THREE.BoxGeometry(RIGHT - LEFT + 1, 0.16, 2.4), toy(PAINT.lime), [(LEFT + RIGHT) / 2, FLOOR + goal * 17, 0]), wide = (RIGHT - LEFT) / scores.length;
    for (const tag of [...t.tags()]) tag.remove();
    two.group.visible = false; scores.forEach((_, i) => { towers.put(i, LEFT + (i + 0.5) * wide, 0); towers.raise(i, 0); towers.paint(i, BLUE); }); t.group.add(towers.mesh, bar);
    t.tag("what 3 candles know", [LEFT + 3.4, FLOOR + goal * 17 + 1, 1.4], { className: "good" });
    t.hint("One closing price is one single moment of a day. A candle knows four: the first, the highest, the lowest and the last price. So 3 candles should be worth more than 3 closing prices. But how much more?");
    const right = await t.guess("Three candles help me guess how wild the next week will be. If I only had closing prices, how many would I need to guess just as well?", ["3", "6", String(need)], 2);
    t.say("One closing price, two, three…", "point");
    await t.tween(3.2, (p) => scores.forEach((score, i) => { const e = clamp(p * (scores.length + 2) - i, 0, 2) / 2; towers.raise(i, score * 17 * e); if (e === 1 && i === need - 1) towers.paint(i, GOLD); }), even);
    const tip = towers.top(need - 1); t.tag(`${need} closing prices`, [tip.x, FLOOR + 1.4, 1.4], { className: "star" });
    await t.finish(`${right ? "Yes, about" : "It takes about"} ${need}. A candle keeps the best and the worst moment of the whole day. Remember wildness: it decides bet sizes, risk and the price of options.`, ["volatility"], "happy");
  },
};

/* ---------- 3. edge ---------- */
const edgeGame = {
  id: "edge", name: "Edge",
  async play(t) {
    const PLAYERS = 100, FLIPS = 1000, EVERY = 10, steps = FLIPS / EVERY + 1, roll = M.dice(7), rolls = Float32Array.from({ length: PLAYERS * FLIPS }, roll);
    const fan = new Fan(PLAYERS, steps, 0.09), zero = -1.4, y = (dollars) => Math.max(FLOOR + 0.1, zero + dollars * 0.036);
    let ends = [];
    const draw = (chance) => {
      const paths = M.flipCoins(rolls, PLAYERS, FLIPS, chance, EVERY);
      fan.shape((player, step) => [LEFT + ((RIGHT - LEFT) * step) / (steps - 1), y(paths[player * steps + step]), (player / (PLAYERS - 1) - 0.5) * 8]);
      ends = Array.from({ length: PLAYERS }, (_, player) => paths[player * steps + steps - 1]);
      ends.forEach((dollars, player) => fan.tint(player, dollars > 0 ? UP : DOWN));
    };
    const won = () => ends.filter((dollars) => dollars > 0).length;
    draw(0.5); fan.grow(0); t.group.add(fan.mesh);
    t.group.add(mesh(new THREE.BoxGeometry(RIGHT - LEFT, 0.07, 9), toy(PAINT.ink, { transparent: true, opacity: 0.28 }), [(LEFT + RIGHT) / 2, zero, 0]));
    t.tag("won money", [RIGHT + 0.2, zero + 1, 4.4], { className: "plain" }); t.tag("lost money", [RIGHT + 0.2, zero - 0.9, 4.4], { className: "plain" });
    const token = coin("$"); token.position.set(LEFT + 2.6, 4.2, 3); t.group.add(token);
    let spin = 0;
    t.every((dt, clock) => { token.rotation.x += dt * spin; token.position.y = 4.2 + Math.sin(clock * 2) * 0.2 + spin * 0.05; });
    t.camera({ ...STAGE_SHOT, yaw: 0.28, pitch: 0.2 }, 1.6);
    t.look("In a moment every player gets a line on this table. It starts at zero, at the dark plate. Each win lifts it by a dollar, each loss lowers it by a dollar.");
    await t.next("Here are 100 pretend players and a fair coin. Heads wins a dollar, tails loses one.", "Flip 1,000 times each", "point");
    const flip = async () => { t.clear(); spin = 26; t.sound.play("coin"); await t.tween(3, (p) => fan.grow(p), even); spin = 0; token.rotation.x = 0; };
    t.say("Round and round…", "happy"); await flip();
    t.look("Every line is one player, from the first flip on the left to the last on the right. Lines that end above the dark plate won money, they are green. Lines that end below it lost money, they are red.");
    t.numbers({ "of 100 players made money": won() });
    await t.next("A fair coin: about half win, half lose. Nothing but luck.", "Next", "calm");

    const fair = won();
    t.numbers();
    draw(0.53); const tilted = won(); draw(0.5);
    t.hint("Everybody flips 1,000 times. With 53% that is about 530 wins and 470 losses, so $60 ahead. Luck alone pushes most players up or down by about $30. Which is stronger, the bent coin or the luck?");
    const right = await t.guess("Now I bend the coin a tiny bit: 53% heads. How many of the 100 make money?", ["About 53", "About 75", `About ${tilted}`], 2);
    t.say("Watch the whole crowd move.", "point");
    await t.tween(2.2, (p) => { draw(0.5 + 0.03 * p); t.numbers({ "of 100 players made money": won() }); });
    await t.next(`${right ? "Right." : "More than you would think."} From ${fair} to ${tilted} winners. Each flip is still almost random, but 1,000 flips add up the tiny tilt. That tilt is called an edge.`, "Let me bend it", "cheer");
    t.hint("Pull the knob to 50% first, then slowly to the right. Watch the lines: at which point are nearly all of them green? Below 50% the coin works against the players, and you see that too.");
    await t.slide("Bend the coin yourself. How little is enough?", [{ label: "Chance of heads", min: 0.45, max: 0.6, step: 0.005, value: 0.53, show: (value) => `${(value * 100).toFixed(1)}%` }], (chance) => { draw(chance); t.numbers({ "of 100 players made money": won(), "average player": `${M.mean(ends) < 0 ? "−" : "+"}$${Math.abs(Math.round(M.mean(ends)))}` }); }, "I get it");
    await t.finish("Casinos live from a tiny edge that they use many times a day. So do quants.", ["edge"], "proud");
  },
};

/* ---------- 4. signal ---------- */
const signalGame = {
  id: "signal", name: "Signal",
  async play(t) {
    const { bitcoin, returns } = t.data, days = bitcoin.map((_, i) => i).slice(10, -1), next = days.map((day) => returns[day]);
    const SIGNALS = [["Last 10 days", days.map((day) => bitcoin[day] / bitcoin[day - 10] - 1), "fell most", "rose most"], ["Today", days.map((day) => returns[day - 1]), "fell most", "rose most"], ["Wildness", days.map((day) => M.sd(returns.slice(day - 10, day))), "calmest", "wildest"]];
    const beads = new Beads(days.length, 0.078), trend = SIGNALS[0][1], link = M.correlation(trend, next);
    days.forEach((_, i) => {
      const x = 2.7 + clamp(trend[i], -0.35, 0.35) * 27, z = (i / days.length - 0.5) * 9;
      beads.now.set([x, 9, z], i * 3); beads.aim(i, x, 0.4 + clamp(next[i], -0.15, 0.15) * 36, z, i / days.length); beads.paint(i, next[i] > 0 ? UP : DOWN);
    });
    beads.start(); beads.move(0); t.group.add(beads.mesh);
    t.camera({ ...STAGE_SHOT, yaw: -0.25, pitch: 0.18 }, 1.6).then(() => { t.lens.spin = 0.05; });
    const signs = [t.tag("the last 10 days fell", [LEFT + 1.4, FLOOR + 0.2, 5], { className: "plain" }), t.tag("the last 10 days rose", [RIGHT - 1.6, FLOOR + 0.2, 5], { className: "plain" }), t.tag("tomorrow up", [2.7, 6.4, 0], { className: "plain" })];
    t.tween(2.4, (p) => beads.move(p, { spread: 0.6 }), even);
    t.look("Every little ball is one day. On the right are days after Bitcoin had risen for 10 days, on the left after it had fallen. The height shows the next day: high up it rose, low down it fell. Front and back are only time.");
    await t.next("Each bead is a day. Left to right: what the last 10 days did. Up and down: what the next day did.", "Next", "point");
    t.hint("If rising prices led to more rising prices, the right side of the cloud would sit higher than the left side. Does it? Or does the cloud look about the same everywhere?");
    const right = await t.guess("If the past said something, you would see a slope. Do you see one?", ["Yes, clearly", "No, just a cloud"], 1);
    t.numbers({ "correlation (0 is nothing, 1 is perfect)": link.toFixed(2) });
    await t.next(`${right ? "Good eyes." : "Look at the number."} One single day tells you almost nothing. So quants look at many days together.`, "Sort them into five groups", "think");

    // Five equal piles by signal; a tower on each pile shows the average next day.
    const towers = new Towers(5, 2.5, 2.5, FLOOR + 0.88), centre = (group) => -4.9 + group * 3.9, tags = [], blank = new THREE.Color("#ffffff");
    for (let group = 0; group < 5; group += 1) { towers.put(group, centre(group), 0); towers.raise(group, 0); towers.paint(group, blank); tags.push(t.tag("", new THREE.Vector3(), { className: "big" })); tags[group].el.hidden = true; }
    t.group.add(towers.mesh); signs.forEach((sign) => sign.remove());
    const left = t.tag("", [centre(0), FLOOR + 0.4, 3.2], { className: "plain" }), last = t.tag("", [centre(4), FLOOR + 0.4, 3.2], { className: "plain" });
    let tall = [0, 0, 0, 0, 0];
    const sort = async (index) => {
      const [, signal, lowest, highest] = SIGNALS[index], { group, means } = M.fifths(signal, next), filled = [0, 0, 0, 0, 0], before = tall;
      days.forEach((_, i) => { const g = group[i], k = filled[g]++; beads.aim(i, centre(g) + ((k % 15) - 7) * 0.166, FLOOR + 0.08 + Math.floor(k / 225) * 0.16, (Math.floor(k / 15) % 15 - 7) * 0.166, i / days.length); });
      beads.start(); tags.forEach((tag) => { tag.el.hidden = true; }); left.text(lowest); last.text(highest); t.sound.play("coin");
      tall = means.map((mean) => Math.abs(mean) * 1250);
      await t.tween(1.6, (p) => { beads.move(p, { spread: 0.4, arc: 2 }); before.forEach((height, g) => towers.raise(g, height * (1 - p))); }, even);
      means.forEach((mean, g) => { towers.paint(g, mean > 0.0001 ? UP : DOWN); tags[g].at.set(centre(g), FLOOR + 0.88 + tall[g] + 0.85, 1.3); tags[g].text(percent(mean, 2)); tags[g].el.hidden = false; });
      await t.tween(0.9, (p) => tall.forEach((height, g) => towers.raise(g, height * p)));
      return means;
    };
    t.numbers(); t.clear(); t.say("Weakest days to the left, strongest to the right. The tower shows what happened the next day, on average.", "point");
    t.camera({ ...STAGE_SHOT, yaw: 0.1, pitch: 0.2 }, 1.8);
    const means = await sort(0);
    t.look("All days in five equal groups. On the left the days after the biggest falls, on the right the days after the biggest rises. Each tower shows how much Bitcoin moved on the next day, on average. Green: it rose. Red: it fell.");
    await t.next(`Look, a staircase. After the strongest 10 days, Bitcoin rose ${percent(means[4], 2)} on the next day, on average.`, "Try other signals", "cheer");
    const seen = new Set([0]);
    while (seen.size < SIGNALS.length) { t.hint("There is no wrong button, we try them all. Today: how much the price moved that day. Wildness: how much it jumped around in the last 10 days. If a number says something about tomorrow, the towers climb like stairs."); const pick = await t.choose("Which other number could say something about tomorrow?", SIGNALS.map(([name]) => name), "point"); t.clear(); t.say("Sorting…", "happy"); await sort(pick); seen.add(pick); }
    t.hint(`Clean means: every step is higher than the one before. Here are the five steps again. ${SIGNALS.map(([name, signal]) => `${name}: ${M.fifths(signal, next).means.map((mean) => percent(mean, 2)).join(", ")}`).join(". ")}.`);
    const sharp = await t.guess("Which of the three gave the cleanest staircase?", SIGNALS.map(([name]) => name), 0);
    t.say(`${sharp ? "Right." : "Look again."} With the last 10 days, every step is higher than the one before.`, "happy"); await sort(0); await t.wait(0.8);
    await t.finish("A number that says a little about tomorrow is a signal. But is it real, or luck? That is what we test next.", ["signal"], "happy");
  },
};

/* ---------- 5. backtest ---------- */
const backtestGame = {
  id: "backtest", name: "Backtest",
  async play(t) {
    const { bitcoin, dates, returns } = t.data, split = dates.indexOf("2021-01-01"), from = 200, stride = 3, points = Math.floor((split - from) / stride), hold = returns.slice(from - 1, split - 1), held = M.grow(hold);
    const low = Math.log(200), high = Math.log(30000), x = (i) => LEFT + ((RIGHT - LEFT) * i) / (points - 1), y = (price) => -4.6 + (9 * (Math.log(price) - low)) / (high - low), out = new THREE.Color("#b9aedb");
    const ridge = new Ridge(points, { depth: 2.4 }), lines = new Fan(2, points, 0.15), dollars = (value) => `$${value < 10 ? value.toFixed(2) : Math.round(value)}`;
    // One robot: it owns Bitcoin while its quick average is above its slow one. Green is where it owns.
    const load = (fast, slow) => {
      const run = M.robot(bitcoin, fast, slow, from, split - 1), averages = [M.average(bitcoin, fast), M.average(bitcoin, slow)];
      for (let i = 0; i < points; i += 1) { ridge.set(i, x(i), y(bitcoin[from + i * stride]) - 0.25); ridge.tint(i, run.sides[i * stride] ? UP : out); }
      lines.shape((line, i) => [x(i), y(averages[line][from + i * stride]), 1.4]); lines.tint(0, GOLD); lines.tint(1, BLUE); ridge.done();
      return { money: M.grow(run.returns), free: M.grow(run.sides.map((side, i) => side * hold[i])), sharpe: M.sharpe(run.returns), trades: run.sides.filter((side, i) => side !== (i ? run.sides[i - 1] : 0)).length };
    };
    const calm = load(10, 50);
    t.group.add(ridge.mesh, lines.mesh); lines.grow(0); ridge.grow(0);
    t.camera({ ...STAGE_SHOT, h: 13.6 }, 1.6);
    t.tween(2.4, (p) => { lines.grow(p); }, even);
    t.look("Two smoothed prices. Gold is the average of the last 10 days, so it turns quickly. Blue is the average of the last 50 days, so it turns slowly. When Bitcoin climbs, gold rises above blue.");
    await t.next("I have a signal, so I build a robot. The golden line is the average price of the last 10 days, the blue one of the last 50.", "Next", "point");
    await t.next("Its rule: own Bitcoin while gold is above blue, because then the price went up lately. Otherwise stay out. Does that make money?", "Play it on old prices", "think");
    t.clear(); t.say("This is a backtest: I pretend it is 2015 and let the robot trade, day by day.", "happy");
    Object.assign(t.fly, { size: 0.2, airborne: true, speed: 12, turn: 0.5 });
    await t.tween(7, (p) => { const i = Math.round(p * (points - 1)), day = Math.min(calm.money.length - 1, i * stride); ridge.grow(Math.max(0.003, p)); t.fly.goTo(x(i), y(bitcoin[from + i * stride]) + 2.6, 0.6); t.numbers({ date: t.longDate(dates[from + i * stride]), "robot: $1 became": dollars(calm.money[day]), "just holding": dollars(held[day]) }); }, even);
    const [robotDrop, holdDrop] = [calm.money, held].map(M.worstDrop), better = calm.money.at(-1) > held.at(-1);
    t.home(); t.numbers({ "robot: $1 became": dollars(calm.money.at(-1)), "just holding": dollars(held.at(-1)) });
    t.look(`The mountain is the price of Bitcoin, ${dates[from].slice(0, 4)} to ${dates[split - 1].slice(0, 4)}. On the green days the robot owned Bitcoin, on the pale days it stayed out. The numbers show what became of one dollar.`);
    await t.next(`Green is where it owned Bitcoin. ${better ? "It made more than just holding" : "It made a little less than just holding"}. But look how it got there.`, "Show me", better ? "cheer" : "worry");
    t.numbers({ "robot: deepest fall": percent(robotDrop), "just holding: deepest fall": percent(holdDrop) });
    t.look("The deepest fall is the worst way down from a top. If you had $100 at the top and later only $20, that is a fall of 80%. You need strong nerves to keep a robot after that.");
    await t.next(`On the way, holding once lost ${percent(holdDrop).slice(1)} of its money, the robot ${percent(robotDrop).slice(1)}. So profit alone is a bad score. We must also count the bumps.`, "How?", "think");
    t.numbers({ "robot: score": calm.sharpe.toFixed(2), "just holding: score": M.sharpe(hold).toFixed(2) });
    t.look("The score takes the average profit of a day and divides it by how much the days jump around. A calm climb scores higher than a wild one, even if both end with the same money.");
    await t.next("Quants divide the profit by the bumpiness of the ride. That score is called the Sharpe ratio. Zero is nothing, and above 1 is good.", "Next", "proud");

    // Fees: the same robot, more and more nervous.
    const MOODS = [[10, 50, "calm"], [3, 10, "lively"], [2, 5, "nervous"], [1, 2, "very nervous"]].map(([fast, slow, name]) => ({ fast, slow, name }));
    t.numbers();
    t.hint("A nervous robot changes its mind more often. Every change is a trade, and every trade costs 0.1% of all its money. Pull the knob to the right and compare the money without fees and with fees.");
    await t.slide("Every trade costs a fee, here 0.1%. That is nothing, is it? Make the robot more nervous, so that it trades more often.", [{ label: "The robot is", min: 0, max: MOODS.length - 1, step: 1, value: 0, show: (i) => MOODS[i].name }], (i) => { const run = load(MOODS[i].fast, MOODS[i].slow); t.numbers({ trades: count(run.trades), "without fees, $1 became": dollars(run.free.at(-1)), "with fees": dollars(run.money.at(-1)) }); }, "I see");
    const wild = load(1, 2);
    t.numbers({ trades: count(wild.trades), "without fees, $1 became": dollars(wild.free.at(-1)), "with fees": dollars(wild.money.at(-1)) });
    await t.finish(`A nervous robot pays the small fee ${count(wild.trades)} times, and most of its money is gone. A test without fees is a fairy tale.`, ["backtest", "sharpe", "fees"], "happy");
  },
};

/* ---------- 6. overfitting ---------- */
const FAST = [2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 21, 25, 30, 35, 40, 45], SLOW = [10, 15, 20, 25, 30, 40, 50, 60, 75, 90, 105, 120, 140, 160, 180, 200];
const overfittingGame = {
  id: "overfitting", name: "Overfitting",
  async play(t) {
    const { bitcoin, dates, returns } = t.data, split = dates.indexOf("2021-01-01"), from = 200, end = bitcoin.length - 1;
    const score = (fast, slow, a, b) => M.sharpe(M.robot(bitcoin, fast, slow, a, b).returns);

    // Every pair of averages becomes a tower.
    const robots = FAST.flatMap((fast, i) => SLOW.map((slow, j) => ({ fast, slow, i, j }))).filter(({ fast, slow }) => fast < slow);
    for (const robot of robots) { robot.old = score(robot.fast, robot.slow, from, split - 1); robot.fresh = score(robot.fast, robot.slow, split, end); }
    const towers = new Towers(robots.length, 0.66), tallness = (sharpe) => Math.max(0.12, (sharpe + 0.35) * 3.1), paint = new THREE.Color();
    const color = (sharpe) => (sharpe < 0.9 ? paint.copy(DOWN).lerp(GOLD, clamp(sharpe / 0.9, 0, 1)) : paint.copy(GOLD).lerp(UP, clamp((sharpe - 0.9) / 0.9, 0, 1)));
    robots.forEach(({ i, j, old }, k) => { towers.put(k, 2.7 + (i - 7.5) * 0.79, (j - 7.5) * 0.79); towers.raise(k, 0); towers.paint(k, color(old)); });
    t.group.add(towers.mesh);
    const CITY = { at: [0.6, -0.2, 0], w: 27, h: 17, yaw: 0.62, pitch: 0.46, tall: { at: [2.4, 1, 0], w: 19, h: 19 } };
    t.camera(CITY, 2);
    t.look("Our robot compares a quick average of 10 days with a slow one of 50 days. But it could also be 5 and 20, or 30 and 90. In a moment you see one tower for every pair.");
    await t.next("Our robot looks at 10 and 50 days. But why these two numbers? Maybe others are better.", `Try all ${robots.length} pairs`, "think");
    t.clear(); t.say("Every tower is one robot with its own two numbers.", "happy");
    await t.tween(2.4, (p) => robots.forEach(({ old, i, j }, k) => towers.raise(k, tallness(old) * clamp(p * 2 - (i + j) / 30, 0, 1))), even);

    const best = robots.reduce((top, robot, k) => (robot.old > robots[top].old ? k : top), 0);
    let chosen = null, sign = null, pressed = null;
    const name = ({ fast, slow }) => `${fast} and ${slow} days`;
    const land = (k) => {
      chosen = k; sign?.remove(); const top = towers.top(k), robot = robots[k];
      sign = t.tag(`${name(robot)}: ${robot.old.toFixed(2)}`, new THREE.Vector3(top.x, top.y + 3, top.z), { className: "star" });
      t.fly.goTo(top.x, top.y + 1.7, top.z); Object.assign(t.fly, { size: 0.19, speed: 4, turn: 0.6 }); t.sound.play("coin");
    };
    t.tap(towers.mesh, land);
    t.hint("Every tower is one robot. Tall and green is a good score, short and red a bad one. Tap a tower: I fly there and tell you its two numbers. Not sure? Take the tallest, as most people would.");
    pressed = await t.next("Taller means a better score in the years 2015 to 2020. Tap your favourite robot, or take the tallest.", ["Take the tallest", "Keep mine"], "point");
    if (pressed === 0 || chosen === null) land(best);
    t.lens.tap = null;
    const mine = robots[chosen], rank = (key) => 1 + robots.filter((robot) => robot[key] > mine[key]).length;
    t.numbers({ "score, 2015 to 2020": mine.old.toFixed(2), place: `${rank("old")} of ${robots.length}` });
    t.look("I sit on the robot you chose. The sign shows its two numbers and its score in the old years. The place says how it did among all the robots.");
    await t.next(`${rank("old") === 1 ? "The best of them all." : "A good one."} Surely it will also win in years it has never seen?`, "Show me 2021 to today", "proud");

    t.clear(); t.sound.play("fall"); t.say("Oh no. Oh no no no.", "shock");
    await t.tween(3, (p) => {
      robots.forEach(({ old, fresh }, k) => { const now = old + (fresh - old) * p; towers.raise(k, tallness(now)); towers.paint(k, color(now)); });
      const top = towers.top(chosen); t.fly.goTo(top.x, top.y + 1.7 + p * 0.9, top.z); sign.at.set(top.x, top.y + 3.2 + p * 0.9, top.z); sign.text(`${name(mine)}: ${(mine.old + (mine.fresh - mine.old) * p).toFixed(2)}`);
    });
    t.numbers({ "old years": mine.old.toFixed(2), "new years": mine.fresh.toFixed(2), "place now": `${rank("fresh")} of ${robots.length}` });
    const worse = M.sharpe(returns.slice(split - 1)) < M.sharpe(returns.slice(from - 1, split - 1));
    t.look(`The same robots, now tested on the years since ${dates[split].slice(0, 4)}. We did not look at these years when we chose. The height is the new score, and I still sit on your robot.`);
    await t.next(`${worse ? "Just holding did worse too. But your" : "Your"} robot went from place ${rank("old")} to ${rank("fresh")}. It was the luckiest of ${robots.length}, like the lucky fly. Trusting it is called overfitting.`, "How do quants avoid it?", "sad");
    await t.finish("Quants lock some years away, choose without them, and look at them only once. The trained fly had to do that too.", ["overfitting"], "happy");
  },
};

const check = checkpoint({
  id: "researcher-check", part: 1, gift: "body", hello: "Checkpoint. Three questions about ideas. The prize is your robot’s body, with a big red heart.",
  questions: [
    ["A coin lands on heads 53 times out of 100. When does that small edge make you rich?", ["On the first flip", "After very many flips", "Never"], 1, "One flip is luck. A thousand flips are nearly certain. Small edge, many bets.", "Think of the 100 players with the bent coin. Could you see its help after one single flip? And after 1,000?"],
    ["You tested 200 robots on old prices. The best one looks fantastic. What now?", ["Bet everything on it", "Test it on new days"], 1, "Out of 200, one always gets lucky. Only days it has never seen can tell.", "Think of the city of robots. What happened to the tallest tower when we moved on to new years?"],
    ["Robot A made more money. Robot B made a bit less, but with much smaller falls. Which score sees that?", ["The Sharpe ratio", "The profit", "The price"], 0, "The Sharpe ratio divides the profit by the bumps on the way.", "You need a score that looks at two things at once: how much money it made, and how bumpy the ride was."],
  ],
  bye: "Your robot has a body, and you can tell a good idea from a lucky one. But an idea is not a machine yet. That is the developer’s job.",
});

export const researcher = [returnsGame, candlesGame, edgeGame, signalGame, backtestGame, overfittingGame, check];
