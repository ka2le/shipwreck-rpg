import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrapPi = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function Rand(seed) {
  const f = mulberry(seed);
  f.range = (a, b) => a + (b - a) * f();
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  f.gauss = () => (f() + f() + f() + f() - 2) * 0.9;
  return f;
}

// Gradient noise, plus a lattice-periodic variant for seamless tiles.
export function Noise(seed) {
  const r = mulberry(seed ^ 0x9e3779b9);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  const P = new Uint8Array(512);
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const GX = new Float32Array(256), GY = new Float32Array(256), V = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const a = r() * TAU; GX[i] = Math.cos(a); GY[i] = Math.sin(a); V[i] = r() * 2 - 1; }

  const cell = (aa, ba, ab, bb, u, v) => {
    const a = GX[aa] * u + GY[aa] * v, b = GX[ba] * (u - 1) + GY[ba] * v;
    const c = GX[ab] * u + GY[ab] * (v - 1), d = GX[bb] * (u - 1) + GY[bb] * (v - 1);
    const su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
    const e = a + (b - a) * su, f = c + (d - c) * su;
    return (e + (f - e) * sv) * 1.42;
  };
  const n2 = (x, y) => {
    const fx = Math.floor(x), fy = Math.floor(y), X = fx & 255, Y = fy & 255;
    const A = P[X] + Y, B = P[X + 1] + Y;
    return cell(P[A], P[B], P[A + 1], P[B + 1], x - fx, y - fy);
  };
  const tile = (x, y, px, py) => {
    const fx = Math.floor(x), fy = Math.floor(y);
    const X = ((fx % px) + px) % px, Y = ((fy % py) + py) % py;
    const X1 = X + 1 === px ? 0 : X + 1, Y1 = Y + 1 === py ? 0 : Y + 1;
    return cell(P[P[X] + Y], P[P[X1] + Y], P[P[X] + Y1], P[P[X1] + Y1], x - fx, y - fy);
  };
  const n3 = (x, y, z) => {
    const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
    let u = x - fx, v = y - fy, w = z - fz;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const h = (i, j, k) => V[P[P[P[(fx + i) & 255] + ((fy + j) & 255)] + ((fz + k) & 255)]];
    const a = lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v);
    const b = lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v);
    return lerp(a, b, w);
  };
  const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * n2(x * f + i * 17.3, y * f - i * 9.1); a *= 0.5; f *= 2.03; } return s; };
  const ridge = (x, y, o = 4) => {
    let s = 0, a = 0.5, f = 1, w = 1;
    for (let i = 0; i < o; i++) { let n = 1 - Math.abs(n2(x * f + i * 11.7, y * f + i * 5.3)); n *= n; s += a * n * w; w = clamp(n * 1.6, 0, 1); a *= 0.5; f *= 2.07; }
    return s;
  };
  const tfbm = (u, v, p0, o = 4) => { let s = 0, a = 0.5, q = p0; for (let i = 0; i < o; i++) { s += a * tile(u * q + i * 3.7, v * q + i * 1.9, q, q); a *= 0.5; q *= 2; } return s; };
  return { n2, n3, tile, fbm, ridge, tfbm };
}

// Smooth 1-D curve through [key, value] pairs, held flat past the ends.
export function curve(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0]), n = p.length;
  const m = p.map((_, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  return (k) => {
    if (k <= p[0][0]) return p[0][1];
    if (k >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (k > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], t = (k - p[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

// Growable indexed geometry with arbitrary extra attributes, e.g. new Geo({ aFx: 4 }).
export class Geo {
  constructor(extra = {}) {
    this.p = []; this.n = []; this.u = []; this.i = []; this.count = 0;
    this.x = Object.keys(extra).map((name) => ({ name, size: extra[name], a: [] }));
  }
  v(px, py, pz, nx, ny, nz, u, v, ...ex) {
    this.p.push(px, py, pz); this.n.push(nx, ny, nz); this.u.push(u, v);
    for (let k = 0; k < this.x.length; k++) { const e = this.x[k]; for (let s = 0; s < e.size; s++) e.a.push(ex[k][s]); }
    return this.count++;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  // P is rows*cols*3. closed wraps the columns and duplicates the seam. Outward = d/dcol x d/drow.
  surface(rows, cols, P, closed, uv, ex) {
    const W = closed ? cols + 1 : cols, base = this.count;
    for (let i = 0; i < rows; i++) {
      const iu = Math.min(rows - 1, i + 1), id = Math.max(0, i - 1);
      for (let jj = 0; jj < W; jj++) {
        const j = closed ? jj % cols : jj;
        const jl = closed ? (j + cols - 1) % cols : Math.max(0, j - 1), jr = closed ? (j + 1) % cols : Math.min(cols - 1, j + 1);
        const a = (i * cols + jl) * 3, b = (i * cols + jr) * 3, c = (id * cols + j) * 3, d = (iu * cols + j) * 3, o = (i * cols + j) * 3;
        const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
        const vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz);
        if (l > 1e-12) { nx /= l; ny /= l; nz /= l; } else { nx = 0; ny = 1; nz = 0; }
        const t = uv(i, jj);
        this.v(P[o], P[o + 1], P[o + 2], nx, ny, nz, t[0], t[1], ...ex(i, jj));
      }
    }
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < W - 1; j++) {
      const a = base + i * W + j, b = a + 1, c = a + W, d = c + 1;
      this.i.push(a, b, c, b, d, c);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    for (const e of this.x) g.setAttribute(e.name, new THREE.Float32BufferAttribute(e.a, e.size));
    g.setIndex(new THREE.BufferAttribute(this.count > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    g.computeBoundingSphere();
    return g;
  }
}

// Sweep a ring along points. rad(t, angle) -> metres; uv(t, around01, arcLength); ex(t, angle).
// For sideways-running tubes angle 0 is the upper side, which callers use for moss and occlusion.
export function sweep(geo, pts, rad, seg, uv, ex) {
  const n = pts.length, P = new Float32Array(n * seg * 3), len = new Float32Array(n);
  const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    T.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize();
    if (i === 0) { if (Math.abs(T.y) > 0.9) N.set(1, 0, 0); else N.set(0, 1, 0); }
    N.addScaledVector(T, -N.dot(T)).normalize();
    B.crossVectors(T, N);
    if (i) len[i] = len[i - 1] + pts[i].distanceTo(pts[i - 1]);
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * TAU, r = rad(i / (n - 1), a), c = Math.cos(a) * r, s = Math.sin(a) * r, o = (i * seg + j) * 3;
      P[o] = pts[i].x + N.x * c + B.x * s; P[o + 1] = pts[i].y + N.y * c + B.y * s; P[o + 2] = pts[i].z + N.z * c + B.z * s;
    }
  }
  geo.surface(n, seg, P, true, (i, j) => uv(i / (n - 1), j / seg, len[i]), (i, j) => ex(i / (n - 1), (j / seg) * TAU));
}

const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3();
export function place(x, y, z, yaw, s, normal = null, align = 0, sy = s, sz = s) {
  _q.setFromAxisAngle(UP, yaw);
  if (normal && align > 0) { _n.copy(normal).lerp(UP, 1 - align).normalize(); _q2.setFromUnitVectors(UP, _n); _q.premultiply(_q2); }
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(s, sy, sz));
}

// One InstancedMesh per ground cell so off-screen vegetation is culled.
export function chunked(parent, geo, mat, items, cell, { cast = false, receive = true, order = 0, name = '' } = {}) {
  const map = new Map();
  for (const it of items) {
    const k = Math.floor(it.x / cell) + ':' + Math.floor(it.z / cell);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(it);
  }
  for (const list of map.values()) {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    for (let i = 0; i < list.length; i++) m.setMatrixAt(i, list[i].m);
    m.name = name; m.castShadow = cast; m.receiveShadow = receive; m.renderOrder = order; m.matrixAutoUpdate = false;
    m.computeBoundingSphere(); m.boundingSphere.radius += 0.7;
    parent.add(m);
  }
}
