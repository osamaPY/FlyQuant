// The clothes. Every piece of cloth is measured on the same body, so it follows the belly instead of cutting through it.
import * as THREE from "/assets/vendor/three.js";
import { ball, cloth, drawn, fuse, gloss, limb, mesh, metal, PAINT, rod, shine, toy } from "/assets/stage.js";

/* ---------- the tailor's tools ---------- */
const ROUND = Math.PI * 2, DEEP = 0.86, MIDDLE = -1.6;
const FIGURE = new THREE.SplineCurve([[1.5, -3.9], [2.5, -4.5], [3.5, -5.5], [4, -7.1], [4.15, -8.7], [3.9, -10.3], [3.2, -11.3], [1.6, -11.9]].map(([r, y]) => new THREE.Vector2(r, y))).getPoints(140);
// How wide the body is at some height.
function girth(y) {
  const i = FIGURE.findIndex((p) => p.y <= y);
  if (i < 1) return FIGURE.at(i).x;
  const a = FIGURE[i - 1], b = FIGURE[i];
  return a.x + ((b.x - a.x) * (a.y - y)) / (a.y - b.y);
}
// A coat does not follow the belly back in, it hangs down from it.
const hang = (y) => (y > -8.4 ? girth(y) : Math.max(girth(y), 4.13 + (-8.4 - y) * 0.12));
const on = (turn, y, lift = 0, shape = girth) => { const r = shape(y) + lift; return [Math.sin(turn) * r, y, Math.cos(turn) * r * DEEP + MIDDLE]; };
const put = (item, turn, y, lift = 0, shape = girth) => { item.position.set(...on(turn, y, lift, shape)); item.rotation.y = turn; return item; };
const tunic = (material) => mesh(new THREE.LatheGeometry([...FIGURE].reverse(), 56), material, [0, 0, MIDDLE], [1, 1, DEEP]);
// A piece of cloth between two edges (angles around the body). Its border goes down to what is below, so it looks thick.
function sheet(material, top, bottom, left, right, lift, { cols = 12, rows = 22, shape = girth, art = false } = {}) {
  const geometry = new THREE.PlaneGeometry(1, 1, cols, rows), { position, uv } = geometry.attributes, at = (edge, v) => (typeof edge === "function" ? edge(v, top + (bottom - top) * v) : edge), inside = (k, most) => Math.min(1, Math.max(0, (k - 1) / (most - 2)));
  for (let i = 0; i < position.count; i += 1) {
    const col = i % (cols + 1), row = Math.floor(i / (cols + 1)), u = inside(col, cols), v = inside(row, rows), y = top + (bottom - top) * v, a = at(left, v), turn = a + (at(right, v) - a) * u;
    position.setXYZ(i, ...on(turn, y, !col || col === cols || !row || row === rows ? 0.01 : lift, shape));
    if (!art) uv.setXY(i, turn / ROUND, y / 8);
  }
  geometry.computeVertexNormals();
  return mesh(geometry, material);
}
const both = (build) => [build(1), build(-1)];
// The same piece on the left and on the right side of the body.
const pair = (material, top, bottom, inner, outer, lift, options) => both((side) => (side > 0 ? sheet(material, top, bottom, inner, outer, lift, options) : sheet(material, top, bottom, (v, y) => -(typeof outer === "function" ? outer(v, y) : outer), (v, y) => -(typeof inner === "function" ? inner(v, y) : inner), lift, options)));
const button = new THREE.CylinderGeometry(0.17, 0.17, 0.09, 20).rotateX(Math.PI / 2);
const ring = (y, lift, thick, material, points = 28) => mesh(limb(Array.from({ length: points }, (_, i) => on((i / points) * ROUND, y, lift)), [thick], { closed: true, steps: 72, sides: 10 }), material);
// The notch of a lapel: wide at the collar, a cut, then narrow down to the button.
const notch = (t, wide = 0.6) => (t < 0.3 ? wide * (0.55 + t * 0.95) : t < 0.36 ? wide * 0.58 : wide * (1.06 * (1 - (t - 0.36) / 0.64) ** 0.9 + 0.03));
function pattern(width, height, draw) { const card = drawn(width, height); draw(card.pen, width, height); return card.texture; }

/* ---------- four outfits: what goes on the head, on the body and in the hand ---------- */
export const COSTUMES = {
  rookie() {
    const head = new THREE.Group(), body = new THREE.Group(), cap = new THREE.Group(), still = new THREE.Group(), spinner = new THREE.Group(), white = cloth("#fffaf0");
    for (let i = 0; i < 6; i += 1) still.add(mesh(new THREE.SphereGeometry(2.65, 14, 18, (i * Math.PI) / 3, Math.PI / 3, 0, Math.PI / 2), cloth([PAINT.strawberry, PAINT.sky, PAINT.banana][i % 3], { side: THREE.DoubleSide })));
    for (let i = 0; i < 6; i += 1) { const turn = (i * Math.PI) / 3; still.add(mesh(limb([0.06, 0.5, 1, 1.5].map((a) => [-Math.cos(turn) * Math.sin(a) * 2.66, Math.cos(a) * 2.66, Math.sin(turn) * Math.sin(a) * 2.66]), [0.05], { sides: 6, steps: 14 }), white)); }
    still.add(mesh(new THREE.TorusGeometry(2.66, 0.24, 12, 56), cloth(PAINT.blueberry), [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]), mesh(ball, gloss(PAINT.strawberry), [0, 2.66, 0], [0.42, 0.26, 0.42]), mesh(rod(0.09, 0.7), metal("#dfe4ff"), [0, 3, 0]));
    for (const side of [1, -1]) spinner.add(mesh(ball, gloss(side > 0 ? PAINT.lime : PAINT.banana), [side * 1.15, 0, 0], [1.2, 0.09, 0.42], [side * 0.34, 0, 0]));
    spinner.add(mesh(ball, metal("#dfe4ff"), [0, 0.05, 0], [0.2, 0.16, 0.2])); spinner.position.y = 3.42;
    cap.add(fuse(still), spinner); cap.position.set(0, 3.5, -0.2); cap.rotation.x = -0.08; head.add(cap);
    const shirt = cloth("#ffffff", { map: pattern(8, 512, (pen, w, h) => { pen.fillStyle = PAINT.sky; pen.fillRect(0, 0, w, h); pen.fillStyle = "#fffaf0"; for (let y = 60; y < h; y += 92) pen.fillRect(0, y, w, 34); }) });
    const parts = new THREE.Group();
    parts.add(tunic(shirt), ring(-4.35, 0.12, 0.3, white), ring(-11.45, 0.1, 0.16, white));
    body.add(fuse(parts));
    return { head, body, sleeve: PAINT.sky, cuff: "#fffaf0", spinner };
  },

  researcher() {
    const head = new THREE.Group(), body = new THREE.Group(), hand = new THREE.Group(), top = new THREE.Group(), parts = new THREE.Group(), tool = new THREE.Group();
    const coat = cloth("#f0eee8", { side: THREE.DoubleSide }), seam = cloth("#cfcddb"), shirt = cloth(PAINT.sky), red = gloss(PAINT.strawberry, { roughness: 0.5 }), wool = toy("#f7f2ea", { roughness: 0.75 }), frame = gloss(PAINT.ink);
    // Hair of somebody who thinks a lot and never looks into a mirror.
    for (let i = 0; i < 88; i += 1) {
      const up = 1 - (i + 0.5) / 62, turn = i * 2.39996, flat = Math.sqrt(Math.max(0, 1 - up * up)), out = new THREE.Vector3(Math.cos(turn) * flat, up, Math.sin(turn) * flat);
      if (out.z > 0.36 - Math.abs(out.x) * 0.55 || (out.y < 0.3 && out.z > -0.55)) continue; // keep the window and the eyes free
      const wild = Math.sin(i * 5.3), long = 1.75 + (wild + 1) * 0.42, root = out.clone().multiply(new THREE.Vector3(5.3, 4.2, 3.7)), grow = new THREE.Vector3(out.x / 5.3, out.y / 4.2, out.z / 3.7).normalize(), side = new THREE.Vector3(Math.cos(i * 1.7), Math.sin(i * 2.9) * 0.6 + 0.35, -0.5).multiplyScalar(0.85);
      top.add(mesh(limb([root.toArray(), root.clone().addScaledVector(grow, long * 0.5).toArray(), root.clone().addScaledVector(grow, long * 0.95).addScaledVector(side, 0.55).toArray(), root.clone().addScaledVector(grow, long * 1.1).addScaledVector(side, 1.25).toArray()], [0.62, 0.6, 0.4, 0.02], { sides: 9, steps: 9 }), wool));
    }
    for (const side of [1, -1]) {
      top.add(mesh(new THREE.TorusGeometry(2.35, 0.23, 14, 56), frame, [side * 4.95, 0.4, 3.5], [1, 1.16, 1], [0, side * 0.3, 0]), mesh(limb([[side * 7.12, 0.95, 2.9], [side * 7.2, 1.05, 1], [side * 6.95, 1.05, -0.9], [side * 5.6, 0.5, -2.1], [side * 4.4, -0.1, -2.6]], [0.17, 0.13, 0.15, 0.2, 0.24], { sides: 10 }), frame));
      const pane = mesh(ball, shine, [side * 4.95, 0.4, 3.5], [2.3, 2.67, 0.35], [0, side * 0.3, 0]); pane.castShadow = pane.receiveShadow = false; pane.renderOrder = 12; head.add(pane);
    }
    top.add(mesh(limb([[-2.9, -0.55, 4.02], [-1.7, -1.02, 4], [0, -1.12, 3.98], [1.7, -1.02, 4], [2.9, -0.55, 4.02]], [0.24, 0.17, 0.15, 0.17, 0.24], { sides: 10, steps: 26 }), frame)); head.add(fuse(top));
    const gap = (v, y) => 0.24 + ((-4.25 - y) / 9.3) * 0.2; // the coat stays open at the front
    parts.add(tunic(shirt), sheet(cloth("#4fc6ea"), -4.7, -11.4, -0.08, 0.08, 0.07), sheet(coat, -4.2, -13.5, gap, (v, y) => ROUND - gap(v, y), 0.36, { cols: 46, rows: 28, shape: hang }));
    for (const y of [-6.4, -7.7, -9, -10.3]) parts.add(put(mesh(button, gloss("#fffaf0")), 0, y, 0.1));
    parts.add(...pair(coat, -4.45, -8.7, (v, y) => gap(v, y) - 0.035, (v, y) => gap(v, y) + notch(v, 0.56), 0.54, { shape: hang, rows: 44 }));
    parts.add(...pair(coat, -10.5, -12.6, 0.78, 1.3, 0.52, { shape: hang }), ...pair(seam, -10.5, -10.78, 0.78, 1.3, 0.56, { shape: hang, rows: 6 }), sheet(coat, -7.5, -9.1, 0.98, 1.4, 0.5, { shape: hang }), sheet(seam, -7.5, -7.74, 0.98, 1.4, 0.54, { shape: hang, rows: 6 }));
    for (const [turn, color] of [[1.1, PAINT.strawberry], [1.22, PAINT.blueberry]]) parts.add(put(mesh(rod(0.1, 0.8), gloss(color)), turn, -7.25, 0.52, hang), put(mesh(rod(0.035, 0.45), metal("#dfe4ff")), turn, -7.45, 0.66, hang));
    for (const [side, y] of [[1, -9.4], [1, -10.7], [1, -12]]) parts.add(put(mesh(button, seam), side * (gap(0, y) + 0.13), y, 0.47, hang));
    for (const side of [1, -1]) { const lobe = mesh(limb([[0, 0, 0], [side * 0.55, 0.06, 0.04], [side * 1.2, 0.02, -0.06]], [0.14, 0.4, 0.5]), red); lobe.position.set(...on(0, -5.05, 0.5)); lobe.scale.z = 0.6; parts.add(lobe); }
    parts.add(mesh(ball, red, on(0, -5.05, 0.6), [0.24, 0.27, 0.22]));
    body.add(fuse(parts));
    tool.add(mesh(new THREE.TorusGeometry(1.4, 0.19, 14, 48), metal("#ffd257"), [0, -2.5, 0]), mesh(limb([[0, -1.05, 0], [0, -0.6, 0], [0, -0.3, 0]], [0.2, 0.26, 0.22]), metal("#ffd257")), mesh(limb([[0, -0.4, 0], [0, 0.4, 0], [0, 1.2, 0], [0, 1.4, 0]], [0.2, 0.3, 0.26, 0.05]), gloss(PAINT.bark)));
    const lens = mesh(ball, shine, [0, -2.5, 0], [1.36, 1.36, 0.22]); lens.castShadow = false; hand.add(fuse(tool), lens); hand.position.set(0, -4.05, 0.35);
    return { head, body, hand, sleeve: "#f0eee8", cuff: "#dddbe6" };
  },

  developer() {
    const head = new THREE.Group(), body = new THREE.Group(), top = new THREE.Group(), parts = new THREE.Group(), knit = cloth(PAINT.mint), cord = cloth("#fffaf0"), red = gloss(PAINT.strawberry), foam = cloth("#241a55");
    const rib = cloth("#1fae86", { bumpMap: pattern(64, 4, (pen) => { for (let x = 0; x < 64; x += 1) { const light = Math.round(128 + Math.sin((x / 64) * Math.PI * 2) * 127); pen.fillStyle = `rgb(${light},${light},${light})`; pen.fillRect(x, 0, 1, 4); } }), bumpScale: 2 });
    Object.assign(rib.bumpMap, { wrapS: THREE.RepeatWrapping, colorSpace: THREE.NoColorSpace }); rib.bumpMap.repeat.set(70, 1);
    top.add(mesh(limb([[-6.9, 0.9, -0.1], [-6.15, 3.5, -0.3], [-3.6, 5.35, -0.4], [0, 5.95, -0.4], [3.6, 5.35, -0.4], [6.15, 3.5, -0.3], [6.9, 0.9, -0.1]], [0.3, 0.34, 0.5, 0.56, 0.5, 0.34, 0.3], { steps: 48 }), red), mesh(limb([[-4.6, 4.35, -0.4], [-2.6, 5.05, -0.4], [0, 5.35, -0.4], [2.6, 5.05, -0.4], [4.6, 4.35, -0.4]], [0.2, 0.42, 0.46, 0.42, 0.2], { steps: 30 }), foam));
    const cup = new THREE.LatheGeometry([[0, 0.72], [1.1, 0.7], [1.75, 0.52], [2.02, 0.1], [2, -0.35], [1.7, -0.5]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 48);
    for (const side of [1, -1]) top.add(mesh(cup, red, [side * 7.1, 0.25, 0.4], [1, 1, 1], [0, 0, side * -Math.PI / 2]), mesh(new THREE.TorusGeometry(1.42, 0.5, 14, 40), foam, [side * 6.55, 0.25, 0.4], [1, 1, 0.8], [0, Math.PI / 2, 0]), mesh(new THREE.TorusGeometry(1.12, 0.12, 12, 40), metal("#ffd257"), [side * 7.8, 0.25, 0.4], [1, 1, 1], [0, Math.PI / 2, 0]));
    head.add(fuse(top));
    const slope = (v) => 0.36 + 0.34 * Math.min(1, v * 1.7), logo = new THREE.MeshStandardMaterial({ map: pattern(512, 256, (pen) => { pen.fillStyle = "#fffaf0"; pen.font = "200px 'Bagel Fat One'"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillText("</>", 256, 140); }), transparent: true, roughness: 0.6 });
    const print = sheet(logo, -6.65, -8.25, -0.42, 0.42, 0.07, { art: true }); print.castShadow = false; body.add(print);
    parts.add(tunic(knit), sheet(knit, -8.75, -10.9, (v) => -slope(v), slope, 0.34), sheet(rib, -10.55, -11.5, Math.PI, Math.PI * 3, 0.16, { cols: 72, rows: 6, shape: (y) => girth(Math.max(y, -10.7)) }));
    // The hood: a soft roll around the neck, and the rest of it on the back.
    parts.add(mesh(limb(Array.from({ length: 12 }, (_, i) => { const turn = (i / 12) * ROUND; return on(turn, -4.75 + 0.45 * (0.5 - 0.5 * Math.cos(turn)), 0.35 - 0.3 * Math.cos(turn)); }), [0.5, 0.62, 0.95, 1.2, 1.3, 1.2, 0.95, 0.62, 0.5], { closed: true, steps: 64, sides: 18 }), knit), mesh(ball, knit, [0, -6, -5.2], [2.7, 2.2, 1.35], [0.25, 0, 0]));
    for (const side of [1, -1]) parts.add(mesh(limb([on(side * 0.17, -4.95, 0.65), on(side * 0.2, -5.6, 0.3), on(side * 0.19, -6.35, 0.2)], [0.1], { sides: 8 }), cord), put(mesh(rod(0.12, 0.24), metal("#ffd257")), side * 0.19, -6.5, 0.2));
    body.add(fuse(parts));
    return { head, body, sleeve: PAINT.mint, cuff: "#1fae86" };
  },

  trader() {
    const head = new THREE.Group(), body = new THREE.Group(), hand = new THREE.Group(), shades = new THREE.Group(), top = new THREE.Group(), parts = new THREE.Group(), watch = new THREE.Group(), dark = new THREE.Group();
    const suit = cloth("#2b329c", { side: THREE.DoubleSide }), satin = toy("#1a1f6b", { roughness: 0.35 }), linen = cloth("#fffaf0"), gold = metal("#ffd257"), hair = gloss("#3a1c12", { roughness: 0.36 }), black = gloss("#100a22", { roughness: 0.12 });
    const silk = gloss("#ffffff", { roughness: 0.4, clearcoat: 0.35, map: pattern(128, 256, (pen, w, h) => { pen.fillStyle = PAINT.lime; pen.fillRect(0, 0, w, h); pen.strokeStyle = "#2f8f1c"; pen.lineWidth = 15; for (let y = -128; y < h + 128; y += 52) { pen.beginPath(); pen.moveTo(0, y + 70); pen.lineTo(w, y); pen.stroke(); } }) });
    // One piece of hair, combed back in grooves, with a proud wave at the front.
    const comb = new THREE.PlaneGeometry(1, 1, 132, 54), { position: lock, uv: grid } = comb.attributes;
    for (let i = 0; i < lock.count; i += 1) {
      const u = 1 - grid.getX(i) * 2, v = 1 - grid.getY(i), over = u * 1.2, back = 0.47 - 2.05 * v - Math.abs(u) ** 3 * (v < 0.5 ? 0.42 : -0.25), rim = Math.min(1, (1 - Math.abs(u)) * 7, v * 16, (1 - v) * 7), wave = Math.exp(-(((v - 0.17) / 0.15) ** 2)) * (1.05 + 0.4 * u) * (1 - u * u * 0.7);
      const lift = Math.sqrt(Math.max(0, rim)) * (0.42 + wave + 0.17 * Math.abs(Math.sin((u * 4.5 + 0.5 * Math.sin(v * 2.6)) * Math.PI)));
      lock.setXYZ(i, Math.sin(over) * 5.3 + u * lift * 0.45, Math.cos(over) * Math.cos(back) * 4.2 * 1.015 + lift, Math.cos(over) * Math.sin(back) * 3.7 * 1.015 + wave * 0.1 * rim);
    }
    comb.computeVertexNormals(); top.add(mesh(comb, hair));
    head.add(fuse(top));
    // Pilot glasses. They rest on the edge of the window, like every pair of glasses here, so the brain stays free.
    for (const side of [1, -1]) dark.add(mesh(ball, black, [side * 4.85, 0.3, 3.5], [2.3, 2.05, 0.34], [0, side * 0.3, side * 0.16]), mesh(new THREE.TorusGeometry(1, 0.055, 12, 56), gold, [side * 4.85, 0.3, 3.54], [2.32, 2.07, 2.32], [0, side * 0.3, side * 0.16]), mesh(limb([[side * 7, 1, 2.8], [side * 7.2, 1.1, 1], [side * 6.95, 1.05, -0.9], [side * 5.6, 0.5, -2.1], [side * 4.4, -0.1, -2.6]], [0.13, 0.1, 0.12, 0.18, 0.22], { sides: 10 }), gold));
    dark.add(mesh(limb([[-2.9, -0.5, 4.02], [-1.7, -1.02, 4], [0, -1.12, 3.98], [1.7, -1.02, 4], [2.9, -0.5, 4.02]], [0.18, 0.12, 0.11, 0.12, 0.18], { sides: 10, steps: 26 }), gold)); shades.add(fuse(dark)); head.add(shades);
    const open = (v, y) => { const p = (-4.25 - y) / 7.9; return p < 0.6 ? 0.56 * (1 - p / 0.6) + 0.03 : 0.03 + 0.9 * (p - 0.6) ** 1.6; };
    parts.add(tunic(linen), sheet(linen, -4.6, -11.4, -0.07, 0.07, 0.06), sheet(suit, -4.2, -12.15, open, (v, y) => ROUND - open(v, y), 0.36, { cols: 46, rows: 30, shape: hang }), ...pair(satin, -4.45, -8.85, (v, y) => open(v, y) - 0.01, (v, y) => open(v, y) + notch(v, 0.52), 0.52, { shape: hang, rows: 44 }));
    parts.add(...pair(linen, -4.3, -5.75, (v) => 0.03 + v * 0.05, (v) => 0.6 * (1 - v) + 0.12, 0.34), sheet(silk, -5.3, -9.3, (v) => -(v < 0.88 ? 0.085 + v * 0.1 : (1 - v) * 1.45), (v) => (v < 0.88 ? 0.085 + v * 0.1 : (1 - v) * 1.45), 0.2, { art: true, rows: 34 }));
    const knot = mesh(new THREE.CylinderGeometry(0.46, 0.3, 0.78, 24), silk, on(0, -5.1, 0.32), [1, 1, 0.75], [-0.28, 0, 0]); parts.add(knot);
    for (const y of [-9.25, -10.35]) parts.add(put(mesh(button, gold), 0.11 + (y < -10 ? 0.05 : 0), y, 0.42, hang));
    parts.add(sheet(satin, -6.75, -7.05, 0.86, 1.24, 0.46, { shape: hang, rows: 6 }));
    for (const [turn, tall] of [[0.95, 0.95], [1.1, 0.75]]) parts.add(put(mesh(new THREE.ConeGeometry(0.34, tall, 4), gloss(PAINT.strawberry, { roughness: 0.5 }), [0, 0, 0], [1, 1, 0.35]), turn, -6.5, 0.4, hang));
    body.add(fuse(parts));
    watch.add(mesh(new THREE.TorusGeometry(0.6, 0.15, 12, 36), gold, [0, 0, 0], [1, 1, 1.5], [Math.PI / 2, 0, 0]), mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.24, 32), gold, [0, 0, 0.62], [1, 1, 1], [Math.PI / 2, 0, 0]), mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.02, 32), toy("#fffaf0"), [0, 0, 0.75], [1, 1, 1], [Math.PI / 2, 0, 0]), mesh(rod(0.025, 0.2), black, [0, 0.1, 0.77]), mesh(rod(0.025, 0.14), black, [0.08, 0, 0.77], [1, 1, 1], [0, 0, Math.PI / 2]));
    hand.add(fuse(watch)); hand.position.set(0, -2.32, 0);
    return { head, body, hand, shades, sleeve: "#2b329c", cuff: "#fffaf0" };
  },
};
