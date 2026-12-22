// Building blocks for the 3D world: light, materials, shapes, and the beads, mountains, paths and towers of the games.
import * as THREE from "/assets/vendor/three.js";

export const PAINT = { banana: "#ffc928", strawberry: "#ff4668", blueberry: "#2a2f8c", lime: "#8bdc3c", honey: "#e9983b", bark: "#5a2c16", milk: "#fff6e4", ink: "#1b1046", mint: "#35d6a4", sky: "#6fe0ff" };
export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const smooth = (p) => p * p * (3 - 2 * p);
export const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra });
// Hard and shiny, like the shell of an insect or a good toy.
export const gloss = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.2, ...extra });
// Black glass that only adds what it reflects: for the head, glasses, lenses and flasks.
export const shine = new THREE.MeshPhysicalMaterial({ color: "#000000", roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
// Thin glass: clear in the middle, coloured where you look along it.
export const film = (tint) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color(tint) } },
  vertexShader: "varying vec3 n; varying vec3 v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }",
  fragmentShader: "uniform vec3 tint; varying vec3 n; varying vec3 v; void main() { float rim = pow(1.0 - max(dot(normalize(n), normalize(v)), 0.0), 2.4); gl_FragColor = vec4(tint, clamp(0.03 + rim * 0.95, 0.0, 1.0));\n#include <colorspace_fragment>\n}",
});
export const metal = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.24, metalness: 0.9, ...extra });
// Woven cloth that catches light at its edges.
const weave = drawn(64, 64);
for (let y = 0; y < 64; y += 1) for (let x = 0; x < 64; x += 1) { const up = (x >> 3) % 2 === (y >> 3) % 2, across = up ? x % 8 : y % 8, light = 90 + Math.round(Math.sin(((across + 0.5) / 8) * Math.PI) * 150); weave.pen.fillStyle = `rgb(${light},${light},${light})`; weave.pen.fillRect(x, y, 1, 1); }
Object.assign(weave.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, colorSpace: THREE.NoColorSpace }); weave.texture.repeat.set(34, 22);
export const cloth = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.88, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.35), bumpMap: weave.texture, bumpScale: 1.1, ...extra });
export const ball = new THREE.SphereGeometry(1, 48, 32), bead = new THREE.SphereGeometry(1, 24, 16); // the same shape, for big and for small things
export const rod = (radius, length) => new THREE.CapsuleGeometry(radius, length, 8, 16);

export function mesh(geometry, material, position = [0, 0, 0], scale = [1, 1, 1], rotation = [0, 0, 0]) {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(...position); item.scale.set(...scale); item.rotation.set(...rotation);
  item.castShadow = item.receiveShadow = true;
  return item;
}

// A tube along some points that gets thicker and thinner on its way.
export function limb(points, radii, { sides = 14, steps = 20, closed = false } = {}) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), tube = new THREE.TubeGeometry(path, steps, 1, sides, closed), { position } = tube.attributes, middle = new THREE.Vector3(), spot = new THREE.Vector3();
  for (let ring = 0, at = 0; ring <= steps; ring += 1) {
    const place = (ring / steps) * (radii.length - 1), k = Math.min(Math.floor(place), Math.max(0, radii.length - 2)), radius = radii.length > 1 ? radii[k] + (radii[k + 1] - radii[k]) * smooth(place - k) : radii[0];
    path.getPointAt(ring / steps, middle);
    for (let side = 0; side <= sides; side += 1, at += 1) { spot.fromBufferAttribute(position, at).sub(middle).multiplyScalar(radius).add(middle); position.setXYZ(at, spot.x, spot.y, spot.z); }
  }
  tube.computeVertexNormals();
  return tube;
}

// Many small parts, few things to draw: still parts that differ only in their colour become one mesh that carries its colours along.
const paints = new Map();
export function fuse(group) {
  const piles = new Map(), out = new THREE.Group();
  group.updateMatrixWorld(true);
  const back = group.matrixWorld.clone().invert();
  group.traverse((item) => {
    if (!item.isMesh || item.isInstancedMesh || Array.isArray(item.material)) return;
    const { material: skin, castShadow } = item, shape = item.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, item.matrixWorld)), { count } = shape.attributes.position;
    if (!shape.index) shape.setIndex([...Array(count).keys()]); // RoundedBoxGeometry has none, everything else has one
    if (item.matrixWorld.determinant() * back.determinant() < 0) for (let i = 0, { array } = shape.index; i < array.length; i += 3) [array[i], array[i + 1]] = [array[i + 1], array[i]];
    const plain = skin.isMeshStandardMaterial && !skin.sheen, look = plain ? [skin.type, skin.roughness, skin.metalness, skin.clearcoat, skin.clearcoatRoughness, skin.side, skin.map?.uuid, skin.emissive.getHex() * skin.emissiveIntensity, skin.transparent].join() : skin.uuid;
    if (plain) {
      if (!paints.has(look)) { const white = skin.clone(); white.color.set("#ffffff"); white.vertexColors = true; paints.set(look, white); }
      const tint = new Float32Array(count * 3); for (let i = 0; i < count; i += 1) skin.color.toArray(tint, i * 3);
      shape.setAttribute("color", new THREE.BufferAttribute(tint, 3));
    }
    const pile = `${look} ${castShadow}`;
    if (!piles.has(pile)) piles.set(pile, { skin: plain ? paints.get(look) : skin, castShadow, order: item.renderOrder, shapes: [] });
    piles.get(pile).shapes.push(shape);
  });
  for (const { skin, castShadow, order, shapes } of piles.values()) { const one = mesh(THREE.mergeGeometries(shapes), skin); one.castShadow = castShadow; one.renderOrder = order; out.add(one); }
  return out;
}

export function drawn(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { pen: canvas.getContext("2d"), texture, width, height };
}

export function print({ pen, texture, width, height }, text, { paper = PAINT.milk, ink = PAINT.ink, size = height * 0.6 } = {}) {
  pen.fillStyle = paper; pen.fillRect(0, 0, width, height);
  pen.fillStyle = ink; pen.font = `${size}px 'Bagel Fat One'`; pen.textAlign = "center"; pen.textBaseline = "middle";
  pen.fillText(text, width / 2, height / 2 + size * 0.06);
  texture.needsUpdate = true;
}

// Thousands of small balls that fly from one shape to the next.
export class Beads {
  constructor(count, radius, shape = new THREE.IcosahedronGeometry(1, 1), skin = toy("#ffffff", { roughness: 0.3 })) {
    Object.assign(this, { count, radius, now: new Float32Array(count * 3), from: new Float32Array(count * 3), to: new Float32Array(count * 3), delay: new Float32Array(count) });
    this.mesh = new THREE.InstancedMesh(shape, skin, count);
    Object.assign(this.mesh, { castShadow: true, receiveShadow: true, frustumCulled: false });
    for (let i = 0; i < count; i += 1) this.mesh.instanceMatrix.array[i * 16 + 15] = 1;
  }

  aim(i, x, y, z, delay = 0) { this.to[i * 3] = x; this.to[i * 3 + 1] = y; this.to[i * 3 + 2] = z; this.delay[i] = delay; }
  paint(i, color) { this.mesh.setColorAt(i, color); if (i === this.count - 1) this.mesh.instanceColor.needsUpdate = true; }
  start() { this.from.set(this.now); }

  // p runs from 0 to 1. Beads leave one after another during `spread` of the time and fly in an arc.
  move(p, { spread = 0.5, arc = 0 } = {}) {
    const { now, from, to, delay, radius } = this, out = this.mesh.instanceMatrix.array;
    for (let i = 0; i < this.count; i += 1) {
      const e = smooth(clamp((p - delay[i] * spread) / (1 - spread), 0, 1)), at = i * 3, m = i * 16;
      now[at] = from[at] + (to[at] - from[at]) * e;
      now[at + 1] = from[at + 1] + (to[at + 1] - from[at + 1]) * e + Math.sin(e * Math.PI) * arc;
      now[at + 2] = from[at + 2] + (to[at + 2] - from[at + 2]) * e;
      out[m] = out[m + 5] = out[m + 10] = radius;
      out[m + 12] = now[at]; out[m + 13] = now[at + 1]; out[m + 14] = now[at + 2];
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  spot(i) { return new THREE.Vector3(this.now[i * 3], this.now[i * 3 + 1], this.now[i * 3 + 2]); }
}

function painted(points, index, material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(points * 3), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(points * 3).fill(1), 3));
  geometry.setIndex(index);
  const item = new THREE.Mesh(geometry, material);
  item.frustumCulled = false;
  return item;
}

// A mountain range drawn from numbers: a solid front and a lit top the fly can walk on.
export class Ridge {
  constructor(count, { color = PAINT.lime, depth = 1.2, base = -5.4 } = {}) {
    const index = [];
    for (let i = 0; i < count - 1; i += 1) { const a = i * 4, b = a + 4; index.push(a + 1, b + 1, a, b + 1, b, a, a + 2, b + 2, a + 3, b + 2, b + 3, a + 3); }
    this.mesh = painted(count * 4, index, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    Object.assign(this, { count, depth, base });
    this.color = new THREE.Color(color);
    for (let i = 0; i < count; i += 1) this.tint(i, this.color);
  }

  set(i, x, y, z = 0) { this.mesh.geometry.attributes.position.array.set([x, y, z + this.depth / 2, x, this.base, z + this.depth / 2, x, y, z + this.depth / 2, x, y, z - this.depth / 2], i * 12); }
  tint(i, { r, g, b }) { this.mesh.geometry.attributes.color.array.set([r * 0.8, g * 0.8, b * 0.8, r * 0.3, g * 0.3, b * 0.3, r, g, b, r, g, b], i * 12); }
  done() { const { position, color } = this.mesh.geometry.attributes; position.needsUpdate = color.needsUpdate = true; this.mesh.geometry.computeVertexNormals(); return this; }
  grow(p) { this.mesh.geometry.setDrawRange(0, Math.floor(p * (this.count - 1)) * 12); }
}

// Many flat paths in one mesh, for "what could happen" pictures.
export class Fan {
  constructor(paths, steps, thick = 0.05, opacity = 1) {
    const index = [];
    for (let step = 0; step < steps - 1; step += 1) for (let path = 0; path < paths; path += 1) { const a = (path * steps + step) * 2, b = a + 2; index.push(a + 1, b + 1, a, b + 1, b, a); }
    this.mesh = painted(paths * steps * 2, index, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: opacity < 1, opacity }));
    Object.assign(this, { paths, steps, thick });
  }

  // spot(path, step) returns [x, y, z].
  shape(spot) {
    const out = this.mesh.geometry.attributes.position.array;
    for (let path = 0, at = 0; path < this.paths; path += 1) {
      let before = spot(path, 0), here = before;
      for (let step = 0; step < this.steps; step += 1, at += 6) {
        const next = spot(path, Math.min(step + 1, this.steps - 1)), slope = (next[1] - before[1]) / Math.max(1e-6, next[0] - before[0]);
        const half = (this.thick / 2) * Math.min(6, Math.hypot(1, slope));
        out[at] = out[at + 3] = here[0]; out[at + 1] = here[1] + half; out[at + 4] = here[1] - half; out[at + 2] = out[at + 5] = here[2];
        before = here; here = next;
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }

  tint(path, { r, g, b }) {
    const out = this.mesh.geometry.attributes.color.array, first = path * this.steps * 6;
    for (let at = first; at < first + this.steps * 6; at += 3) { out[at] = r; out[at + 1] = g; out[at + 2] = b; }
    this.mesh.geometry.attributes.color.needsUpdate = true;
  }

  grow(p) { this.mesh.geometry.setDrawRange(0, Math.floor(p * (this.steps - 1)) * this.paths * 6); }
}

// Blocks that grow from the floor.
export class Towers {
  constructor(count, wide, deep = wide, floor = -5.4) {
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    this.mesh = new THREE.InstancedMesh(box, toy("#ffffff", { roughness: 0.45 }), count);
    Object.assign(this.mesh, { castShadow: true, receiveShadow: true, frustumCulled: false });
    Object.assign(this, { count, wide, deep, floor, tall: new Float32Array(count) });
    for (let i = 0; i < count; i += 1) { const m = this.mesh.instanceMatrix.array; m[i * 16] = wide; m[i * 16 + 10] = deep; m[i * 16 + 15] = 1; m[i * 16 + 13] = floor; }
  }

  put(i, x, z) { const m = this.mesh.instanceMatrix.array; m[i * 16 + 12] = x; m[i * 16 + 14] = z; }
  raise(i, tall) { this.tall[i] = tall; this.mesh.instanceMatrix.array[i * 16 + 5] = Math.max(0.02, tall); this.mesh.instanceMatrix.needsUpdate = true; }
  paint(i, color) { this.mesh.setColorAt(i, color); this.mesh.instanceColor.needsUpdate = true; }
  top(i) { const m = this.mesh.instanceMatrix.array; return new THREE.Vector3(m[i * 16 + 12], this.floor + this.tall[i], m[i * 16 + 14]); }
}

// Candles: a box from the first price of a day to its last, and a thin line from the lowest to the highest.
export class Candles {
  constructor(count, wide) {
    this.parts = [new Towers(count, wide, wide * 1.4), new Towers(count, wide * 0.17)];
    this.group = new THREE.Group(); this.group.add(...this.parts.map(({ mesh: item }) => item));
  }

  // The four numbers are heights in the 3D world, not prices.
  set(i, x, z, { open, high, low, close }, color) {
    [[open, close], [low, high]].forEach(([a, b], k) => { const part = this.parts[k]; part.put(i, x, z); part.mesh.instanceMatrix.array[i * 16 + 13] = Math.min(a, b); part.raise(i, Math.max(0.07, Math.abs(a - b))); part.paint(i, color); });
  }

  show(count) { for (const part of this.parts) part.mesh.count = count; }
}

// A coin with a raised rim, a ribbed edge and a stamped sign.
const ribs = new THREE.CylinderGeometry(1, 1, 0.3, 144, 1, true).rotateX(Math.PI / 2), hub = new THREE.CircleGeometry(1.26, 48), brim = new THREE.LatheGeometry([[1.25, 0.13], [1.31, 0.19], [1.45, 0.19], [1.51, 0.14]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 72).rotateX(Math.PI / 2);
for (let i = 0, { position } = ribs.attributes; i < position.count; i += 1) { const r = i % 2 ? 1.52 : 1.47; position.setX(i, position.getX(i) * r); position.setY(i, position.getY(i) * r); }
ribs.computeVertexNormals();
const minted = new Map();
export function coin(symbol, paper = "#ffc21a", ink = "#a35f00") {
  if (minted.has(symbol)) return minted.get(symbol).clone();
  const face = drawn(256, 256), { pen } = face, group = new THREE.Group(), edge = metal(paper, { roughness: 0.3, metalness: 0.75 });
  pen.fillStyle = paper; pen.fillRect(0, 0, 256, 256); pen.fillStyle = ink; pen.font = "bold 200px Figtree, sans-serif"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillText(symbol, 128, 140); face.texture.needsUpdate = true;
  const stamped = new THREE.MeshPhysicalMaterial({ map: face.texture, bumpMap: face.texture, bumpScale: 4, roughness: 0.34, metalness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  group.add(mesh(ribs, edge));
  for (const turn of [0, Math.PI]) group.add(mesh(brim, edge, [0, 0, 0], [1, 1, 1], [0, turn, 0]), mesh(hub, stamped, [0, 0, turn ? -0.13 : 0.13], [1, 1, 1], [0, turn, 0]));
  minted.set(symbol, group);
  return group.clone();
}

/* ---------- the light of the whole world ---------- */
// One warm lamp with a soft shadow, a cool one from behind, and a photo studio that shiny things can reflect.
export function light(scene, renderer) {
  const key = new THREE.DirectionalLight("#fff0d8", 2.2), rim = new THREE.DirectionalLight("#9fe2ff", 1), fill = new THREE.HemisphereLight("#fff8ea", "#ff9a5c", 0.55);
  // The back light stands high: from lower down, every floor would mirror it straight into the camera.
  key.position.set(-13, 28, 24); rim.position.set(13, 32, -19);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.05; key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -26, right: 26, top: 24, bottom: -24, near: 1, far: 90 });
  const room = new THREE.Scene(), maker = new THREE.PMREMGenerator(renderer), dome = new THREE.SphereGeometry(40, 32, 16), tone = new Float32Array(dome.attributes.position.count * 3), low = new THREE.Color("#2b2350"), high = new THREE.Color("#b9b4d6"), mix = new THREE.Color();
  for (let i = 0; i < tone.length / 3; i += 1) mix.lerpColors(low, high, smooth(clamp(dome.attributes.position.getY(i) / 60 + 0.45, 0, 1))).toArray(tone, i * 3);
  dome.setAttribute("color", new THREE.BufferAttribute(tone, 3));
  room.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  for (const [power, wide, tall, ...at] of [[6, 11, 6, -5, 13, 7], [5, 3, 12, -14, 4, 5], [4, 2.5, 12, 14, 3, 4], [6, 9, 3, 6, 14, -9], [1.4, 14, 3, 0, -9, 9]]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
    panel.position.set(...at); panel.lookAt(0, 0, 0); room.add(panel);
  }
  scene.environment = maker.fromScene(room, 0.02).texture; scene.environmentIntensity = 0.55;
  maker.dispose();
  // The wall behind everything: brighter in the middle, like a spot on a studio wall. It always has the colour of the world.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { sky: { value: scene.background } },
    vertexShader: "varying vec2 spot; void main() { spot = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }",
    fragmentShader: "uniform vec3 sky; varying vec2 spot; void main() { float far = length((spot - vec2(0.0, 0.12)) * vec2(0.8, 0.72)); gl_FragColor = vec4(sky * mix(1.14, 0.72, smoothstep(0.05, 1.15, far)), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
  }));
  wall.frustumCulled = false; wall.renderOrder = -10;
  scene.add(key, rim, fill, wall);
  return { key, rim, fill };
}
