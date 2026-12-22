// Builds the 3D world, the tabs, the sounds and the saved progress.
// The lessons live in basics.js, researcher.js, developer.js, trader.js, story.js, watch.js and idea.js, their maths in labs.js.
// The brain room is in mind.js. The models: fly.js, wardrobe.js, props.js, and the light in stage.js.
import * as THREE from "/assets/vendor/three.js";
import { basics } from "/assets/basics.js";
import { loadBrain } from "/assets/brain.js";
import { developer } from "/assets/developer.js";
import { Fly, swarm } from "/assets/fly.js";
import { finalTest } from "/assets/idea.js";
import { LABS } from "/assets/labs.js";
import { returnsOf } from "/assets/maths.js";
import { buildMind } from "/assets/mind.js";
import { buildDesk, PROPS } from "/assets/props.js";
import { researcher } from "/assets/researcher.js";
import { $, Lens, make, Show, tall } from "/assets/show.js";
import { Beads, clamp, coin, Fan, light, mesh, PAINT, Ridge, Towers, toy } from "/assets/stage.js";
import { START_SHOT } from "/assets/story.js";
import { trader } from "/assets/trader.js";
import { drawMonitor, longDate, money, watching } from "/assets/watch.js";
import { AGAIN, WORDS } from "/assets/words.js";

const CREAM = "#ded2ba"; // a stage that faces the lamps must be darker than paper, or it blinds you
const CHAPTERS = {
  start: { sky: PAINT.banana, floor: CREAM, rim: PAINT.strawberry, games: [] },
  basics: { name: "Basics", about: "What a price is, what luck is, and why a feeling is not enough.", sky: "#ff8f3d", floor: CREAM, rim: PAINT.strawberry, games: basics },
  researcher: { name: "Researcher", about: "Find an idea. Then try hard to break it.", sky: "#0b7f86", floor: CREAM, rim: "#0a5f69", games: researcher },
  developer: { name: "Developer", about: "Build the machine, and look into its brain.", sky: "#160c46", floor: "#40368f", rim: "#241a63", games: developer },
  trader: { name: "Trader", about: "Decide how much it may risk.", sky: "#6a45f0", floor: CREAM, rim: "#4a2bc2", games: trader },
  watch: { name: "Watch me trade", about: "See a real fly brain decide, one day at a time.", sky: PAINT.banana, floor: CREAM, rim: PAINT.strawberry, games: watching },
  final: { name: "Final test", about: "Your own idea against the trained fly.", sky: "#1b55dd", floor: CREAM, rim: "#123fae", games: [finalTest] },
};
const TABS = Object.keys(CHAPTERS).slice(1);
const ORDER = TABS.flatMap((chapter) => CHAPTERS[chapter].games.map((game, index) => ({ chapter, index, game })));
const still = window.matchMedia("(prefers-reduced-motion: reduce)");
const state = { chapter: "start", index: 0, view: "play", host: null, upright: tall(), dark: false, night: 0 };

/* ---------- saved progress ---------- */
const saved = { done: [], words: [], sound: true };
try { Object.assign(saved, JSON.parse(localStorage.getItem("flyquant") || "{}")); } catch { /* a blocked or broken store only means a fresh start */ }
const save = () => { try { localStorage.setItem("flyquant", JSON.stringify(saved)); } catch { /* same */ } };
const done = (game) => saved.done.includes(game?.id), upNext = () => ORDER.find(({ game }) => !done(game)) ?? ORDER[0];

/* ---------- 3D world ---------- */
// Buttons, books and coins get their letters while they are built, so the fonts come first.
await Promise.allSettled(["20px 'Bagel Fat One'", "700 20px Figtree"].map((font) => document.fonts.load(font)));
const canvas = $("scene");
const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: "high-performance" });
renderer.debug.checkShaderErrors = false; // asking after every shader costs a quarter of a second at the start
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.5, 700), lens = new Lens(camera, canvas, still);
scene.background = new THREE.Color(PAINT.banana);
// The world is drawn and smoothed once, into `film`. The glow is made from that, and both are added up on their way to the screen.
// The usual chain adds the glow to the film instead and then has to smooth everything a second time.
const film = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2, resolveDepthBuffer: false });
// The brain room is nothing but thin lights. More and finer pixels suit them better than smoothed edges, and take half the time.
const fine = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
const glow = new THREE.UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.35, 1.3), print = new THREE.OutputPass();
glow.renderToScreen = print.renderToScreen = true; glow._basic.visible = glow.blendMaterial.visible = false;
print.material.uniforms.glow = { value: glow.renderTargetsHorizontal[0].texture };
print.material.fragmentShader = print.material.fragmentShader.replace("uniform sampler2D tDiffuse;", "uniform sampler2D tDiffuse, glow;").replace("gl_FragColor = texture2D( tDiffuse, vUv );", "gl_FragColor = texture2D( tDiffuse, vUv ) + texture2D( glow, vUv );");
function shoot(on = film) {
  renderer.setRenderTarget(on); renderer.render(scene, camera);
  glow.render(renderer, null, on); print.render(renderer, null, on);
}

const { fill } = light(scene, renderer);
const floor = new THREE.Group(), top = toy(CREAM, { roughness: 0.9 }), edge = toy(PAINT.strawberry, { roughness: 0.6 });
floor.add(mesh(new THREE.RoundedBoxGeometry(35, 1.5, 15.5, 5, 0.7), top, [0.4, -6.15, 0]), mesh(new THREE.RoundedBoxGeometry(37, 1.1, 17.5, 5, 0.5), edge, [0.4, -7.25, 0]));
const desk = buildDesk(), scenery = { floor: { group: floor, on: false }, desk: { group: desk.group, on: true } };
for (const name of Object.keys(PROPS)) scenery[name] = { ...PROPS[name](), on: false };
for (const { group } of Object.values(scenery)) { group.scale.setScalar(0.001); scene.add(group); }

// Little paper squares for good moments.
const party = { mesh: new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.42, 0.06), toy("#ffffff"), 140), bits: [], dummy: new THREE.Object3D() };
for (let i = 0; i < 140; i += 1) { party.bits.push({ at: new THREE.Vector3(0, -99, 0), go: new THREE.Vector3(), life: 0 }); party.mesh.setColorAt(i, new THREE.Color([PAINT.strawberry, PAINT.banana, PAINT.lime, PAINT.sky, PAINT.milk][i % 5])); }
party.mesh.frustumCulled = false; party.mesh.visible = false; scene.add(party.mesh);
function cheer(fly) {
  if (still.matches) return;
  party.mesh.visible = true;
  for (const bit of party.bits) { bit.at.copy(fly.at).add({ x: 0, y: 1, z: 2 }); bit.go.set((Math.random() - 0.35) * 22, 6 + Math.random() * 15, (Math.random() - 0.4) * 12); bit.life = 2.6; }
}
function flutter(dt, clock) {
  if (!party.mesh.visible) return;
  party.bits.forEach((bit, i) => {
    bit.life -= dt; bit.go.y -= 17 * dt; bit.go.multiplyScalar(1 - 1.1 * dt); bit.at.addScaledVector(bit.go, dt);
    party.dummy.position.copy(bit.at); party.dummy.rotation.set(clock * 5 + i, clock * 3 + i * 2, i); party.dummy.scale.setScalar(clamp(bit.life, 0.001, 1)); party.dummy.updateMatrix(); party.mesh.setMatrixAt(i, party.dummy.matrix);
  });
  party.mesh.instanceMatrix.needsUpdate = true;
  party.mesh.visible = party.bits[0].life > 0;
}

/* ---------- sounds ---------- */
const sounds = {}; // loaded after the first picture
const sound = { play(name) { if (saved.sound && sounds[name]) { sounds[name].currentTime = 0; sounds[name].play().catch(() => {}); } } }; // no sound card, no sound

/* ---------- the brain: it rides in a fly's glass head, in a hologram, or fills the brain room ---------- */
let brain, mind, data;
const flies = {}; for (const role of ["rookie", "researcher", "developer", "trader"]) { flies[role] = new Fly(role); flies[role].group.visible = false; scene.add(flies[role].group); }
// All shaders compile side by side while the data is on its way. Without this they would wait for each other at the first picture.
// One of each kind of shape that only comes in later lessons. They pass through the first picture too small to see, and stay in memory: no lesson has to wait for its shaders.
const early = new THREE.Group(), one = swarm(), see3 = { transparent: true, opacity: 0.5 };
const bead = () => new Beads(1, 1, one.geometry, one.material), colored = bead(), tower = new Towers(1, 1); colored.paint(0, new THREE.Color()); tower.paint(0, new THREE.Color());
early.add(coin("₿"), new Ridge(2).mesh, new Fan(1, 2).mesh, new Fan(1, 2, 1, 0.5).mesh, bead().mesh, colored.mesh, tower.mesh, mesh(new THREE.BoxGeometry(), toy("#ffffff", see3)), ...[THREE.FrontSide, THREE.DoubleSide].map((side) => mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ ...see3, side, depthWrite: false }))));
early.traverse((part) => { part.frustumCulled = false; }); early.scale.setScalar(0.0001); scene.add(early);
renderer.setRenderTarget(film);
const painted = renderer.compileAsync(scene, camera);
renderer.setRenderTarget(null);
// `dream.off` means: this lesson decides what the brain in the head is thinking about.
const pulse = { started: 0, length: 1, busy: false, done: null, shown: -1 }, dream = { day: 0, next: 0, asking: false, off: false }, holder = { node: null, room: null }, page = { thought: null, step: null, tick: null }, size = new THREE.Vector3();
// Play one computed thought. `info` says which day or which numbers it is about, `calm` is the same brain on a day without news.
function think(bytes, seconds, info = null, calm = undefined) {
  if (pulse.busy) pulse.done(); // never leave anybody waiting for a thought that got interrupted
  brain.think(bytes, calm); mind.hear(info);
  return new Promise((done) => { Object.assign(pulse, { started: performance.now(), length: Math.max(0.001, seconds), busy: true, done, shown: -1 }); });
}
// A thought that belongs to a lesson. While you look around in the brain room, the picture there stays yours.
function pageThink(bytes, seconds, info, calm) {
  page.thought = [bytes, seconds, info, calm];
  return mind.state.open ? new Promise((done) => { window.setTimeout(done, seconds * 1000); }) : think(bytes, seconds, info, calm);
}
// While a fly talks, its brain keeps working through real Bitcoin days with some news in them. `which` picks one day by its date.
async function daydream(which) {
  dream.asking = true;
  const { date } = data.run.days, wanted = which ? date.indexOf(which) : -1, day = (dream.day = wanted >= 0 ? wanted : mind.lively[Math.floor(Math.random() * mind.lively.length)]);
  const response = await fetch(`/api/firing?day=${day}`).catch(() => null), bytes = response?.ok ? await response.arrayBuffer().catch(() => null) : null;
  dream.asking = false; dream.next = performance.now() + 700;
  if (!bytes || day !== dream.day || dream.off || holder.node || mind.state.open) return;
  await think(bytes, 1.8, mind.day(day));
  dream.next = performance.now() + 900;
}
function ponder(now) {
  const progress = !pulse.busy || still.matches ? 1 : clamp((now - pulse.started) / 1000 / pulse.length, 0, 1), idle = !pulse.busy && !dream.asking && now > dream.next;
  if (idle && !still.matches && !dream.off && !mind.state.open && !holder.node) daydream();
  const held = mind.state.open ? mind.state.held : page.step, wanted = held === null ? progress : held / 8;
  if (wanted !== pulse.shown) { brain.show(wanted); pulse.shown = wanted; }
  if (pulse.busy && progress === 1) { pulse.busy = false; pulse.done(); }
  mind.tick(wanted * 8);
  if (!mind.state.open) page.tick?.(wanted * 8);
  const seat = holder.room || holder.node || state.host.head;
  seat.updateWorldMatrix(true, false);
  seat.matrixWorld.decompose(brain.group.position, brain.group.quaternion, size);
  brain.group.scale.copy(size).multiplyScalar(brain.meta.scale);
  for (const fly of Object.values(flies)) fly.dust.visible = seat !== fly.head;
}
// Between two lessons the brain goes back into the head of the fly, and to its daydreams.
function reset() { holder.node = null; dream.next = 0; dream.off = false; page.step = page.thought = page.tick = null; night(false); }
function night(on) { state.dark = on; document.body.classList.toggle("night", on); }

/* ---------- who stands where ---------- */
function home(fly) {
  const upright = tall();
  fly.goTo(...(upright ? [-4.6, 8.8, 0] : [-11.7, 1.6, 0.6]));
  Object.assign(fly, { size: upright ? 0.4 : 0.46, turn: upright ? 0.15 : 0.3, roll: 0, gaze: null, airborne: true, speed: 5 });
}
// Send a fly somewhere at some size, but never with its tail through the floor.
function perch(fly, x, y, z, size, look = null) { fly.goTo(x, Math.max(y, -5.4 + 15 * size), z); Object.assign(fly, { size, gaze: look, airborne: true, turn: look ? clamp((look.x - x) * 0.25, -0.7, 0.7) : 0.3 }); }
function sit(fly) { fly.goTo(0, 0, 0); Object.assign(fly, { size: 1, turn: 0, roll: 0, gaze: null, airborne: false, speed: 5 }); }
function cast(...wanted) {
  for (const fly of Object.values(flies)) {
    fly.wanted = wanted.includes(fly);
    if (!fly.wanted) { fly.goTo(-70, 30, -10); Object.assign(fly, { airborne: true, speed: 3, mood: "happy" }); } else if (!fly.group.visible) { fly.group.visible = true; fly.goTo(-36, 16, 4, true); }
  }
}
const set = (...names) => { for (const [name, item] of Object.entries(scenery)) item.on = names.includes(name); };

/* ---------- moving between lessons ---------- */
const show = new Show({ world: scene, lens, sound, still, lost, cheer, award, after, onward, kit: { flies, desk, home, perch, sit, cast, set, night, think: pageThink, daydream, tall, money, longDate, done, lost, reset, sentence, hologram: (node) => { holder.node = node; }, freeze: (step) => { page.step = step; }, steps: (tick) => { page.tick = tick; }, focus: (on) => { dream.off = on; }, look: () => see(true) } });

// What is on screen: the start page, a lesson, or the inside of the brain.
function dress() {
  const { chapter, view, index } = state, inside = mind.state.open, game = CHAPTERS[chapter].games[index];
  document.body.dataset.world = chapter; document.body.style.setProperty("--sky", CHAPTERS[chapter].sky); document.body.classList.toggle("reading", view === "maths" && !inside);
  top.color.set(CHAPTERS[chapter].floor); edge.color.set(CHAPTERS[chapter].rim);
  $("title").hidden = inside || chapter !== "start"; $("panel").hidden = inside || chapter === "start"; $("mind").hidden = !inside;
  $("panel").classList.toggle("lab", view === "maths" || Boolean(game?.beside)); $("panel").classList.toggle("short", view === "play");
  $("notice").hidden = true;
  $("brain-button").setAttribute("aria-pressed", String(inside));
  $("views").replaceChildren(...(LABS[game?.id] ? [["play", "Play"], ["maths", "The maths"]] : []).map(([name, text]) => {
    const tab = make("button", { type: "button", textContent: text });
    if (name === view) tab.setAttribute("aria-current", "true");
    tab.addEventListener("click", () => { sound.play("tap"); if (name !== state.view) open(state.chapter, state.index, name); });
    return tab;
  }));
}

// Step into the brain and out again. The lesson waits meanwhile.
function see(inside) {
  if (inside === mind.state.open) return;
  if (inside) mind.enter(page.thought);
  else {
    mind.leave();
    if (page.thought) think(...page.thought.with(1, 0.6)); // the lesson gets its own thought back
  }
  dress();
}

// Every lesson has its own address, like #/luck or #/luck/maths. So a reload, a shared link and the back button of the browser all work.
const TITLE = document.title;
function address(hash, name) {
  if (location.hash !== hash) history.pushState(null, "", hash || location.pathname);
  document.title = name ? `${name} | FlyQuant` : TITLE;
}
function arrive() {
  const [, id, wanted] = location.hash.split("/"), found = ORDER.find(({ game }) => game.id === id), view = wanted === "maths" && LABS[id] ? "maths" : "play";
  history.replaceState(null, "", found ? `#/${id}${view === "maths" ? "/maths" : ""}` : location.pathname); // a wrong address must not trap the back button
  if (found) open(found.chapter, found.index, view); else welcome();
}

function open(chapter, index, view = "play") {
  const { games } = CHAPTERS[chapter];
  mind.leave(); show.stop();
  if (index === undefined) index = Math.max(0, games.findIndex((game) => !done(game)));
  Object.assign(state, { chapter, index, view });
  address(`#/${games[index].id}${view === "maths" ? "/maths" : ""}`, games[index].name);
  state.host = flies[{ basics: "rookie", final: "rookie", watch: "trader" }[chapter] || chapter];
  dress(); cast(state.host);
  const sitting = view === "play" && games[index].desk;
  set(sitting ? "desk" : "floor", !sitting && chapter);
  if (sitting) sit(state.host); else home(state.host);
  state.upright = tall();
  fillTabs();
  show.play(view === "maths" ? LABS[games[index].id] : games[index], state.host);
}

const number = (game) => ORDER.findIndex((item) => item.game === game) + 1;
function welcome() { // the start screen
  mind.leave(); show.stop(); Object.assign(state, { chapter: "start", index: 0, view: "play" }); address(""); dress();
  state.host = flies.rookie; cast(state.host); sit(state.host); set("desk"); state.host.mood = "wave";
  const { game } = upNext(), begun = ORDER.filter((item) => done(item.game)).length;
  $("hello").textContent = !begun ? `A fruit fly teaches you, starting from zero. ${ORDER.length} short lessons with real Bitcoin days, real maths and the wiring of a real fly brain.` : begun < ORDER.length ? `Next is lesson ${number(game)} of ${ORDER.length}: ${game.name}.` : `You finished all ${ORDER.length} lessons. You can play every one of them again.`;
  $("start").textContent = !begun ? "Start" : begun < ORDER.length ? "Continue" : "Open the map";
  fillTabs(); drawMonitor(desk, data, data.run.days.date.length - 1); lens.fly(START_SHOT, 1.6);
}

// The chapters, and the way through the lessons of this chapter.
function fillTabs() {
  const { games } = CHAPTERS[state.chapter];
  $("tabs").replaceChildren(...TABS.map((chapter) => {
    const { name, games: list } = CHAPTERS[chapter], tab = make("button", { type: "button", textContent: name, className: list.every(done) ? "done" : "" });
    if (chapter === state.chapter) tab.setAttribute("aria-current", "true");
    tab.addEventListener("click", () => open(chapter));
    return tab;
  }));
  $("tabs").hidden = state.chapter === "start" && !saved.done.length; // a fresh start has just one button to press
  $("way").hidden = !games.length;
  if (games.length) {
    const here = number(games[state.index]);
    $("map-button").replaceChildren(make("span", { textContent: "Lesson " }), `${here} of ${ORDER.length}`, make("b", { textContent: games[state.index].name }));
    for (const [id, to, word] of [["back", ORDER[here - 2], "Back to"], ["forth", ORDER[here], "On to"]]) {
      $(id).disabled = !to; $(id).title = to ? `${word} lesson ${number(to.game)}: ${to.game.name}` : "";
      $(id).setAttribute("aria-label", $(id).title || "No more lessons"); $(id).onclick = () => { sound.play("tap"); open(to.chapter, to.index); };
    }
  }
  $("games").replaceChildren(...games.map((game, i) => {
    const button = make("button", { type: "button", className: `${done(game) ? "done" : ""} ${done(LABS[game.id]) ? "star" : ""}` }, make("span", { textContent: game.name }));
    if (i === state.index) button.setAttribute("aria-current", "true");
    button.addEventListener("click", () => open(state.chapter, i));
    return button;
  }));
  document.body.style.setProperty("--through", `${(ORDER.filter(({ game }) => done(game)).length / ORDER.length) * 100}%`);
  $("word-count").textContent = `${saved.words.length}/${Object.keys(WORDS).length}`;
}

const card = (word) => make("div", { className: "word" }, make("b", { textContent: WORDS[word][0] }), make("p", { textContent: WORDS[word][1] }), make("code", { textContent: WORDS[word][2] }));
// Where a word you have collected turns up again, you can press it and read its card once more.
let laid = []; // the cards that lay there before
function sentence(text) {
  const found = saved.words.filter((word) => AGAIN[word]).map((word) => ({ word, hit: new RegExp(`\\b(?:${AGAIN[word]})\\b`, "i").exec(text) })).filter(({ hit }) => hit).sort((a, b) => a.hit.index - b.hit.index), parts = [];
  let at = 0;
  for (const { word, hit } of found) {
    if (hit.index < at || parts.length > 3) continue; // two in a sentence are enough
    const link = make("button", { type: "button", className: "again", textContent: hit[0] });
    link.setAttribute("aria-expanded", "false");
    link.addEventListener("click", () => {
      const shut = link.getAttribute("aria-expanded") === "true";
      if (!$("talk").querySelector("[aria-expanded=true]")) laid = [...$("prize").children];
      for (const other of $("talk").children) other.setAttribute("aria-expanded", String(other === link && !shut));
      $("prize").replaceChildren(...(shut ? laid : [card(word)])); sound.play("tap");
    });
    parts.push(text.slice(at, hit.index), link); at = hit.index + hit[0].length;
  }
  return [...parts, text.slice(at)];
}
function award(game, words) {
  const fresh = words.filter((word) => !saved.words.includes(word));
  if (!done(game)) saved.done.push(game.id);
  saved.words.push(...fresh); save(); fillTabs();
  return words.map(card);
}
const following = (game) => ORDER[ORDER.findIndex((item) => item.game === game || LABS[item.game.id] === game) + 1];
// The buttons at the end of a lesson: on to the next one, or first a look at its maths.
function after(game) {
  const next = following(game), go = !next ? "Show me the map" : next.index ? `Next: ${next.game.name}` : `On to: ${CHAPTERS[next.chapter].name}`;
  return LABS[game.id] ? [go, "The maths behind it"] : [go];
}
function onward(game, pressed = 0) {
  const next = following(game);
  if (pressed) open(state.chapter, state.index, "maths"); else if (next) open(next.chapter, next.index); else { welcome(); openMap(); }
}

function lost(text) { $("notice-text").textContent = text; $("notice").hidden = false; $("retry").focus(); }

/* ---------- pages on top ---------- */
function openWords() {
  const found = Object.keys(WORDS).filter((word) => saved.words.includes(word)), left = Object.keys(WORDS).length - found.length;
  $("word-list").replaceChildren(...found.map(card), ...(left ? [make("p", { textContent: `${left}${found.length ? " more" : ""} ${left === 1 ? "word waits" : "words wait"} for you in the lessons.` })] : []));
  $("words").showModal();
}

// The whole course on one page.
function openMap() {
  const next = upNext().game, here = CHAPTERS[state.chapter].games[state.index], many = ORDER.filter(({ game }) => done(game)).length;
  $("map-hint").textContent = many ? `${many} of ${ORDER.length} done. Press any lesson to open it.` : "Start at the top, or press any lesson to open it.";
  $("map-list").replaceChildren(...TABS.map((chapter) => {
    const { name, about, games } = CHAPTERS[chapter];
    return make("section", {}, make("h3", { textContent: name }), make("p", { textContent: about }), make("div", {}, ...games.map((game, index) => {
      const button = make("button", { type: "button", textContent: `${number(game)}. ${game.name}`, className: `${done(game) ? "done" : ""} ${game === next ? "next" : ""}` });
      if (game === here) { button.setAttribute("aria-current", "true"); button.append(make("b", { textContent: "you are here" })); }
      else if (game === next) button.append(make("b", { textContent: many ? "next" : "start here" }));
      button.addEventListener("click", () => { $("map").close(); open(chapter, index); });
      return button;
    })));
  }));
  $("map").showModal();
  if (here) $("map-list").querySelector("[aria-current]").scrollIntoView({ block: "center" }); else $("map").scrollTop = 0;
}

function fillReport() {
  const { report, metrics, connections } = data.run, { exam } = metrics.splits, average = (list, name) => list.reduce((sum, item) => sum + item[name], 0) / list.length;
  $("exam-years").textContent = `${exam.start.slice(0, 4)} to ${exam.end.slice(0, 4)}`;
  $("neuron-count").textContent = brain.count.toLocaleString("en-US");
  $("link-count").textContent = connections.toLocaleString("en-US");
  $("whole-count").textContent = data.run.whole_brain.toLocaleString("en-US");
  $("synapse-count").textContent = data.run.synapses.toLocaleString("en-US");
  const rows = [["This fly", report.trained, true], ["Untrained fly", report.newborn], ["Just holding Bitcoin", report.buy_hold]];
  for (const [name, list] of [["real brains", report.real.length ? [report.trained, ...report.real] : []], ["scrambled brains", report.scrambled]]) if (list.length) rows.push([`Average of ${list.length} ${name}`, Object.fromEntries(["final_value", "max_drawdown", "sharpe"].map((name) => [name, average(list, name)]))]);
  $("report").replaceChildren(...rows.map(([name, result, star]) => make("tr", { className: star ? "star" : "" }, make("th", { scope: "row", textContent: name }), ...[money(result.final_value), `${(result.max_drawdown * 100).toFixed(0)}%`, result.sharpe.toFixed(2)].map((textContent) => make("td", { textContent })))));
  $("verdict").textContent = report.trained.final_value > report.buy_hold.final_value ? "It beat holding Bitcoin here. One lucky stretch is not proof of skill." : "It did not beat simply holding Bitcoin. An honest quant says that out loud.";
}

const hush = () => { $("sound").textContent = saved.sound ? "Sound is on" : "Sound is off"; };
$("start").addEventListener("click", () => { sound.play("win"); if (ORDER.every(({ game }) => done(game))) openMap(); else { const { chapter, index } = upNext(); open(chapter, index); } });
$("peek").addEventListener("click", () => { sound.play("coin"); see(true); });
$("brain-button").addEventListener("click", () => { sound.play("coin"); see(!mind.state.open); });
$("mind-back").addEventListener("click", () => { sound.play("tap"); see(false); });
$("home").addEventListener("click", () => { if (mind) welcome(); });
$("words-button").addEventListener("click", () => { $("map").close(); openWords(); });
window.addEventListener("popstate", () => { if (!mind) return; for (const page of document.querySelectorAll("dialog[open]")) page.close(); arrive(); });
for (const id of ["map-button", "menu-button", "all"]) $(id).addEventListener("click", openMap);
$("truth-button").addEventListener("click", () => { $("map").close(); $("truth").showModal(); });
$("sound").addEventListener("click", () => { saved.sound = !saved.sound; save(); hush(); sound.play("coin"); });
hush();
$("turn").querySelector("button").addEventListener("click", () => $("turn").remove());
$("retry").addEventListener("click", () => { $("notice").hidden = true; if (!mind) start(); else if (state.chapter === "start") welcome(); else open(state.chapter, state.index, state.view); });

/* ---------- every frame ---------- */
let sharpness = 1, slow = 0, good = 0, chances = 3, last = performance.now(), clock = 0;
function resize() {
  const width = window.innerWidth, height = window.innerHeight, ratio = Math.min(window.devicePixelRatio || 1, 1.5) * sharpness;
  renderer.setPixelRatio(ratio); renderer.setSize(width, height, false);
  film.setSize(canvas.width, canvas.height); fine.setSize(Math.round(width * 2 * sharpness), Math.round(height * 2 * sharpness)); glow.setSize(canvas.width, canvas.height);
  if (state.upright === tall()) return;
  state.upright = tall(); // turned the phone: use the other version of the shot
  if (lens.shot) lens.fly(lens.shot, 0);
  if (state.host?.airborne) home(state.host);
}
// Draw fewer pixels when this machine cannot keep up. Frames over 100 ms mean a hidden tab, not a slow GPU.
function keepSmooth(ms) {
  if (ms > 100 || lens.t < 1 || clock < 8) return; // a graphics chip needs some seconds to wake up
  slow = clamp(slow + (ms > 24 ? 1 : -2), 0, 40);
  if (slow === 40 && sharpness > 0.6) { sharpness *= 0.85; slow = good = 0; resize(); }
  // It may only have been busy for a moment: after some smooth seconds try the sharper picture again, three times at most.
  good = ms > 24 ? 0 : good + 1;
  if (good > 300 && sharpness < 1 && chances) { sharpness = Math.min(1, sharpness / 0.85); chances -= 1; good = 0; resize(); }
}

const day = new THREE.Color(), midnight = new THREE.Color("#0b0528");
function frame(now) {
  window.requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000), quick = still.matches ? 1 : 1 - Math.exp(-dt * 6);
  keepSmooth(now - last);
  last = now; clock += dt;
  state.night += ((state.dark ? 1 : 0) - state.night) * quick;
  scene.background.lerp(day.set(CHAPTERS[state.chapter].sky).lerp(midnight, state.night), quick);
  fill.groundColor.copy(scene.background);
  for (const item of Object.values(scenery)) {
    const { group } = item, grown = group.scale.x + ((item.on ? 1 : 0.001) - group.scale.x) * quick;
    group.scale.setScalar(grown); group.visible = grown > 0.02;
    if (group.visible && !still.matches) item.update?.(clock);
  }
  desk.update(dt, still.matches);
  for (const fly of Object.values(flies)) {
    if (!fly.group.visible) continue;
    fly.update(dt, clock, still.matches, lens.pointer);
    if (!fly.wanted && fly.at.x < -50) fly.group.visible = false;
  }
  lens.update(dt);
  show.frame(dt, clock);
  ponder(now);
  // Thousands of thin lines pile up into a white blob when a brain is small on screen, so dim every brain with its own size.
  const seen = (scale, at) => ((9 * scale * window.innerHeight) / (0.57 * camera.position.distanceTo(at)) / 520) ** 1.5;
  const { uniforms } = brain.material, dim = clamp(seen(size.x, brain.group.position) * (holder.node && !holder.room ? 2.2 : 1), 0.05, holder.room ? 0.55 : 1.5);
  const small = holder.room ? 1 : 2.6; // in a head or a hologram the lit lines must stand out against the still points around them
  uniforms.glow.value = 0.24 * dim * small; uniforms.rest.value = 0.012 * dim;
  const pixels = (scale, at) => (scale * canvas.height) / (0.57 * camera.position.distanceTo(at));
  brain.fit(pixels(size.x, brain.group.position)); brain.thin(brain.dust, pixels(size.x, brain.group.position), ((uniforms.selected.value < 0 ? 0.2 : 0.06) * dim) / small);
  for (const { dust, group, at } of Object.values(flies)) if (group.visible) brain.thin(dust, pixels(group.scale.x, at), 0.2 * clamp(seen(group.scale.x, at), 0.05, 1.5));
  flutter(dt, clock);
  renderer.shadowMap.autoUpdate = !holder.room; // nothing in the brain room throws a shadow
  const finer = holder.room ? fine.width / canvas.width : 1;
  uniforms.finer.value = holder.room ? 1.25 * finer : 1; // finer lines are thinner, so they shine brighter
  brain.dust.material.size = 1.3 * finer;
  shoot(holder.room ? fine : film);
}

/* ---------- start ---------- */
async function start() {
  $("loading").hidden = false;
  try {
    const ask = async (url) => { const response = await fetch(url), body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.detail || "The server did not answer."); return body; };
    const [run, lessons, prices, loaded] = await Promise.all([ask("/api/run/demo"), ask("/api/lessons"), ask("/api/prices"), loadBrain(), painted]);
    brain = loaded;
    data = { run, lessons, dates: prices.date, ...prices, returns: returnsOf(prices.bitcoin) };
    Object.assign(show.kit, { data, brain });
    for (const fly of Object.values(flies)) {
      fly.dust = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", brain.dust.geometry.attributes.position), brain.dust.material.clone()); fly.dust.scale.setScalar(brain.meta.scale); fly.dust.frustumCulled = false;
      fly.head.add(fly.dust);
    }
    scene.add(brain.group);
    state.host = flies.rookie; state.host.group.visible = true; state.host.goTo(0, 0, 0, true);
    mind = buildMind({ data, brain, lens, show, holder, longDate, night, think, lost });
    show.kit.about = Object.assign(mind.day, { worst: mind.worst });
    data.neurons = brain.count;
    fillReport(); resize(); lens.fly(START_SHOT, 0); arrive();
    window.addEventListener("resize", resize);
    // The first pictures are the slow ones: take them before the curtain opens.
    window.requestAnimationFrame(frame);
    for (let i = 0; i < 5; i += 1) await new Promise(window.requestAnimationFrame);
    early.removeFromParent();
    for (const name of ["tap", "right", "wrong", "win", "fall", "coin"]) sounds[name] = new Audio(`/assets/sounds/${name}.wav`);
  } catch (error) { lost(error.message); }
  $("loading").hidden = true;
}
start();
