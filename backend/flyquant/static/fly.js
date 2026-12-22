// The flies. The brain in the glass head is real, and the body follows real anatomy: about 800 lenses per eye,
// feathery feelers, three small extra eyes on top, the veins of a fruit fly's wing, six legs, the two knobs behind the
// wings that keep a fly in balance, and a striped tail without a black tip: this brain came from a female.
// The clothes, the eyebrows and the smile are cartoon.
import * as THREE from "/assets/vendor/three.js";
import { ball, bead, clamp, cloth, drawn, film, fuse, gloss, limb, mesh, PAINT, shine, toy } from "/assets/stage.js";
import { COSTUMES } from "/assets/wardrobe.js";

// Arm poses: shoulder forward, shoulder out, elbow forward, elbow out.
const REST = [-0.75, 0.35, -0.7, -0.45], UP = [-0.35, 2.02, -0.1, 0.34], SIDE = [-0.25, 1.5, 0, 0.1], CHIN = [-1, -0.35, -1.6, -0.25], TYPE = [-0.75, 0.05, -0.35, -0.15];
const CHEEK = [-0.95, 0.35, -1.75, -0.1], HIP = [0.1, 0.8, -0.5, -1.7], DROP = [-0.1, 0.12, -0.15, -0.05], RAISED = [-2.3, 0.3, -0.4, 0], HIT = [-0.74, 0.42, -0.3, 0.1];
const calm = { brow: 0.1, slant: 0, lid: 0.1, smile: 0.5, open: 0, tilt: 0, nod: 0, hop: 0, shake: 0, cool: 0, perk: 0, right: REST, left: REST };
const MOODS = {
  calm,
  happy: { ...calm, brow: 0.35, smile: 0.95, perk: 0.3 },
  cheer: { ...calm, brow: 0.7, smile: 1, open: 0.7, hop: 1, perk: 0.6, right: UP, left: UP },
  point: { ...calm, brow: 0.4, smile: 0.7, perk: 0.3, right: SIDE, left: HIP },
  think: { ...calm, brow: 0.35, slant: 0.12, lid: 0.35, smile: -0.1, tilt: 0.16, right: CHIN },
  shock: { ...calm, brow: 0.95, slant: -0.25, lid: 0, smile: -0.3, open: 1, shake: 0.35, perk: 1, right: CHEEK, left: CHEEK },
  sad: { ...calm, slant: -0.5, lid: 0.45, smile: -0.9, nod: 0.28, perk: -1, right: DROP, left: DROP },
  worry: { ...calm, brow: 0.3, slant: -0.4, smile: -0.5, shake: 0.1, perk: -0.4 },
  proud: { ...calm, brow: 0.2, lid: 0.35, smile: 0.9, nod: -0.1, cool: 1, right: HIP, left: HIP },
  wave: { ...calm, brow: 0.5, smile: 1, open: 0.35, perk: 0.4, left: UP },
  type: { ...calm, smile: 0.3, nod: 0.12, right: TYPE, left: TYPE },
};
const FACE = Object.keys(calm).filter((key) => key !== "right" && key !== "left");

const shell = gloss(PAINT.honey), amber = gloss("#b8641f"), bark = gloss(PAINT.bark), pad = gloss("#ffe2b0");
const quiet = (group) => { group.traverse((part) => { part.castShadow = false; }); return group; }; // too small to need a shadow
const ruby = gloss("#8c1026");
const random = (seed) => { const x = Math.sin(seed * 127.1) * 43758.5453; return x - Math.floor(x); };

/* ---------- the glass head ---------- */
// A clear bubble with a dark inside, so glowing neurons show up on any background.
export function bubble(radii, tint = "#ffc27a") {
  const group = new THREE.Group();
  [[new THREE.MeshBasicMaterial({ color: "#150938", side: THREE.BackSide }), 0.985], [film(tint), 1], [shine, 1.004]].forEach(([material, grow], i) => { const part = mesh(ball, material, [0, 0, 0], radii.map((r) => r * grow)); part.castShadow = part.receiveShadow = false; part.renderOrder = i * 5; group.add(part); });
  return group;
}

// The head is one closed shell with a window in front. Behind the window is the real brain.
const SKULL = [5.3, 4.2, 3.7], SIDEWAYS = new THREE.Vector3(1, 0, 0);
const edge = (turn) => 1 / Math.hypot(Math.sin(turn) / 0.74, Math.cos(turn) / 0.6); // how far the window reaches: wider than tall
const onHead = (turn, far, grow = 1) => new THREE.Vector3().setFromSphericalCoords(1, far, turn).applyAxisAngle(SIDEWAYS, 1.17).multiply(new THREE.Vector3(...SKULL)).multiplyScalar(grow);
function headPart(from, to, grow, material, rows = 36) {
  const geometry = new THREE.PlaneGeometry(1, 1, 96, rows), { position, normal, uv } = geometry.attributes, n = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    const turn = uv.getX(i) * Math.PI * 2, p = onHead(turn, from(turn) + (to(turn) - from(turn)) * (1 - uv.getY(i)), grow);
    n.set(p.x / SKULL[0] ** 2, p.y / SKULL[1] ** 2, p.z / SKULL[2] ** 2).normalize();
    position.setXYZ(i, p.x, p.y, p.z); normal.setXYZ(i, n.x, n.y, n.z);
  }
  return mesh(geometry, material);
}
function helmet() {
  const group = new THREE.Group();
  const dark = mesh(ball, new THREE.MeshBasicMaterial({ color: "#120733", side: THREE.BackSide }), [0, 0, 0], SKULL.map((r) => r * 0.97));
  dark.castShadow = dark.receiveShadow = false; group.add(dark);
  [film("#bfe6ff"), shine].forEach((material, i) => { const pane = headPart(() => 0, edge, 1 + i * 0.003, material, 12); pane.castShadow = pane.receiveShadow = false; pane.renderOrder = 5 + i * 5; group.add(pane); });
  return group;
}
// A stiff hair that bends back.
const hair = ([x, y, z], [dx, dy, dz], long, thick = 0.07) => mesh(limb([[x, y, z], [x + dx * long * 0.55, y + dy * long * 0.6, z + dz * long * 0.3], [x + dx * long, y + dy * long * 0.95, z + dz * long]], [thick, thick * 0.8, 0.008], { sides: 5, steps: 6 }), bark);

function skull() {
  const parts = new THREE.Group();
  parts.add(headPart(edge, () => Math.PI, 1.02, shell), mesh(limb(Array.from({ length: 64 }, (_, i) => { const turn = (i / 64) * Math.PI * 2; return onHead(turn, edge(turn), 1.012).toArray(); }), [0.2], { closed: true, steps: 128, sides: 10 }), amber));
  for (const [x, y, z] of [[0, 4.05, 1.15], [-0.62, 4.2, 0.42], [0.62, 4.2, 0.42]]) parts.add(mesh(bead, ruby, [x, y, z], [0.23, 0.17, 0.23]));
  for (let i = 0; i < 13; i += 1) { const turn = -1.05 + (2.1 * i) / 12; parts.add(hair([Math.sin(turn) * 5.1, Math.cos(turn) * 4.2, -0.35], [Math.sin(turn) * 0.75, 0.55, -0.75], 1.1 + random(i) * 0.55)); }
  // The snout, folded under the chin. A real fly drinks with it.
  parts.add(mesh(limb([[0, -3.7, 1.3], [0, -4.25, 1.6], [0, -4.5, 1.95]], [0.6, 0.42, 0.34]), amber), ...[1, -1].map((side) => mesh(bead, bark, [side * 0.21, -4.58, 2.1], [0.28, 0.2, 0.36], [0.4, 0, side * -0.2])));
  return fuse(parts);
}

// Two short joints, one big oval one that smells, and a feathery hair that hears.
function feeler(side) {
  const parts = new THREE.Group(), root = new THREE.Group();
  parts.add(mesh(bead, amber, [0, 0, 0.1], [0.4, 0.4, 0.3]), mesh(bead, shell, [0, 0.05, 0.4], [0.33, 0.34, 0.33]), mesh(ball, shell, [side * 0.15, -0.5, 0.92], [0.42, 0.78, 0.42], [-0.12, 0, side * 0.1]));
  const quill = [[side * 0.1, 0.1, 0.8], [side * 0.65, 0.9, 1.35], [side * 1.45, 1.65, 1.55], [side * 2.3, 2.1, 1.5]], path = new THREE.CatmullRomCurve3(quill.map((p) => new THREE.Vector3(...p)));
  parts.add(mesh(limb(quill, [0.085, 0.06, 0.02], { sides: 6 }), bark));
  for (let i = 0; i < 9; i += 1) { const p = path.getPoint(0.24 + i * 0.085), up = i % 3 === 2 ? -1 : 1, long = (0.95 - i * 0.06) * (up < 0 ? 0.65 : 1); parts.add(mesh(limb([p.toArray(), [p.x - side * 0.1 * up, p.y + up * long * 0.6, p.z + 0.08], [p.x + side * 0.12, p.y + up * long, p.z + 0.12]], [0.035, 0.028, 0.008], { sides: 4, steps: 4 }), bark)); }
  root.add(quiet(fuse(parts))); root.position.set(side * 0.95, 1.75, 3.32); root.scale.setScalar(0.9);
  return root;
}

/* ---------- the eyes ---------- */
// In many insect eyes you see a dark spot exactly where the lenses point at you. That is why they always seem to look back.
const facets = gloss("#e01f3f", { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.55, iridescenceIOR: 1.5 }), gemstone = gloss("#8c1026", { roughness: 0.2 });
facets.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying float facing;").replace("#include <project_vertex>", "#include <project_vertex>\nfacing = dot(normalize(normalMatrix * (mat3(instanceMatrix) * vec3(0.0, 1.0, 0.0))), normalize(-mvPosition.xyz));");
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying float facing;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), vec3(0.06, 0.02, 0.05), smoothstep(0.945, 0.972, facing));");
};
const EYE = [1.62, 2.72, 2.32], honeycomb = new THREE.IcosahedronGeometry(1, 10).attributes.position, lens = new THREE.SphereGeometry(0.067, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1);
const lenses = [...new Map(Array.from({ length: honeycomb.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(honeycomb, i)).map((p) => [p.toArray().map((n) => Math.round(n * 1000)).join(), p])).values()], UPWARD = new THREE.Vector3(0, 1, 0);
// Only what sticks out of the head is built, so no part of an eye shows through the window.
const eyeAt = (side) => new THREE.Vector3(side * 4.95, 0.4, 0.45), eyeTurn = (side) => new THREE.Euler(0, side * 0.27, side * -0.1), SIZE = new THREE.Vector3(...EYE);
const outside = (p, side) => { const q = p.clone().multiply(SIZE).applyEuler(eyeTurn(side)).add(eyeAt(side)); return Math.hypot(q.x / SKULL[0], q.y / SKULL[1], q.z / SKULL[2]) > 0.995; };
const lidShape = [1, -1].map((side) => new THREE.SphereGeometry(1, 32, 20, (side > 0 ? 0.5 : 1.5) * Math.PI - 0.12, Math.PI + 0.24, 0, Math.PI / 2)), cores = [1, -1].map((side) => {
  const whole = new THREE.SphereGeometry(1, 80, 48), { position } = whole.attributes, corner = new THREE.Vector3(), keep = [];
  for (let i = 0, { array } = whole.index; i < array.length; i += 3) { const middle = new THREE.Vector3(); for (let k = 0; k < 3; k += 1) middle.add(corner.fromBufferAttribute(position, array[i + k])); if (outside(middle.divideScalar(3), side)) keep.push(array[i], array[i + 1], array[i + 2]); }
  return whole.setIndex(keep);
});
const lidSkin = gloss(PAINT.honey, { side: THREE.DoubleSide });
function eye(side) {
  const group = new THREE.Group(), seen = lenses.filter((p) => outside(p, side)), beads = new THREE.InstancedMesh(lens, facets, seen.length), place = new THREE.Matrix4(), turn = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  seen.forEach((p, i) => beads.setMatrixAt(i, place.compose(p, turn.setFromUnitVectors(UPWARD, p), one)));
  beads.scale.set(...EYE); beads.receiveShadow = true;
  // The lid turns inside its own stretched space, so it always lies on the oval eye.
  const hood = new THREE.Group(), lid = mesh(lidShape[side > 0 ? 0 : 1], lidSkin); lid.castShadow = false;
  hood.scale.set(...EYE.map((r) => r * 1.05 + 0.04)); hood.add(lid);
  group.add(mesh(cores[side > 0 ? 0 : 1], gemstone, [0, 0, 0], EYE), beads, hood);
  group.position.copy(eyeAt(side)); group.rotation.copy(eyeTurn(side));
  return { group, lid };
}

/* ---------- the wings ---------- */
// Drawn after a real fruit fly wing: five long veins, two short ones across, and the soft rainbow of a very thin film.
const wingSkin = (() => {
  const card = drawn(1536, 768), { pen } = card, at = (x, y) => [x * 128, (2.4 - y) * 128];
  const curve = (points) => { pen.beginPath(); pen.moveTo(...at(...points[0])); for (let i = 1; i < points.length; i += 3) pen.bezierCurveTo(...at(...points[i]), ...at(...points[i + 1]), ...at(...points[i + 2])); };
  const edge = [[0.15, 0.2], [2.4, 1.4], [7, 2.15], [10.1, 1.05], [11.35, 0.6], [11.8, -0.25], [11.25, -1], [10.2, -2.6], [6.6, -3.45], [3.5, -2.8], [1.9, -2.4], [1.5, -1], [0.15, -0.2]];
  curve(edge); pen.closePath(); pen.save(); pen.clip();
  pen.fillStyle = "rgba(236, 248, 255, .34)"; pen.fillRect(0, 0, 1536, 768);
  for (const [x, y, r, color] of [[2.6, 0.2, 3, "255, 236, 150"], [5.6, 1.1, 2.6, "255, 150, 214"], [5.2, -1.9, 2.6, "128, 240, 255"], [8.4, 0.3, 2.6, "150, 255, 214"], [8.3, -2, 2.2, "255, 190, 120"], [10.8, -0.3, 2, "190, 160, 255"]]) {
    const [cx, cy] = at(x, y), glow = pen.createRadialGradient(cx, cy, 0, cx, cy, r * 128);
    glow.addColorStop(0, `rgba(${color}, .42)`); glow.addColorStop(1, `rgba(${color}, 0)`); pen.fillStyle = glow; pen.fillRect(0, 0, 1536, 768);
  }
  pen.fillStyle = "rgba(90, 60, 30, .2)"; for (let i = 0; i < 5200; i += 1) pen.fillRect(random(i) * 1536, random(i + 0.5) * 768, 3, 1.4);
  pen.restore();
  const vein = (wide, ...points) => { curve(points); pen.lineWidth = wide; pen.stroke(); };
  pen.strokeStyle = "#7a4a1e"; pen.lineCap = "round"; pen.lineJoin = "round";
  vein(15, ...edge.slice(0, 4)); vein(9, ...edge.slice(3, 7)); vein(5, ...edge.slice(6));
  vein(11, [0.3, 0.15], [1.8, 0.9], [3.2, 1.4], [4.7, 1.6]); vein(8, [1, 0.25], [3.5, 0.75], [6.2, 1.05], [9, 1.45]); vein(9, [1, 0.15], [4, 0.25], [8, 0.3], [11.35, 0.1]);
  vein(8, [1, 0], [4, -0.65], [7.5, -0.75], [11.4, -0.8]); vein(8, [1, -0.1], [3, -1.1], [5.6, -1.7], [8.3, -2.8]); vein(6, [5, 0.22], [5.02, 0], [5.05, -0.3], [5.08, -0.62]); vein(6, [7.1, -0.74], [7.15, -1.2], [7.25, -1.7], [7.3, -2.25]);
  return card.texture;
})();
const wingShape = new THREE.PlaneGeometry(12, 6, 24, 10).translate(6, -0.6, 0);
for (let i = 0, p = wingShape.attributes.position; i < p.count; i += 1) p.setZ(i, 0.55 * Math.sin((p.getX(i) / 12) * Math.PI) - 0.03 * p.getY(i) ** 2 + 0.12 * Math.sin(p.getY(i) * 2.2));
wingShape.computeVertexNormals();
const membrane = new THREE.MeshPhysicalMaterial({ map: wingSkin, transparent: true, roughness: 0.16, clearcoat: 0.6, clearcoatRoughness: 0.1, iridescence: 1, iridescenceIOR: 1.45, iridescenceThicknessMinimum: 160, iridescenceThicknessMaximum: 420, side: THREE.DoubleSide, depthWrite: false });
function wing(side) {
  const group = new THREE.Group(), sheet = mesh(wingShape, membrane);
  sheet.castShadow = false; group.add(sheet); group.scale.x = side; group.position.set(side * 1.5, -5.2, -4.3);
  return group;
}
// Flies have two wings and two small knobs that swing against them. Without the knobs they crash.
function knob(side) {
  const parts = new THREE.Group();
  parts.add(mesh(limb([[0, 0, 0], [side * 0.8, -0.1, -0.2], [side * 1.5, 0, -0.3]], [0.12, 0.08, 0.1], { sides: 8, steps: 8 }), amber), mesh(bead, pad, [side * 1.7, 0.02, -0.32], [0.34, 0.28, 0.28]));
  const group = quiet(fuse(parts)); group.position.set(side * 3, -7.6, -3.7);
  return group;
}

/* ---------- legs: the front pair works as arms ---------- */
// Foot joints, two soft pads and two claws. That is how a fly walks on glass.
function foot(parts, y) {
  for (const [i, r] of [0.44, 0.39, 0.35].entries()) parts.add(mesh(bead, i % 2 ? amber : shell, [0, y - i * 0.6, 0], [r, 0.4, r]));
  for (const side of [1, -1]) parts.add(mesh(bead, pad, [side * 0.2, y - 1.72, 0.12], [0.2, 0.3, 0.16]), mesh(limb([[side * 0.15, y - 1.45, 0], [side * 0.5, y - 1.85, 0.05], [side * 0.36, y - 2.4, 0.22]], [0.16, 0.12, 0.02], { sides: 7, steps: 8 }), bark));
}
function arm(side) {
  const shoulder = new THREE.Group(), elbow = new THREE.Group(), sleeve = cloth(PAINT.honey), cuff = cloth(PAINT.honey), hand = new THREE.Group();
  const upper = new THREE.Group(), lower = new THREE.Group();
  upper.add(mesh(bead, sleeve, [0, 0, 0], [0.86, 0.8, 0.86]), mesh(limb([[0, 0, 0], [side * 0.1, -1.6, 0], [0, -3.3, 0]], [0.84, 0.82, 0.66], { sides: 22 }), sleeve));
  lower.add(mesh(bead, sleeve, [0, 0, 0], [0.67, 0.67, 0.67]), mesh(limb([[0, 0, 0], [0, -0.8, 0.05], [0, -1.75, 0]], [0.66, 0.62, 0.7], { sides: 22 }), sleeve), mesh(limb([[0, -1.55, 0], [0, -1.72, 0], [0, -2, 0], [0, -2.08, 0]], [0.62, 0.8, 0.78, 0.3], { sides: 22 }), cuff));
  foot(hand, -2.35);
  shoulder.add(fuse(upper), elbow); elbow.add(fuse(lower), fuse(hand)); elbow.position.y = -3.3; shoulder.position.set(side * 3.45, -5.75, 0);
  return { shoulder, elbow, side, sleeve, cuff };
}
function leg(side, hind) {
  const hip = new THREE.Group(), parts = new THREE.Group(), toe = new THREE.Group(), out = hind ? 1.25 : 1.75;
  parts.add(mesh(limb([[0, 0.3, 0], [side * out * 0.6, -0.7, 0.35], [side * out, -1.75, 0.5]], [0.5, 0.66, 0.42]), shell), mesh(bead, amber, [side * out, -1.8, 0.5], [0.44, 0.44, 0.44]), mesh(limb([[side * out, -1.8, 0.5], [side * out * 0.95, -2.6, 0.2], [side * out * 0.75, -3.1, 0.05]], [0.4, 0.31, 0.36]), shell));
  for (let i = 0; i < 4; i += 1) parts.add(hair([side * out * 0.95, -2 - i * 0.3, 0.35 - i * 0.08], [side * 0.5, -0.5, i % 2 ? 0.6 : -0.6], 0.42, 0.045));
  foot(toe, -3.35); toe.position.x = side * out * 0.72; toe.rotation.x = -0.12; parts.add(toe);
  hip.add(fuse(parts)); hip.position.set(side * (hind ? 1.7 : 2.5), -10.4, hind ? -2.9 : -1);
  return { hip, side, hind };
}

/* ---------- the tail end: a narrow stripe at the back of every ring, and a pointed tip. Males are black there. ---------- */
const abdomen = (() => {
  const card = drawn(16, 512), { pen } = card, fade = pen.createLinearGradient(0, 0, 0, 512);
  for (const [at, color] of [[0, "#e9983b"], [0.6, "#d9822b"], [1, "#c26f20"]]) fade.addColorStop(at, color);
  pen.fillStyle = fade; pen.fillRect(0, 0, 16, 512);
  for (let i = 0; i < 6; i += 1) { const end = 100 + i * 66, start = end - 30, band = pen.createLinearGradient(0, start - 12, 0, end); band.addColorStop(0, "rgba(56, 24, 12, 0)"); band.addColorStop(0.35, "rgba(56, 24, 12, 1)"); band.addColorStop(1, "#2c130a"); pen.fillStyle = band; pen.fillRect(0, start - 12, 16, end - start + 12); }
  const profile = Array.from({ length: 61 }, (_, i) => { const p = i / 60, wide = 3.25 * Math.sin(Math.min(1, p * 1.9 + 0.32) * Math.PI * 0.5) * Math.max(0, 1 - Math.max(0, (p - 0.12) / 0.88) ** 2.1) ** 0.78; return new THREE.Vector2(Math.max(0.001, wide * (1 - 0.035 * Math.abs(Math.sin(p * 6.9 * Math.PI)))), -p * 6.6); });
  return { shape: new THREE.LatheGeometry(profile.reverse(), 48), skin: gloss("#ffffff", { map: card.texture, roughness: 0.34 }) };
})();

// The lips are a row of beads. The space between them is filled by two strips that follow every smile.
const LIPS = 130, lip = toy(PAINT.bark, { roughness: 0.6 });
function mouth() {
  const group = new THREE.Group(), lips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 7, 5), lip, LIPS), place = new THREE.Matrix4();
  const strips = [["#5d0c26", 1, 1, -1], ["#ff6f8b", 0.62, -0.3, -1]].map(([color, wide, top, bottom], i) => { const item = mesh(new THREE.PlaneGeometry(1, 1, 24, 1), toy(color, { roughness: 0.7 }), [0, 0, 0.02 + i * 0.03]); item.frustumCulled = false; item.castShadow = false; return { item, wide, top, bottom }; });
  group.add(lips, ...strips.map(({ item }) => item)); group.position.set(0, -2.05, 3.36); group.rotation.x = 0.44;
  return { group, shape(smile, open) {
    const wide = 1.55 - open * 0.45, line = (x) => smile * (x * x * 0.42 - 0.45), gap = (x) => Math.sqrt(Math.max(0, 1 - (x / wide) ** 2)) * open * 0.85, deep = (x) => -0.075 * x * x;
    for (let i = 0; i < LIPS; i += 1) { const turn = (i / LIPS) * Math.PI * 2, x = Math.cos(turn) * wide; lips.setMatrixAt(i, place.makeTranslation(x, line(x) + Math.sign(Math.sin(turn)) * gap(x), deep(x))); }
    lips.instanceMatrix.needsUpdate = true;
    for (const strip of strips) {
      const { position } = strip.item.geometry.attributes;
      for (let i = 0; i < 50; i += 1) { const p = ((i % 25) / 24) * 2 - 1, x = p * wide * strip.wide, round = strip.wide < 1 && i < 25 ? 1 - p * p : 1; position.setXYZ(i, x, line(x) + gap(x) * (i < 25 ? strip.bottom + (strip.top - strip.bottom) * round : strip.bottom), deep(x)); }
      position.needsUpdate = true; strip.item.visible = open > 0.02;
    }
  } };
}

const eyeTo = new THREE.Vector3(), middle = new THREE.Vector3();
// One very small fly for big crowds: a single shape that carries its colours along.
export function swarm() {
  const one = new THREE.Group(), honey = toy(PAINT.honey), eye = toy("#c3123a"), wing = toy("#eaf7ff"), low = new THREE.SphereGeometry(1, 10, 7);
  one.add(mesh(low, honey, [0, 0, 0], [0.42, 0.55, 0.42]), mesh(low, toy(PAINT.bark), [0, -0.52, -0.12], [0.34, 0.42, 0.34]), mesh(low, honey, [0, 0.62, 0.08], [0.36, 0.33, 0.33]), ...[1, -1].flatMap((side) => [mesh(low, eye, [side * 0.27, 0.68, 0.16], [0.21, 0.26, 0.21]), mesh(low, wing, [side * 0.62, 0.1, -0.22], [0.5, 0.24, 0.05], [0.1, 0, side * 0.5])]));
  return fuse(one).children[0];
}

export class Fly {
  constructor(role) {
    this.group = new THREE.Group(); this.head = new THREE.Group(); this.body = new THREE.Group(); this.outfits = {};
    const sides = (build) => [build(1), build(-1)];
    Object.assign(this, { eyes: sides(eye), mouth: mouth(), wings: sides(wing), knobs: sides(knob), arms: sides(arm), feelers: sides(feeler), legs: [...sides((side) => leg(side, false)), ...sides((side) => leg(side, true))] });
    this.brows = [1, -1].map((side) => { const brow = mesh(limb([[-1.35, -0.12, 0], [-0.4, 0.16, 0.1], [0.5, 0.18, 0.1], [1.35, -0.16, 0]], [0.1, 0.34, 0.36, 0.08], { sides: 10 }), bark, [side * 4.5, 3, 2.3]); brow.castShadow = false; this.head.add(brow); return { brow, side }; });
    this.head.add(helmet(), skull(), this.mouth.group, ...this.feelers, ...this.eyes.map((item) => item.group));
    this.body.add(mesh(limb([[0, -3, -0.7], [0, -4.4, -1.4], [0, -5.4, -1.65]], [1.3, 1.15, 1.6]), amber), mesh(abdomen.shape, abdomen.skin, [0, -9.3, -2.7], [1, 1, 0.92], [0.42, 0, 0]), ...this.wings, ...this.knobs, ...this.arms.map((item) => item.shoulder), ...this.legs.map((item) => item.hip));
    this.group.add(this.head, this.body);
    Object.assign(this, { mood: "calm", at: new THREE.Vector3(), place: new THREE.Vector3(), size: 1, turn: 0, roll: 0, airborne: false, gaze: null, voice: 0, blink: 1 + Math.random() * 3, hit: 0, hitArm: 0, look: { x: 0, y: 0 }, speed: 5 });
    this.now = { ...calm, right: [...REST], left: [...REST] };
    this.wear(role);
  }

  wear(role) {
    this.outfits[role] ??= this.tailor(role);
    for (const [name, outfit] of Object.entries(this.outfits)) for (const part of [outfit.head, outfit.body, outfit.hand]) if (part) part.visible = name === role;
    this.outfit = this.outfits[role];
    for (const { sleeve, cuff } of this.arms) for (const [part, color] of [[sleeve, this.outfit.sleeve], [cuff, this.outfit.cuff]]) { part.color.set(color); part.sheenColor.set(color).lerp(new THREE.Color("#ffffff"), 0.35); }
  }

  tailor(role) {
    const outfit = COSTUMES[role]();
    this.head.add(outfit.head); this.body.add(outfit.body);
    if (outfit.hand) this.arms[1].elbow.add(outfit.hand);
    return outfit;
  }

  // Bring one arm down hard: 0 is the arm on your right, 1 the one on your left.
  slam(which) { this.hit = 0.5; this.hitArm = which; }
  goTo(x, y, z, now = false) { this.place.set(x, y, z); if (now) this.at.copy(this.place); }

  update(dt, clock, still, pointer) {
    const quick = (speed) => (still ? 1 : 1 - Math.exp(-dt * speed)), goal = MOODS[this.mood], { now } = this;
    for (const key of FACE) now[key] += (goal[key] - now[key]) * quick(9);
    for (const [i, side] of ["right", "left"].entries()) {
      const pose = this.hit > 0 && this.hitArm === i ? (this.hit > 0.28 ? RAISED : HIT) : goal[side];
      for (let k = 0; k < 4; k += 1) now[side][k] += (pose[k] - now[side][k]) * quick(this.hit > 0 ? 24 : 9);
    }
    this.hit = Math.max(0, this.hit - dt); this.voice = Math.max(0, this.voice - dt); this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.8 + Math.random() * 4;
    const beat = still ? 0 : 1, { group, head } = this;

    // Travel, with a lean into the direction of flight.
    const before = this.at.x;
    this.at.lerp(this.place, quick(this.speed));
    const lean = clamp((before - this.at.x) / Math.max(dt, 0.001) * 0.018, -0.5, 0.5) * beat;
    group.scale.setScalar(group.scale.x + (this.size - group.scale.x) * quick(7));
    const { x: s } = group.scale;
    group.position.copy(this.at);
    group.position.y += (Math.abs(Math.sin(clock * 7)) * now.hop * 1.6 + Math.sin(clock * (this.airborne ? 3.1 : 1.7)) * (this.airborne ? 0.45 : 0.08)) * s * beat;
    group.position.x += Math.sin(clock * 47) * now.shake * 0.5 * s * beat;
    group.rotation.set(0, group.rotation.y + (this.turn - group.rotation.y) * quick(6), group.rotation.z + (lean + this.roll - group.rotation.z) * quick(8));

    // Look at something, or at the pointer: eye contact makes it feel alive.
    if (this.gaze) eyeTo.copy(this.gaze); else eyeTo.set(pointer.x * 16, pointer.y * 9 + 1, 30);
    group.worldToLocal(eyeTo);
    this.look.x += (clamp(-Math.atan2(eyeTo.y, Math.hypot(eyeTo.x, eyeTo.z)), -0.42, 0.42) - this.look.x) * quick(5);
    this.look.y += (clamp(Math.atan2(eyeTo.x, eyeTo.z), -0.6, 0.6) - this.look.y) * quick(5);
    head.rotation.set(this.look.x + now.nod, this.look.y, now.tilt + Math.sin(clock * 9) * 0.03 * now.hop * beat);

    for (const { brow, side } of this.brows) { brow.position.y = 2.95 + now.brow * 0.9; brow.position.z = 2.5 - now.brow * 0.5; brow.rotation.z = side * (now.slant - 0.12); }
    const shut = this.blink < 0 && !still ? 1 : now.lid;
    for (const { lid } of this.eyes) lid.rotation.x = -1.4 + shut * 2.35;
    this.mouth.shape(now.smile, clamp(now.open + (this.voice > 0 ? Math.abs(Math.sin(clock * 19)) * 0.55 * beat : 0), 0, 1));
    this.feelers.forEach((part, i) => { const side = i ? -1 : 1, twitch = Math.max(0, Math.sin(clock * 0.9 + i * 2.1)) ** 12 * Math.sin(clock * 38) * 0.12 * beat; part.rotation.set(-now.perk * 0.3 + twitch, 0, side * (now.perk * -0.16 + Math.sin(clock * 1.3 + i) * 0.03 * beat)); });

    const swing = Math.sin(clock * (this.airborne ? 58 : 34)) * (this.airborne ? 0.6 : 0.06 + now.hop * 0.5) * beat, flap = 0.1 + swing;
    this.wings[0].rotation.set(0, -0.35 + flap, -0.12); this.wings[1].rotation.set(0, 0.35 - flap, 0.12);
    this.knobs.forEach((part, i) => { part.rotation.y = (i ? 1 : -1) * swing * 0.8; });
    this.legs.forEach(({ hip, side, hind }, i) => { const loose = this.airborne ? 1 : 0.25; hip.rotation.set((hind ? 0.5 : -0.1) * loose + Math.sin(clock * 2.3 + i * 1.7) * 0.09 * loose * beat, 0, side * (0.1 + Math.sin(clock * 1.9 + i) * 0.05 * beat) * loose + lean * 0.6); });
    for (const [i, { shoulder, elbow, side }] of this.arms.entries()) {
      const [a, b, c, d] = i ? now.left : now.right, wave = (this.mood === "wave" && i) || this.mood === "cheer" ? Math.sin(clock * 9 + i) * 0.28 * beat : 0, tap = this.mood === "type" && !this.hit ? Math.max(0, Math.sin(clock * 21 + i * 2.4)) * 0.13 * beat : 0;
      shoulder.rotation.set(a - tap, 0, side * b); elbow.rotation.set(c, 0, side * (d + wave));
    }
    const { spinner, shades } = this.outfit;
    if (spinner) spinner.rotation.y += dt * (4 + now.hop * 26 + (this.airborne ? 12 : 0)) * beat;
    if (shades) { shades.position.set(0, (1 - now.cool) * 7, 0); shades.scale.setScalar(Math.max(0.001, Math.min(1, now.cool * 1.6))); }
  }

  // The middle of the head in world space, for thought bubbles and camera close-ups.
  face() { return this.head.getWorldPosition(middle).clone(); }
}
