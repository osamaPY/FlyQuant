// The desk with its computer, and a few things that belong to each job. The books are real papers behind the games.
import * as THREE from "/assets/vendor/three.js";
import { ball, bead, clamp, coin, drawn, film, fuse, gloss, limb, mesh, metal, PAINT, print, rod, shine, toy } from "/assets/stage.js";

const turned = (points, material, at = [0, 0, 0], sides = 56) => mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides), material, at);
const block = (wide, tall, deep, round, material, at, turn) => mesh(new THREE.RoundedBoxGeometry(wide, tall, deep, 3, round), material, at, [1, 1, 1], turn);
const hoop = (radius, thick, material, at, turn = [Math.PI / 2, 0, 0]) => mesh(new THREE.TorusGeometry(radius, thick, 12, 56), material, at, [1, 1, 1], turn);
const wire = (points, material, thick = 0.08) => mesh(limb(points, [thick], { sides: 8, steps: 32 }), material);
const random = (seed) => { const x = Math.sin(seed * 91.7) * 43758.5453; return x - Math.floor(x); };

/* ---------- the desk for the start screen and the live replay ---------- */
export function buildDesk() {
  const group = new THREE.Group(), still = new THREE.Group(), monitor = new THREE.Group(), frame = new THREE.Group(), screen = drawn(1024, 680), buttons = {}, TOP = -11.05;
  const red = gloss(PAINT.strawberry, { roughness: 0.55, clearcoat: 0.18 }), wine = gloss("#c9264c", { roughness: 0.5, clearcoat: 0.3 }), dark = gloss("#1d1440", { roughness: 0.3 }), steel = metal("#c9d0f2"), gold = metal("#ffd257"), lime = gloss(PAINT.lime), black = toy("#171033", { roughness: 0.6 });
  still.add(block(37, 1.1, 10.4, 0.42, red, [0, TOP - 0.55, 5.3]), block(36.2, 0.3, 9.7, 0.12, gold, [0, TOP - 1.2, 5.3]), block(35.6, 12, 8.6, 0.3, wine, [0, TOP - 7.2, 5.2]));
  for (let i = 0; i < 30; i += 1) still.add(mesh(new THREE.CylinderGeometry(0.46, 0.46, 12, 14, 1, true), wine, [-16.9 + i * 1.166, TOP - 7.3, 9.45]));

  // The screen, on a metal arm. The page draws the real prices on it.
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 6.1), new THREE.MeshBasicMaterial({ map: screen.texture, toneMapped: false }));
  pane.position.z = 0.235;
  frame.add(block(9.86, 6.76, 0.44, 0.16, dark), block(6.4, 4.2, 0.7, 0.3, steel, [0, 0, -0.4]), mesh(limb([[0, -0.4, -0.7], [0, -2.6, -1.25], [0, -4.3, -0.95], [0, -5, -0.3]], [0.62, 0.44, 0.42, 0.62], { sides: 20 }), steel), turned([[0, -5.15], [2.05, -5.15], [2.12, -5.08], [2.1, -4.98], [1.9, -4.9], [0, -4.86]], steel), mesh(bead, toy("#0b0720", { roughness: 0.1 }), [0, 3.21, 0.2], [0.07, 0.07, 0.05]), mesh(bead, new THREE.MeshBasicMaterial({ color: "#a8ff5e" }), [4.6, -3.21, 0.21], [0.07, 0.07, 0.04]));
  monitor.add(fuse(frame), pane); monitor.position.set(12.4, -5.9, 3.6); monitor.rotation.y = -0.42;

  // A keyboard with real rows: every number is the width of one key.
  const rows = [Array(13).fill(1), [1.5, ...Array(10).fill(1), 1.5], [1.8, ...Array(9).fill(1), 2.2], [1.3, 1.3, 1.3, 5.2, 1.3, 1.3, 1.3]], cap = new THREE.RoundedBoxGeometry(1, 0.34, 0.54, 3, 0.09), keys = new THREE.InstancedMesh(cap, gloss("#ffffff", { roughness: 0.55, clearcoat: 0.3 }), rows.flat().length), spot = new THREE.Matrix4(), paint = new THREE.Color();
  for (let i = 0, { position } = cap.attributes; i < position.count; i += 1) if (position.getY(i) > 0) { position.setX(i, position.getX(i) * 0.86); position.setZ(i, position.getZ(i) * 0.84); }
  let key = 0;
  rows.forEach((row, r) => { let x = -3.84; for (const wide of row) { keys.setMatrixAt(key, spot.makeScale(wide * 0.591 - 0.06, 1, 1).setPosition(x + wide * 0.2955, TOP + 0.34 + (3 - r) * 0.045, 5.34 + r * 0.62)); keys.setColorAt(key, paint.set(key === 0 ? PAINT.strawberry : r === 2 && wide === 2.2 ? PAINT.lime : wide === 1 || wide === 5.2 ? PAINT.milk : "#b9b0e0")); x += wide * 0.591; key += 1; } });
  keys.castShadow = keys.receiveShadow = true;
  still.add(block(8.15, 0.3, 2.8, 0.13, dark, [0, TOP + 0.19, 6.27], [0.07, 0, 0]));

  // A mouse, and the cables that everybody forgets.
  still.add(mesh(ball, gloss(PAINT.milk), [10.1, TOP, 7.7], [0.66, 0.5, 1.02], [0, 0.2, 0]), mesh(ball, black, [10, TOP + 0.02, 7.25], [0.03, 0.49, 0.52], [0, 0.2, 0]), mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.13, 20), gloss(PAINT.strawberry), [9.96, TOP + 0.4, 7.12], [1, 1, 1], [0, 0.2, Math.PI / 2]));
  still.add(wire([[9.9, TOP + 0.12, 6.75], [9.7, TOP + 0.07, 5.8], [10.6, TOP + 0.07, 4.9], [11.7, TOP + 0.1, 3.2]], black), wire([[1.8, TOP + 0.2, 4.95], [2.6, TOP + 0.07, 3.6], [6, TOP + 0.07, 3.1], [9.5, TOP + 0.07, 2.2], [11.7, TOP + 0.12, 2.6]], black));

  // Coffee with the most honest formula in trading: wobble eats growth.
  const label = drawn(512, 256), ceramic = gloss("#ffffff", { map: label.texture, transparent: true, roughness: 0.35 }), cup = new THREE.Group();
  label.pen.clearRect(0, 0, 512, 256); label.pen.fillStyle = PAINT.ink; label.pen.font = "italic 700 108px Figtree, sans-serif"; label.pen.textAlign = "center"; label.pen.fillText("μ − σ²/2", 256, 168); label.texture.needsUpdate = true;
  cup.add(turned([[0, 0], [0.86, 0], [1.02, 0.08], [1.12, 0.35], [1.17, 2.2], [1.13, 2.31], [1.05, 2.31], [1.01, 2.2], [0.98, 1.6]], lime), mesh(limb([[-1.1, 1.9, 0], [-1.75, 1.85, 0], [-1.98, 1.2, 0], [-1.7, 0.6, 0], [-1.05, 0.5, 0]], [0.2, 0.16, 0.18, 0.16, 0.2]), lime), mesh(new THREE.CylinderGeometry(1, 1, 0.04, 40), gloss("#43200f", { roughness: 0.12 }), [0, 2, 0]), mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.1, 40), toy("#c98f55", { roughness: 0.9 }), [0, -0.04, 0]));
  const sticker = mesh(new THREE.CylinderGeometry(1.178, 1.145, 1.15, 32, 1, true, -0.8, 1.6), ceramic, [0, 1.12, 0]); sticker.castShadow = false;
  const steam = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3.6), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { clock: { value: 0 } }, vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float clock; varying vec2 at; float curl(float shift) { float bend = sin(at.y * 6.5 - clock * 1.5 + shift) * 0.13 * at.y; return smoothstep(0.17 + at.y * 0.12, 0.0, abs(at.x - 0.5 - bend)); } void main() { gl_FragColor = vec4(vec3(1.0), (curl(0.0) + curl(2.4)) * at.y * (1.0 - at.y) * (1.0 - at.y) * 1.5); }",
  }));
  steam.position.set(0, 4.05, 0);
  const mug = new THREE.Group(); mug.add(fuse(cup), sticker, steam); mug.position.set(-13.6, TOP + 0.09, 4.6); mug.rotation.y = 0.16;

  // A fruit fly needs its fruit.
  const skin = drawn(256, 64), fruit = new THREE.Group(), stem = toy("#7d7a2c");
  const ripe = skin.pen.createLinearGradient(0, 0, 256, 0); for (const [at, color] of [[0, "#b9b93a"], [0.14, "#ffd23a"], [0.86, "#ffcf2e"], [1, "#a9a637"]]) ripe.addColorStop(at, color);
  skin.pen.fillStyle = ripe; skin.pen.fillRect(0, 0, 256, 64); skin.pen.fillStyle = "#8a5418"; for (let i = 0; i < 46; i += 1) { skin.pen.beginPath(); skin.pen.ellipse(24 + random(i) * 208, random(i + 0.3) * 64, 0.6 + random(i + 0.6) * 1.9, 0.4 + random(i + 0.9) * 0.8, 0, 0, 7); skin.pen.fill(); }
  fruit.add(mesh(limb([[-2.05, 0.95, 0], [-1.1, 0.06, 0], [0.2, -0.25, 0], [1.4, 0.12, 0], [2.2, 1.05, 0]], [0.16, 0.5, 0.6, 0.52, 0.17], { sides: 6, steps: 36 }), gloss("#ffffff", { map: skin.texture, roughness: 0.5, clearcoat: 0.25 })), mesh(bead, toy(PAINT.bark), [-2.1, 1.02, 0], [0.15, 0.15, 0.15]), mesh(limb([[2.12, 0.96, 0], [2.42, 1.45, 0], [2.5, 1.95, 0]], [0.2, 0.14, 0.2], { sides: 8, steps: 10 }), stem), mesh(bead, toy(PAINT.bark), [2.5, 1.97, 0], [0.2, 0.07, 0.2]));
  const banana = fuse(fruit); banana.position.set(-10.3, TOP + 0.58, 8.1); banana.rotation.set(-1.15, 0.12, 0.25);

  for (const [name, x, color] of [["buy", 6.3, PAINT.lime], ["sell", -6.3, "#ff3636"]]) {
    // Both buttons lean towards you, like in an arcade.
    const word = drawn(256, 256), top = new THREE.Group(), stand = new THREE.Group(), foot = new THREE.Group(), shell = gloss(color, { roughness: 0.28, emissive: color, emissiveIntensity: 0.12 });
    print(word, name.toUpperCase(), { paper: color, ink: PAINT.ink, size: 88 });
    top.add(turned([[1.62, -0.45], [1.62, 0.16], [1.55, 0.34], [1.4, 0.43], [0, 0.45]], shell), mesh(new THREE.CircleGeometry(1.38, 48), toy("#ffffff", { map: word.texture, roughness: 0.6 }), [0, 0.456, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]));
    foot.add(turned([[2.25, 0], [2.25, 0.3], [2.16, 0.46], [1.98, 0.55], [1.74, 0.55], [1.7, 0.4], [1.7, 0]], dark), hoop(1.78, 0.09, gold, [0, 0.55, 0]));
    for (let i = 0; i < 4; i += 1) foot.add(mesh(bead, steel, [Math.sin(i * 1.571 + 0.785) * 2.08, 0.5, Math.cos(i * 1.571 + 0.785) * 2.08], [0.1, 0.06, 0.1]));
    stand.add(fuse(foot), top); stand.position.set(x, TOP + 0.52, 6.5); stand.rotation.x = 0.3; group.add(stand); buttons[name] = { cap: top, down: 0 };
    still.add(mesh(new THREE.CylinderGeometry(1.95, 2.15, 1.1, 48), dark, [x, TOP + 0.3, 6.5]));
  }
  group.add(fuse(still), keys, monitor, mug, banana);
  const update = (dt, calm) => {
    if (!calm) steam.material.uniforms.clock.value += dt;
    // `down` runs from 1 to 0 while a button is pressed. Above 1 it still waits for the hand.
    for (const button of Object.values(buttons)) { button.down = Math.max(0, button.down - dt * 3); button.cap.position.y = 0.8 - Math.sin(Math.min(1, button.down) * Math.PI) * 0.42; }
  };
  return { group, screen, buttons, update };
}

/* ---------- a few things that belong to each job ---------- */
const FLOOR = -5.4;
export const PROPS = {
  // A flask, a microscope, and three of the papers that the games come from.
  researcher() {
    const group = new THREE.Group(), still = new THREE.Group(), flask = new THREE.Group(), scope = new THREE.Group(), tube = new THREE.Group();
    const white = gloss(PAINT.milk), dark = gloss("#1d1440", { roughness: 0.3 }), steel = metal("#c9d0f2"), gold = metal("#ffd257"), paper = toy("#f3e6c8", { roughness: 0.9 });
    const brew = turned([[0, 0.1], [1.86, 0.1], [1.97, 0.22], [1.96, 0.5], [1.22, 1.95], [1.1, 1.99], [0, 1.97]], gloss(PAINT.lime, { emissive: PAINT.lime, emissiveIntensity: 0.35, roughness: 0.15 })), GLASS = [[0, 0], [1.9, 0], [2.07, 0.12], [2.08, 0.42], [0.68, 3.15], [0.6, 3.45], [0.6, 4.3], [0.8, 4.42], [0.8, 4.54], [0.62, 4.6]];
    flask.add(brew, ...[film("#dffbff"), shine].map((material, i) => { const glass = turned(GLASS, material); glass.castShadow = false; glass.renderOrder = 2 + i; return glass; }));
    for (let i = 0; i < 5; i += 1) { const y = 0.8 + i * 0.42, r = 2.08 - ((y - 0.42) / 2.73) * 1.4 + 0.02; still.add(mesh(new THREE.TorusGeometry(r, 0.022, 6, 14, i % 2 ? 0.32 : 0.5), white, [15.7, FLOOR + y, -4.4], [1, 1, 1], [Math.PI / 2, 0, -1.9])); }
    const fizz = Array.from({ length: 7 }, () => mesh(bead, toy("#e4ffbd", { emissive: "#a8f06a", emissiveIntensity: 0.4 }))); flask.add(...fizz);
    flask.position.set(15.7, FLOOR, -4.4); group.add(flask);
    // Microscope: everything above the table tilts towards the eye.
    scope.add(block(2.5, 0.42, 3.1, 0.18, dark, [0, 0.21, 0]), mesh(limb([[0, 0.3, -1.05], [0, 1.6, -1.55], [0, 3, -1.45], [0, 3.6, -0.7], [0, 3.55, 0.2]], [0.46, 0.4, 0.38, 0.34, 0.3]), white), block(2.1, 0.16, 1.9, 0.07, dark, [0, 1.42, 0.15]), block(1.3, 0.05, 0.42, 0.02, gloss(PAINT.sky, { roughness: 0.1 }), [0, 1.53, 0.2]), mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.3, 28), steel, [0, 0.55, 0.2]), mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 28), new THREE.MeshBasicMaterial({ color: "#fff3b8" }), [0, 0.72, 0.2]));
    for (const side of [1, -1]) scope.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 28), steel, [side * 0.55, 1.75, -1.5], [1, 1, 1], [0, 0, Math.PI / 2]), mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.34, 24), gold, [side * 0.62, 1.75, -1.5], [1, 1, 1], [0, 0, Math.PI / 2]));
    tube.add(mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.6, 20), steel, [0, 2.05, 0]), mesh(ball, dark, [0, 2.5, 0], [0.5, 0.3, 0.5]), mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.5, 20), gold, [0.42, 2.2, 0], [1, 1, 1], [0, 0, 0.6]), mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.8, 28), white, [0, 3.5, 0]), hoop(0.39, 0.06, gold, [0, 2.9, 0]), hoop(0.39, 0.06, gold, [0, 4.3, 0]), mesh(new THREE.CylinderGeometry(0.46, 0.36, 0.55, 28), dark, [0, 4.66, 0]));
    tube.position.z = 0.2; scope.add(tube); scope.position.set(13.7, FLOOR, -6.5); scope.rotation.y = -1.05; still.add(scope);
    [["Bernoulli 1713", "#7a3b1c", 0.05], ["Kelly 1956", PAINT.strawberry, -0.12], ["White 1980", PAINT.blueberry, 0.1]].forEach(([title, color, turn], i) => {
      const book = new THREE.Group(), cover = toy(color, { roughness: 0.75 }), spine = drawn(512, 80);
      print(spine, title, { paper: color, ink: "#ffe08a", size: 50 });
      book.add(block(3.9, 0.12, 2.7, 0.05, cover, [0, 0.31, 0]), block(3.9, 0.12, 2.7, 0.05, cover, [0, -0.31, 0]), block(3.7, 0.52, 2.5, 0.04, paper, [0, 0, -0.06]), mesh(new THREE.CylinderGeometry(0.37, 0.37, 3.9, 20, 1, false, -Math.PI / 2, Math.PI), cover, [0, 0, 1.24], [1, 1, 0.5], [0, 0, Math.PI / 2]));
      const name = mesh(new THREE.PlaneGeometry(3.3, 0.5), toy("#ffffff", { map: spine.texture, roughness: 0.8 }), [0, 0, 1.432]); name.castShadow = false; book.add(name);
      book.position.set(10.5 + Math.sin(i * 2) * 0.1, FLOOR + 0.38 + i * 0.75, -5.4); book.rotation.y = turn; still.add(book);
    });
    group.add(fuse(still));
    return { group, update: (clock) => fizz.forEach((drop, i) => { const p = (clock * 0.32 + i / 7) % 1, wide = 1 - p * 0.75; drop.position.set(Math.sin(i * 2.4 + clock * 0.8) * 1.1 * wide, 0.35 + p * 3.7, Math.cos(i * 2.4) * 0.9 * wide); drop.scale.setScalar((0.09 + (i % 3) * 0.045) * Math.sin(p * Math.PI)); }) };
  },

  // A rack full of computers.
  developer() {
    const group = new THREE.Group(), rack = new THREE.Group(), still = new THREE.Group(), lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.19, 0.13, 0.08), new THREE.MeshBasicMaterial(), 40), spot = new THREE.Matrix4(), on = ["#7dffb0", "#ffd23f", "#ff4668"].map((color) => new THREE.Color(color)), off = new THREE.Color("#241d58");
    const steel = metal("#8f8ac8", { roughness: 0.4 }), dark = gloss("#241c5c", { roughness: 0.4, clearcoat: 0.4 }), front = drawn(512, 128), { pen } = front;
    pen.fillStyle = "#4a3fa6"; pen.fillRect(0, 0, 512, 128); pen.fillStyle = "#1a1348"; for (let y = 0; y < 6; y += 1) for (let x = 0; x < 19; x += 1) { pen.beginPath(); pen.arc(196 + x * 15 + (y % 2) * 7.5, 25 + y * 15.5, 5.2, 0, 7); pen.fill(); } pen.fillStyle = "#6a5ed0"; pen.fillRect(0, 0, 512, 5); pen.fillStyle = "#2c2370"; pen.fillRect(0, 122, 512, 6);
    const grill = toy("#ffffff", { map: front.texture, roughness: 0.45, metalness: 0.3 });
    for (const side of [1, -1]) still.add(block(0.32, 9.1, 3, 0.1, dark, [side * 2.05, 0, 0]));
    still.add(block(4.42, 0.4, 3, 0.12, dark, [0, 4.5, 0]), block(4.42, 0.5, 3, 0.12, dark, [0, -4.4, 0]), block(4, 8.6, 0.3, 0.05, toy("#0d0828"), [0, 0, -1.2]));
    for (let i = 0; i < 8; i += 1) {
      const y = 3.7 - i * 1.05;
      still.add(block(3.76, 0.92, 2.5, 0.05, steel, [0, y, 0]), mesh(new THREE.PlaneGeometry(3.6, 0.84), grill, [0, y, 1.262]));
      for (const side of [1, -1]) still.add(mesh(limb([[side * 1.7, y - 0.28, 1.26], [side * 1.7, y - 0.25, 1.48], [side * 1.7, y + 0.25, 1.48], [side * 1.7, y + 0.28, 1.26]], [0.05], { sides: 7, steps: 14 }), metal("#dfe4ff")));
    }
    for (let i = 0; i < 40; i += 1) { lamps.setMatrixAt(i, spot.makeTranslation(-1.4 + (i % 5) * 0.27, 3.7 - Math.floor(i / 5) * 1.05, 1.29)); lamps.setColorAt(i, off); }
    [PAINT.strawberry, PAINT.banana, PAINT.sky].forEach((color, i) => still.add(mesh(rod(0.17, 0.2), dark, [2.3, 2.2 - i * 1.6, 0.9 - i * 0.35], [1, 1, 1], [0, 0, Math.PI / 2]), wire([[2.35, 2.2 - i * 1.6, 0.9 - i * 0.35], [2.95 + i * 0.12, 1.5 - i * 1.6, 0.85 - i * 0.35], [2.75 + i * 0.16, -2.4 - i * 0.4, 0.5 - i * 0.3], [2.8 + i * 0.25, -4.25, -0.3 - i * 0.3], [2.2, -4.43, -2.2 - i * 0.3], [0, -4.43, -3]], gloss(color), 0.12)));
    rack.add(fuse(still), lamps); rack.position.set(15.6, -0.85, -5.2); rack.rotation.y = -0.35; group.add(rack);
    return { group, update: (clock) => { for (let i = 0; i < 40; i += 1) lamps.setColorAt(i, Math.sin(clock * (2 + (i * 7) % 5) + i * 1.9) > 0.1 ? on[i % 7 === 0 ? 2 : i % 3 === 0 ? 1 : 0] : off); lamps.instanceColor.needsUpdate = true; } };
  },

  // A bell to open the market, and Bitcoins.
  trader() {
    const group = new THREE.Group(), bell = new THREE.Group(), still = new THREE.Group(), cast = new THREE.Group(), wood = gloss("#6b3417", { roughness: 0.5 }), gold = metal("#ffc93c", { side: THREE.DoubleSide, roughness: 0.2 }), pile = new THREE.Group();
    cast.add(turned([[1.86, -0.42], [1.8, -0.2], [1.52, 0.1], [1.24, 0.62], [1.1, 1.2], [0.98, 1.62], [0.68, 1.94], [0.28, 2.06], [0, 2.07]], gold), hoop(1.83, 0.1, gold, [0, -0.4, 0]), hoop(1.25, 0.05, gold, [0, 0.66, 0]), hoop(1.14, 0.05, gold, [0, 1.12, 0]), hoop(0.24, 0.09, gold, [0, 2.26, 0], [0, 0, 0]), mesh(rod(0.07, 1.6), wood, [0, 0.35, 0]), mesh(ball, wood, [0, -0.5, 0], [0.38, 0.38, 0.38]), wire([[0, -0.8, 0], [0.05, -1.4, 0.05], [-0.05, -2.1, 0]], toy(PAINT.strawberry), 0.07), mesh(bead, toy(PAINT.strawberry), [-0.05, -2.2, 0], [0.17, 0.24, 0.17]));
    const hung = fuse(cast); hung.position.y = -2.45; bell.add(hung); bell.position.set(15.4, 0.3, -4.8);
    still.add(block(6, 0.5, 2.6, 0.2, wood, [15.4, FLOOR + 0.25, -4.8]), block(6.2, 0.55, 0.62, 0.22, wood, [15.4, 0.55, -4.8]));
    for (const side of [1, -1]) still.add(turned([[0, 0], [0.42, 0], [0.42, 0.3], [0.26, 0.55], [0.3, 1.5], [0.36, 2.6], [0.28, 3.8], [0.26, 4.6], [0.4, 4.85], [0.4, 5.1], [0, 5.1]], wood, [15.4 + side * 2.5, FLOOR + 0.45, -4.8], 28), mesh(ball, metal("#ffc93c"), [15.4 + side * 2.5, 1.05, -4.8], [0.32, 0.32, 0.32]));
    for (const [x, z, many] of [[10.6, -5.4, 8], [12.1, -3.9, 4]]) for (let i = 0; i < many; i += 1) { const one = coin("₿"); one.rotation.set(-Math.PI / 2, 0, i * 1.3); one.scale.setScalar(0.74); one.position.set(x + Math.sin(i * 3) * 0.09, FLOOR + 0.16 + i * 0.31, z + Math.cos(i * 5) * 0.09); pile.add(one); }
    group.add(bell, fuse(still), fuse(pile));
    return { group, update: (clock) => { bell.rotation.z = Math.sin(clock * 3) * 0.12; } };
  },
};

// A round stand with a gold ring.
export function plinth(color, wide = 4) {
  const parts = new THREE.Group();
  parts.add(turned([[0, -0.65], [wide, -0.65], [wide, -0.36], [wide - 0.1, -0.22], [wide - 0.3, -0.14], [wide - 0.3, 0.4], [wide - 0.38, 0.55], [wide - 0.55, 0.64], [0, 0.65]], gloss(color, { roughness: 0.55, clearcoat: 0.25 }), [0, 0, 0], 72), hoop(wide - 0.27, 0.075, metal("#ffd257"), [0, -0.07, 0]));
  return fuse(parts);
}

const COIN = 0.31, bounce = (p) => (p < 0.7 ? (p / 0.7) ** 2 : 1 - Math.sin(((p - 0.7) / 0.3) * Math.PI) * 0.07); // one coin of a pile is 0.31 high
// A pile of golden coins that shows an amount of money. The last coin is as thin as the rest of the money.
export function pile(t, x, worth = 50, many = 44) {
  const coins = Array.from({ length: many }, (_, i) => { const one = coin("$"); one.rotation.set(-Math.PI / 2, 0, i * 1.3); one.position.set(x + Math.sin(i * 3) * 0.06, 0, Math.cos(i * 5) * 0.06); one.visible = false; t.group.add(one); return one; }), top = (dollars) => FLOOR + (dollars / worth) * COIN;
  let now = 0, orders = 0;
  const show = (dollars, high = () => 0) => coins.forEach((one, i) => { const part = clamp(dollars / worth - i, 0, 1); one.visible = part > 0.02; one.scale.set(1.05, 1.05, 0.82 * Math.max(0.02, part)); one.position.y = FLOOR + (i + part / 2) * COIN + high(i); });
  return {
    top,
    // Coins drop onto the pile, or jump off it. Whoever clicks fast gives a new order while the old one still runs: only the newest counts.
    async to(dollars, seconds = 1.1) {
      const order = (orders += 1), from = now, more = dollars > from, fixed = Math.floor(Math.min(from, dollars) / worth), moving = Math.max(1, Math.ceil(Math.max(from, dollars) / worth) - fixed);
      now = dollars; t.sound.play("coin");
      await t.tween(seconds, (p) => order === orders && show(Math.max(from, dollars), (i) => { if (i < fixed) return 0; const own = clamp(p * 1.6 - ((i - fixed) / moving) * 0.6, 0, 1); return more ? (1 - bounce(own)) * 14 : own * own * 16; }), (p) => p);
      if (order === orders) show(dollars);
    },
  };
}

// The robot of the final test, in four parts. Every choice you make bolts on the next one.
export function buildRobot() {
  const group = new THREE.Group(), steel = gloss("#dbe2ff", { roughness: 0.32, metalness: 0.25 }), dark = gloss("#1d1440", { roughness: 0.25 }), red = gloss(PAINT.strawberry), gold = metal("#ffd257"), chrome = metal("#c9d0f2"), rubber = toy("#1a1535", { roughness: 0.85 }), lamp = new THREE.MeshBasicMaterial({ color: "#c8ff7a" });
  const part = (...items) => { const piece = new THREE.Group(); piece.add(...items); const one = fuse(piece); group.add(one); return one; }, sides = (build) => [-1, 1].flatMap(build), across = [0, 0, Math.PI / 2];
  const wheels = part(mesh(rod(0.22, 2.6), chrome, [0, 1.15, 0], [1, 1, 1], across), ...sides((s) => [
    mesh(new THREE.TorusGeometry(0.85, 0.34, 16, 44), rubber, [s * 1.7, 1.15, 0], [1, 1, 1.25], [0, Math.PI / 2, 0]), mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.5, 36), red, [s * 1.7, 1.15, 0], [1, 1, 1], across), mesh(ball, gold, [s * 1.96, 1.15, 0], [0.14, 0.3, 0.3]),
    ...Array.from({ length: 16 }, (_, i) => block(0.86, 0.16, 0.2, 0.05, rubber, [s * 1.7, 1.15 + Math.cos((i * Math.PI) / 8) * 1.2, Math.sin((i * Math.PI) / 8) * 1.2], [(i * Math.PI) / 8, 0, 0])),
    ...Array.from({ length: 5 }, (_, i) => mesh(bead, gold, [s * 1.95, 1.15 + Math.cos(i * 1.257) * 0.5, Math.sin(i * 1.257) * 0.5], [0.06, 0.08, 0.08])),
  ]));
  const body = part(block(3, 2.8, 2.4, 0.5, steel, [0, 3, 0]), block(1.9, 1.35, 0.2, 0.09, dark, [0, 3.2, 1.17]), hoop(0.46, 0.07, gold, [0, 3.2, 1.28], [0, 0, 0]), mesh(ball, red, [0, 3.2, 1.26], [0.4, 0.4, 0.16]), mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.5, 32), chrome, [0, 4.5, 0]), ...[0, 1, 2].map((i) => block(1.2, 0.09, 0.08, 0.03, dark, [0, 2.24 - i * 0.18, 1.19])), ...sides((s) => [mesh(bead, gold, [s * 1.12, 4.02, 1.12], [0.1, 0.1, 0.06]), mesh(bead, gold, [s * 1.12, 1.98, 1.12], [0.1, 0.1, 0.06]), mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.3, 32), chrome, [s * 1.55, 3.55, 0], [1, 1, 1], across)]));
  const arms = part(...sides((s) => [
    mesh(ball, red, [s * 1.92, 3.55, 0], [0.5, 0.5, 0.5]), mesh(limb([[s * 1.95, 3.5, 0], [s * 2.35, 2.9, 0.12], [s * 2.42, 2.35, 0.3]], [0.27, 0.23, 0.25]), chrome), mesh(ball, dark, [s * 2.42, 2.3, 0.32], [0.36, 0.36, 0.36]), mesh(limb([[s * 2.42, 2.3, 0.35], [s * 2.36, 2.05, 0.95], [s * 2.25, 1.95, 1.45]], [0.27, 0.32, 0.36]), steel), hoop(0.34, 0.08, gold, [s * 2.25, 1.95, 1.45], [0.1, s * -0.2, 0]),
    ...[1, -1].map((up) => mesh(limb([[s * 2.25, 1.95 + up * 0.12, 1.5], [s * 2.2, 1.95 + up * 0.5, 1.8], [s * 2.18, 1.95 + up * 0.42, 2.2], [s * 2.18, 1.95 + up * 0.1, 2.38]], [0.15, 0.16, 0.12, 0.05]), red)),
  ]));
  const head = part(block(2.7, 1.9, 2.1, 0.5, steel, [0, 5.6, 0]), block(2.25, 1.25, 0.22, 0.1, dark, [0, 5.62, 1]), ...sides((s) => [mesh(ball, lamp, [s * 0.55, 5.78, 1.1], [0.27, 0.33, 0.08]), mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.36, 32), red, [s * 1.42, 5.6, 0], [1, 1, 1], across), mesh(ball, gold, [s * 1.6, 5.6, 0], [0.08, 0.2, 0.2])]), mesh(limb([[-0.42, 5.36, 1.13], [0, 5.24, 1.14], [0.42, 5.36, 1.13]], [0.05], { sides: 7 }), lamp), mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.25, 24), dark, [0, 6.62, 0]), mesh(rod(0.055, 0.9), chrome, [0, 7.1, 0]), ...[0, 1, 2].map((i) => hoop(0.13, 0.04, chrome, [0, 6.86 + i * 0.12, 0])), mesh(ball, red, [0, 7.75, 0], [0.3, 0.3, 0.3]));
  return { group, parts: [wheels, body, head, arms], body };
}
