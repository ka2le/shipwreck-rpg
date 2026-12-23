// The understory. Species are planted as communities: ferns crowd root hollows and banks,
// grass follows light, sorrel carpets moss, silverwort keeps to the wet, moonbells hide.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, Rand, Geo, sweep, place, chunked } from './util.js';
import { PATH_FERNS, MOONBELLS, SPAWN, BOUGHS, sunPool } from './layout.js';
import { cellUV, closeUV } from './textures.js';
import { PINNA, along, blade, leafBlade, leafyTwig, twig } from './foliage.js';

const V3 = THREE.Vector3;

function fernGeometry(R, fronds, rows) {
  const g = new Geo({ aFx: 4 });
  for (let i = 0; i < fronds; i++) {
    const inner = i % 4 === 3, L = R.range(0.82, 1.12) * (inner ? 0.68 : 1);
    blade(g, R() < 0.6 ? 'frondA' : 'frondB', { yaw: (i / fronds) * TAU * 1.0 + R.range(-0.28, 0.28), L, W: L * 0.4, p0: inner ? 1.42 : R.range(1.0, 1.28), curl: inner ? R.range(0.9, 1.5) : R.range(1.45, 2.15), rows, fold: -0.09, rnd: R(), off: 0.03, twist: R.range(-0.35, 0.35) });
  }
  return g.build();
}

// The ferns beside the walk: a real rachis with every leaflet hung from it at its own angle, so a
// frond has depth, gaps and an edge when it is right under the eye.
function leafletFernGeometry(R, { fronds, nodes, rows }) {
  const g = new Geo({ aFx: 4 }), side = new V3(), face = new V3(), dir = new V3();
  for (let i = 0; i < fronds; i++) {
    const inner = i % 4 === 3, L = R.range(0.84, 1.12) * (inner ? 0.68 : 1), yaw = (i / fronds) * TAU + R.range(-0.28, 0.28), dx = Math.cos(yaw), dz = Math.sin(yaw);
    const p0 = inner ? 1.42 : R.range(1.0, 1.28), curl = inner ? R.range(0.9, 1.5) : R.range(1.45, 2.15), twist = R.range(-0.35, 0.35), tone = R(), pts = [], pitch = [];
    let o = 0.03, y = 0;
    for (let k = 0; k <= nodes; k++) {
      const p = p0 - curl * Math.pow(k / nodes, 1.25); pts.push(new V3(dx * o, y, dz * o)); pitch.push(p);
      o += (Math.cos(p) * L) / nodes; y += (Math.sin(p) * L) / nodes;
    }
    const occ = (t) => 0.28 + 0.72 * smooth(0, 0.55, t);
    twig(g, pts.filter((_, k) => k % 2 === 0), 0.0075, 0.0016, 3, (t) => [[Math.pow(t, 1.4), tone, occ(t), 0]]);
    for (let k = 2; k <= nodes; k++) {
      const t = k / nodes, p = pitch[k], cp = Math.cos(p), sp = Math.sin(p), tw = twist * t, flex = Math.pow(t, 1.4);
      face.set(-sp * dx, cp, -sp * dz); side.set(-dz, 0, dx).multiplyScalar(Math.cos(tw)).addScaledVector(face, Math.sin(tw));
      const len = L * 0.215 * Math.pow(Math.sin(Math.PI * (0.16 + t * 0.815)), 0.82), open = 1.25 - 0.62 * t * t;
      for (const s of k === nodes ? [0] : [-1, 1]) {
        const l = s ? len * R.range(0.9, 1.07) : L * 0.075, shade = clamp(tone * 0.75 + R() * 0.3, 0, 1);
        dir.set(cp * dx, sp, cp * dz); if (s) dir.multiplyScalar(Math.cos(open)).addScaledVector(side, s * Math.sin(open)).addScaledVector(face, R.range(0, 0.2));
        leafBlade(g, R() < 0.6 ? 'pinnaA' : 'pinnaB', pts[k], dir, l, (L / nodes) * 1.5, rows, { face, flat: true, droop: R.range(0.06, 0.3), roll: R.range(-0.24, 0.24), fold: 0, up: 0.35, trim: PINNA[rows] }, (u) => [[Math.min(1, flex + 0.05 * u), shade, occ(t), 0]]);
      }
    }
  }
  return g.build();
}

function wortGeometry(R) {
  const g = new Geo({ aFx: 4 });
  for (let i = 0; i < 7; i++) { const L = R.range(0.3, 0.5) * (i > 4 ? 0.7 : 1); blade(g, 'wort', { yaw: i * 2.4 + R.range(-0.3, 0.3), L, W: L * 0.62, p0: R.range(0.95, 1.25), curl: R.range(1.0, 1.7), rows: 4, fold: 0.13, rnd: R(), off: 0.02, flexPow: 1.7 }); }
  return g.build();
}

function shrubGeometry(R, cards) {
  const g = new Geo({ aFx: 4 });
  for (let i = 0; i < cards; i++) { const L = R.range(0.8, 1.25); blade(g, R.pick(['shrubA', 'shrubB', 'shrubC']), { yaw: i * 2.4 + R.range(-0.4, 0.4), L, W: L * R.range(0.85, 1.03), p0: R.range(0.5, 1.4), curl: R.range(0.4, 1.0), rows: 2, fold: -0.05, rnd: R(), lift: R.range(-0.05, 0.38), off: R.range(-0.1, 0.12), twist: R.range(-0.9, 0.9) }); }
  return g.build();
}

// The same shrubs, branch by branch, for the banks the visitor brushes past. Two habits: a hazel
// with flat leafy side twigs, and an evergreen that holds long leaves in whorls.
function branchingShrubGeometry(R, { stems, nodes, leaves, rows, size }, whorled) {
  const g = new Geo({ aFx: 4 }), at = new V3(), dir = new V3();
  const fx = (h) => (v, u, tone) => [[clamp(h * h * 0.8 + 0.12 * v + 0.15 * u, 0, 1), tone, clamp(0.3 + 0.48 * h + 0.18 * v + 0.12 * u, 0, 1), 0]];
  const single = (cell, L, W, h, droop) => { const tone = R(), f = fx(h); leafBlade(g, cell, at, dir, L, W, rows, { droop, roll: R.range(-0.3, 0.3), fold: R.range(0.05, 0.14), wave: 0.03 }, (u) => f(0, u, tone)); };
  for (let i = 0; i < stems; i++) {
    const mid = i < stems * 0.34, yaw = i * 2.4 + R.range(-0.35, 0.35), cx = Math.cos(yaw), cz = Math.sin(yaw), H = R.range(0.85, 1.15) * (mid ? 1.08 : 0.88), lean = mid ? R.range(0.08, 0.3) : R.range(0.45, 0.85), pts = [];
    for (let k = 0; k <= 5; k++) { const t = k / 5, o = 0.03 + H * lean * (0.5 * t + 0.55 * t * t), w = 0.025 * Math.sin(k * 2.1 + i); pts.push(new V3(cx * o - cz * w, H * (t - lean * 0.3 * t * t) - 0.04, cz * o + cx * w)); }
    twig(g, pts, 0.012, 0.0032, 3, (t) => [[t * t * 0.8, 0.3, 0.3 + 0.45 * t, 0]]);
    for (let j = 1; j <= nodes; j++) {
      const h = lerp(0.24, 1, j / nodes), last = j === nodes; along(pts, h, at);
      if (whorled) {
        const n = leaves + 2, a0 = R() * TAU;
        for (let q = 0; q < n; q++) { const a = a0 + (q / n) * TAU + R.range(-0.2, 0.2), pitch = R.range(0.05, last ? 0.85 : 0.5), L = size * R.range(1.25, 1.75) * (last ? 1 : 0.85); dir.set(Math.cos(a) * Math.cos(pitch), Math.sin(pitch), Math.sin(a) * Math.cos(pitch)); single(R() < 0.75 ? 'leaf1' : 'leaf0', L, L * 0.31, h, R.range(0.35, 0.7)); }
        continue;
      }
      const e = last ? yaw + R.range(-0.3, 0.3) : yaw + (j & 1 ? 1 : -1) * R.range(0.6, 1.35);
      dir.set(Math.cos(e), last ? R.range(0.5, 1) : R.range(0.05, 0.5), Math.sin(e));
      leafyTwig(g, R, at, dir, lerp(0.36, 0.2, h) * R.range(0.85, 1.2), { leaves, size, rows, r: 0.0042, droop: 0.4, cells: ['leaf0', 'leaf0', 'leaf1', 'leaf1', 'leaf3'], fx: fx(h) });
      dir.set(Math.cos(e + 2.7), R.range(0, 0.4), Math.sin(e + 2.7)); const L = size * R.range(0.9, 1.2); single('leaf1', L, L * 0.52, h, R.range(0.2, 0.45));
    }
  }
  return g.build();
}

function carpetGeometry(R, leaves) {
  const g = new Geo({ aFx: 4 });
  for (let i = 0; i < leaves; i++) {
    const q = Math.sqrt(R()) * 0.34, a = R() * TAU, h = R.range(0.025, 0.1) * (1.25 - q * 1.6), s = R.range(0.034, 0.062), y = R() * TAU, tx = R.gauss() * 0.3, tz = R.gauss() * 0.3, rnd = R(), b = g.count;
    for (const [i0, j0] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = (i0 * Math.cos(y) - j0 * Math.sin(y)) * s, z = (i0 * Math.sin(y) + j0 * Math.cos(y)) * s, uv = cellUV('trefoil', (i0 + 1) / 2, (j0 + 1) / 2);
      g.v(Math.cos(a) * q + x, h - x * tx - z * tz, Math.sin(a) * q + z, tx * 0.8, 1, tz * 0.8, uv[0], uv[1], [0.5, rnd, clamp(0.5 + h * 6, 0.5, 1), 0]);
    }
    g.tri(b, b + 2, b + 1); g.tri(b + 1, b + 2, b + 3);
  }
  return g.build();
}

function fallenGeometry(R) {
  const g = new Geo({ aFx: 4 });
  for (let i = 0; i < 5; i++) {
    const cx = R.gauss() * 0.2, cz = R.gauss() * 0.2, y = R() * TAU, L = R.range(0.05, 0.1), W = L * R.range(0.75, 1), cell = 'fall' + (i % 4), curl = R.range(0.1, 0.45), rnd = R(), b = g.count, roll = R.range(-0.25, 0.25);
    for (let r = 0; r < 3; r++) for (const s of [-0.5, 0, 0.5]) {
      const t = r / 2 - 0.5, px = s * W, pz = t * L, up = 0.012 + (Math.abs(s) * 0.7 + t * t * 1.4) * curl * L + s * roll * L, uv = cellUV(cell, s + 0.5, t + 0.5);
      g.v(cx + px * Math.cos(y) - pz * Math.sin(y), up, cz + px * Math.sin(y) + pz * Math.cos(y), -s * curl, 1, -t * curl, uv[0], uv[1], [0, rnd, 1, 0]);
    }
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) { const a = b + r * 3 + c; g.tri(a, a + 3, a + 1); g.tri(a + 1, a + 3, a + 4); }
  }
  return g.build();
}

function grassGeometry(R, blades) {
  const g = new Geo({ aFx: 4, aCol: 3 });
  for (let i = 0; i < blades; i++) {
    const q = Math.sqrt(R()) * 0.13, a = R() * TAU, y = a + R.range(-0.9, 0.9), L = R.range(0.2, 0.5) * (1 - q * 1.4), W = R.range(0.0045, 0.009), p0 = R.range(1.15, 1.52), curl = R.range(0.35, 1.5), dry = R() < 0.13, rnd = R();
    const c0 = [0.016, 0.03, 0.009], c1 = dry ? [0.23, 0.185, 0.085] : [0.095 + R() * 0.045, 0.16 + R() * 0.03, 0.036], dx = Math.cos(y), dz = Math.sin(y), b = g.count;
    let o = 0, h = -0.02; const ts = [0, 0.36, 0.7, 1];
    ts.forEach((t, r) => {
      const p = p0 - curl * t * t, w = W * (r === 3 ? 0 : 1 - t * 0.55), col = [0, 1, 2].map((k) => lerp(c0[k], c1[k], Math.pow(t, 0.7)));
      const put = (s) => g.v(Math.cos(a) * q + dx * o - dz * w * s, h, Math.sin(a) * q + dz * o + dx * w * s, -Math.sin(p) * dx * 0.6 - dz * s * 0.4, 0.75, -Math.sin(p) * dz * 0.6 + dx * s * 0.4, 0, 0, [Math.pow(t, 1.5), rnd, 0.35 + 0.65 * t, 0], col);
      if (r === 3) put(0); else { put(-1); put(1); }
      const n = r < 3 ? (ts[r + 1] - t) * L : 0; o += Math.cos(p) * n; h += Math.sin(p) * n;
    });
    g.tri(b, b + 1, b + 2); g.tri(b + 1, b + 3, b + 2); g.tri(b + 2, b + 3, b + 4); g.tri(b + 3, b + 5, b + 4); g.tri(b + 4, b + 5, b + 6);
  }
  return g.build();
}

const stem = (g, pts, r0, r1, seg, c0, c1, fx) => sweep(g, pts, (t) => lerp(r0, r1, t), seg, () => [0, 0], (t) => [fx(t), [0, 1, 2].map((k) => lerp(c0[k], c1[k], t))]);

// Moonbell: a bowed silver-green stem hung with pale bells holding a breath of last night's light.
function moonbellGeometry(R) {
  const g = new Geo({ aFx: 4, aCol: 3 }), H = 0.62, P = [], N = 11;
  let x = 0, y = 0; for (let i = 0; i <= N; i++) { P.push(new V3(x, y, 0.02 * Math.sin(i * 0.8))); const p = 1.5 - 2.35 * Math.pow(i / N, 2.1); x += Math.cos(p) * (H / N) * 1.25; y += Math.sin(p) * (H / N) * 1.25; }
  stem(g, P, 0.0065, 0.0022, 4, [0.04, 0.065, 0.04], [0.13, 0.17, 0.13], (t) => [t * t, 0.4, 0.4 + 0.6 * t, 0]);
  const prof = [[0.12, 0], [0.5, -0.16], [0.62, -0.5], [0.7, -0.82], [1.05, -1.05]];
  for (let i = 0; i < 6; i++) {
    const t = lerp(0.5, 1, i / 5), p = P[Math.round(t * N)], s = lerp(0.026, 0.014, i / 5), z = (i & 1 ? 1 : -1) * 0.012, cols = 7, B = new Float32Array(prof.length * cols * 3);
    prof.forEach(([q, h], r) => { for (let j = 0; j < cols; j++) { const a = (j / cols) * TAU, w = r === 4 ? 1 + 0.12 * Math.cos(a * 5) : 1, o = (r * cols + j) * 3; B[o] = p.x + Math.cos(a) * q * s * w; B[o + 1] = p.y - 0.012 + h * s * 1.35; B[o + 2] = p.z + z + Math.sin(a) * q * s * w; } });
    g.surface(prof.length, cols, B, true, () => [0, 0], (r) => [[t * t, 0.4 + i * 0.05, 1, 0.12 + r * 0.1], [lerp(0.28, 0.62, r / 4), lerp(0.42, 0.72, r / 4), lerp(0.46, 0.86, r / 4)]]);
  }
  for (let i = 0; i < 4; i++) { // strap leaves
    const a = i * 1.7 + R(), dx = Math.cos(a), dz = Math.sin(a), L = R.range(0.2, 0.34), b = g.count; let o = 0, h = 0;
    for (let r = 0; r <= 3; r++) { const t = r / 3, p = 1.2 - 1.5 * t, w = 0.02 * Math.sin(Math.PI * (0.2 + t * 0.78)); for (const s of [-1, 1]) g.v(dx * o - dz * w * s, h, dz * o + dx * w * s, -dx * 0.3 - dz * s * 0.3, 0.9, -dz * 0.3 + dx * s * 0.3, 0, 0, [t * t * 0.6, R() * 0.3, 0.4 + 0.6 * t, 0], [lerp(0.022, 0.07, t), lerp(0.045, 0.12, t), lerp(0.03, 0.075, t)]); o += Math.cos(p) * L / 3; h += Math.sin(p) * L / 3; }
    for (let r = 0; r < 3; r++) { const q = b + r * 2; g.tri(q, q + 1, q + 2); g.tri(q + 1, q + 3, q + 2); }
  }
  return g.build();
}

// Crosiers: young fronds still coiled against the cold.
function crosierGeometry(R) {
  const g = new Geo({ aFx: 4, aCol: 3 });
  for (let k = 0; k < 3; k++) {
    const H = R.range(0.22, 0.46), yaw = R() * TAU, dx = Math.cos(yaw), dz = Math.sin(yaw), ox = R.gauss() * 0.07, oz = R.gauss() * 0.07, P = []; let o = 0, y = -0.02, p = 1.5;
    for (let i = 0; i < 8; i++) { P.push(new V3(ox + dx * o, y, oz + dz * o)); o += Math.cos(p) * H / 7; y += Math.sin(p) * H / 7; p -= 0.03; }
    let st = 0.026; for (let i = 0; i < 17; i++) { P.push(new V3(ox + dx * o + dz * i * 0.0006, y, oz + dz * o - dx * i * 0.0006)); p -= 0.36 + i * 0.022; o += Math.cos(p) * st; y += Math.sin(p) * st; st *= 0.915; }
    stem(g, P, 0.0085, 0.0045, 5, [0.06, 0.05, 0.024], [0.14, 0.19, 0.06], (t) => [t * t * 0.8, k * 0.3, 0.45 + 0.55 * t, 0]);
  }
  return g.build();
}

export function* buildPlants(env) {
  const { root, terrain, noise, mats, Q, seed, flex } = env, R = Rand(seed * 389 + 17), n2 = noise.n2, up = new V3();
  const add = (list, x, z, s, align = 0.6, sink = 0, sy = s, cover = 0) => { list.push({ m: place(x, terrain.height(x, z) - sink, z, R() * TAU, s, terrain.normal(x, z, up), align, sy), x, z }); if (cover) flex.addCover(x, z, s * 0.7, cover); };
  const inside = (x, z) => Math.abs(x) < 15.5 && z > -21 && z < 20;
  // Thomas-cluster scatter: a few parents, many offspring, tested against local ecology.
  const colony = (count, per, sigma, rect, accept, fn) => {
    for (let made = 0, guard = 0; made < count && guard < count * 6; guard += per) {
      const px = R.range(rect[0], rect[1]), pz = R.range(rect[2], rect[3]);
      for (let i = 0; i < per && made < count; i++) { const x = px + R.gauss() * sigma, z = pz + R.gauss() * sigma; if (R() < accept(x, z)) { fn(x, z); made++; } }
    }
  };
  const all = [-15.5, 15.5, -21, 20], wide = [-27, 27, -30, 31];

  // ---- ferns ----
  const heroFern = [], fern = [];
  for (const [x, z, s] of PATH_FERNS) add(heroFern, x, z, s, 0.4, 0.02, s, 1);
  const fernAt = (x, z) => {
    const d = terrain.pathDist(x, z); if (d < 1.15 || terrain.blocked(x, z, 0.12)) return 0;
    const td = terrain.trunkDist(x, z);
    return clamp(0.28 + 0.75 * n2(x * 0.2 + 4, z * 0.2) + 0.5 * smooth(2.6, 0.4, td) + 0.25 * smooth(3.2, 1.3, d), 0, 1);
  };
  colony(Q.heroFern, 6, 0.95, [-9, 9, -18, 17.5], (x, z) => (terrain.pathDist(x, z) > 6.5 ? 0 : fernAt(x, z)), (x, z) => {
    const near = Math.hypot(x - SPAWN.x, z - SPAWN.z), s = R.range(0.6, 1.12) * smooth(0.9, 2.4, terrain.pathDist(x, z) + 0.6) * (near < 3 ? 0.62 : 1);
    add(heroFern, x, z, Math.max(0.5, s), 0.4, 0.02, Math.max(0.5, s), 1);
  });
  colony(Q.fern, 9, 1.5, wide, (x, z) => { const i = inside(x, z); if (i && terrain.pathDist(x, z) < 5) return 0; return i ? fernAt(x, z) : 0.55 + 0.5 * n2(x * 0.15, z * 0.15); }, (x, z) => add(fern, x, z, R.range(0.75, 1.4), 0.45, 0.03, undefined, inside(x, z) ? 0.9 : 0));
  // The hand-set ferns and those closest to the walk grow real leaflets; the rest stay painted.
  const leafy = new Set();
  if (Q.closeFerns) {
    const nearest = heroFern.slice(PATH_FERNS.length).filter((f) => f.z > Q.closeFernZ && f.z < 17).sort((a, b) => terrain.pathDist(a.x, a.z) - terrain.pathDist(b.x, b.z));
    for (const f of [...heroFern.slice(0, PATH_FERNS.length), ...nearest].slice(0, Q.closeFerns)) leafy.add(f);
    const list = [...leafy];
    for (const k of [0, 1]) chunked(root, leafletFernGeometry(Rand(seed + 12 + k), Q.fernModel), mats.pinna, list.filter((_, i) => i % 2 === k), 26, { cast: true, order: 1, name: 'fern-close' });
  }
  const painted = heroFern.filter((f) => !leafy.has(f));
  chunked(root, fernGeometry(Rand(seed + 1), Q.name === 'high' ? 15 : 11, Q.name === 'high' ? 9 : 6), mats.fern, painted.filter((_, i) => i % 2 === 0), 13, { cast: true, order: 1, name: 'fern' });
  chunked(root, fernGeometry(Rand(seed + 2), Q.name === 'high' ? 10 : 8, Q.name === 'high' ? 7 : 5), mats.fern, painted.filter((_, i) => i % 2 === 1), 13, { cast: true, order: 1, name: 'fern' });
  chunked(root, fernGeometry(Rand(seed + 3), 7, 3), mats.fern, fern, 18, { cast: Q.name === 'high', order: 1, name: 'fern-far' });
  yield 'ferns';

  // ---- shrubs: the storey that hides where the forest ends ----
  const shrubs = [];
  colony(Q.shrubs, 4, 1.7, wide, (x, z) => {
    if (inside(x, z) && (terrain.pathDist(x, z) < 2.45 || terrain.blocked(x, z, 0.4))) return 0;
    if (z < -18 && Math.abs(x - terrain.valleyX(z) - 2) < 6.5 + (-18 - z) * 0.2) return 0; // keep the lip open
    return smooth(4, 13, Math.abs(x)) * 0.75 + 0.2 + 0.3 * n2(x * 0.2 - 8, z * 0.2);
  }, (x, z) => { const s = R.range(0.95, 1.9) * (inside(x, z) ? 0.85 : 1.15); add(shrubs, x, z, s, 0.2, 0.06, s * R.range(0.85, 1.25), inside(x, z) ? 1 : 0); });
  // A second, waist-high layer between the ferns and the tree crowns. Leave the
  // centre of the trail open. The gaps switch sides around the pools of light.
  const banks=Rand(seed+185);
  for (const [side,center] of [[-1,12.7],[1,11.8],[-1,8.5],[1,6],[-1,1.8],[1,-.8],[-1,-5.7],[1,-7],[-1,-12],[1,-14]]) {
    const count=Q.name==='phone'?5:Q.name==='high'?13:9;
    for(let i=0;i<count;i++) {
      const z=center+banks.gauss()*1.75, d=banks.range(1.48,4.7);
      const x=terrain.pathX(z)+side*d;
      if(terrain.blocked(x,z,.1)) continue;
      const s=banks.range(.68,1.06)*lerp(.64,1.45,smooth(1.5,4,d));
      add(shrubs,x,z,s,.25,.045,s*banks.range(.9,1.2),.85);
    }
  }
  // Same plants in the same places: modelled within reach of the walk, painted cards behind.
  const [closeZ, reach] = Q.closeShrubs, within = (s) => s.z > closeZ && s.z < 17.4 && terrain.pathDist(s.x, s.z) < reach, modelled = shrubs.filter(within);
  for (const k of [0, 1, 2]) chunked(root, branchingShrubGeometry(Rand(seed + 20 + k), Q.shrubModel, k === 2), mats.leaf, modelled.filter((_, i) => i % 3 === k), 30, { cast: true, order: 1, name: 'shrub-close' });
  chunked(root, shrubGeometry(Rand(seed + 4), Q.name === 'high' ? 10 : 8), mats.shrub, shrubs.filter((s) => !within(s)), 18, { cast: true, order: 1, name: 'shrub' });
  yield 'shrubs';

  // ---- grass ----
  const grass = [];
  colony(Q.grass, 14, 0.75, all, (x, z) => {
    const d = terrain.pathDist(x, z); if (d < 0.55 || terrain.blocked(x, z, 0.02)) return 0;
    return clamp(0.1 + 0.75 * sunPool(x, 0, z, 1.4) + 0.75 * n2(x * 0.24 - 3, z * 0.24 + 9) + 0.45 * smooth(1.6, 0.7, d), 0, 1);
  }, (x, z) => { const s = R.range(0.6, 1.25) * lerp(0.5, 1, smooth(0.5, 1.7, terrain.pathDist(x, z))); add(grass, x, z, s, 0.7, 0, s * R.range(0.8, 1.25), 0.3); });
  chunked(root, grassGeometry(Rand(seed + 5), Q.grassBlades), mats.grass, grass, 11, { order: 1, name: 'grass' });
  yield 'grass';

  // ---- sorrel carpets and silverwort ----
  const carpet = [], wort = [];
  colony(Q.carpet, 10, 0.6, all, (x, z) => {
    const d = terrain.pathDist(x, z); if (d < 0.72 || terrain.blocked(x, z, 0)) return 0;
    return clamp(0.22 + 0.8 * n2(x * 0.28 + 21, z * 0.28) + 0.4 * smooth(2.4, 0.5, terrain.trunkDist(x, z)) + 0.2 * smooth(2.2, 0.9, d), 0, 1);
  }, (x, z) => add(carpet, x, z, R.range(0.75, 1.35), 1, 0));
  chunked(root, carpetGeometry(Rand(seed + 6), Q.name === 'high' ? 22 : 15), mats.carpet, carpet, 11, { order: 1, name: 'sorrel' });
  colony(Q.wort, 5, 0.6, [-10, 10, -18, 17], (x, z) => {
    const d = terrain.pathDist(x, z); if (d < 1.0 || terrain.blocked(x, z, 0.1)) return 0;
    return clamp((terrain.wetness(x, z) - 0.25) * 1.7 + 0.35 * smooth(3, 1.2, d), 0, 1);
  }, (x, z) => add(wort, x, z, R.range(0.6, 1.15), 0.6, 0.01, undefined, 0.6));
  chunked(root, wortGeometry(Rand(seed + 7)), mats.fern, wort, 16, { cast: true, order: 1, name: 'silverwort' });

  // ---- fallen leaves on the bare earth ----
  const fallen = [];
  colony(Q.fallen, 4, 0.8, [-8, 8, -18, 18], (x, z) => (terrain.blocked(x, z, 0) ? 0 : 0.2 + 0.8 * smooth(4, 0.3, terrain.pathDist(x, z))), (x, z) => add(fallen, x, z, R.range(0.8, 1.35), 1, 0));
  chunked(root, fallenGeometry(Rand(seed + 8)), mats.fallen, fallen, 11, { order: 1, name: 'fallen-leaves' });

  // ---- rarities ----
  const bells = [], coils = [];
  for (const [x, z, n] of MOONBELLS) for (let i = 0, g = 0; i < n * Q.rare && g < 60; g++) { const a = x + R.gauss() * 0.55, b = z + R.gauss() * 0.55; if (terrain.blocked(a, b, 0.02)) continue; const s = R.range(0.7, 1.15); add(bells, a, b, s, 0.3, 0.01, s, 0.2); i++; }
  chunked(root, moonbellGeometry(Rand(seed + 9)), mats.solid, bells, 60, { order: 1, name: 'moonbell' });
  colony(Q.coils, 3, 0.45, [-7, 7, -15, 15.5], (x, z) => { const d = terrain.pathDist(x, z); return d < 0.95 || d > 4 || terrain.blocked(x, z, 0.05) ? 0 : 0.6; }, (x, z) => add(coils, x, z, R.range(0.75, 1.2), 0.4, 0));
  chunked(root, crosierGeometry(Rand(seed + 10)), mats.solid, coils, 60, { order: 1, name: 'crosier' });
  yield 'plants';
}

// The saplings whose boughs lean over the path. One mesh; bending is driven by interaction.js.
export function buildBoughs(env) {
  const { root, terrain, mats, seed, boughs, Q } = env, g = new Geo({ aFx: 4, aBr: 4 }), full = Q.name !== 'phone', rows = full ? 3 : 2;
  const cells = ['leaf0', 'leaf0', 'leaf1', 'leaf1', 'leaf2', 'leaf3'];
  const leaf = (p, dir, L, idx, t, rnd, R) => { // one real, folded, drooping leaf
    const cell = R.pick(cells), roll = R.range(-0.5, 0.5);
    leafBlade(g, cell, p, dir, L, L * 0.52, rows, { droop: 0.3, roll, fold: 0.08, wave: 0.035, up: 0.3 }, (u) => [[u * (.4 + .6 * t), rnd, .63 + .37 * u, 0], [idx, t, u, rnd]]);
  };
  BOUGHS.forEach((B, idx) => {
    const R = Rand(seed + 500 + idx), gy = terrain.height(B.x, B.z), dl = Math.hypot(...B.dir), dx = B.dir[0] / dl, dz = B.dir[1] / dl;
    // wraps folds the bark cell back and forth along a long stem, so its grain never smears
    const limb = (pts, r0, r1, t0, t1, wraps = 1) => sweep(g, pts, (t) => lerp(r0, r1, t), 5, (t, u) => { const q = (t * wraps) % 2; return closeUV('wood', u, q > 1 ? 2 - q : q); }, (t, a) =>[[lerp(t0, t1, t) * 0.7, 0.4, 0.6 + 0.35 * Math.cos(a), 0], [idx, lerp(t0, t1, t), 0, 0.5]]);
    const pivot = boughs.pivots[idx];
    // sapling stem, continuing above the bough with a small crown of its own
    const trunkPts = []; for (let i = 0; i <= 12; i++) { const h = (i / 12) * 2.9 - 0.1; trunkPts.push(new V3(B.x - dx * 0.1 * Math.sin(h * 1.1) + (h > B.h ? dx * 0.12 * (h - B.h) : 0), gy + h, B.z + 0.07 * Math.sin(h * 1.7))); }
    const nearest = trunkPts.reduce((a, b) => (Math.abs(b.y - pivot.y) < Math.abs(a.y - pivot.y) ? b : a));
    limb(trunkPts, 0.034, 0.007, 0, 0, 4);
    for (let i = 7; i <= 12; i++) for (const s of [-1, 0.6, 2.2]) { const a = i * 2.4 + s * 1.3, d = new V3(Math.cos(a), R.range(-0.1, 0.5), Math.sin(a)).normalize(), L = R.range(0.32, 0.58), tip = trunkPts[i].clone().addScaledVector(d, L); limb([trunkPts[i],trunkPts[i].clone().lerp(tip, 0.5), tip], 0.006, 0.002, 0, 0);
      for (let k = 0; k < 8; k++) { const e = a + (k & 1 ? 0.8 : -0.8) * (k < 7 ? 1 : 0); leaf(trunkPts[i].clone().lerp(tip, 0.23 + k * 0.11), new V3(Math.cos(e), R.range(-0.25, 0.15), Math.sin(e)).normalize(), R.range(0.13, 0.23), idx, 0, R(), R); } }
    // the bough itself
    const main = boughs.rest(idx, 14); main[0].copy(nearest);
    limb(main, 0.017, 0.0035, 0, 1, 2);
    const crossX = -dz, crossZ = dx;
    for (let i = 4; i <= 14; i++) {
      const t = i / 14, p = main[i], s = i & 1 ? 1 : -1;
      if (i < 13) {
        const L = R.range(0.3, 0.56) * (1.15 - t * 0.7), d = new V3(dx * 0.72 + crossX * s, R.range(-0.14, 0.2), dz * 0.72 + crossZ * s).normalize(), n = 5, tp = []; let q = p.clone();
        for (let k = 0; k <= n; k++) { tp.push(q.clone()); d.y -= 0.05; d.normalize(); q.addScaledVector(d, L / n); }
        const te = Math.min(1, t + 0.06); limb(tp, 0.0065, 0.002, t, te);
        for (let k = 1; k <= n; k++) for (const e of k === n ? [0, 0.9, -0.9] : full ? [0.95, -0.95] : [k & 1 ? 0.95 : -0.95]) { const c = Math.cos(e), v = Math.sin(e); leaf(tp[k], new V3(d.x * c - d.z * v, d.y + R.range(-0.25, 0.12), d.x * v + d.z * c).normalize(), R.range(0.095, 0.165), idx, lerp(t,te,k/n), R(), R); }
      }
      const e = -s * R.range(0.7, 1.1), c = Math.cos(e), v = Math.sin(e); leaf(p, new V3(dx * c - dz * v, R.range(-0.3, 0.1), dx * v + dz * c).normalize(), R.range(0.11, 0.18), idx, t, R(), R);
    }
    leaf(main[14], new V3(dx, -0.3, dz).normalize(), 0.13, idx, 1, R(), R);
  });
  const m = new THREE.Mesh(g.build(), mats.makeBough(boughs.uniforms));
  m.name = 'springy-boughs'; m.receiveShadow = true; m.castShadow = false; m.renderOrder = 1; m.frustumCulled = false; m.matrixAutoUpdate = false;
  root.add(m);
}
