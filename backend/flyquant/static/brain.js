// The real brain. Every line is part of a traced FlyWire neuron. It lights up when the model computes a higher firing rate
// for that neuron than on a day without news, so you see what the news does. There are no decorative sparks.
import * as THREE from "/assets/vendor/three.js";
import { clamp } from "/assets/stage.js";

const HUES = { input: "#3fd0ff", relay: "#6a35c8", gng: "#ffd23f", ips: "#7dffb0", sps: "#ff4668" };
const WIDTH = 64;

const REGIONS = {
  ME: "Medulla", LO: "Lobula", LOP: "Lobula plate", LA: "Lamina", AME: "Accessory medulla",
  GNG: "Gnathal ganglia", IPS: "Inferior posterior slope", SPS: "Superior posterior slope",
  VES: "Vest", LAL: "Lateral accessory lobe", ICL: "Inferior clamp", SCL: "Superior clamp",
  PLP: "Posterior lateral protocerebrum", PVLP: "Posterior ventrolateral protocerebrum",
  AVLP: "Anterior ventrolateral protocerebrum", WED: "Wedge", SAD: "Saddle", CRE: "Crepine",
  AMMC: "Antennal mechanosensory center", EPA: "Epaulette", GOR: "Gorget", FLA: "Flange",
  SMP: "Superior medial protocerebrum", SLP: "Superior lateral protocerebrum", CAN: "Cantle",
  OCG: "Ocellar ganglion", NO: "Noduli", BU: "Bulb", SIP: "Superior intermediate protocerebrum", IB: "Inferior bridge", ATL: "Antler", PRW: "Prow",
};
export const regionName = (code) => REGIONS[code] || code;

const vertexShader = `
  attribute float neuron;
  uniform sampler2D firing;
  uniform sampler2D hues;
  uniform sampler2D marks;
  uniform float rest;
  uniform float glow;
  uniform float selected;
  uniform float finer;
  varying vec3 shade;
  void main() {
    int id = int(neuron + 0.5);
    ivec2 cell = ivec2(id % ${WIDTH}, id / ${WIDTH});
    float rate = texelFetch(firing, cell, 0).r;
    vec3 hue = texelFetch(hues, cell, 0).rgb;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    float near = clamp(1.6 - length(view.xyz) / 22.0, 0.35, 1.3);
    shade = hue * (rest + glow * rate * rate * rate) * near;
    if (selected > -0.5) { // one neuron is chosen: its partners stay bright, all others step back
      int mark = int(texelFetch(marks, cell, 0).r * 255.0 + 0.5);
      if (mark == 0) shade *= 0.14;
      if (mark == 1) shade = vec3(0.16, 0.42, 0.62) * (0.35 + rate);
      if (mark == 2) shade = vec3(1.0, 0.2, 0.34) * (0.5 + rate);
      if (mark == 3) shade = vec3(1.0, 0.74, 0.16) * (0.4 + rate);
      if (abs(neuron - selected) < 0.5) shade = vec3(1.0) * (0.9 + rate);
    }
    shade *= finer;
    gl_Position = projectionMatrix * view;
  }`;
const fragmentShader = `
  varying vec3 shade;
  void main() { gl_FragColor = vec4(shade, 1.0); }`;

export async function loadBrain() {
  const [metaResponse, shapeResponse, calmResponse] = await Promise.all([fetch("/api/brain"), fetch("/api/brain/shape"), fetch("/api/think?change=0&trend=0&wild=0")]);
  for (const response of [metaResponse, shapeResponse, calmResponse]) {
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).detail || "The brain files could not be loaded.");
  }
  return new Brain(await metaResponse.json(), await shapeResponse.arrayBuffer(), await calmResponse.arrayBuffer());
}

// Joins little line pieces that lie in one row, as long as no point moves further than `tolerance`. Returns the ends of what is left.
// A brain in a fly's head is small: there nobody can see the difference, and it saves up to five of six lines.
export function simpler(points, tolerance) {
  const ends = [], many = points.length / 6, near = tolerance * tolerance;
  const fits = (first, last) => {
    const a = first * 6, b = last * 6 + 3, dx = points[b] - points[a], dy = points[b + 1] - points[a + 1], dz = points[b + 2] - points[a + 2], long = dx * dx + dy * dy + dz * dz;
    if (!long) return false;
    for (let piece = first; piece < last; piece += 1) {
      const at = piece * 6 + 3, x = points[at] - points[a], y = points[at + 1] - points[a + 1], z = points[at + 2] - points[a + 2], along = (x * dx + y * dy + z * dz) / long;
      if (along < 0 || along > 1 || (x - along * dx) ** 2 + (y - along * dy) ** 2 + (z - along * dz) ** 2 > near) return false;
    }
    return true;
  };
  for (let from = 0, next = 1; next <= many; next += 1) {
    const at = next * 6, goesOn = next < many && points[at] === points[at - 3] && points[at + 1] === points[at - 2] && points[at + 2] === points[at - 1];
    if (goesOn && next - from < 24 && fits(from, next)) continue;
    ends.push(from * 2, next * 2 - 1); from = next;
  }
  return Uint32Array.from(ends);
}

class Brain {
  // `calm` is this brain on a day without news: all three numbers exactly as usual.
  constructor(meta, buffer, calm) {
    const count = meta.neurons.id.length;
    this.meta = meta;
    this.calm = calm;
    this.count = count;
    // The server sends how far each point is from the one before it, first all x, then all y, then all z. That packs a fifth smaller.
    const moves = new Int16Array(buffer, 0, meta.line_points * 3);
    this.points = new Int16Array(moves.length);
    for (let axis = 0, from = 0; axis < 3; axis += 1) for (let i = 0, place = 0; i < meta.line_points; i += 1, from += 1) this.points[i * 3 + axis] = place += moves[from];
    const dots = new Int16Array(buffer, this.points.byteLength, meta.dots * 3);
    const segments = new Uint16Array(buffer, this.points.byteLength + dots.byteLength, count);

    this.owner = new Uint16Array(meta.line_points);
    this.first = new Uint32Array(count + 1);
    for (let id = 0, at = 0; id < count; id += 1) {
      this.first[id] = at;
      this.owner.fill(id, at, (at += segments[id] * 2));
      this.first[id + 1] = at;
    }

    this.level = new Uint8Array(WIDTH * Math.ceil(count / WIDTH));
    this.firing = new THREE.DataTexture(this.level, WIDTH, this.level.length / WIDTH, THREE.RedFormat);
    this.firing.unpackAlignment = 1;
    const hues = new Uint8Array(this.level.length * 4);
    const color = new THREE.Color();
    meta.neurons.layer.forEach((layer, id) => {
      color.set(HUES[meta.neurons.pool[id]] || HUES[layer]).toArray(hues, id * 4);
      for (let part = 0; part < 3; part += 1) hues[id * 4 + part] = Math.round([color.r, color.g, color.b][part] * 255);
    });
    const hueTexture = new THREE.DataTexture(hues, WIDTH, this.level.length / WIDTH);
    hueTexture.needsUpdate = true;

    this.marks = new Uint8Array(this.level.length);
    this.markTexture = new THREE.DataTexture(this.marks, WIDTH, this.level.length / WIDTH, THREE.RedFormat);
    this.markTexture.unpackAlignment = 1; this.markTexture.needsUpdate = true;

    // The same lines three times: all of them, and joined for a smaller brain. `far` is how many pixels a unit may have at most.
    const place = new THREE.BufferAttribute(this.points, 3), neuron = new THREE.BufferAttribute(this.owner, 1);
    this.details = [[0, Infinity], [0.02, 40], [0.08, 10]].map(([tolerance, far]) => {
      const lines = new THREE.BufferGeometry().setAttribute("position", place).setAttribute("neuron", neuron);
      if (tolerance) lines.setIndex(new THREE.BufferAttribute(simpler(this.points, tolerance / meta.scale), 1));
      return { lines, far };
    }).reverse();
    this.material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { firing: { value: this.firing }, hues: { value: hueTexture }, marks: { value: this.markTexture }, rest: { value: 0.012 }, glow: { value: 0.5 }, selected: { value: -1 }, finer: { value: 1 } },
    });
    // The still points in a random order, so that the first few thousand of them already show the whole shape.
    for (let i = meta.dots - 1, seed = 7; i > 0; i -= 1) {
      seed = (seed * 16807) % 2147483647;
      const a = i * 3, b = (seed % (i + 1)) * 3;
      for (let part = 0; part < 3; part += 1) { const kept = dots[a + part]; dots[a + part] = dots[b + part]; dots[b + part] = kept; }
    }
    const anatomy = new THREE.BufferGeometry();
    anatomy.setAttribute("position", new THREE.BufferAttribute(dots, 3));
    this.dust = new THREE.Points(anatomy, new THREE.PointsMaterial({ color: "#6a55d8", size: 1.3, sizeAttenuation: false, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.wires = new THREE.LineSegments(this.details.at(-1).lines, this.material);
    this.group = new THREE.Group();
    this.group.add(this.dust, this.wires);
    this.group.scale.setScalar(meta.scale);
    this.wires.frustumCulled = this.dust.frustumCulled = false;

    const inside = (wanted) => [...meta.neurons.layer.keys()].filter((id) => meta.neurons.layer[id] === wanted);
    this.parts = { eyes: inside("input"), middle: inside("relay"), neck: inside("output") };
    this.think(calm);
  }

  // Draw only as much as can be seen. `pixels` is how many of them one unit of the brain has on screen.
  fit(pixels) { this.wires.geometry = this.details.find(({ far }) => pixels < far).lines; }
  // The same for a cloud of still points: fewer of them, but each one brighter.
  thin(dust, pixels, opacity) {
    const all = this.meta.dots, some = Math.round(clamp(100 * pixels * pixels, 3000, all));
    dust.geometry.setDrawRange(0, some); dust.material.opacity = Math.min(1, (opacity * all) / some);
  }

  // The middle of some neurons. `side` keeps only the left (-1) or the right (1) half.
  middle(ids, side = 0) {
    const at = new THREE.Vector3();
    let points = 0;
    for (const id of ids) for (let i = this.first[id]; i < this.first[id + 1]; i += 12) { const x = this.points[i * 3]; if (side && x * side < 0) continue; at.add({ x, y: this.points[i * 3 + 1], z: this.points[i * 3 + 2] }); points += 1; }
    return at.multiplyScalar(this.meta.scale / Math.max(1, points));
  }

  // From the server: steps x neurons bytes, each a share of that neuron's own peak rate, then the three votes at every step.
  // Every neuron is always a little active, so what we keep is how much louder it is than in the same brain without news.
  think(bytes, calm = this.calm) {
    this.stepCount = bytes.byteLength / (this.count + 12);
    const rest = new Uint8Array(calm, 0, this.stepCount * this.count);
    this.steps = new Uint8Array(bytes, 0, rest.length).map((rate, i) => Math.max(0, (255 * (rate - rest[i])) / Math.max(60, 255 - rest[i])));
    this.votes = new Float32Array(bytes.slice(rest.length));
  }

  // How many of these neurons are clearly louder than usual at one step?
  woken(step, ids) { const first = (step - 1) * this.count; return ids.reduce((sum, id) => sum + (this.steps[first + id] > 12), 0); }

  // progress runs from 0 (silent) to 1 (last step). Between two computed steps we blend them.
  show(progress) {
    const place = Math.min(progress, 1) * this.stepCount;
    const step = Math.min(Math.floor(place), this.stepCount);
    const mix = place - step;
    const before = (step - 1) * this.count, after = Math.min(step, this.stepCount - 1) * this.count;
    for (let id = 0; id < this.count; id += 1) {
      const from = step > 0 ? this.steps[before + id] : 0;
      this.level[id] = from + (this.steps[after + id] - from) * mix;
    }
    this.firing.needsUpdate = true;
  }

  pick(x, y, width, height, camera) {
    this.group.updateWorldMatrix(true, false);
    const m = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.group.matrixWorld).elements;
    let best = -1, score = 10;
    for (let at = 0; at < this.owner.length; at += 1) {
      const px = this.points[at * 3], py = this.points[at * 3 + 1], pz = this.points[at * 3 + 2];
      const w = m[3] * px + m[7] * py + m[11] * pz + m[15];
      if (w <= 0) continue;
      const dx = ((m[0] * px + m[4] * py + m[8] * pz + m[12]) / w + 1) * width / 2 - x;
      const dy = (1 - (m[1] * px + m[5] * py + m[9] * pz + m[13]) / w) * height / 2 - y;
      const distance = Math.abs(dx) + Math.abs(dy) - this.level[this.owner[at]] / 60; // prefer firing neurons on near ties
      if (distance < score) { score = distance; best = this.owner[at]; }
    }
    return best;
  }

  // Show one neuron in white, its loudest partners in gold (they excite) or red (they quiet), and its listeners in blue.
  focus(id, senders = [], listeners = []) {
    this.marks.fill(0);
    for (const other of listeners) this.marks[other] = 1;
    for (const [other, weight] of senders) this.marks[other] = weight < 0 ? 2 : 3;
    this.markTexture.needsUpdate = true;
    this.material.uniforms.selected.value = id;
  }

  describe(id) {
    const { name, type, region, transmitter, pool } = this.meta.neurons;
    const effect = ["GABA", "GLUT"].includes(transmitter[id]) ? "calms its partners" : "excites its partners";
    const job = { luminance: "Sees what Bitcoin did today", motion: "Sees the last 10 days", on_off: "Sees how wild the market is", gng: "Votes buy", ips: "Votes hold", sps: "Votes sell" }[pool[id]] || "Passes signals on";
    return { title: type[id] || name[id] || "Unnamed neuron", region: region[id] || "unassigned", job, effect };
  }
}
