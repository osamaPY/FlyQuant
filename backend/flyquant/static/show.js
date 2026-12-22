// Runs one game at a time: the speech panel, sliders, buttons, pinned labels and the camera.
import * as THREE from "/assets/vendor/three.js";
import { clamp, smooth } from "/assets/stage.js";

export const $ = (id) => document.getElementById(id);
export const make = (tag, props = {}, ...children) => { const el = Object.assign(document.createElement(tag), props); el.append(...children); return el; };
const wide = window.matchMedia("(min-width: 900px) and (min-aspect-ratio: 11/10)"); // room for a panel at the side
const aside = (dock) => wide.matches && !dock.hidden && (dock.id === "neuron" || dock.classList.contains("lab"));
export const tall = () => window.innerHeight > window.innerWidth || aside($("panel")); // a phone held upright, or a big panel at the side

const DOCKS = ["panel", "mind", "neuron"];
// The camera always frames a box of the world inside the part of the screen the panels leave free.
export class Lens {
  constructor(camera, canvas, still) {
    Object.assign(this, { camera, still, now: { at: new THREE.Vector3(), w: 30, h: 18, yaw: 0, pitch: 0.1 }, from: null, goal: null, t: 1, seconds: 1, arrive: null, spin: 0, drag: { x: 0, y: 0, toX: 0, toY: 0 }, pointer: { x: 0, y: 0 }, room: { top: 0, bottom: 0, left: 0, right: 0 }, tap: null, over: null });
    let press = null;
    const turn = (x, y) => { this.drag.toX = clamp(x, -0.9, 0.9); this.drag.toY = clamp(y, -0.4, 0.6); };
    canvas.addEventListener("pointerdown", (event) => { press = { x: event.clientX, y: event.clientY, far: 0, toX: this.drag.toX, toY: this.drag.toY }; canvas.setPointerCapture(event.pointerId); });
    canvas.addEventListener("pointermove", (event) => {
      if (!press) return;
      const x = event.clientX - press.x, y = event.clientY - press.y;
      press.far = Math.max(press.far, Math.hypot(x, y));
      turn(press.toX - x * 0.005, press.toY + y * 0.004);
    });
    for (const name of ["pointerup", "pointercancel"]) canvas.addEventListener(name, (event) => { const tap = (this.over || this).tap; if (press && press.far < 6 && name === "pointerup" && tap) tap(event.clientX, event.clientY); press = null; });
    canvas.addEventListener("keydown", (event) => {
      const step = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[event.key];
      if (!step) return;
      event.preventDefault();
      turn(this.drag.toX + step[0], this.drag.toY + step[1]);
    });
    window.addEventListener("pointermove", (event) => { this.pointer.x = (event.clientX / window.innerWidth) * 2 - 1; this.pointer.y = 1 - (event.clientY / window.innerHeight) * 2; });
  }

  // A shot is a box to look at. On an upright phone, `tall` replaces parts of it.
  // While someone looks inside the brain (`over`), the page's own wishes are only remembered.
  fly(shot, seconds = 1.4, forced = false) {
    if (!forced) this.shot = shot;
    if (this.over && !forced) return Promise.resolve();
    const { at, w, h, yaw = 0.05, pitch = 0.14 } = tall() ? { ...shot, ...shot.tall } : shot;
    this.from = { ...this.now, at: this.now.at.clone(), yaw: this.now.yaw + this.drag.x, pitch: this.now.pitch + this.drag.y };
    this.goal = { at: new THREE.Vector3(...at), w, h, yaw, pitch };
    this.drag = { x: 0, y: 0, toX: 0, toY: 0 };
    this.spin = 0; this.seconds = seconds; this.t = seconds && !this.still.matches ? 0 : 1;
    if (this.t === 1) this.now = { ...this.goal, at: this.goal.at.clone() };
    return new Promise((done) => { this.arrive = done; if (this.t === 1) done(); });
  }

  // Which part of the screen is free: below the header, above the bottom panel and its tabs, beside the panels at the sides.
  measure() {
    const header = $("way").hidden ? document.querySelector("header") : $("way"), free = { top: header.getBoundingClientRect().bottom, bottom: 16, left: 0, right: 0 }, card = $("wallet").getBoundingClientRect();
    if (card.height) { if (wide.matches) free.left = card.right; else free.top = card.bottom; }
    for (const dock of DOCKS.map($)) {
      if (dock.hidden || !dock.offsetHeight) continue;
      const box = dock.getBoundingClientRect();
      if (aside(dock)) free.right = Math.max(free.right, window.innerWidth - box.left); else free.bottom = Math.max(free.bottom, window.innerHeight - box.top + (dock.contains($("views")) ? $("views").offsetHeight : 0));
    }
    return free;
  }

  update(dt) {
    const { now, drag, room, camera } = this, width = window.innerWidth, height = window.innerHeight, want = this.measure(), quick = this.still.matches ? 1 : 1 - Math.exp(-dt * 7);
    for (const side of Object.keys(room)) room[side] += (want[side] - room[side]) * quick;
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.seconds);
      const p = smooth(this.t), { from, goal } = this;
      now.at.lerpVectors(from.at, goal.at, p);
      for (const key of ["w", "h", "yaw", "pitch"]) now[key] = from[key] + (goal[key] - from[key]) * p;
      if (this.t === 1) this.arrive();
    }
    if (!this.still.matches) now.yaw += this.spin * dt;
    drag.x += (drag.toX - drag.x) * quick; drag.y += (drag.toY - drag.y) * quick;
    const sway = this.still.matches ? 0 : 0.035;
    const yaw = now.yaw + drag.x + this.pointer.x * sway, pitch = clamp(now.pitch + drag.y - this.pointer.y * sway * 0.6, -0.35, 1.45);
    const far = Math.max((now.h * height) / Math.max(120, height - room.top - room.bottom), (now.w * height) / Math.max(120, width - room.left - room.right)) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(far).add(now.at);
    camera.lookAt(now.at);
    camera.setViewOffset(width, height, (room.right - room.left) / 2, (room.bottom - room.top) / 2, width, height);
    camera.updateMatrixWorld();
  }
}

const pin = new THREE.Vector3(), ray = new THREE.Raycaster();
export class Show {
  constructor(parts) { Object.assign(this, parts, { run: null, group: null, tags: new Set(), tasks: new Set() }); }

  stop() {
    this.run?.tidy?.(); this.run = null; this.tasks.clear(); this.lens.tap = null; this.kit.reset();
    for (const tag of [...this.tags]) tag.remove();
    if (this.group) {
      this.world.remove(this.group);
      this.group.traverse((item) => { if (item.geometry) item.geometry.dispose(); if (item.isInstancedMesh) item.dispose(); });
      this.group = null;
    }
    for (const id of ["board", "prize", "numbers", "votes", "knobs", "pads"]) $(id).replaceChildren();
    $("hint").hidden = $("wallet").hidden = true;
  }

  tag(text, at, { className = "", node = null } = {}) {
    const { tags } = this, tag = { el: make("span", { textContent: text, className }), at: Array.isArray(at) ? new THREE.Vector3(...at) : at, node, lift: null, text(value) { this.el.textContent = value; }, remove() { this.el.remove(); tags.delete(this); } };
    $("tags").append(tag.el); tags.add(tag);
    return tag;
  }

  frame(dt, clock) {
    for (const task of [...this.tasks]) task(dt, clock);
    if (this.run) { // the speech bubble points at whoever is talking
      const box = $("panel").getBoundingClientRect();
      pin.copy(this.run.speaker().at).project(this.lens.camera);
      $("panel").style.setProperty("--tail", `${clamp(((pin.x + 1) / 2) * window.innerWidth - box.left, 60, box.width - ($("views").offsetWidth || 0) - 60)}px`);
      $("panel").style.setProperty("--side", `${clamp(((1 - pin.y) / 2) * window.innerHeight - box.top, 50, box.height - 60)}px`);
    }
    // Labels stay on the free part of the screen and make room for each other. On a tiny stage they would only hide it.
    const { room } = this.lens, width = window.innerWidth, height = window.innerHeight, right = width - room.right, bottom = height - room.bottom, roomy = bottom - room.top > height / 4, quick = this.still.matches ? 1 : 1 - Math.exp(-dt * 9), taken = [];
    for (const tag of this.tags) {
      const { el, at, node } = tag;
      pin.copy(at); if (node) node.localToWorld(pin); pin.project(this.lens.camera);
      const px = ((pin.x + 1) / 2) * width, py = ((1 - pin.y) / 2) * height, seen = roomy && pin.z < 1 && px > room.left - 40 && px < right + 40 && py > room.top - 40 && py < bottom + 40;
      el.style.opacity = seen ? 1 : 0;
      if (!seen) continue;
      const w = el.offsetWidth / 2, h = el.offsetHeight / 2, x = clamp(px, room.left + w + 6, right - w - 6), y = clamp(py, room.top + h + 4, bottom - h - 4), box = { x, y, w, h };
      let other, way = 0;
      while ((other = taken.find((b) => Math.abs(b.x - x) < b.w + w && Math.abs(b.y - box.y) < b.h + h))) { way ||= y < other.y || other.y + other.h + 2 * h > bottom ? -1 : 1; box.y = other.y + way * (other.h + h + 2); }
      taken.push(box);
      tag.lift = tag.lift === null ? box.y - y : tag.lift + (box.y - y - tag.lift) * quick;
      el.style.transform = `translate(${x}px, ${y + tag.lift}px) translate(-50%, -50%)`;
    }
  }

  play(game, fly) {
    this.stop();
    const run = (this.run = { speaker: () => t.fly }), group = (this.group = new THREE.Group()), { tasks, lens, sound, still, kit } = this, live = () => this.run === run;
    this.world.add(group);
    let hint = "", look = []; // what the last button explains, see `pads`
    // Everything a game waits for goes through here, so leaving a game simply ends it: no new step starts, no old one finishes.
    const step = (start) => new Promise((done) => { if (live()) start((value) => { if (live()) done(value); }); });
    const t = {
      ...kit, group, fly, lens, sound, live, still: still.matches,
      wait: (seconds) => step((done) => window.setTimeout(done, seconds * 1000)),
      every: (task) => { tasks.add(task); return () => tasks.delete(task); },
      tween: (seconds, draw, ease = smooth) => step((done) => {
        if (still.matches) { draw(1); done(); return; }
        let p = 0;
        const task = (dt) => { p = Math.min(1, p + dt / seconds); draw(ease(p)); if (p === 1) { tasks.delete(task); done(); } };
        tasks.add(task);
      }),
      camera: (shot, seconds) => step((done) => lens.fly(shot, seconds).then(done)),
      home: () => kit.home(fly),
      until: step, // wait for something outside, like an answer from the server
      think: (bytes, seconds, info, calm) => step((done) => kit.think(bytes, seconds, info, calm).then(done)),
      get: (url, read = "json") => step(async (done) => { // reads the whole answer here, so a slow one cannot wake up a game you already left
        const response = await fetch(url).catch(() => null), body = await response?.[response.ok ? read : "json"]().catch(() => null);
        if (response?.ok && body) { done({ body }); return; }
        const reason = body?.detail;
        if (live()) this.lost(typeof reason === "string" ? reason : "The server stopped answering. Is it still running?");
      }),

      say: (text, mood) => {
        if (!live()) return;
        const talk = $("talk");
        $("prize").replaceChildren(); talk.replaceChildren(...kit.sentence(text)); talk.classList.remove("pop"); void talk.offsetWidth; talk.classList.add("pop");
        t.fly.voice = Math.min(2.6, text.length * 0.034);
        if (mood) t.fly.mood = mood;
      },
      pads: (labels, className = "") => step((done) => {
        const { activeElement: now } = document, free = now === document.body || !now.getClientRects().length || $("panel").contains(now); // keyboard users land on the next button
        const box = $("hint"), button = (label, name, act) => { const el = make("button", { type: "button", textContent: label, className: name }); el.addEventListener("click", () => { sound.play("tap"); act(el); }); return el; };
        const list = labels.map((label, i) => button(label, className || (i ? "quiet" : "go"), () => { hint = ""; box.hidden = true; done(i); }));
        // Nobody has to be stuck: the last button gives a hint for a question, or else explains the picture.
        const [text, label = "What do I see?"] = hint ? [hint, "Give me a hint"] : look;
        box.hidden = true; box.textContent = text ?? "";
        if (text) list.push(button(label, hint ? "help ask" : "help", (el) => { box.hidden = !box.hidden; el.setAttribute("aria-expanded", String(!box.hidden)); if (!box.hidden) t.fly.mood = "point"; }));
        $("pads").replaceChildren(...list);
        if (free) $("pads").firstElementChild.focus({ preventScroll: true });
      }),
      clear: () => { $("hint").hidden = true; $("pads").replaceChildren(); $("knobs").replaceChildren(); },
      hint: (text) => { hint = text; }, // for the next question only
      look: (...now) => { look = now; }, // [what the picture shows, name of the button], until the picture changes
      next: async (text, label = "Next", mood) => { t.say(text, mood); return t.pads([label].flat()); },
      choose: async (text, labels, mood = "think") => { t.say(text, mood); return t.pads(labels, "guess"); }, // no right or wrong here
      // A line to write in, and buttons below it. Returns the text, or the number of the button.
      write: (text, example, send, labels) => {
        t.say(text, "point");
        const line = make("input", { type: "text", maxLength: 300, autocomplete: "off", placeholder: example }), form = make("form", { className: "write" }, line, make("button", { textContent: send }));
        line.setAttribute("aria-label", "Your idea in your own words"); $("knobs").replaceChildren(form);
        const sent = step((done) => form.addEventListener("submit", (event) => { event.preventDefault(); if (line.value.trim()) { sound.play("tap"); done(line.value.trim()); } })), pressed = t.pads(labels, "guess");
        if (wide.matches) line.focus({ preventScroll: true }); // on a phone this would open the keyboard at once
        return Promise.race([sent, pressed]);
      },
      leaving: (tidy) => { run.tidy = tidy; }, // called when this lesson ends, however it ends
      // Guess first, then see. Returns whether the guess was right.
      guess: async (text, options, right) => {
        t.say(text, "think");
        const pick = await t.pads(options, "guess"), buttons = [...$("pads").children], good = pick === right;
        buttons.forEach((button, i) => { button.disabled = true; if (i === right) button.classList.add("right"); else if (i === pick) button.classList.add("wrong"); else if (i === options.length) button.remove(); });
        sound.play(good ? "right" : "wrong"); t.fly.mood = good ? "cheer" : "worry";
        await t.wait(1.1);
        $("pads").replaceChildren();
        return good;
      },
      // One or more sliders. `change` gets all values, at once and on every move. `glide` moves them for you.
      knobs: (list, change) => {
        const rows = list.map(({ label, min, max, step: by, value, show = String }) => {
          const input = make("input", { type: "range", min, max, step: by, value }), out = make("output");
          input.setAttribute("aria-label", label);
          const row = make("label", {}, make("span", { textContent: label }), input, out);
          return { input, row, refresh() { const words = show(Number(input.value)); out.textContent = words; input.setAttribute("aria-valuetext", words); input.style.setProperty("--full", `${((input.value - min) / (max - min)) * 100}%`); } };
        });
        const values = () => rows.map(({ input }) => Number(input.value)), refresh = () => { rows.forEach((row) => row.refresh()); change(...values()); };
        rows.forEach(({ input }) => input.addEventListener("input", refresh));
        $("knobs").replaceChildren(...rows.map(({ row }) => row));
        refresh();
        return { values, glide(goal, seconds = 1.8) { const from = values(); return t.tween(seconds, (p) => { rows.forEach(({ input }, i) => { input.value = from[i] + ((goal[i] ?? from[i]) - from[i]) * p; }); refresh(); }); } };
      },
      // Sliders with a question. Returns the button pressed and the values.
      slide: async (text, list, change, labels = "Done", mood = "point") => {
        t.say(text, mood);
        const { values } = t.knobs(list, change), pressed = await t.pads([labels].flat());
        $("knobs").replaceChildren();
        return { pressed, values: values() };
      },
      numbers: (list = {}) => { if (live()) $("numbers").replaceChildren(...Object.entries(list).map(([label, value]) => make("div", {}, make("dd", { textContent: value }), make("dt", { textContent: label })))); },
      tag: (text, at, options) => this.tag(text, at, options),
      tags: () => this.tags,
      // Which copy of a mesh is under the pointer when the picture is tapped?
      tap: (item, chosen) => { lens.tap = (x, y) => { ray.setFromCamera({ x: (x / window.innerWidth) * 2 - 1, y: 1 - (y / window.innerHeight) * 2 }, lens.camera); item.computeBoundingSphere(); const hit = ray.intersectObject(item)[0]; if (hit) chosen(hit.instanceId); }; },
      finish: async (text, words = [], mood = "proud") => {
        t.numbers(); t.look(); $("votes").replaceChildren(); t.say(text, mood); sound.play("win"); this.cheer(t.fly);
        $("prize").replaceChildren(...this.award(game, words));
        this.onward(game, await t.pads(this.after(game)));
      },
      leave: () => { this.award(game, []); this.onward(game); },
    };
    game.play(t).catch((error) => { console.error(error); if (live()) this.lost(`This game tripped over itself: ${error.message}`); });
  }
}
