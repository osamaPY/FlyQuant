// The brain room. Step into the glass head and follow one thought through the real wiring: in at the eyes, through the
// middle, down to the neck, where three groups of neurons vote. Every number is computed for the day on the panel.
import * as THREE from "/assets/vendor/three.js";
import { regionName } from "/assets/brain.js";
import { formula } from "/assets/formula.js";
import * as M from "/assets/maths.js";
import { $, make } from "/assets/show.js";
import { clamp } from "/assets/stage.js";
import { decision, loud, moved, reasons, voteBars, VOTES, wave, whyWords } from "/assets/watch.js";

const ROOM = new THREE.Vector3(0, 400, 0); // far above the stage, so nothing else is in the picture
const VIEW = { at: [0, 399.95, 0], w: 9.8, h: 5, yaw: 0, pitch: 0.04 };
const SECONDS = 9; // one slow thought
const count = (value) => value.toLocaleString("en-US");
// Loudness as on the bars of the vote: 1,000 is as loud as a neuron can get. The formula below the sum uses 1 instead.
const points = (value) => { const far = Math.abs(value * 1000); return far < 0.05 ? "0" : `${value < 0 ? "−" : ""}${far.toFixed(far < 10 ? 1 : 0)}`; }, exact = (value) => `${value < 0 ? "−" : ""}${Math.abs(value).toFixed(4)}`;

export function buildMind({ data, brain, lens, show, holder, longDate, night, think, lost }) {
  const { days } = data.run, { layer, pool } = brain.meta.neurons, { eyes, middle } = brain.parts;
  const room = new THREE.Group(), state = { open: false, info: null, held: null, neuron: -1, asked: "", played: 0, thought: null, begun: false, since: 0 };
  room.position.copy(ROOM);

  /* ---------- the news of a day ---------- */
  // The three real numbers behind a day, before the brain's own scaling.
  const { dates, bitcoin, returns } = data, spread = days.date.map((date) => { const i = dates.indexOf(date); return i < 10 ? NaN : M.sd(returns.slice(i - 10, i)); }), usual = M.quantile(spread.filter(Number.isFinite), 0.5);
  const day = (index) => { const i = dates.indexOf(days.date[index]); return { index, date: days.date[index], features: days.features[index], change: returns[i - 1], trend: bitcoin[i] / bitcoin[i - 10] - 1, wild: spread[index] / usual }; };
  const news = days.features.map((list) => Math.max(...list.map(Math.abs))), find = (test) => days.date.indexOf(dates[returns.indexOf(test(...returns)) + 1]);
  const worst = find(Math.min), quiet = news.indexOf(Math.min(...news)), lively = [...news.keys()].filter((index) => news[index] > 1.5);

  /* ---------- the panel ---------- */
  const bars = voteBars($("mind-votes"));
  // Called for every thought, whoever asked for it: `info` says which day or which numbers it is about.
  function hear(info) { Object.assign(state, { info, played: 0 }); if (!state.open) return; state.held = null; explain(); }
  function caption(step) {
    if (!state.begun) return "This is my brain. Every line is a real neuron, traced from one real fruit fly. It is dark, because nothing new has happened yet.";
    if (step < 8) return wave(brain, step);
    return state.info?.index === undefined ? `${VOTES[loud(brain.votes).winner][0]} is the loudest group. That is what I would do.` : decision(data.run, state.info.index);
  }
  // `progress` runs from 0 to 8, one per computed step.
  function tick(progress) {
    if (!state.open) return;
    if (state.since && state.neuron < 0) lens.spin = Math.cos((performance.now() - state.since) / 3500) * 0.08; // sway a little, but always show the front
    const step = Math.max(1, Math.round(progress));
    if (state.played !== step) { // the words, the votes and the lights belong to exactly this step
      state.played = step;
      const { info } = state;
      $("mind-day").textContent = !state.begun ? "My brain at rest" : info?.date ? `${longDate(info.date)}: Bitcoin ${moved(info.change)} that day. In 10 days it ${moved(info.trend)}.` : "The numbers you chose";
      $("mind-say").textContent = caption(step);
      $("mind-step").value = String(step); $("mind-step").style.setProperty("--full", `${((step - 1) / 7) * 100}%`);
      $("mind-votes").hidden = $("mind-time").hidden = !state.begun;
      bars(brain.votes, step);
      const part = !state.begun ? -1 : step === 1 ? 0 : step < 5 ? 1 : 2;
      signs.forEach(({ tag, of }) => { tag.el.className = of === part ? "big star" : "plain"; });
    }
  }
  $("mind-step").addEventListener("input", () => { state.held = Number($("mind-step").value); explain(); });
  const pads = (...list) => $("mind-pads").replaceChildren(...list.map(([text, act], i) => { const button = make("button", { type: "button", textContent: text, className: i ? "" : "go" }); button.addEventListener("click", act); return button; }));
  const EXPLAIN = ["What do I see?", () => { $("mind-help").hidden = !$("mind-help").hidden; }];
  function choices() {
    pads(["Play it again", () => run(state.thought)], ["Why this vote?", async () => { const { info } = state, why = await reasons(info.features).catch(() => null); if (why && state.open && state.info === info) { state.held = 8; $("mind-say").textContent = whyWords(why); } }], ["The worst day", () => visit(worst)], ["A quiet day", () => visit(quiet)], ["Look at one neuron", () => {
      const bright = [...brain.level.keys()].filter((id) => id < brain.count && brain.level[id] > 90 && brain.first[id + 1] - brain.first[id] > 40 && layer[id] !== "input" && id !== state.neuron);
      if (bright.length) choose(bright[Math.floor(Math.random() * bright.length)]); // thin lines are hard to hit, so this picks a bright one for you
    }], EXPLAIN);
  }
  function run(thought) { state.begun = true; state.thought = thought; choices(); choose(-1); think(thought[0], SECONDS, thought[2], thought[3]); }
  async function visit(index) {
    const response = await fetch(`/api/firing?day=${index}`).catch(() => null), bytes = response?.ok ? await response.arrayBuffer().catch(() => null) : null;
    if (!state.open) return;
    if (bytes) run([bytes, SECONDS, day(index)]); else lost("The server stopped answering. Is it still running?");
  }

  /* ---------- signs in the brain ---------- */
  const PLACES = [["eye", -3.3, 1.75, 0], ["eye", 3.3, 1.75, 0], ["middle", 0, 2.35, 1], ["neck", 0, -2, 2]]; // beside the neurons, not on top of them
  let signs = [];
  function label(on) {
    for (const { tag } of signs) tag.remove();
    signs = on ? PLACES.map(([text, x, y, of]) => ({ of, tag: show.tag(text, new THREE.Vector3(x, y, 0).add(ROOM), { className: "plain" }) })) : [];
    state.played = 0;
  }

  /* ---------- one neuron and its sum ---------- */
  const wander = () => { state.since = 0; lens.fly(VIEW, 1.2, true).then(() => { state.since = performance.now(); }); };
  // Fly to the box around all branches of one neuron.
  function approach(id) {
    const box = new THREE.Box3(), point = new THREE.Vector3(), { scale } = brain.meta;
    for (let at = brain.first[id]; at < brain.first[id + 1]; at += 1) box.expandByPoint(point.fromArray(brain.points, at * 3));
    if (box.isEmpty()) return;
    const centre = box.getCenter(new THREE.Vector3()).multiplyScalar(scale).add(ROOM), size = box.getSize(point).multiplyScalar(scale);
    lens.fly({ at: centre.toArray(), w: clamp(size.x * 1.5, 3.2, VIEW.w), h: clamp(size.y * 1.6, 2.4, VIEW.h), yaw: 0.22, pitch: 0.06 }, 1.2, true);
  }
  function choose(id) {
    if (id === state.neuron || (id >= 0 && !state.begun)) return; // a brain at rest has nothing to explain yet
    state.neuron = id; state.asked = "";
    $("neuron").hidden = id < 0;
    label(state.open && id < 0);
    if (id < 0) { brain.focus(-1); if (state.open) wander(); return; }
    approach(id);
    const { title, region, job, effect } = brain.describe(id);
    $("neuron-name").textContent = title;
    $("neuron-job").textContent = `${job}. It ${effect}.`;
    $("neuron-facts").dataset.home = regionName(region);
    explain();
  }
  async function explain() {
    if (!state.open || state.neuron < 0 || !state.info) return;
    const id = state.neuron, step = state.held ?? 8, [change, trend, wild] = state.info.features, url = `/api/neuron/${id}?change=${change}&trend=${trend}&wild=${wild}&step=${step}`;
    if (state.asked === url) return;
    state.asked = url;
    const response = await fetch(url).catch(() => null), sum = response?.ok ? await response.json().catch(() => null) : null;
    if (state.asked !== url || state.neuron !== id) return; // another neuron, step or day came in between
    if (!sum) { $("neuron-facts").textContent = "The server did not answer. Tap the neuron again."; state.asked = ""; return; }
    brain.focus(id, sum.loudest.map(({ id: partner, weight }) => [partner, weight]), sum.talks_to);
    const others = sum.heard - sum.loudest.reduce((total, { push }) => total + push, 0), all = sum.heard + sum.bias + sum.input, rest = sum.senders - sum.loudest.length;
    const line = (name, value, jump = null) => {
      const text = jump === null ? make("span", { textContent: name }) : make("button", { type: "button", textContent: name });
      if (jump !== null) text.addEventListener("click", () => choose(jump));
      return make("li", {}, text, make("b", { textContent: `${value < 0 || points(value) === "0" ? "" : "+"}${points(value)}`, className: value < 0 ? "bad" : "good" }));
    };
    $("neuron-sum").replaceChildren(
      ...sum.loudest.map(({ id: partner, push }) => line(brain.describe(partner).title, push, partner)),
      ...(rest > 0 ? [line(`${rest} more neuron${rest > 1 ? "s" : ""}`, others)] : []),
      ...(sum.input ? [line("The news itself", sum.input)] : []),
      line("Its own base level", sum.bias),
    );
    $("neuron-total").textContent = all > 0 ? `Together ${points(all)}. That is above zero, so it gets louder.` : `Together ${points(all)}. That is not above zero, so it goes quiet.`;
    $("neuron-maths").replaceChildren(make("p", { textContent: "The exact rule. It keeps some of its last loudness, and 1 is the loudest possible:" }), formula(`${(1 - sum.leak).toFixed(2)} × ${exact(sum.before)} + ${sum.leak.toFixed(2)} × tanh(${exact(Math.max(0, all))}) = ${exact(sum.after)}`));
    $("neuron-facts").textContent = `Gold neurons push it up, red ones hold it down, blue ones listen to it. It hears ${count(sum.senders)} of our neurons through ${count(sum.synapses_in)} synapses, counted in microscope pictures of one real brain. Its home is called ${$("neuron-facts").dataset.home}.`;
  }
  $("neuron-close").addEventListener("click", () => { choose(-1); $("mind-back").focus(); });

  /* ---------- in and out ---------- */
  const place = () => { const at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(); brain.group.matrixWorld.decompose(at, turn, size); return { at, size: size.x / brain.meta.scale, yaw: new THREE.Euler().setFromQuaternion(turn, "YXZ").y }; };
  // Cut from one copy of the brain to the other without the picture jumping.
  function cut(from, to) {
    const { now } = lens, scale = to.size / from.size;
    now.at.sub(from.at).multiplyScalar(scale).add(to.at); now.w *= scale; now.h *= scale; now.yaw += to.yaw - from.yaw;
  }
  let wasInside = null;
  // `thought` is what the lesson was just thinking about, if it was about some day or some numbers.
  async function enter(thought) {
    if (state.open) return;
    state.open = true; state.played = 0; state.thought = null;
    lens.over = { tap: (x, y) => choose(brain.pick(x, y, window.innerWidth, window.innerHeight, lens.camera)) };
    night(true);
    const { at, size } = place();
    if (state.begun) { if (thought?.[2]) run(thought); else visit(worst); } else { think(brain.calm, 0, null); pads(["Show it some news", () => { if (thought?.[2]) run(thought); else visit(worst); }], EXPLAIN); }
    await lens.fly({ at: at.toArray(), w: 11 * size, h: 6.6 * size, yaw: lens.now.yaw, pitch: 0.04 }, 0.8, true);
    if (!state.open) return;
    wasInside = place(); holder.room = room;
    cut(wasInside, { at: ROOM, size: 1, yaw: 0 });
    label(true); wander();
  }
  function leave() {
    if (!state.open) return;
    state.open = false; state.held = null;
    choose(-1); label(false); night(false);
    lens.over = null; lens.spin = 0; holder.room = null;
    if (wasInside && lens.now.at.y > 200) cut({ at: ROOM, size: 1, yaw: 0 }, wasInside);
    wasInside = null;
    if (lens.shot) lens.fly(lens.shot, 1.2);
  }

  return { state, day, worst, lively, hear, tick, enter, leave };
}
