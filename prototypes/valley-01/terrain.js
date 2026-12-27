// One continuous height field: worn path, damp hollow, root mounds, side slopes, the lip,
// and the valley beyond. The same function feeds rendering, planting and walking.
import * as THREE from 'three';
import { clamp, lerp, smooth, curve } from './util.js';
import { PATH, BASE, HEROES, SLENDERS, PUDDLES, BOULDERS, LOG, BOUGHS } from './layout.js';

const BODY = 0.3; // player radius against solids

export function makeTerrain(noise) {
  const pathX = curve(PATH), baseY = curve(BASE);
  const n2 = noise.n2;
  const valleyX = (z) => smooth(-12, -45, z) * 0.07 * (16 - z);
  const mounds = [
    ...HEROES.map((t) => ({ x: t.x, z: t.z, h: 0.2 + t.R * 0.2, s: 1 / Math.pow(t.R * 2.3, 2), r: t.R })),
    ...SLENDERS.map((t) => ({ x: t[0], z: t[1], h: 0.12, s: 1 / 0.7, r: t[2] })),
  ];

  const pathDist = (x, z) => Math.abs(x - pathX(z)) + Math.max(0, z - 19) * 0.5;
  const pathFade = (z) => 1 - smooth(-19, -25, z);

  const height = (x, z) => {
    const d = Math.abs(x - pathX(z)), f = pathFade(z), bank = smooth(0.7, 3.0, d);
    let y = baseY(z);
    y += f * bank * (0.34 + 0.26 * n2(x * 0.16 + 3.1, z * 0.16)) - f * 0.1 * (1 - smooth(0, 0.95, d));
    y += n2(x * 0.11 + 7.7, z * 0.11) * 0.62 * smooth(1, 6, d) + n2(x * 0.39 + 9.3, z * 0.39) * 0.15 * (0.3 + 0.7 * bank) + n2(x * 1.27, z * 1.27) * 0.035;
    // slopes that hold the grove, opening downhill into the valley
    const g = valleyX(z), s = Math.max(0, Math.abs(x - g) - (8.7 + Math.max(0, -22 - z) * 0.11));
    if (s > 0) y += ((s * s) / (s + 7)) * (x < g ? 0.74 : 0.62) * (0.84 + 0.42 * n2(x * 0.028 + 5.2, z * 0.028 - 3.1)) + n2(x * 0.09, z * 0.09 + 4) * Math.min(1.6, s * 0.12);
    const b = Math.max(0, z - 17.5); y += ((b * b) / (b + 6)) * 0.5;
    for (const m of mounds) { const q = ((x - m.x) * (x - m.x) + (z - m.z) * (z - m.z)) * m.s; if (q < 6) y += m.h * Math.exp(-q); }
    for (const p of PUDDLES) { const a = (x - p.x) / p.a, c = (z - p.z) / p.b, q = a * a + c * c; if (q < 5) y -= 0.045 * Math.exp(-q); }
    return y;
  };

  const normal = (x, z, out = new THREE.Vector3(), e = 0.2) =>
    out.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();

  const wetness = (x, z) => {
    const e = 0.8, h = height(x, z);
    const c = (height(x + e, z) + height(x - e, z) + height(x, z + e) + height(x, z - e)) / 4 - h;
    let w = 0.3 + clamp(c * 2.2, -0.25, 0.3) + 0.12 * (1 - smooth(0.4, 1.4, pathDist(x, z)));
    for (const p of PUDDLES) { const a = (x - p.x) / p.a, b = (z - p.z) / p.b; w = Math.max(w, 1.05 - 0.52 * (a * a + b * b)); }
    return clamp(w, 0, 1);
  };

  // ---- collision ----------------------------------------------------------------------------
  const solids = [];
  const addSolid = (x, z, r) => solids.push({ x, z, r });
  for (const t of HEROES) {
    addSolid(t.x, t.z, t.R * 1.12);
    for (const b of t.butt) for (const [k, r] of [[0.3, 0.34], [0.6, 0.24]]) { // fins, until low enough to step over
      const q = t.R + b.L * k; addSolid(t.x + Math.cos(b.a) * q, t.z - Math.sin(b.a) * q, r);
    }
    for (const a of t.arches) for (const k of [0.35, 0.6, 0.85]) { const q = t.R * 0.8 + a.reach * k; addSolid(t.x + Math.cos(a.a) * q, t.z - Math.sin(a.a) * q, a.r * 0.9); }
  }
  for (const t of SLENDERS) addSolid(t[0], t[1], t[2] * 1.25);
  for (const b of BOULDERS) if (b[2] > 0.42) addSolid(b[0], b[1], b[2] * 0.82);
  for (const b of BOUGHS) addSolid(b.x, b.z, 0.06);
  const nLog = 12;
  for (let i = 0; i <= nLog; i++) addSolid(lerp(LOG.from[0], LOG.to[0], i / nLog), lerp(LOG.from[1], LOG.to[1], i / nLog), LOG.r);

  const xMin = (z) => -13.9 + 0.8 * Math.sin(z * 0.37 + 1) + smooth(12, 19, z) * 2.4 + smooth(-13, -19, z) * 4;
  const xMax = (z) => 13.7 + 0.8 * Math.sin(z * 0.31 + 2.2) - smooth(12, 19, z) * 2.4 - smooth(-13, -19, z) * 3;
  const zMin = (x) => -18.7 + clamp((Math.abs(x - 2.6) - 3) * 0.24, 0, 1.8);
  const zMax = (x) => 18.6 - 0.5 * Math.sin(x * 0.6);

  // skip lets somebody who climbs decide which solids do not hold them.
  const constrain = (x, z, ox, oz, skip) => {
    let nx = x, nz = z, worst = 0;
    for (let it = 0; it < 5; it++) {
      nz = clamp(nz, zMin(nx), zMax(nx)); nx = clamp(nx, xMin(nz), xMax(nz)); worst = 0;
      for (const c of solids) {
        const dx = nx - c.x, dz = nz - c.z, rr = c.r + BODY, d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr || skip?.(c)) continue;
        const d = Math.sqrt(d2); worst = Math.max(worst, rr - d);
        if (d > 1e-4) { nx = c.x + (dx / d) * rr; nz = c.z + (dz / d) * rr; } else nx = c.x + rr;
      }
      if (worst < 1e-4) break;
    }
    if (worst > 0.03 && Number.isFinite(ox) && Number.isFinite(oz)) return { x: ox, z: oz }; // wedged between roots
    return { x: nx, z: nz };
  };

  const blocked = (x, z, pad = 0) => { for (const c of solids) { const r = c.r + pad; if ((x - c.x) * (x - c.x) + (z - c.z) * (z - c.z) < r * r) return true; } return false; };
  const trunkDist = (x, z) => { let d = 99; for (const m of mounds) d = Math.min(d, Math.hypot(x - m.x, z - m.z) - m.r); return d; };

  return { height, normal, pathX, pathDist, pathFade, wetness, constrain, blocked, solids, trunkDist, valleyX, noise };
}

export function buildGround(terrain, mat, Q) {
  const nx = Q.gx, nz = Q.gz, n2 = terrain.noise.n2;
  const warp = (u, near, far) => near * u + Math.sign(u) * (far - near) * Math.pow(Math.abs(u), 5); // dense underfoot, sparse afar
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), att = new Float32Array((nx + 1) * (nz + 1) * 4);
  for (let j = 0, k = 0; j <= nz; j++) {
    const v = (j / nz) * 2 - 1, z = -1 + warp(v, 22, v > 0 ? 52 : 176);
    for (let i = 0; i <= nx; i++, k++) {
      const u = (i / nx) * 2 - 1, x = warp(u, 21, 135), y = terrain.height(x, z);
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      const near = Math.abs(x) < 26 && z > -30 && z < 30;
      const d = terrain.pathDist(x, z), path = near ? (1 - smooth(0.35, 1.35, d + n2(x * 0.9, z * 0.9) * 0.4)) * terrain.pathFade(z) : 0;
      const td = near ? terrain.trunkDist(x, z) : 9;
      const moss = clamp(0.4 + 0.5 * n2(x * 0.13 + 2, z * 0.13 - 6) + 0.28 * smooth(3, 0.3, td) + 0.1 * smooth(1, 3, d) - path * 0.62, 0, 1);
      let ao = 1 - 0.55 * Math.exp(-Math.pow(Math.max(0, td) / 0.85, 2));
      ao *= 1 - 0.2 * smooth(1.2, 5, d);
      att[k * 4] = path; att[k * 4 + 1] = near ? terrain.wetness(x, z) : 0.3; att[k * 4 + 2] = moss; att[k * 4 + 3] = ao;
    }
  }
  const idx = new Uint32Array(nx * nz * 6), w = nx + 1;
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aGround', new THREE.BufferAttribute(att, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.name = 'ground'; m.receiveShadow = true; m.renderOrder = 2; m.frustumCulled = false; m.matrixAutoUpdate = false;
  return m;
}
