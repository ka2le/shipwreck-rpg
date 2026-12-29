// Foliage that knows you were there.
// FlexField: a spring-damper grid over the grove. Plants sample it in the vertex shader, so they
// part, stay parted while you stand in them, then overshoot and settle after you leave.
// Boughs: springy branches solved against the body along their length, released when they slip off.
import * as THREE from 'three';
import { clamp, smooth } from './util.js';
import { BOUGHS } from './layout.js';

const V3 = THREE.Vector3, half = THREE.DataUtils.toHalfFloat;

export class FlexField {
  constructor() {
    this.x0 = -16; this.z0 = -22; this.c = 0.4; this.w = 80; this.h = 106;
    const n = this.w * this.h;
    this.dx = new Float32Array(n); this.dz = new Float32Array(n); this.vx = new Float32Array(n); this.vz = new Float32Array(n);
    this.cover = new Float32Array(n);
    this.data = new Uint16Array(n * 4);
    const t = new THREE.DataTexture(this.data, this.w, this.h, THREE.RGBAFormat, THREE.HalfFloatType);
    t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.needsUpdate = true;
    this.texture = t;
    this.rect = new THREE.Vector4(this.x0, this.z0, 1 / (this.w * this.c), 1 / (this.h * this.c));
    this.awake = false; this.rustle = 0; this.px = null; this.pz = null;
  }

  addCover(x, z, r, amount) {
    const c = this.c, i0 = Math.floor((x - r - this.x0) / c), i1 = Math.floor((x + r - this.x0) / c), j0 = Math.floor((z - r - this.z0) / c), j1 = Math.floor((z + r - this.z0) / c);
    for (let j = Math.max(0, j0); j <= Math.min(this.h - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(this.w - 1, i1); i++) { const k = j * this.w + i; this.cover[k] = Math.min(1, Math.max(this.cover[k], amount)); }
  }

  coverAt(x, z) {
    const i = Math.floor((x - this.x0) / this.c), j = Math.floor((z - this.z0) / this.c);
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? 0 : this.cover[j * this.w + i];
  }

  // Only visit the footprint of each body. Gather all pushes before advancing any
  // spring, so two creatures crossing don't double its speed. The outer texels
  // stay clear because plants beyond the field sample its clamped edge.
  press({ x, z, vx = 0, vz = 0, radius, grounded }, dt) {
    if (!grounded || !(radius > 0)) return;
    const { w, h, c, loads } = this, ci = (x - this.x0) / c - .5, cj = (z - this.z0) / c - .5;
    const size = Math.min(1, radius / .3), reach = Math.min(2.2, radius + .62 * size);
    const speed = Math.hypot(vx, vz), drag = .075 * Math.min(1, 4 / Math.max(speed, .01));
    // Include the last stride of a fast runner even at a low frame rate.
    const stride = Math.min(dt, .1), sx = vx * stride, sz = vz * stride, d2 = sx * sx + sz * sz;
    const ri = (reach + Math.abs(sx)) / c, rj = (reach + Math.abs(sz)) / c;
    for (let j = Math.max(1, Math.ceil(cj - rj)); j <= Math.min(h - 2, cj + rj); j++) {
      for (let i = Math.max(1, Math.ceil(ci - ri)); i <= Math.min(w - 2, ci + ri); i++) {
        let ox = (i - ci) * c, oz = (j - cj) * c;
        const along = d2 > 0 ? clamp(-(ox * sx + oz * sz) / d2, 0, 1) : 0;
        ox += along * sx; oz += along * sz;
        const d = Math.sqrt(ox * ox + oz * oz);
        if (d >= reach) continue;
        const weight = size * (1 - smooth(radius * .4, reach, d)), k = (j * w + i) * 3;
        const out = .6 / Math.max(d, .12);
        loads[k] += (ox * out + vx * drag) * weight;
        loads[k + 1] += (oz * out + vz * drag) * weight;
        loads[k + 2] += weight;
      }
    }
  }

  update(dt, px, pz, contacts) {
    if (contacts) {
      this.loads ??= new Float32Array(this.w * this.h * 3);
      if (this.epoch !== contacts.epoch) {
        this.epoch = contacts.epoch;
        this.dx.fill(0); this.dz.fill(0); this.vx.fill(0); this.vz.fill(0); this.data.fill(0);
        this.px = this.pz = null; this.rustle = 0; this.texture.needsUpdate = true;
      }
      if (!(dt > 0)) return false;
      this.loads.fill(0);
      if (contacts.walker) this.press(contacts.walker, dt);
      for (const animal of contacts.animals) this.press(animal, dt);
    }
    if (this.px === null) { this.px = px; this.pz = pz; }
    let mx = dt > 0 ? (px - this.px) / dt : 0, mz = dt > 0 ? (pz - this.pz) / dt : 0; this.px = px; this.pz = pz;
    let speed = Math.hypot(mx, mz); if (speed > 12) { mx = mz = speed = 0; } // teleport
    const R = 0.92, { w, h, c, dx, dz, vx, vz, data } = this, step = Math.min(dt, 1 / 30);
    const ci = (px - this.x0) / c - 0.5, cj = (pz - this.z0) / c - 0.5, ir = R / c;
    const loads = contacts && this.loads, flatten = 1 - Math.exp(-dt * 23), recover = Math.exp(-dt * .52);
    const shifted = loads && (this.lastX !== this.x0 || this.lastZ !== this.z0);
    this.lastX = this.x0; this.lastZ = this.z0;
    let live = false;
    for (let j = 0, k = 0; j < h; j++) {
      const near = Math.abs(j - cj) <= ir;
      for (let i = 0; i < w; i++, k++) {
        let tx = 0, tz = 0, push = 0;
        if (loads) {
          if (shifted && (!i || !j || i === w - 1 || j === h - 1)) {
            dx[k] = dz[k] = vx[k] = vz[k] = 0;
            data.fill(0, k * 4, k * 4 + 4);
            continue;
          }
          const weight = loads[k * 3 + 2];
          if (weight) {
            const total = Math.max(1, weight);
            tx = loads[k * 3] / total; tz = loads[k * 3 + 1] / total; push = Math.min(1, weight);
          }
          // Alpha is the longer-lived fold of the grass. It travels with the
          // texture when the meadow recentres, independently of the quick spring.
          const a = k * 4 + 3;
          if (push || data[a]) {
            const last = THREE.DataUtils.fromHalfFloat(data[a]);
            const fold = last < push ? last + (push - last) * flatten : Math.max(push, last * recover);
            data[a] = fold < .005 ? 0 : half(fold); live = true;
          }
        } else if (near && Math.abs(i - ci) <= ir) {
          const ox = (i - ci) * c, oz = (j - cj) * c, d = Math.hypot(ox, oz);
          if (d < R) {
            push = 1 - smooth(0.12, R, d); const inv = 1 / Math.max(d, 0.12), sway = Math.min(speed, 4) / Math.max(speed, 0.01);
            tx = (ox * inv * 0.6 + mx * sway * 0.075) * push; tz = (oz * inv * 0.6 + mz * sway * 0.075) * push;
          }
        }
        if (push === 0 && Math.abs(dx[k]) + Math.abs(dz[k]) + (Math.abs(vx[k]) + Math.abs(vz[k])) * 0.1 < 0.0012) {
          if (dx[k] !== 0 || dz[k] !== 0 || (loads && data[k * 4 + 2])) {
            dx[k] = dz[k] = vx[k] = vz[k] = 0;
            const o = k * 4; data[o] = data[o + 1] = data[o + 2] = 0; live = true;
          }
          continue;
        }
        const K = push > 0 ? 150 : 44, D = push > 0 ? 17 : 3.7; // firm while touched, loose on release
        vx[k] += ((tx - dx[k]) * K - vx[k] * D) * step; vz[k] += ((tz - dz[k]) * K - vz[k] * D) * step;
        dx[k] = clamp(dx[k] + vx[k] * step, -0.9, 0.9); dz[k] = clamp(dz[k] + vz[k] * step, -0.9, 0.9);
        const o = k * 4; data[o] = half(dx[k]); data[o + 1] = half(dz[k]); data[o + 2] = half(push * 0.5); live = true;
      }
    }
    if (live) this.texture.needsUpdate = true;
    const want = contacts && !contacts.walker?.grounded ? 0 : clamp(speed / 2.6, 0, 1) * this.coverAt(px, pz);
    this.rustle += (want - this.rustle) * Math.min(1, dt * (want > this.rustle ? 14 : 5));
    return live;
  }
}

export class Boughs {
  constructor(terrain) {
    this.pivots = BOUGHS.map((b) => new V3(b.x, terrain.height(b.x, b.z) + b.h, b.z));
    this.vec = BOUGHS.map(() => new THREE.Vector4());
    this.uniforms = { uBough: { value: this.vec }, uBoughP: { value: this.pivots } };
    this.state = BOUGHS.map((b, i) => ({ yaw: 0, vel: 0, dip: 0, dv: 0, lag: 0, shake: 0, hit: 0, len: b.len, phase: i * 2.3, pts: this.rest(i, 10).slice(2).map((p, k) => ({ x: p.x - b.x, z: p.z - b.z, g: 0.45 + 0.55 * ((k + 2) / 10) })) }));
    this.contact = 0;
  }

  // Resting centreline, n + 1 points from pivot to tip.
  rest(i, n) {
    const b = BOUGHS[i], l = Math.hypot(b.dir[0], b.dir[1]), dx = b.dir[0] / l, dz = b.dir[1] / l, p = this.pivots[i], out = [];
    for (let k = 0; k <= n; k++) { const t = k / n, s = 0.05 * Math.sin(t * 6.5 + i); out.push(new V3(p.x + dx * b.len * t - dz * s, p.y + 0.13 * Math.sin(Math.PI * t * 0.85) - b.droop * t * t, p.z + dz * b.len * t + dx * s)); }
    return out;
  }

  update(time, dt, px, pz) {
    const h = clamp(dt, 1 / 240, 1 / 30), BODY = 0.34; let loud = 0;
    for (let i = 0; i < this.state.length; i++) {
      const s = this.state[i], P = this.pivots[i], idle = 0.03 * Math.sin(time * 0.83 + s.phase) + 0.012 * Math.sin(time * 2.3 + s.phase * 2);
      s.vel += ((idle - s.yaw) * 40 - s.vel * 2.5) * h;
      const from = s.yaw; let yaw = s.yaw + s.vel * h, hit = 0;
      const qx = px - P.x, qz = pz - P.z;
      if (qx * qx + qz * qz < (s.len + 0.5) * (s.len + 0.5)) {
        for (let it = 0; it < 4; it++) {
          let best = 0;
          for (const p of s.pts) {
            const a = yaw * p.g, c = Math.cos(a), n = Math.sin(a), x = c * p.x + n * p.z, z = c * p.z - n * p.x;
            const ex = x - qx, ez = z - qz, d = Math.hypot(ex, ez); if (d >= BODY || d < 1e-4) continue;
            // Moving the joint slides this point along (z, -x) * g; find the turn that clears the body.
            const nt = ((ex / d) * z - (ez / d) * x) * p.g, tt = (x * x + z * z) * p.g * p.g, turn = ((BODY - d) * nt) / (nt * nt + 0.06 * tt + 1e-4);
            if (Math.abs(turn) > Math.abs(best)) best = turn; hit = Math.max(hit, (BODY - d) / BODY);
          }
          if (best === 0) break;
          yaw = clamp(yaw + clamp(best, -0.2, 0.2), -1.3, 1.3);
        }
        if (hit > 0) s.vel = clamp((yaw - from) / h, -6, 6) * 0.85;
      }
      s.yaw = yaw; s.hit += (hit - s.hit) * Math.min(1, h * 18);
      s.dv += ((-0.16 * Math.min(1, s.hit * 2) - s.dip) * 70 - s.dv * 5) * h; s.dip += s.dv * h; // body weight draws it down
      s.lag += (clamp(s.vel, -5, 5) - s.lag) * Math.min(1, h * 9);
      s.shake = Math.max(s.shake * Math.exp(-h * 1.9), Math.min(1, Math.abs(s.vel) * 0.24));
      this.vec[i].set(s.yaw, s.dip, -s.lag, s.shake);
      loud = Math.max(loud, clamp(Math.abs(s.vel) * 0.28, 0, 1) * (hit > 0 ? 1 : 0.55));
    }
    this.contact += (loud - this.contact) * Math.min(1, h * (loud > this.contact ? 20 : 6));
  }
}
