// The layer you notice once you stand still: ivy and lichen on the trunks, moss with a real edge,
// small ferns rooted along limbs, leafy sprays under the low forks, brown caps and fallen sticks.
// Everything here sits on surfaces the trees already recorded, and none of it collides.
import * as THREE from 'three';
import { TAU, clamp, lerp, Rand, Geo, sweep, place, chunked } from './util.js';
import { IVY, MUSHROOMS, HEROES, coversGap } from './layout.js';
import { along, blade, leafBlade, leafyTwig, twig } from './foliage.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0);

// ---- ivy, lichen and the leaves on the lianas: one mesh ----
function climbers({ root, seed, Q, mats, heroes, lianas }) {
  const g = new Geo({ aFx: 4 }), R = Rand(seed * 101 + 19), across = new V3(), dir = new V3(), p = new V3();
  for (const [id, angles] of IVY) {
    const { T, S } = heroes[id];
    for (const start of angles) {
      const pts = [], spots = [], top = R.range(3, 5.6); let a = start, h = R.range(0, 0.25), drift = 0;
      while (h < top) {
        pts.push(S.point(a, h, 0.006)); spots.push([a, h]);
        drift = clamp(drift * 0.75 + R.range(-0.07, 0.07), -0.12, 0.12); a += drift / T.R; h += R.range(0.11, 0.19);
      }
      twig(g, pts, 0.011, 0.0035, 3, () => [[0, 0.2, 0.75, 0]]);
      spots.forEach(([sa, sh], i) => {
        const t = i / spots.length, spread = lerp(0.18, 0.07, t) / Math.max(T.R, S.radius(sa, sh));
        for (let k = 0; k < Q.ivy; k++) {
          const la = sa + R.gauss() * spread, lh = Math.max(0.05, sh + R.range(-0.08, 0.08)), n = S.normal(la, lh), at = S.point(la, lh, R.range(0.012, 0.05));
          across.crossVectors(UP, n).normalize();
          dir.copy(n).multiplyScalar(R.range(0.15, 0.55)).addScaledVector(UP, -0.85).addScaledVector(across, R.range(-0.9, 0.9));
          const L = R.range(0.075, 0.13) * lerp(1, 0.6, t), tone = R();
          leafBlade(g, R() < 0.6 ? 'ivyA' : 'ivyB', at, dir, L, L * R.range(0.95, 1.12), 1, { face: n, droop: 0, fold: R.range(-0.1, 0.12), up: 0.2 }, (u) => [[0.3 * u, tone, 0.5 + 0.5 * u, 0]]);
        }
      });
    }
    for (let i = 0; i < Q.lichen; i++) { // rosettes lie flat against the bark
      const la = angles[0] + R.range(-1.1, 1.1), lh = R.range(0.7, 4.6), n = S.normal(la, lh), at = S.point(la, lh, 0.012), L = R.range(0.07, 0.2), e = R() * TAU, tone = R();
      across.crossVectors(UP, n).normalize(); dir.crossVectors(n, across).multiplyScalar(Math.sin(e)).addScaledVector(across, Math.cos(e));
      leafBlade(g, 'lichen', at.addScaledVector(dir, -L / 2), dir, L, L, 1, { face: n, droop: 0, fold: 0, up: 0.1 }, () => [[0, tone, 1, 0]]);
    }
  }
  for (const pts of lianas) for (let i = 1; i < pts.length - 1; i++) for (let k = 0; k < Math.min(2, Q.ivy); k++) {
    along(pts, (i + R()) / (pts.length - 1), p);
    const a = R() * TAU, L = R.range(0.075, 0.13), tone = R(); dir.set(Math.cos(a), R.range(-0.9, 0.1), Math.sin(a));
    leafBlade(g, R() < 0.7 ? 'leaf2' : 'leaf1', p, dir, L, L * 0.44, 2, { droop: 0.35, roll: R.range(-0.4, 0.4), fold: 0.1 }, (u) => [[0.4 * u, tone, 0.65 + 0.35 * u, 0]]);
  }
  const m = new THREE.Mesh(g.build(), mats.ivy);
  m.name = 'climbers'; m.receiveShadow = true; m.renderOrder = 1; m.matrixAutoUpdate = false; root.add(m);
}

// ---- moss: a low dome bristling with shoots, so crests and stones lose their hard outline ----
function mossGeometry(R, shoots) {
  const g = new Geo({ aFx: 4, aCol: 3 }), cols = 8, prof = [[0.001, 0.019], [0.046, 0.009], [0.078, -0.021]], P = new Float32Array(prof.length * cols * 3);
  prof.forEach(([q, y], i) => { for (let j = 0; j < cols; j++) { const a = (j / cols) * TAU, w = 1 + 0.18 * Math.sin(j * 2.6), o = (i * cols + j) * 3; P[o] = Math.cos(a) * q * w; P[o + 1] = y; P[o + 2] = Math.sin(a) * q * w; } });
  g.surface(prof.length, cols, P, true, () => [0, 0], (i) => [[0, 0.4, i > 1 ? 0.35 : 0.75, 0], [[0.093, 0.131, 0.025], [0.068, 0.103, 0.023], [0.035, 0.06, 0.012]][i]]);
  const spike = (a, q, h, w, lean, base, tip, lit) => {
    const cx = Math.cos(a), cz = Math.sin(a), x = cx * q, z = cz * q, y = 0.02 - q * 0.32, b = R.range(-0.7, 0.7), wx = -Math.sin(a + b) * w, wz = Math.cos(a + b) * w, i = g.count, rnd = R();
    g.v(x - wx, y, z - wz, cx * 0.5, 0.85, cz * 0.5, 0, 0, [0, rnd, 0.45, 0], base); g.v(x + wx, y, z + wz, cx * 0.5, 0.85, cz * 0.5, 0, 0, [0, rnd, 0.45, 0], base);
    g.v(x + cx * Math.sin(lean) * h, y + Math.cos(lean) * h, z + cz * Math.sin(lean) * h, cx * 0.35, 0.93, cz * 0.35, 0, 0, [0.6, rnd, lit, 0], tip); g.tri(i, i + 1, i + 2);
  };
  for (let i = 0; i < shoots; i++) { const q = Math.sqrt(R()) * 0.085; spike(R() * TAU, q, R.range(0.012, 0.027), R.range(0.002, 0.0045), 0.2 + q * 7.5, [0.026, 0.042, 0.01], [R.range(0.11, 0.17), R.range(0.17, 0.22), 0.036], 1); }
  for (let i = 0; i < 2; i++) spike(R() * TAU, R() * 0.05, R.range(0.033, 0.051), 0.0016, R.range(0, 0.35), [0.12, 0.05, 0.025], [0.24, 0.12, 0.05], 1); // fruiting stalks
  return g.build();
}

function cushions({ root, seed, Q, mats, terrain, heroes, perches, mossy }) {
  const R = Rand(seed * 103 + 7), items = [], side = new V3(), top = new V3(), n = new V3(), p = new V3();
  const put = (at, normal, s) => items.push({ m: place(at.x, at.y, at.z, R() * TAU, s, normal, 1, s * R.range(0.62, 0.92)), x: at.x, z: at.z });
  for (const { id, butt } of HEROES) { // along the crests of the fins
    if (!['elder', 'gatekeeper', 'right-frame'].includes(id)) continue;
    const { S } = heroes[id];
    for (const b of butt) for (let k = 0; k < Q.crestMoss; k++) {
      const h = 0.05 + b.h * 0.78 * Math.pow(R(), 1.2), a = b.a - 0.1 * Math.sin(h * 2.1 + b.a * 7) + R.gauss() * 0.05;
      put(S.point(a, h, -0.008), S.normal(a, h), R.range(0.9, 1.9) * lerp(1.1, 0.7, h / b.h));
    }
  }
  const low = perches.filter((s) => s.p.z > Q.mossZ && s.p.y - terrain.height(s.p.x, s.p.z) < 4.7);
  for (let i = 0; i < Q.perchMoss && low.length; i++) { // over limbs, arching roots and the log
    const s = R.pick(low), off = clamp(R.gauss() * 0.55, -0.85, 0.85);
    side.crossVectors(UP, s.d); if (side.lengthSq() < 0.05) continue;
    side.normalize(); top.crossVectors(s.d, side).normalize(); n.copy(top).multiplyScalar(Math.sqrt(1 - off * off)).addScaledVector(side, off);
    p.copy(s.p).addScaledVector(s.d, R.range(-0.5, 0.5) * s.step).addScaledVector(n, s.r * 0.95);
    put(p, n, clamp(s.r * 9, 0.55, 1.6) * R.range(0.8, 1.2));
  }
  for (const s of mossy) put(s.p, s.n, s.s * R.range(0.8, 1.3));
  chunked(root, mossGeometry(Rand(seed + 31), Q.mossShoots), mats.moss, items, 18, { order: 1, name: 'moss-cushions' });
}

// ---- small ferns that root in the moss on limbs, arches and the log ----
function epiphytes({ root, seed, Q, mats, perches }) {
  const R = Rand(seed * 105 + 11), g = new Geo({ aFx: 4 }), shape = Rand(seed + 33), items = [], fronds = Q.name === 'high' ? 9 : 6;
  for (let i = 0; i < fronds; i++) { const L = shape.range(0.26, 0.46); blade(g, i % 3 ? 'frondB' : 'frondA', { yaw: (i / fronds) * TAU + shape.range(-0.4, 0.4), L, W: L * 0.36, p0: shape.range(0.35, 1.15), curl: shape.range(1.3, 2.3), rows: Q.name === 'high' ? 5 : 3, fold: -0.08, rnd: shape(), off: 0.015, twist: shape.range(-0.4, 0.4) }); }
  const spots = perches.filter((s) => s.fern && s.r > 0.035 && s.p.z > 0.5 && !coversGap(s.p.x, s.p.y, s.p.z, 0.35));
  for (let i = 0; i < Q.epiphytes && spots.length; i++) {
    const s = R.pick(spots), off = R.range(-0.5, 0.5) * s.step, k = R.range(0.6, 1.15), x = s.p.x + s.d.x * off, z = s.p.z + s.d.z * off;
    items.push({ m: place(x, s.p.y + s.d.y * off + s.r * 0.85, z, R() * TAU, k, null, 0, k * R.range(0.85, 1.1)), x, z });
  }
  chunked(root, g.build(), mats.epiphyte, items, 40, { order: 1, name: 'limb-ferns' });
}

// ---- weeping sprays: modelled leaves in front of the painted canopy at the low forks ----
function sprayGeometry(R, { nodes, leaves, rows, size }) {
  const g = new Geo({ aFx: 4 }), pts = [], at = new V3(), dir = new V3(), ph = R() * TAU;
  for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push(new V3(t * 0.74, 0.05 * t - 0.36 * t * t, 0.05 * Math.sin(t * 5 + ph) * t)); }
  const flex = (h) => h * 0.6;
  twig(g, pts, 0.0085, 0.0022, 3, (t) => [[flex(t), 0.3, 0.5 + 0.4 * t, 0]]);
  for (let j = 1; j <= nodes; j++) {
    const h = lerp(0.16, 1, j / nodes), last = j === nodes, s = j & 1 ? 1 : -1, fx = (v, u, tone) => [[clamp(flex(h) + 0.15 * v + 0.2 * u, 0, 1), tone, clamp(0.5 + 0.2 * h + 0.2 * v + 0.15 * u, 0, 1), 0]];
    along(pts, h, at); dir.set(last ? 1 : 0.55, -0.15 - 0.35 * h, last ? 0 : s * R.range(0.7, 1));
    leafyTwig(g, R, at, dir, (last ? 0.2 : lerp(0.36, 0.2, h)) * R.range(0.85, 1.15), { leaves, size, rows, r: 0.0034, droop: 0.55, cells: ['leaf0', 'leaf0', 'leaf1', 'leaf1', 'leaf2'], fx });
    dir.set(0.3, -0.3, -s); const L = size * R.range(0.85, 1.15), tone = R();
    leafBlade(g, 'leaf1', at, dir, L, L * 0.5, rows, { droop: 0.35, roll: R.range(-0.3, 0.3), fold: 0.09 }, (u) => fx(0, u, tone));
  }
  return g.build();
}

function weepingSprays({ root, seed, Q, mats, terrain, forks }) {
  const R = Rand(seed * 107 + 3), items = [[], []], tilt = new V3();
  forks.forEach((pts, i) => {
    if (pts[0].z < Q.sprayZ) return;
    for (const j of Q.sprays) {
      const p = pts[j], a = pts[j - 1], b = pts[Math.min(j + 1, pts.length - 1)], yaw = Math.atan2(a.z - b.z, b.x - a.x) + R.range(-0.7, 0.7), s = R.range(0.78, 1.2);
      tilt.set(R.gauss() * 0.3, 1, R.gauss() * 0.3).normalize();
      // clear of the framed peaks, and of anyone walking underneath
      if (coversGap(p.x, p.y - 0.3, p.z, 0.4 * s) || p.y - 0.55 * s - terrain.height(p.x, p.z) < 2.2) continue;
      items[(i + j) & 1].push({ m: place(p.x, p.y, p.z, yaw, s, tilt, 1), x: p.x, z: p.z });
    }
  });
  items.forEach((list, k) => chunked(root, sprayGeometry(Rand(seed + 35 + k), Q.sprayModel), mats.spray, list, 40, { order: 1, name: 'weeping-sprays' }));
}

// ---- the forest floor at your feet ----
function mushroomGeometry(R, caps, cols) {
  const g = new Geo({ aFx: 4, aCol: 3 }), prof = [[0.1, 1], [0.55, 0.9], [0.86, 0.6], [1, 0.22], [0.9, 0.12], [0.2, 0.32]];
  const tint = [[0.24, 0.115, 0.045], [0.27, 0.135, 0.055], [0.34, 0.185, 0.08], [0.46, 0.3, 0.15], [0.42, 0.33, 0.21], [0.2, 0.15, 0.1]];
  for (let c = 0; c < caps; c++) {
    const r = R.range(0.016, 0.04), h = R.range(0.035, 0.085), x = R.gauss() * 0.065, z = R.gauss() * 0.065, lx = x * 0.35, lz = z * 0.35, rnd = R(), P = new Float32Array(prof.length * cols * 3);
    sweep(g, [new V3(x, -0.015, z), new V3(x + lx * 0.3, h * 0.55, z + lz * 0.3), new V3(x + lx, h + r * 0.2, z + lz)], (t) => r * lerp(0.26, 0.17, t), 4, () => [0, 0], (t) => [[0, rnd, 0.45 + 0.35 * t, 0], [0.44, 0.36, 0.25]]);
    prof.forEach(([q, y], i) => { for (let j = 0; j < cols; j++) { const a = (j / cols) * TAU, o = (i * cols + j) * 3; P[o] = x + lx + Math.cos(a) * q * r; P[o + 1] = h + y * r * 0.75; P[o + 2] = z + lz + Math.sin(a) * q * r; } });
    g.surface(prof.length, cols, P, true, () => [0, 0], (i) => [[0, rnd, i > 3 ? 0.5 : 1, 0], tint[i]]);
  }
  return g.build();
}

function stickGeometry(R) {
  const g = new Geo({ aFx: 4, aCol: 3 });
  const piece = (a, b, r0, r1, n) => {
    const pts = []; for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t), w = Math.sin(Math.PI * t); p.x += R.range(-0.012, 0.012) * w; p.z += R.range(-0.022, 0.022) * w; p.y += 0.01 * w; pts.push(p); }
    sweep(g, pts, (t) => lerp(r0, r1, t) * (1 + 0.16 * Math.sin(t * 19)), 4, () => [0, 0], (t, q) => [[0, 0.5, 0.55 + 0.45 * Math.cos(q), 0], [0.135, 0.105, 0.075]]);
    return pts;
  };
  const main = piece(new V3(-0.32, 0.01, 0), new V3(0.34, 0.018, R.range(-0.08, 0.08)), 0.011, 0.0045, 5);
  for (const [i, s] of [[2, 1], [3, -1], [4, 1]]) piece(main[i], main[i].clone().add(new V3(R.range(0.08, 0.16), R.range(0, 0.035), s * R.range(0.07, 0.15))), 0.0052, 0.0022, 2);
  return g.build();
}

function floor({ root, seed, Q, mats, terrain }) {
  const R = Rand(seed * 109 + 5), caps = [], sticks = [];
  for (const [cx, cz] of MUSHROOMS) for (let i = 0; i < Q.mushrooms; i++) {
    const x = cx + R.gauss() * 0.28, z = cz + R.gauss() * 0.28, s = R.range(0.8, 1.35); if (terrain.blocked(x, z, 0.02)) continue;
    caps.push({ m: place(x, terrain.height(x, z), z, R() * TAU, s, terrain.normal(x, z), 0.4), x, z });
  }
  for (let i = 0; i < Q.sticks * 8 && sticks.length < Q.sticks; i++) {
    const z = R.range(-6, 17), x = terrain.pathX(z) + R.sign() * lerp(0.4, 4, Math.pow(R(), 1.4)), s = R.range(0.55, 1.3); if (terrain.blocked(x, z, 0.1)) continue;
    sticks.push({ m: place(x, terrain.height(x, z), z, R() * TAU, s, terrain.normal(x, z), 1), x, z });
  }
  chunked(root, mushroomGeometry(Rand(seed + 37), Q.name === 'high' ? 7 : 5, Q.name === 'high' ? 9 : 6), mats.solid, caps, 60, { order: 1, name: 'mushrooms' });
  chunked(root, stickGeometry(Rand(seed + 39)), mats.grass, sticks, 26, { order: 1, name: 'sticks' });
}

export function* buildDetail(env) {
  climbers(env); yield 'climbers';
  cushions(env); yield 'moss';
  epiphytes(env); weepingSprays(env); yield 'sprays';
  floor(env); yield 'floor';
}
