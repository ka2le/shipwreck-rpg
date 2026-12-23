// Plant parts modelled leaf by leaf, for whatever can end up a hand's width from the eye.
// Trailing shoots, springy boughs, near shrubs, ferns and climbers all share these pieces.
import * as THREE from 'three';
import { clamp, lerp, smooth, sweep } from './util.js';
import { cellUV, closeUV } from './textures.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0);

// Rows of [along, width], trimmed to the painted outline so few pixels are drawn and discarded.
const LEAF = { 1: [[0, 1], [1, 1]], 2: [[0, 0.72], [0.42, 1], [1, 0.4]], 3: [[0, 0.5], [0.3, 1], [0.68, 0.87], [1, 0.22]] };
export const PINNA = { 1: [[0, 1], [1, 0.36]], 2: [[0, 1], [0.5, 0.76], [1, 0.26]] };
const FOLDED = [-1, 0, 1], FLAT = [-1, 1];
const D = new V3(), S = new V3(), N = new V3(), n = new V3(), q = new V3();

// One leaf from the close atlas. fx(t) returns the extra vertex attributes from stalk (0) to tip (1).
// Triangles wind so the front face is the upper side; the shader pales the underside.
export function leafBlade(g, cell, p, dir, L, W, rows, { face = UP, droop = 0.25, roll = 0, fold = 0.1, wave = 0, up = 0.25, flat = false, trim = LEAF[rows] }, fx) {
  D.copy(dir).normalize();
  S.crossVectors(D, face); if (S.lengthSq() < 1e-5) S.set(1, 0, 0);
  S.normalize(); N.crossVectors(S, D).normalize();
  if (roll) { const c = Math.cos(roll), s = Math.sin(roll); q.copy(S); S.multiplyScalar(c).addScaledVector(N, s); N.multiplyScalar(c).addScaledVector(q, -s); }
  const sides = flat ? FLAT : FOLDED, m = sides.length, b = g.count;
  for (const [t, k] of trim) {
    q.copy(D); q.y -= 2 * droop * t; n.crossVectors(S, q).normalize();
    for (const s of sides) {
      const w = s * W * 0.5 * k, e = s ? (fold + s * wave * Math.sin(t * 5.5)) * W * k : 0, uv = closeUV(cell, 0.5 + 0.5 * s * k, t);
      const nx = n.x - S.x * s * fold * 1.6, ny = n.y - S.y * s * fold * 1.6 + up, nz = n.z - S.z * s * fold * 1.6, l = Math.hypot(nx, ny, nz) || 1;
      g.v(p.x + D.x * L * t + S.x * w + N.x * e, p.y + (D.y - droop * t) * L * t + S.y * w + N.y * e, p.z + D.z * L * t + S.z * w + N.z * e, nx / l, ny / l, nz / l, uv[0], uv[1], ...fx(t));
    }
  }
  for (let r = 0; r < trim.length - 1; r++) for (let c = 0; c < m - 1; c++) { const a = b + r * m + c; g.tri(a, a + 1, a + m); g.tri(a + 1, a + m + 1, a + m); }
}

// Woody parts that share a mesh with close leaves.
export function twig(g, pts, r0, r1, seg, fx) {
  sweep(g, pts, (t) => lerp(r0, r1, t), seg, (t, u) => closeUV('wood', u, t), fx);
}

export function along(pts, t, out = new V3()) {
  const f = clamp(t, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f));
  return out.copy(pts[i]).lerp(pts[i + 1], f - i);
}

// A side twig with leaves set alternately along it, ending in a terminal leaf.
// fx(v, u, rnd): v runs along the twig, u along each leaf.
const P = new V3(), A = new V3();
export function leafyTwig(g, R, start, dir, len, { leaves, size, rows, r = 0.003, droop = 0.35, cells, fx }) {
  const d = dir.clone().normalize(), pts = [start.clone()], h = Math.hypot(d.x, d.z) || 1, hx = d.x / h, hz = d.z / h;
  for (let i = 1; i <= 2; i++) { d.y -= droop * 0.45; d.normalize(); pts.push(pts[i - 1].clone().addScaledVector(d, len / 2)); }
  twig(g, pts, r, r * 0.45, 3, (t) => fx(t, 0, 0.35));
  for (let k = 1; k <= leaves; k++) {
    const v = k / leaves, last = k === leaves, e = last ? R.range(-0.2, 0.2) : (k & 1 ? 1 : -1) * R.range(0.6, 1.05), c = Math.cos(e), s = Math.sin(e), rnd = R();
    along(pts, lerp(0.22, 1, v), P);
    A.set(hx * c - hz * s, d.y * 0.6 + R.range(-0.3, 0.16), hx * s + hz * c);
    const L = size * R.range(0.75, 1.15) * (last ? 1.05 : lerp(0.85, 1, v));
    leafBlade(g, R.pick(cells), P, A, L, L * R.range(0.43, 0.56), rows, { droop: R.range(0.12, 0.42), roll: R.range(-0.35, 0.35), fold: R.range(0.03, 0.14), wave: 0.03 }, (u) => fx(v, u, rnd));
  }
}

// Arching strip from the origin. Fills one leaf/frond of the plant atlas with a shallow V section.
export function blade(g, cell, { yaw, L, W, p0, curl, pow = 1.25, rows, fold, rnd, lift = 0, off = 0, flexPow = 1.4, twist = 0 }) {
  const dx = Math.cos(yaw), dz = Math.sin(yaw), base = g.count, st = L / rows;
  let o = off, y = lift;
  for (let r = 0; r <= rows; r++) {
    const t = r / rows, p = p0 - curl * Math.pow(t, pow), cp = Math.cos(p), sp = Math.sin(p), tw = twist * t;
    const sx = -dz * Math.cos(tw), sz = dx * Math.cos(tw), sy = Math.sin(tw);
    const nx = -sp * dx, ny = cp, nz = -sp * dz; // upper face
    for (const s of [-1, 0, 1]) {
      const w = s * W * 0.5, f = s === 0 ? 0 : fold * W;
      const uv = cellUV(cell, (s + 1) / 2, t);
      let ax = nx + sx * s * 0.42, ay = ny * 0.9 + 0.35, az = nz + sz * s * 0.42; const l = Math.hypot(ax, ay, az); ax /= l; ay /= l; az /= l;
      g.v(dx * o + sx * w + nx * f, y + sy * w + ny * f, dz * o + sz * w + nz * f, ax, ay, az, uv[0], uv[1], [Math.pow(t, flexPow), rnd, 0.28 + 0.72 * smooth(0, 0.55, t), 0]);
    }
    o += cp * st; y += sp * st;
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < 2; c++) { const a = base + r * 3 + c; g.tri(a, a + 1, a + 3); g.tri(a + 1, a + 4, a + 3); }
}
