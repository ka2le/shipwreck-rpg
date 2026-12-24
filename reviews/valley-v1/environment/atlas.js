// Leaves the valley atlases do not carry, painted once at load like the originals: broad leaves for
// damp ground, straps and fans for wet stone, flat sprays for young trees and a few small flowers.
// Ribs are light and the blade between them dark, because the close shader reads tone as relief.
import * as THREE from 'three';
import { TAU, Rand, clamp, lerp, smooth } from '../../../prototypes/valley-01/util.js';

// Eighths of the sheet: x, y, w, h.
const CELLS = {
  butterbur: [0, 0, 3, 3], bracken: [3, 0, 3, 4], tongue: [6, 0, 1, 4], spruce: [7, 0, 1, 4],
  beech: [0, 3, 3, 3], maiden: [3, 4, 2, 3], bark: [3, 7, 1, 1], violet: [4, 7, 1, 1],
  anemone: [5, 4, 1, 1], kingcup: [6, 4, 1, 1], palmate: [5, 5, 1, 1], pad: [6, 5, 1, 1],
  curtain: [7, 4, 1, 4], bramble: [0, 6, 2, 2], bilberry: [2, 6, 1, 2], hazel: [5, 6, 2, 2],
};
// s: left to right, t: stalk to tip.
export function wildUV(name, s, t) {
  const c = CELLS[name];
  return [(c[0] + (0.012 + 0.976 * s) * c[2]) / 8, (c[1] + (1 - (0.006 + 0.988 * t)) * c[3]) / 8];
}

const css = (c, f = 1, a = 1) => `rgba(${c.map((v) => clamp(v * f, 0, 255) | 0).join()},${a})`;
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
function surface(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

// Half-width of a leaf from stalk (0) to tip (1). A small belly value puts the widest part low.
const half = (t, W, belly) => W * 0.5 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, belly))), 0.85);

function outline(x, L, W, belly, teeth, bite, skew) {
  const n = teeth || 12, pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n; pts.push([t, half(t, W, belly) * (teeth ? 1 - bite : 1)]);
    if (teeth && i < n) { const b = (i + 0.72) / n; pts.push([b, half(b, W, belly) * (1 + bite * 0.4)]); }
  }
  x.beginPath(); x.moveTo(0, 0);
  for (const [t, w] of pts) x.lineTo(skew * t * t - w, -L * t);
  for (const [t, w] of pts.reverse()) x.lineTo(skew * t * t + w, -L * t);
  x.closePath();
}

// One leaf standing on its stalk at the origin: lit in two halves, quilted between paired ribs.
function leaf(x, R, L, W, col, { belly = 0.72, teeth = 0, bite = 0.05, veins = 7, rise = 0.14, rib = 1.42 } = {}) {
  const skew = R.range(-0.1, 0.1) * W;
  const g = x.createLinearGradient(-W * 0.5, 0, W * 0.5, 0);
  g.addColorStop(0, css(col, 0.8)); g.addColorStop(0.48, css(col, 0.95)); g.addColorStop(0.52, css(col, 1.14)); g.addColorStop(1, css(col, 0.95));
  outline(x, L, W, belly, teeth, bite, skew); x.fillStyle = g; x.fill();
  x.save(); x.clip(); x.lineCap = 'round';
  for (let i = 0; i < veins; i++) for (const s of [-1, 1]) {
    const t = 0.05 + (0.84 * (i + (s > 0 ? 0.35 : 0))) / veins, e = Math.min(0.97, t + rise * (1 - t * 0.4)), w = half(e, W, belly) * 0.96;
    const run = (dy) => { x.beginPath(); x.moveTo(skew * t * t, -L * t + dy); x.quadraticCurveTo(skew * t * t + s * w * 0.55, -L * (t + 0.03) + dy, skew * e * e + s * w, -L * e + dy); x.stroke(); };
    x.strokeStyle = css(col, 0.55, 0.32); x.lineWidth = Math.max(1, L * 0.03); run(L * 0.02);
    x.strokeStyle = css(col, rib, 0.62); x.lineWidth = Math.max(0.6, L * 0.011); run(0);
  }
  x.strokeStyle = css(col, rib * 1.08, 0.9); x.lineWidth = Math.max(0.8, L * 0.02);
  x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(0, -L * 0.5, skew * 0.94, -L * 0.97); x.stroke();
  x.restore();
}

// Everything painted next to a leaf falls into its shadow, which keeps a crowded spray legible.
function shaded(x, L, W, paint) {
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(8,15,6,0.4)';
  outline(x, L * 1.08, W * 1.26, 0.72, 0, 0, 0); x.fill();
  x.globalCompositeOperation = 'source-over'; paint();
}

// A flat, layered twig. Leaves that would cross the edge of the cell are left out.
function spray(x, R, w, h, o) {
  const leaves = [], wood = [], spread = Math.min(1, (w / h) * 1.15); // narrow cells get short side twigs
  const put = (px, py, a, L) => {
    const tx = px + Math.sin(a) * L, ty = py - Math.cos(a) * L;
    if (Math.abs(tx) < w * 0.485 && Math.abs(px) < w * 0.47 && ty > -h * 0.985 && ty < -h * 0.012) leaves.push([px, py, a, L]);
  };
  const grow = (px, py, a, len, level) => {
    const n = Math.max(3, Math.round(len / o.gap)), step = len / n, bend = R.range(-0.03, 0.03); let side = R.sign();
    for (let i = 1; i <= n; i++) {
      const t = i / n; a += bend + side * 0.07; side = -side; // the stem jogs at each bud
      const qx = px + Math.sin(a) * step, qy = py - Math.cos(a) * step;
      wood.push([px, py, qx, qy, o.stem * (level ? 0.5 : 1) * (1.1 - t)]); px = qx; py = qy;
      if (!level && i < n - 1) grow(px, py, a + side * R.range(0.72, 1.02), len * spread * lerp(0.56, 0.24, t) * R.range(0.85, 1.1), 1);
      put(px, py, a + side * R.range(0.5, 0.95), o.leaf * R.range(0.8, 1.12) * (1 - 0.2 * t));
      if (level && R() < 0.4) put(px, py, a - side * R.range(0.6, 1.1), o.leaf * R.range(0.6, 0.9));
    }
    put(px, py, a, o.leaf);
  };
  grow(0, -h * 0.012, R.range(-0.04, 0.04), h * 0.84, 0);
  x.lineCap = 'round';
  for (const [ax, ay, bx, by, r] of wood) { x.strokeStyle = css(o.wood); x.lineWidth = Math.max(1, r); x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); }
  for (let i = leaves.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [leaves[i], leaves[j]] = [leaves[j], leaves[i]]; }
  leaves.forEach(([px, py, a, L], i) => {
    const k = i / leaves.length, W = L * o.wide * R.range(0.88, 1.08);
    const c = mix(o.dark, o.light, clamp(k * 0.7 + R.range(-0.15, 0.3), 0, 1)).map((v) => v * lerp(0.76, 1.12, k));
    if (R() < o.turn) { c[0] *= 1.3; c[1] *= 1.02; c[2] *= 0.7; }
    x.save(); x.translate(px, py); x.rotate(a); shaded(x, L, W, () => leaf(x, R, L, W, c, o)); x.restore();
  });
}

// Butterbur: a shallow parasol. Ribs leave the stalk, fork once and run out to a scalloped rim.
function butterbur(x, R, w, h, col) {
  const cy = -h * 0.42, rim = (a) => w * 0.475 * (1 + 0.02 * Math.sin(a * 9 + 1) + 0.016 * Math.sin(a * 23)) * lerp(0.2, 1, smooth(Math.PI, 2.35, Math.abs(a)));
  const at = (a, q) => [Math.sin(a) * rim(a) * q, cy - Math.cos(a) * rim(a) * q];
  x.beginPath(); for (let i = 0; i <= 150; i++) x.lineTo(...at(-Math.PI + (i / 150) * TAU, 1)); x.closePath();
  const g = x.createRadialGradient(0, cy, 0, 0, cy, w * 0.48);
  g.addColorStop(0, css(col, 1.3)); g.addColorStop(0.3, css(col, 0.98)); g.addColorStop(0.8, css(col, 0.86)); g.addColorStop(1, css(col, 1.06));
  x.fillStyle = g; x.fill(); x.save(); x.clip(); x.lineCap = 'round';
  for (let i = 0; i < 260; i++) { const [px, py] = at(R.range(-2.9, 2.9), Math.sqrt(R())), r = w * R.range(0.004, 0.02); x.fillStyle = css(col, R.range(0.66, 1.34), R.range(0.06, 0.16)); x.beginPath(); x.ellipse(px, py, r, r * 0.7, R() * 3, 0, TAU); x.fill(); }
  const ribs = [-2.45, -1.78, -1.16, -0.57, 0, 0.57, 1.16, 1.78, 2.45];
  const line = (pts, r, tone, alpha) => { x.strokeStyle = css(col, tone, alpha); x.lineWidth = Math.max(0.7, r); x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); };
  for (const [tone, alpha, r, off] of [[0.5, 0.3, 3.4, 0.03], [1.62, 0.85, 1, 0]]) for (const a of ribs) {
    const fork = at(a, 0.56);
    line([at(a + off, 0), at(a + off, 0.3), at(a + off, 0.56)], w * 0.0105 * r, tone, alpha);
    for (const s of [-1, 1]) {
      line([fork, at(a + s * 0.13 + off, 0.76), at(a + s * 0.21 + off, 0.96)], w * 0.0062 * r, tone, alpha * 0.9);
      for (const q of [0.24, 0.4, 0.62, 0.78]) line([at(a + (q > 0.56 ? s * 0.1 : 0) + off, q), at(a + s * 0.19 + off, q + 0.05), at(a + s * 0.3 + off, q + 0.13)], w * 0.0032 * r, tone, alpha * 0.6);
    }
  }
  x.restore();
  for (let i = 0; i < 7; i++) { const [px, py] = at(R.range(-2.3, 2.3), R.range(0.35, 0.9)), r = w * R.range(0.006, 0.014); x.fillStyle = css([104, 82, 40], 1, 0.6); x.beginPath(); x.ellipse(px, py, r * 1.6, r, R() * 3, 0, TAU); x.fill(); if (i < 3) { x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.ellipse(px, py, r, r * 0.7, R() * 3, 0, TAU); x.fill(); x.globalCompositeOperation = 'source-over'; } }
}

// Bracken: a broad triangle of separate feathers.
function bracken(x, R, w, h) {
  const L = h * 0.94, pairs = 11; x.lineCap = 'round';
  for (let i = 0; i < pairs; i++) {
    const t = (i + 0.35) / pairs, y = -h * 0.02 - L * (0.03 + 0.96 * Math.pow(t, 0.94)), reach = w * 0.485 * Math.pow(1 - t, 0.78);
    for (const side of [-1, 1]) {
      const c = mix([50, 78, 30], [134, 150, 62], clamp(0.2 + 0.6 * t + R.range(-0.18, 0.2), 0, 1)), n = Math.max(5, Math.round(reach / (w * 0.021)));
      x.save(); x.translate(0, y); x.rotate(side * (1.36 - 0.5 * t + R.range(-0.04, 0.04)));
      for (let j = 0; j < n; j++) for (const q of [-1, 1]) {
        const s = (j + 0.5) / n, pl = reach * 0.092 * Math.pow(1 - s, 0.6) + w * 0.008;
        x.fillStyle = css(c, R.range(0.84, 1.16) + 0.05 * q); x.beginPath(); x.ellipse(q * pl * 0.52, -s * reach - pl * 0.14, pl * 0.58, (reach / n) * 0.45, -q * 0.3, 0, TAU); x.fill();
      }
      x.strokeStyle = css(c, 1.35, 0.85); x.lineWidth = Math.max(0.8, w * 0.0045); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -reach * 0.97); x.stroke(); x.restore();
    }
  }
  x.strokeStyle = css([140, 122, 62]); x.lineWidth = Math.max(1, w * 0.012); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -L); x.stroke();
}

// Hart's tongue: one glossy strap, heart-shaped at the foot, rippled along both edges.
function strap(x, R, w, h, col) {
  const L = h * 0.965, edge = (t, s) => w * 0.39 * (t < 0.08 ? lerp(0.62, 1, t / 0.08) : 1) * Math.pow(1 - Math.pow(t, 4.6), 0.75) * (1 + 0.055 * Math.sin(t * 34 + s)) * lerp(1.06, 0.86, t);
  x.beginPath(); x.moveTo(0, -h * 0.022);
  for (let i = 0; i <= 40; i++) x.lineTo(-edge(i / 40, 0), -(L * i) / 40);
  for (let i = 40; i >= 0; i--) x.lineTo(edge(i / 40, 1.4), -(L * i) / 40);
  x.closePath();
  const g = x.createLinearGradient(-w * 0.4, 0, w * 0.4, 0);
  g.addColorStop(0, css(col, 0.72)); g.addColorStop(0.24, css(col, 1.12)); g.addColorStop(0.46, css(col, 0.9)); g.addColorStop(0.54, css(col, 1.2)); g.addColorStop(0.8, css(col, 0.98)); g.addColorStop(1, css(col, 0.76));
  x.fillStyle = g; x.fill(); x.save(); x.clip();
  for (let i = 0; i < 22; i++) { x.fillStyle = css(col, i & 1 ? 1.5 : 0.5, 0.13); x.beginPath(); x.ellipse((i & 1 ? 1 : -1) * w * 0.24, -L * ((i + 0.5) / 22), w * 0.17, L * 0.022, 0, 0, TAU); x.fill(); }
  x.lineWidth = Math.max(0.6, w * 0.008); x.strokeStyle = css(col, 1.35, 0.3);
  for (let i = 0; i < 74; i++) for (const s of [-1, 1]) { const y = -L * (i / 74); x.beginPath(); x.moveTo(0, y); x.lineTo(s * w * 0.42, y - L * 0.03); x.stroke(); }
  x.strokeStyle = css([152, 150, 82]); x.lineWidth = Math.max(1, w * 0.05); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -L * 0.93); x.stroke(); x.restore();
}

function spruce(x, R, w, h) {
  const L = h * 0.94; x.lineCap = 'round';
  x.strokeStyle = css([92, 70, 46]); x.lineWidth = Math.max(1, w * 0.06); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -L); x.stroke();
  for (let i = 0; i < 170; i++) for (const s of [-1, 0.25, -0.25, 1]) {
    const t = i / 170, y = -L * t, a = s * R.range(0.72, 1.12) * (1 - 0.3 * t), len = w * 0.46 * Math.pow(Math.sin(Math.PI * (0.14 + 0.8 * t)), 0.6) * (Math.abs(s) < 1 ? 0.55 : 1);
    x.strokeStyle = css(mix([24, 46, 32], [92, 122, 66], clamp(R() * 0.6 + t * 0.45, 0, 1))); x.lineWidth = Math.max(1, w * 0.026);
    x.beginPath(); x.moveTo(0, y); x.lineTo(Math.sin(a) * len, y - Math.cos(a) * len); x.stroke();
  }
}

// Maidenhair: wedge-shaped leaflets on a black wire, notched along the outer edge.
function maiden(x, R, w, h) {
  const spine = (t) => [w * 0.1 * Math.sin(t * 2.6), -h * 0.93 * t]; x.lineCap = 'round';
  const wire = (pts, r) => { x.strokeStyle = css([38, 27, 20]); x.lineWidth = Math.max(0.9, r); x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); };
  const fan = (px, py, a, r) => {
    const c = mix([70, 108, 42], [148, 174, 84], R());
    x.save(); x.translate(px, py); x.rotate(a); x.beginPath(); x.moveTo(0, 0);
    for (let i = 0; i <= 10; i++) { const b = lerp(-1, 1, i / 10), q = r * (1 + (i & 1 ? -0.09 : 0.05)); x.lineTo(Math.sin(b) * q, -Math.cos(b) * q); }
    x.closePath(); const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, css(c, 0.72)); g.addColorStop(1, css(c, 1.1)); x.fillStyle = g; x.fill();
    x.strokeStyle = css(c, 1.35, 0.5); x.lineWidth = Math.max(0.5, r * 0.045);
    for (const b of [-0.6, -0.2, 0.2, 0.6]) { x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.sin(b) * r * 0.9, -Math.cos(b) * r * 0.9); x.stroke(); } x.restore();
  };
  wire([0, 0.2, 0.4, 0.6, 0.8, 1].map(spine), w * 0.016);
  for (let i = 2; i < 17; i++) {
    const t = i / 17, [sx, sy] = spine(t), s = i & 1 ? 1 : -1, len = w * 0.4 * Math.sin(Math.PI * (0.2 + 0.72 * t)), a = s * R.range(0.8, 1.1), n = Math.max(2, Math.round(len / (w * 0.085)));
    const dx = Math.sin(a), dy = -Math.cos(a); wire([[sx, sy], [sx + dx * len, sy + dy * len]], w * 0.009);
    for (let j = 1; j <= n; j++) { const q = (len * j) / n; fan(sx + dx * q, sy + dy * q, a + (j === n ? 0 : (j & 1 ? 0.95 : -0.95)), w * R.range(0.062, 0.082)); }
  }
  fan(...spine(1), 0.2, w * 0.07);
}

// Petals around the middle of the cell. Colours run from throat to rim.
function flower(x, R, w, h, { petals, throat, rim, wide, eye, vein }) {
  x.translate(0, -h * 0.5);
  for (let i = 0; i < petals; i++) {
    const r = w * 0.45 * R.range(0.92, 1.04); x.save(); x.rotate((i / petals) * TAU + R.range(-0.08, 0.08));
    const g = x.createLinearGradient(0, 0, 0, -r); g.addColorStop(0, css(throat)); g.addColorStop(0.45, css(mix(throat, rim, 0.75))); g.addColorStop(1, css(rim));
    x.fillStyle = 'rgba(30,36,24,0.35)'; x.beginPath(); x.ellipse(0, -r * 0.56, r * wide * 1.12, r * 0.47, 0, 0, TAU); x.fill();
    x.fillStyle = g; x.beginPath(); x.ellipse(0, -r * 0.55, r * wide, r * 0.44, 0, 0, TAU); x.fill();
    x.strokeStyle = css(vein, 1, 0.45); x.lineWidth = Math.max(0.6, w * 0.008); for (const s of [-0.4, 0, 0.4]) { x.beginPath(); x.moveTo(0, -r * 0.12); x.quadraticCurveTo(s * r * wide, -r * 0.5, s * r * wide * 0.8, -r * 0.88); x.stroke(); } x.restore();
  }
  for (let i = 0; i < 26; i++) { const a = R() * TAU, q = w * 0.1 * Math.sqrt(R()); x.fillStyle = css(eye, R.range(0.72, 1.2)); x.beginPath(); x.arc(Math.cos(a) * q, Math.sin(a) * q, w * 0.018, 0, TAU); x.fill(); }
}

// Moss that hangs in combed tassels from a wet edge. Painted from the root; the geometry turns it down.
function curtain(x, R, w, h, k) {
  x.lineCap = 'round';
  for (let i = 0; i < 30; i++) {
    const len = h * R.range(0.34, 0.97), n = 26, col = mix([56, 80, 24], [148, 156, 58], R()); let px = R.gauss() * w * 0.18, py = 0, a = R.range(-0.05, 0.05);
    for (let j = 0; j < n; j++) {
      const t = j / n; a = a * 0.8 + R.range(-0.09, 0.09);
      const nx = clamp(px + (Math.sin(a) * len) / n, -w * 0.4, w * 0.4), ny = py - (Math.cos(a) * len) / n;
      x.strokeStyle = css(col, lerp(0.72, 1.14, t)); x.lineWidth = Math.max(1, k * lerp(5.5, 1.8, t)); x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke();
      if (R() < 0.75) { const s = R.sign(); x.lineWidth = Math.max(0.8, k * 1.7); x.beginPath(); x.moveTo(nx, ny); x.lineTo(nx + s * w * 0.075 * (1 - t * 0.6), ny - h * 0.014); x.stroke(); }
      px = nx; py = ny;
    }
  }
}

// Bleed colour under the transparent texels so smaller mips never gather dark fringes.
function cutout(c, x, base) {
  const w = c.width, h = c.height, [, b] = surface(w, h); b.fillStyle = base; b.fillRect(0, 0, w, h);
  for (const s of [32, 8, 2]) { const [t, q] = surface(w / s, h / s); q.drawImage(c, 0, 0, w / s, h / s); for (let k = 0; k < 3; k++) b.drawImage(t, 0, 0, w, h); }
  b.drawImage(c, 0, 0);
  const A = x.getImageData(0, 0, w, h).data, B = b.getImageData(0, 0, w, h).data;
  for (let i = 3; i < A.length; i += 4) B[i] = A[i];
  return new Uint8Array(B.buffer);
}

export function paintWild(size, seed, aniso) {
  const [c, x] = surface(size, size), U = size / 8, k = U / 128, R = Rand(seed * 67 + 41);
  const cell = (name, fn) => { const [cx, cy, cw, ch] = CELLS[name]; x.save(); x.beginPath(); x.rect(cx * U, cy * U, cw * U, ch * U); x.clip(); x.translate((cx + cw / 2) * U, (cy + ch) * U); fn(cw * U, ch * U); x.restore(); };
  const wood = [84, 66, 46];
  cell('butterbur', (w, h) => butterbur(x, R, w, h, [92, 124, 62]));
  cell('bracken', (w, h) => bracken(x, R, w, h));
  cell('tongue', (w, h) => strap(x, R, w, h, [72, 112, 44]));
  cell('spruce', (w, h) => spruce(x, R, w, h));
  cell('beech', (w, h) => spray(x, R, w, h, { gap: 40 * k, stem: 5 * k, leaf: 62 * k, wide: 0.6, turn: 0.03, belly: 0.76, veins: 7, rise: 0.17, dark: [44, 72, 28], light: [128, 154, 60], wood }));
  cell('hazel', (w, h) => spray(x, R, w, h, { gap: 40 * k, stem: 5 * k, leaf: 66 * k, wide: 0.82, turn: 0.1, belly: 0.86, teeth: 13, bite: 0.09, veins: 6, rise: 0.2, dark: [52, 74, 32], light: [142, 148, 62], wood }));
  cell('maiden', (w, h) => maiden(x, R, w, h));
  cell('bramble', (w, h) => { for (const [a, L] of [[-1.12, 0.5], [1.12, 0.5], [0, 0.62]]) { x.save(); x.translate(0, -h * 0.3); x.rotate(a); shaded(x, h * L, h * L * 0.7, () => leaf(x, R, h * L, h * L * 0.68, mix([58, 86, 40], [98, 122, 54], R()), { belly: 0.72, teeth: 15, bite: 0.11, veins: 7 })); x.restore(); } x.strokeStyle = css([112, 84, 60]); x.lineWidth = 5 * k; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -h * 0.32); x.stroke(); });
  cell('bilberry', (w, h) => spray(x, R, w, h, { gap: 21 * k, stem: 3.4 * k, leaf: 30 * k, wide: 0.6, turn: 0.2, belly: 0.8, veins: 3, dark: [46, 72, 34], light: [122, 140, 58], wood: [92, 82, 44] }));
  cell('palmate', (w, h) => { for (const [a, L] of [[-1.05, 0.58], [1.05, 0.58], [-0.5, 0.66], [0.5, 0.66], [0, 0.74]]) { x.save(); x.translate(0, -h * 0.12); x.rotate(a); shaded(x, h * L, h * L * 0.36, () => leaf(x, R, h * L, h * L * 0.36, [74, 106, 48], { belly: 0.95, teeth: 5, bite: 0.26, veins: 4 })); x.restore(); } });
  cell('pad', (w, h) => butterbur(x, R, w, h, [84, 122, 48]));
  cell('anemone', (w, h) => flower(x, R, w, h, { petals: 7, throat: [196, 206, 172], rim: [232, 234, 228], wide: 0.23, eye: [206, 190, 88], vein: [178, 170, 188] }));
  cell('kingcup', (w, h) => flower(x, R, w, h, { petals: 5, throat: [196, 146, 22], rim: [240, 196, 44], wide: 0.4, eye: [222, 186, 60], vein: [196, 140, 22] }));
  cell('violet', (w, h) => flower(x, R, w, h, { petals: 5, throat: [214, 206, 214], rim: [122, 106, 178], wide: 0.31, eye: [214, 176, 84], vein: [70, 56, 120] }));
  cell('curtain', (w, h) => curtain(x, R, w, h, k));
  cell('bark', (w, h) => {
    x.fillStyle = css(wood); x.fillRect(-w, -h * 1.1, w * 2, h * 1.2);
    for (let i = 0; i < 90; i++) { x.fillStyle = css(wood, R.range(0.55, 1.5), 0.4); x.fillRect(R.range(-0.52, 0.5) * w, -R() * h, R.range(1, 4) * k, R.range(12, 60) * k); }
    for (let i = 0; i < 16; i++) { x.fillStyle = css([170, 152, 118], 1, 0.5); x.beginPath(); x.ellipse(R.range(-0.5, 0.5) * w, -R() * h, R.range(3, 8) * k, 1.4 * k, 0, 0, TAU); x.fill(); }
  });
  const t = new THREE.DataTexture(cutout(c, x, css([76, 102, 46])), size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
