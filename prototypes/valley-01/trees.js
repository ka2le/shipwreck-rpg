// Ancient trees: fluted trunks whose flanks swell into buttress fins, fins that become roots,
// roots that arch and dive, and limbs that wander before they carry leaves.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth, wrapPi, Rand, Geo, sweep, place, chunked } from './util.js';
import { LOW_LIMBS, LIANAS, HEROES, SLENDERS, BOULDERS, LOG, SPAWN, GAP, SUN, POOLS, sunPool, coversGap } from './layout.js';
import { cellUV } from './textures.js';

const V3 = THREE.Vector3;
const BARK_W = 1.15, BARK_H = 2.3; // metres per bark tile

// Returns { center(h), mean(h), radius(a, h), point(a, h), normal(a, h) } so roots, limbs, ivy, moss
// and fungi can find the surface.
function trunk(geo, T, R, seg, rings, noise) {
  const { x, z, y0, H, lean, nf, butt } = T, R0 = T.R, fp = R() * TAU, sp = R() * TAU, seed = R() * 50;
  const burls = Array.from({ length: Math.round(R0 * 6) }, () => ({ a: R() * TAU, h: R.range(0.8, H * 0.6), s: R.range(0.16, 0.4) * R0, p: R.range(0.05, 0.15) * R0 }));
  const center = (h) => {
    const t = clamp(h / H, 0, 1), k = Math.pow(t, 1.5), s = smooth(0.5, 5, h) * R0 * 0.22;
    return new V3(x + lean[0] * k * 1.6 + Math.sin(h * 0.42 + sp) * s, y0 + h, z + lean[1] * k * 1.6 + Math.cos(h * 0.37 + sp * 1.7) * s);
  };
  const mean = (h) => R0 * (1 - 0.6 * Math.pow(clamp(h / H, 0, 1), 0.85)) * (1 + 0.24 * Math.exp(-Math.max(h, 0) / (R0 * 1.4)));
  const radius = (a, h, out) => {
    let r = mean(h), curl = 0;
    const groove = Math.abs(Math.sin(a * nf * 0.5 + fp + 0.12 * h + 0.55 * Math.sin(h * 0.45 + sp)));
    r *= 1 + (0.1 * Math.exp(-Math.max(h, 0) / 7) + 0.035) * (Math.pow(groove, 0.65) * 2 - 1.25);
    for (const b of butt) {
      const u = 1 - h / b.h; if (u <= 0) continue;
      const w = 0.125 + 0.2 * clamp(h / b.h, 0, 1), q = wrapPi(a - b.a + 0.1 * Math.sin(h * 2.1 + b.a * 7)) / w;
      const lobe = 1 / (1 + q * q), e = b.L * Math.pow(Math.min(u, 1.2), 2.2) * lobe;
      r += e; curl += b.c * Math.pow(e / b.L, 1.5);
    }
    for (const b of burls) { const da = wrapPi(a - b.a) * R0, dh = h - b.h, q = (da * da + dh * dh) / (b.s * b.s); if (q < 5) r += b.p * Math.exp(-q); }
    r *= 1 + 0.055 * noise.n3(Math.cos(a) * 2.1 + seed, h * 0.9, Math.sin(a) * 2.1) + 0.02 * noise.n3(Math.cos(a) * 6, h * 2.7 + seed, Math.sin(a) * 6);
    if (out) out.curl = curl;
    return r;
  };
  const at = { curl: 0 };
  const point = (a, h, lift = 0) => { const r = radius(a, h, at) + lift, c = center(h), e = a + at.curl; c.x += Math.cos(e) * r; c.z -= Math.sin(e) * r; return c; };
  const normal = (a, h) => point(a + 0.02, h).sub(point(a - 0.02, h)).cross(point(a, h + 0.04).sub(point(a, h - 0.04))).normalize();

  // spend vertices where the fins are
  const cum = [0], M = 360;
  for (let i = 0; i < M; i++) {
    let d = 1; const a = ((i + 0.5) / M) * TAU;
    for (const b of butt) { const q = wrapPi(a - b.a) / 0.24; d += 2.8 * Math.exp(-q * q) * Math.min(1, b.L / 1.4); }
    cum.push(cum[i] + d);
  }
  const ang = []; for (let j = 0, i = 0; j < seg; j++) { const t = (j / seg) * cum[M]; while (cum[i + 1] < t) i++; ang.push(((i + (t - cum[i]) / (cum[i + 1] - cum[i])) / M) * TAU); }

  const P = new Float32Array(rings * seg * 3), rr = new Float32Array(rings * seg), hs = [], arc = [], circ = [], o = { curl: 0 };
  for (let i = 0; i < rings; i++) {
    const h = -0.8 + (H + 0.8) * Math.pow(i / (rings - 1), 1.65), c = center(h); hs.push(h);
    for (let j = 0; j < seg; j++) {
      const r = radius(ang[j], h, o), a = ang[j] + o.curl, k = (i * seg + j) * 3;
      rr[i * seg + j] = r; P[k] = c.x + Math.cos(a) * r; P[k + 1] = c.y; P[k + 2] = c.z - Math.sin(a) * r;
    }
    const s = [0]; for (let j = 0; j < seg; j++) { const a = (i * seg + j) * 3, b = (i * seg + ((j + 1) % seg)) * 3; s.push(s[j] + Math.hypot(P[b] - P[a], P[b + 2] - P[a + 2])); }
    circ.push(s[seg]); arc.push(s);
  }
  // Grain keeps to its column all the way down, so it runs along each fin and out toward the root.
  // Measuring it afresh on every ring sheared the bark into swirls where fins widen. The stretch
  // that remains goes to the shader, which answers with finer copies of the tile.
  const waist = Math.floor(rings * 0.55), foot = Math.min(waist, Math.max(0, hs.findIndex((h) => h > 0.35))), mid = circ[waist], rep = Math.max(1, Math.round(mid / BARK_W)), tint = R();
  const grain = []; for (let j = 0; j <= seg; j++) grain.push(((0.36 * arc[foot][j]) / circ[foot] + (0.64 * arc[waist][j]) / circ[waist]) * rep);
  const stretch = (i, j) => {
    const l = (j + seg - 1) % seg, a = (i * seg + l) * 3, b = (i * seg + ((j + 1) % seg)) * 3, du = grain[j + 1] - grain[j] + grain[l + 1] - grain[l];
    return clamp(Math.log2(Math.max(1, Math.hypot(P[b] - P[a], P[b + 2] - P[a + 2]) / Math.max(1e-5, du * BARK_W))) * 0.5, 0, 1);
  };
  geo.surface(rings, seg, P, true,
    (i, j) => [grain[j], hs[i] / BARK_H],
    (i, jj) => {
      const j = jj % seg, h = hs[i], r = rr[i * seg + j];
      const nb = (rr[i * seg + ((j + 2) % seg)] + rr[i * seg + ((j + seg - 2) % seg)]) * 0.5;
      const m = mean(h), hollow = clamp((nb - r) / m * 1.6 + (m * 1.35 - r) / m * 0.35 * smooth(3.5, 0, h), 0, 0.62);
      const ao = (1 - hollow) * lerp(0.42, 1, smooth(-0.1, 1.5, h)) * lerp(1, 0.8, smooth(6, 14, h));
      const shade = -(Math.cos(ang[j]) * SUN.x - Math.sin(ang[j]) * SUN.z); // moss prefers the damp, sunless side
      const moss = clamp(0.56 * Math.exp(-Math.max(0, h) / 3.4) + 0.2 * shade + 0.12 + 0.2 * noise.n3(ang[j], h * 0.5, seed), 0, 0.85);
      return [[(stretch(i, (j + seg - 1) % seg) + 2 * stretch(i, j) + stretch(i, (j + 1) % seg)) * 0.25, ao, moss, tint]];
    });
  return { center, mean, radius, point, normal };
}

function limbTube(geo, pts, r0, r1, seg, R, moss) {
  const ph = R() * TAU, rep = Math.max(1, Math.round((TAU * r0) / BARK_W)), v0 = R() * 3, tint = R();
  sweep(geo, pts, (t, a) => lerp(r0, r1, Math.pow(t, 0.8)) * (1 + 0.09 * Math.sin(a * 3 + t * 8 + ph) + 0.07 * Math.sin(t * 23 + ph * 2)), seg,
    (t, u, l) => [u * rep, v0 + l / BARK_H], (t, a) => [[0, 0.72 + 0.24 * Math.cos(a), moss * (0.6 + 0.4 * Math.cos(a)), tint]]);
}

// Recursive branching. leaf(pos, size) receives the places where foliage belongs.
function grow(geo, start, dir, len, r0, level, R, o) {
  const n = level === 0 ? 8 : 5, step = len / n, d = dir.clone().normalize(), pts = [start.clone()], dirs = [d.clone()];
  const bend = R.range(-0.11, 0.11);
  for (let i = 1; i <= n; i++) {
    const c = Math.cos(bend), s = Math.sin(bend), dx = d.x * c - d.z * s, dz = d.x * s + d.z * c;
    d.set(dx + R.range(-0.2, 0.2), d.y + R.range(-0.13, 0.13) + o.lift - 0.05 * level, dz + R.range(-0.2, 0.2)).normalize();
    pts.push(pts[i - 1].clone().addScaledVector(d, step)); dirs.push(d.clone());
  }
  const last = level >= o.max;
  limbTube(geo, pts, r0, r0 * (last ? 0.14 : 0.34), level === 0 ? o.seg : level === 1 ? 5 : 4, R, 0.42 - 0.12 * level);
  if (!last) {
    const k = level === 0 ? o.kids : 2; let side = R.sign();
    for (let i = 0; i < k; i++) {
      const t = lerp(0.34, 0.92, (i + R.range(0.2, 0.8)) / k), at = Math.min(n, Math.round(t * n)), a = side * R.range(0.55, 1.05), f = dirs[at]; side = -side;
      const c = Math.cos(a), s = Math.sin(a), cd = new V3(f.x * c - f.z * s, f.y * 0.6 + R.range(0.02, 0.3), f.x * s + f.z * c);
      grow(geo, pts[at], cd, len * R.range(0.42, 0.62) * (1 - t * 0.25), r0 * lerp(1, 0.4, t) * 0.62, level + 1, R, o);
    }
  }
  if (level >= 1) for (let i = last ? 2 : 3; i <= n; i += last ? 1.5 : 2) o.leaf(pts[Math.floor(i)], o.size * R.range(0.8, 1.2), R);
  else o.leaf(pts[n], o.size, R);
}

// A bough: overlapping sprays radiating in a shallow, drooping, broken umbrella.
function boughGeometry(R, cards, sub) {
  const g = new Geo({ aFx: 4 }), N = new V3(), A = new V3(), S = new V3(), p = new V3(), n = new V3();
  for (let i = 0; i < cards; i++) {
    const yaw = (i / cards) * TAU + R.range(-0.35, 0.35), pitch = R.range(-0.36, 0.42), roll = R.range(-0.5, 0.5), L = R.range(0.85, 1.12), W = L * R.range(0.92, 1.1), cell = i % 2, rnd = R(), y0 = R.range(-0.12, 0.16);
    A.set(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)); S.set(-Math.sin(yaw), 0, Math.cos(yaw)); N.crossVectors(S, A).normalize();
    if (N.y < 0) N.negate();
    S.multiplyScalar(Math.cos(roll)).addScaledVector(N, Math.sin(roll)).normalize(); N.crossVectors(S, A); if (N.y < 0) N.negate();
    const base = g.count, cols = sub > 1 ? 3 : 2, rows = sub + 1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const t = r / (rows - 1), s = c / (cols - 1) - 0.5;
      p.copy(A).multiplyScalar(L * (t - 0.06)).addScaledVector(S, s * W); p.y += y0 - 0.24 * t * t - 0.16 * s * s * 4 * 0.5;
      n.copy(N).multiplyScalar(0.4).addScaledVector(A, t * 0.45).addScaledVector(S, s * 0.35); n.y += 0.5; n.normalize();
      g.v(p.x, p.y, p.z, n.x, n.y, n.z, (cell + 0.004 + 0.992 * (s + 0.5)) / 2, 1 - (0.004 + 0.992 * t), [0.15 + 0.85 * t, rnd, 0.5 + 0.5 * t, 0]);
    }
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const a = base + r * cols + c; g.tri(a, a + 1, a + cols); g.tri(a + 1, a + cols + 1, a + cols); }
  }
  return g.build();
}

function strandGeometry(cell) { // hangs from the origin, one metre long
  const g = new Geo({ aFx: 4 });
  for (let k = 0; k < 2; k++) {
    const a = k * 1.45, cx = Math.cos(a), cz = Math.sin(a), base = g.count;
    for (let r = 0; r <= 4; r++) for (const s of [0, 1]) {
      const t = r / 4, w = 0.34 * (s - 0.5), uv = cellUV(cell, s, t);
      g.v(cx * w, -t, cz * w, -cz * 0.8, 0.6, cx * 0.8, uv[0], uv[1], [t * t, 0.3 + k * 0.3, 0.7 + 0.3 * t, 0]);
    }
    for (let r = 0; r < 4; r++) { const b = base + r * 2; g.tri(b, b + 1, b + 2); g.tri(b + 1, b + 3, b + 2); }
  }
  return g.build();
}

function rockGeometry(R, noise, rows, cols) {
  const planes = Array.from({ length: 11 }, () => { const v = new V3(R.gauss(), R.gauss() * 0.8, R.gauss()); if (v.lengthSq() < 0.01) v.set(0, 1, 0); return [v.normalize(), R.range(0.72, 1)]; });
  const P = new Float32Array(rows * cols * 3), d = new V3(), s = R() * 40, g = new Geo();
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const th = Math.PI * lerp(0.995, 0.005, i / (rows - 1)), a = (j / cols) * TAU; d.set(Math.sin(th) * Math.cos(a), Math.cos(th), -Math.sin(th) * Math.sin(a));
    let q = 1; for (const [n, h] of planes) { const k = d.dot(n) / h; q += Math.pow(Math.max(0, k), 9) * 1.1; } // soft intersection of facets
    let r = 1.12 * Math.pow(q, -1 / 9) * 1.05; r *= 1 + 0.16 * noise.n3(d.x * 1.7 + s, d.y * 1.7, d.z * 1.7) + 0.05 * noise.n3(d.x * 6 + s, d.y * 6, d.z * 6);
    const o = (i * cols + j) * 3; P[o] = d.x * r; P[o + 1] = d.y * r; P[o + 2] = d.z * r;
  }
  g.surface(rows, cols, P, true, (i, j) => [j / cols, i / rows], () => []);
  return g.build();
}

// Bracket fungus, growing toward +z: a thick banded hoof, one ridge for every season survived.
// Seen from below eye level it needs a body. A thin shelf reads as a floating pale line.
function shelfGeometry() {
  const prof = [[0, 0.4], [0.42, 0.37], [0.6, 0.27], [0.66, 0.28], [0.82, 0.15], [0.88, 0.155], [1, 0.0], [0.97, -0.09], [0.6, -0.17], [0, -0.42]], g = new Geo({ aFx: 4, aCol: 3 }), cols = 11, P = new Float32Array(prof.length * cols * 3);
  const col = [[0.05, 0.032, 0.02], [0.09, 0.055, 0.032], [0.05, 0.03, 0.018], [0.15, 0.085, 0.04], [0.09, 0.045, 0.02], [0.24, 0.13, 0.052], [0.44, 0.33, 0.2], [0.34, 0.27, 0.18], [0.25, 0.195, 0.135], [0.12, 0.095, 0.07]];
  prof.forEach(([q, y], i) => { for (let j = 0; j < cols; j++) { const a = lerp(1.62, -1.62, j / (cols - 1)), w = 1 + 0.06 * Math.sin(j * 2.3), o = (i * cols + j) * 3; P[o] = Math.sin(a) * q * w; P[o + 1] = y + 0.02 * Math.sin(j * 1.7 + i); P[o + 2] = Math.cos(a) * q * 0.82 * w - 0.1; } });
  g.surface(prof.length, cols, P, false, () => [0, 0], (i) => [[0, 0.5, i > 6 ? 0.6 : 1, 0], col[i]]);
  return g.build();
}

// Places on a limb where moss and small ferns can sit: centre, direction, radius and spacing.
function seats(perches, curve, r0, r1, from, to) {
  const step=curve.getLength()*.06;
  for(let t=from;t<to;t+=.06) perches.push({p:curve.getPoint(t),d:curve.getTangent(t),r:lerp(r0,r1,Math.pow(t,.8)),step,fern:true});
}

// Fork the lower limbs into leafy fans. Long flexible shoots and shorter moss
// strands share the actual fork positions, so none hang loose in empty space.
function lowerLimbs(env, T, geo, strands, boughs) {
  const {Q,seed,trails,forks,perches}=env;
  const R=Rand(seed*47+T.seed);
  const canopy=(p,size)=>{
    if(coversGap(p.x,p.y,p.z,size*.5)) size*=.4;
    const normal=new V3(R.gauss()*.5,1,R.gauss()*.5).normalize();
    boughs.push({m:place(p.x,p.y,p.z,R()*TAU,size,normal,1,size*.8),x:p.x,z:p.z});
  };
  for (const [id,points,drop] of LOW_LIMBS) {
    if(T.id!==id) continue;
    const curve=new THREE.CatmullRomCurve3(points.map(([x,y,z])=>new V3(x,y,z)));
    limbTube(geo,curve.getPoints(24),T.R*.18,.018,Q.limbSeg,R,.83);
    seats(perches,curve,T.R*.18,.018,.1,.86);
    trails.push({p:curve.getPoint(1),len:drop});
    for(let i=0;i<10;i++) {
      const t=.22+i*.082, base=curve.getPoint(t), forward=curve.getTangent(t);
      const side=new V3(forward.z,0,-forward.x).normalize().multiplyScalar(i%2?-1:1);
      const length=(1.62-t)*R.range(.92,1.45);
      const pts=[];
      for(let j=0;j<=7;j++) {
        const u=j/7;
        const p=base.clone().addScaledVector(side,length*u*.8).addScaledVector(forward,length*u*.56);
        p.y+=length*(Math.sin(u*3.3)*.23-u*u*R.range(.12,.22));
        pts.push(p);
      }
      limbTube(geo,pts,(1.18-t)*.066,.007,6,R,.56);
      forks.push(pts);
      if(i%3!==2) canopy(pts[3],R.range(.6,.95));
      canopy(pts[6],R.range(.58,.88));
      for(const j of [3,5,7]) {
        const p=pts[j],len=R.range(.5,2.06)*(1.16-.24*t);
        if(coversGap(p.x,p.y-len,p.z,.12)) {
          if(j===7) strands.push({p,l:.45,v:true,y:R()*TAU});
          continue;
        }
        if(j===7 || R()<Q.trailChance) trails.push({p,len});
        else strands.push({p,l:len,v:R()<.65,y:R()*TAU});
      }
    }
  }
  for(const limb of T.authored) {
    const curve=new THREE.CatmullRomCurve3(limb.pts.map(point=>new V3(...point)));
    seats(perches,curve,limb.r0,limb.r1,.1,.8);
    for(let j=0;j<20;j++) {
      const p=curve.getPoint(R.range(.12,.96)), len=R.range(1.05,3.3);
      if(!coversGap(p.x,p.y-len,p.z,.18)) strands.push({p,l:len,v:R()<.64,y:R()*TAU});
    }
  }
}

export function* buildTrees(env, { stoneShape, stoneSurface } = {}) {
  const { root, terrain, noise, mats, Q, seed } = env, R = Rand(seed * 977 + 3);
  const mk = () => new Geo({ aBark: 4 }), near = mk(), far = mk(), boughs = [], strands = [], shelves = [];

  const addBough = (p, size, rnd) => {
    if (rnd() > Q.leafKeep) return;
    size *= Q.leafScale;
    const g = terrain.height(p.x, p.z), y = p.y - g;
    if (y < 2.6 && terrain.pathDist(p.x, p.z) < 2.4) return;
    if (rnd() < sunPool(p.x, y, p.z, size * 0.5) * 0.95) return; // authored openings for light
    if (coversGap(p.x, p.y, p.z, size * 0.95)) return;
    boughs.push({ m: place(p.x, p.y, p.z, rnd() * TAU, size, new V3(rnd.gauss() * 0.35, 1, rnd.gauss() * 0.35).normalize(), 1, size * rnd.range(0.8, 1.15)), x: p.x, z: p.z });
  };
  const opt = { max: Q.branchLevels, seg: Q.limbSeg, kids: 4, lift: 0.045, size: 1.5, leaf: addBough };

  const root1 = (geo, x, z, a, r0, len, rnd, depth = 0) => {
    const step = 0.3, n = Math.max(4, Math.ceil(len / step)), pts = [], ph = rnd() * TAU, kids = []; let turn = 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n, rr = r0 * (1 - t * 0.88);
      pts.push(new V3(x, terrain.height(x, z) + rr * 0.35 + 0.05 * Math.sin(i * 1.25 + ph) * (1 - t) - t * t * t * (rr + 0.09), z));
      if (depth < 1 && i > 1 && i < n - 2 && rnd() < 0.2) kids.push([x, z, a + rnd.sign() * rnd.range(0.45, 0.9), rr * 0.66, len * (1 - t) * rnd.range(0.6, 1)]);
      turn = turn * 0.68 + rnd.range(-0.24, 0.24); a += turn; x += Math.cos(a) * step; z -= Math.sin(a) * step;
    }
    const tint = rnd(), rep = Math.max(1, Math.round((TAU * r0) / 0.8));
    sweep(geo, pts, (t, q) => r0 * (1 - 0.9 * t) * (1 + 0.13 * Math.sin(q * 2 + t * 11 + ph) + 0.09 * Math.sin(t * 31 + ph)), Q.rootSeg,
      (t, u, l) => [u * rep, l / 1.5 + ph], (t, q) => [[0, 0.62 + 0.36 * Math.cos(q), 0.42 + 0.12 * Math.cos(q), tint]]);
    if (geo === near && depth < 1 && r0 > 0.12) for (let i = 1; i < n - 2; i += 2) if (terrain.pathDist(pts[i].x, pts[i].z) < 6) env.perches.push({ p: pts[i], d: pts[i + 1].clone().sub(pts[i - 1]).normalize(), r: r0 * (1 - (0.9 * i) / n), step: 0.6 });
    for (const k of kids) root1(geo, k[0], k[1], k[2], k[3], k[4], rnd, depth + 1);
  };

  const heroes = env.heroes;
  for (const T0 of HEROES) {
    const T = { ...T0, y0: terrain.height(T0.x, T0.z) - 0.12 }, rnd = Rand(seed * 13 + T.seed), geo = T.z > -2 ? near : far;
    const close = ['elder','gatekeeper','right-frame','left-mid'].includes(T.id);
    const S = trunk(geo, T, rnd, close ? Q.trunkSeg : Math.round(Q.trunkSeg*.63), close ? Q.trunkRings : Math.round(Q.trunkRings*.72), noise);
    lowerLimbs(env,T,geo,strands,boughs); heroes[T.id] = { T, S };
    for (const b of T.butt) { // each fin runs out into the soil as a living root
      const q = T.R + b.L * 0.62, a = b.a + b.c * 0.5;
      root1(geo, T.x + Math.cos(a) * q, T.z - Math.sin(a) * q, a + b.c * 0.8, 0.13 + b.L * 0.022, rnd.range(1.8, 3.4), rnd);
      if (rnd() < 0.7) { const e = a + rnd.sign() * rnd.range(0.35, 0.6), w = T.R * 1.12; root1(geo, T.x + Math.cos(e) * w, T.z - Math.sin(e) * w, e, rnd.range(0.07, 0.12), rnd.range(1.4, 2.6), rnd); }
    }
    for (const a of T.arches) { // roots that leave the trunk, stride through the air, and plunge
      const n = 16, pts = [], ph = rnd() * 6, dir = [Math.cos(a.a), -Math.sin(a.a)], r0 = S.radius(a.a, a.h) * 0.72;
      for (let i = 0; i <= n; i++) {
        const t = i / n, q = r0 + (a.reach + T.R - r0) * t, w = Math.sin(t * 5 + ph) * 0.16 * t, x = T.x + dir[0] * q - dir[1] * w, z = T.z + dir[1] * q + dir[0] * w;
        const top = T.y0 + a.h, g = terrain.height(x, z); pts.push(new V3(x, lerp(top, g - 0.2, Math.pow(t, 1.7)) + a.lift * Math.sin(Math.PI * Math.pow(t, 0.9)), z));
      }
      limbTube(geo, pts, a.r * 1.5, a.r * 0.72, Q.limbSeg, rnd, 0.62);
      for (let i = 3; i < n - 1; i++) { const d = pts[i + 1].clone().sub(pts[i - 1]), step = d.length() * 0.5; env.perches.push({ p: pts[i], d: d.normalize(), r: lerp(a.r * 1.5, a.r * 0.72, Math.pow(i / n, 0.8)), step, fern: true }); }
    }
    for (const L of T.authored) {
      const c = new THREE.CatmullRomCurve3(L.pts.map((p) => new V3(p[0], p[1], p[2]))), pts = c.getPoints(18);
      limbTube(geo, pts, L.r0, L.r1, Q.limbSeg + 1, rnd, 0.72);
      for (let i = 0; i < 7; i++) {
        const t = lerp(0.24, 1, i / 6), p = c.getPoint(t), d = c.getTangent(t), s = i & 1 ? 1 : -1;
        const cd = new V3(d.x * 0.5 - d.z * s, 0.42 + rnd() * 0.4, d.z * 0.5 + d.x * s); if (i === 6) cd.copy(d).setY(0.3);
        grow(geo, p, cd, rnd.range(1.7, 2.7), lerp(L.r0, L.r1, t) * 0.5, 1, rnd, { ...opt, max: 1, size: 1.12 });
      }
      for (let i = 0; i < L.strands; i++) {
        const p = c.getPoint(rnd.range(0.12, 0.95)); let l = rnd.range(0.5, 1.9);
        while (l > 0.35 && coversGap(p.x, p.y - l, p.z, 0.15)) l *= 0.75; // trim what would veil the peaks
        strands.push({ p, l, v: rnd() < 0.3, y: rnd() * TAU });
      }
    }
    for (let i = 0; i < T.limbs; i++) {
      const f = T.limbs > 1 ? i / (T.limbs - 1) : 0, h = T.H * lerp(T.h0, 0.93, f), a = i * 2.4 + T.seed, e = lerp(0.18, 0.95, f) + rnd.range(-0.1, 0.12), m = S.mean(h);
      const p = S.center(h); p.x += Math.cos(a) * m * 0.5; p.z -= Math.sin(a) * m * 0.5;
      grow(geo, p, new V3(Math.cos(a) * Math.cos(e), Math.sin(e), -Math.sin(a) * Math.cos(e)), lerp(6.6, 3.4, f) * T.spread, m * 0.44, 0, rnd, opt);
      if (i < 3) strands.push({ p: p.clone().add(new V3(Math.cos(a) * m, -0.1, -Math.sin(a) * m)), l: rnd.range(0.8, 1.6), v: true, y: rnd() * TAU });
    }
    grow(geo, S.center(T.H * 0.985), new V3(rnd.range(-0.3, 0.3), 1, rnd.range(-0.3, 0.3)), 3.4, S.mean(T.H) * 0.9, 0, rnd, { ...opt, max: 1 });
  }
  { const rnd = Rand(seed + 881), n = 20;
    for (const [from, to, sag, r] of LIANAS) {
      const a = new V3(...from), b = new V3(...to), pts = [], ph = rnd() * TAU; if (!to[1]) b.y = terrain.height(b.x, b.z) - 0.1;
      for (let i = 0; i <= n; i++) {
        const t = i / n, p = a.clone().lerp(b, t), w = Math.sin(Math.PI * t) * 0.07;
        p.x += Math.sin(t * 9 + ph) * w; p.z += Math.cos(t * 7.3 + ph) * w; p.y -= sag * 4 * t * (1 - t); pts.push(p);
      }
      limbTube(near, pts, r, r * 0.6, 5, rnd, 0.6); env.lianas.push(pts);
    }
  }
  yield 'ancients';

  for (const [x, z, r, H, lx, lz] of SLENDERS) {
    if (env.opening) {
      env.opening.slender(x, terrain.height(x,z)-.08, z, r, H, lx, lz);
      continue;
    }
    const rnd = Rand(seed * 7 + Math.floor(x * 91 + z * 17)), geo = z > -2 ? near : far;
    const T = { x, z, y0: terrain.height(x, z) - 0.08, R: r, H, lean: [lx, lz], nf: 5, butt: [0, 1, 2, 3].map((i) => ({ a: i * 1.6 + rnd(), L: r * 1.7, h: 0.9, c: rnd.range(-0.3, 0.3) })) };
    const S = trunk(geo, T, rnd, Math.max(12, Q.trunkSeg >> 2), Math.max(14, Q.trunkRings >> 1), noise);
    for (const b of T.butt) root1(geo, x + Math.cos(b.a) * r * 1.7, z - Math.sin(b.a) * r * 1.7, b.a, r * 0.3, rnd.range(0.7, 1.5), rnd, 1);
    for (let i = 0; i < 6; i++) {
      const f = i / 5, h = H * lerp(0.5, 0.96, f), a = i * 2.4 + x, e = lerp(0.25, 0.9, f);
      grow(geo, S.center(h), new V3(Math.cos(a) * Math.cos(e), Math.sin(e), -Math.sin(a) * Math.cos(e)), lerp(3.4, 1.9, f), S.mean(h) * 0.5, 0, rnd, { ...opt, max: 1, kids: 3, seg: 5, size: 1.25 });
    }
  }

  // Fallen log, hollowed ends, thick with moss
  { const rnd = Rand(seed + 5), n = 22, pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(LOG.from[0], LOG.to[0], t), z = lerp(LOG.from[1], LOG.to[1], t) + Math.sin(t * 5) * 0.12; pts.push(new V3(x, lerp(terrain.height(...LOG.from), terrain.height(...LOG.to), t) + LOG.r * 0.6, z)); }
    sweep(near, pts, (t, a) => LOG.r * (t < 0.01 || t > 0.99 ? 0.25 : 1) * lerp(1, 0.84, t) * (1 + 0.06 * Math.sin(a * 5 + 1) + 0.05 * Math.sin(t * 17 + a * 2)), Math.max(10, Q.trunkSeg >> 2),
      (t, u, l) => [u * 2, l / BARK_H], (t, a) => [[0, 0.55 + 0.42 * Math.cos(a), 0.4 + 0.26 * Math.cos(a), 0.4]]);
    for (let i = 1; i < n; i++) env.perches.push({ p: pts[i], d: pts[i + 1].clone().sub(pts[i - 1]).normalize(), r: LOG.r * lerp(1, 0.84, i / n), step: 0.21, fern: true });
    for (let i = 0; i < 15; i++) { const t = rnd.range(0.05, 0.75), p = pts[Math.round(t * n)], s = rnd.range(0.05, 0.13), side = Math.atan2(LOG.to[0] - LOG.from[0], LOG.to[1] - LOG.from[1]) + Math.PI / 2, e = rnd.range(-0.1, 0.75);
      const ya = rnd() < 0.75 ? side + Math.PI : side, rr = LOG.r * 0.92; // mostly on the flank facing the path
      shelves.push({ m: place(p.x + Math.sin(ya) * rr * Math.cos(e), p.y + rr * Math.sin(e), p.z + Math.cos(ya) * rr * Math.cos(e), ya + rnd.range(-0.3, 0.3), s), x: p.x, z: p.z }); }
  }
  // Bracket fungi climbing the Elder where a visitor will notice them
  { const { T, S } = heroes.elder, rnd = Rand(seed + 9);
    for (let i = 0; i < 13; i++) { const a = -0.98 + rnd.range(-0.2, 0.2), h = 1.5 + i * 0.17 + rnd.range(-0.05, 0.05), r = S.radius(a, h) * 0.985, c = S.center(h), s = rnd.range(0.06, 0.17);
      shelves.push({ m: place(c.x + Math.cos(a) * r, c.y, c.z - Math.sin(a) * r, Math.atan2(Math.cos(a), -Math.sin(a)) + rnd.range(-0.2, 0.2), s), x: T.x, z: T.z }); } }
  yield 'grove';

  // ---- forest beyond: a few grown individuals, repeated with varied stance ----
  const variants = [];
  for (let v = 0; v < 3; v++) {
    const rnd = Rand(seed * 5 + v * 101), g = mk(), leaves = [], T = { x: 0, z: 0, y0: 0, R: [0.42, 0.58, 0.34][v], H: [16, 18, 14][v], lean: [rnd.range(-0.7, 0.7), rnd.range(-0.7, 0.7)], nf: 6, butt: [0, 1, 2, 3].map((i) => ({ a: i * 1.57 + rnd(), L: rnd.range(0.7, 1.2), h: 1.7, c: rnd.range(-0.3, 0.3) })) };
    const S = trunk(g, T, rnd, Q.bgSeg, Q.bgSeg + 2, noise);
    const o = { max: 1, seg: 5, kids: 2, lift: 0.04, size: 1.75, leaf: (p, s) => { if (rnd() < Q.bgLeafKeep) leaves.push(place(p.x, p.y, p.z, rnd() * TAU, s, new V3(rnd.gauss() * 0.3, 1, rnd.gauss() * 0.3).normalize(), 1)); } };
    for (let i = 0; i < 7; i++) { const f = i / 6, h = T.H * lerp(0.36, 0.95, f), a = i * 2.4 + v, e = lerp(0.12, 0.9, f); grow(g, S.center(h), new V3(Math.cos(a) * Math.cos(e), Math.sin(e), -Math.sin(a) * Math.cos(e)), lerp(4.4, 2.2, f), S.mean(h) * 0.45, 0, rnd, o); }
    variants.push({ geo: g.build(), leaves, items: [] });
  }
  const stands = [];
  for (let tries = 0; tries < 6000 && stands.length < Q.bgTrees; tries++) {
    const x = R.range(-40, 40), z = R.range(-44, 42);
    if (Math.abs(x) < 14.6 && z > -21 && z < 19.4) continue;
    const reach = Math.max(Math.abs(x) - 14, z - 19, -21 - z, 0); if (R() > Math.exp(-reach / 17)) continue;
    const dx = x - SPAWN.x, dz = SPAWN.z - z; if (dz > 0 && Math.abs(Math.atan2(dx, dz) - GAP.az) < GAP.w + 0.05) continue;
    if (z < -19 && Math.abs(x - terrain.valleyX(z)) < 6 + (-19 - z) * 0.22) continue; // the view from the lip stays open
    if (stands.some((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < 9.5) || HEROES.some((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < 20)) continue;
    let shades = false; // never let a trunk stand in an authored sunbeam
    for (const p of POOLS) { const ex = x - p.x, ez = z - p.z, l = Math.hypot(SUN.x, SUN.z), along = (ex * SUN.x + ez * SUN.z) / l, off = Math.abs(ex * SUN.z - ez * SUN.x) / l; if (along > 0 && along < 19 && off < p.r * 0.7 + 0.3) shades = true; }
    if (shades) continue;
    stands.push({ x, z });
  }
  for (const s of stands) {
    const v = R.pick(variants), k = R.range(0.8, 1.22), m = place(s.x, terrain.height(s.x, s.z) - 0.15, s.z, R() * TAU, k, null, 0, k * R.range(0.92, 1.15));
    if (env.opening) env.opening.background(m, variants.indexOf(v));
    else v.items.push({ m, x: s.x, z: s.z });
    for (const l of v.leaves) {
      if (env.opening) { R(); continue; } // preserve the stance of every subsequent tree
      const M = new THREE.Matrix4().multiplyMatrices(m, l), e = M.elements, y = e[13] - terrain.height(e[12], e[14]);
      if (R() < sunPool(e[12], y, e[14], 0.8) * 0.95 || coversGap(e[12], e[13], e[14], 1.6)) continue;
      boughs.push({ m: M, x: e[12], z: e[14] });
    }
  }
  for (const v of variants) if (v.items.length) chunked(root, v.geo, mats.bark, v.items, 34, { cast: true, order: 1, name: 'forest-trunks' });

  for (const [g, name] of [[near, 'grove-wood-near'], [far, 'grove-wood-far']]) {
    const m = new THREE.Mesh(g.build(), mats.bark); m.name = name; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; root.add(m);
  }
  // Near-to-far order inside every batch lets early depth rejection hide most crown overdraw.
  boughs.sort((a, b) => Math.hypot(a.x - SPAWN.x, a.z - SPAWN.z) - Math.hypot(b.x - SPAWN.x, b.z - SPAWN.z));
  for (const k of [0,1]) {
    const branch=env.opening?.branch(k,env.shared);
    const g=branch?.geometry ?? boughGeometry(Rand(seed + 40 + k), Q.boughCards, Q.boughSub);
    chunked(root, g, branch?.material ?? mats.canopy, boughs.filter((_, i) => i % 2 === k), 17, { cast: true, order: branch ? -1 : 3, name: 'canopy' });
  }

  for (const v of [false, true]) {
    const list = strands.filter((s) => s.v === v).map((s) => ({ m: place(s.p.x, s.p.y - 0.04, s.p.z, s.y, 0.75 + s.l * 0.3, null, 0, s.l), x: s.p.x, z: s.p.z }));
    chunked(root, strandGeometry(v ? 'vine' : 'strand'), mats.hanging, list, 40, { cast: true, order: 3, name: 'hanging' });
  }
  chunked(root, shelfGeometry(), mats.solid, shelves, 60, { cast: false, order: 1, name: 'fungus' });
  yield 'forest';

  // ---- stone ----
  const rocks = [[], [], []], rnd = Rand(seed + 77);
  BOULDERS.forEach(([x, z, s, sq, yaw], i) => rocks[i % 3].push({ m: place(x, terrain.height(x, z) + s * sq * 0.22, z, yaw, s, terrain.normal(x, z), 0.6, s * sq), x, z }));
  for (let i = 0, n = 0; i < 1500 && n < Q.rocks; i++) {
    const x = rnd.range(-14, 14), z = rnd.range(-20, 19), d = terrain.pathDist(x, z), s = 0.05 + Math.pow(rnd(), 3) * 0.24;
    if (rnd() > Math.exp(-Math.pow((d - 1.15) / 0.9, 2)) + 0.08 || (d < 0.7 && s > 0.075)) continue;
    rocks[i % 3].push({ m: place(x, terrain.height(x, z) + s * 0.12, z, rnd() * TAU, s, terrain.normal(x, z), 0.8, s * rnd.range(0.5, 0.85)), x, z }); n++;
  }
  const stones = rocks.map((_, i) => stoneShape ? stoneShape(noise, seed + 60 + i, Q.rockRows, Q.rockRows + 6)
    : rockGeometry(Rand(seed + 60 + i), noise, Q.rockRows, Q.rockRows + 6));
  rocks.forEach((list, i) => chunked(root, stones[i], stoneSurface || mats.rock, list, 60, { cast: true, order: 1, name: 'stone' }));
  // Cushions settle on the real vertices of each near boulder, so none float above a hollow.
  { const pick = Rand(seed + 91), p = new V3(), n = new V3(), cols = Q.rockRows + 7;
    BOULDERS.forEach(([, z, size], i) => {
      if (z < -3) return;
      const { position: P, normal: N } = stones[i % 3].attributes, { m } = rocks[i % 3][Math.floor(i / 3)];
      for (let k = 0, g = 0; k < Q.rockMoss && g < Q.rockMoss * 14; g++) {
        const v = Math.floor(pick() * P.count);
        if (pick() > Math.sin((Math.PI * Math.floor(v / cols)) / (Q.rockRows - 1))) continue; // rows crowd together at the pole
        n.fromBufferAttribute(N, v).transformDirection(m); if (n.y < 0.5) continue;
        p.fromBufferAttribute(P, v).applyMatrix4(m); env.mossy.push({ p: p.clone(), n: n.clone(), s: 0.6 + 0.8 * size }); k++;
      }
    });
  }
  yield 'stone';
}
