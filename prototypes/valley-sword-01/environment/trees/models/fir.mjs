// A woodland fir. Keep the Douglas fir stem, boughs and needle atlas. Dress
// each reduced twig directly so that gaps between the tiers stay open.
import { Line3, Vector3, Float32BufferAttribute, Uint8BufferAttribute } from 'three';
import { exportTree } from './generate.mjs';

await exportTree(new URL('./fir.glb', import.meta.url), {
  lod: .0288, barkSize: 768, normalSize: 512, maxTriangles: 14000,
  recipe: {
    species: 'Douglas Fir', seed: 8008, height: 13.95, radius: .338,
    branches: 56, forks: 6, start: .16, spread: .17, lift: .055, bend: .06,
    droop: .22, irregularity: .43, trunkNoise: .07,
    leaf: '#234f2c', tips: '#779e42', bark: '#755c49', ridges: 1.55,
    leafSize: .139, density: 1.1, barkResolution: 1024, resolution: 1024,
  },
  transform: layerFir,
});

function layerFir(model, { seed }) {
  const wood = model.children[0].geometry, leaves = model.children[1].geometry;
  const pos = wood.attributes.position, uv = leaves.attributes.uv;
  const up = new Vector3(0, 1, 0);
  const roll = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const p = [], n = [], c = [], w = [], u = [], idx = [];

  // Sample the original trimmed atlas. The spray pivots along its centre
  // with an independent wind phase and a little more light on the new tips.
  function spray(base, axis, length, tilt, sun) {
    const right = axis.clone().cross(up).normalize().applyAxisAngle(axis, tilt);
    const out = base.clone().setY(.75).normalize();
    const light = out.multiplyScalar(.63).addScaledVector(up, .77).addScaledVector(axis, .37);
    const first = p.length / 3, tile = Math.floor(roll() * uv.count / 4) * 4;
    const phase = Math.floor(roll() * 256), tip = base.clone().addScaledVector(axis, length);
    const width = length * (.73 + roll() * .22);
    for (let i = 0; i < 4; i++) {
      const sign = i % 2 ? 1 : -1;
      const tint = sun * (i < 2 ? .65 : 1.04);
      p.push(...(i < 2 ? base : tip).clone().addScaledVector(right, sign * .5 * width));
      n.push(...light.clone().addScaledVector(right, sign * .36).normalize());
      c.push(tint, tint, tint);
      u.push(uv.getX(tile + i), uv.getY(tile + i));
      w.push(i < 2 ? 0 : 255, phase, 0, 0);
    }
    idx.push(first, first + 1, first + 3, first, first + 3, first + 2);
  }

  const point = i => new Vector3().fromBufferAttribute(pos, i);
  const ring = i => point(i).add(point(i + 1)).add(point(i + 2)).divideScalar(3);
  const index = wood.index.array;
  let start = 0, end = 0, leader, limb;
  // TreeGen emits each tube as one connected grid, in growth order.
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i + 1], d = index[i + 2];
    if (Math.min(a, b, d) > end) {
      branch(start, end - start + 1);
      start = end + 1;
    }
    end = Math.max(end, a, b, d);
  }
  branch(start, end - start + 1);

  function branch(i, count) {
    if (i === 0) leader = point(count - 1);
    // This reduction has three-sided forks and four-sided boughs with a
    // repeated seam vertex. The short final bough uses one fewer ring.
    if (count === 8) dressFork(i);
    if ((count === 20 || count === 15) && pos.getY(i) > 1) {
      const path = Array.from({ length: count / 5 }, (_, j) => {
        const k = i + j * 5;
        return point(k).add(point(k + 2)).multiplyScalar(.5);
      });
      limb = path.slice(1).map((q, k) => new Line3(path[k], q));
      if (pos.getY(i) < 3.2 || count === 15) return;
      for (let j = 0; j < 8; j++) {
        const a = path[j % 3 + 1], angle = 2.4 * j + roll() * .64;
        const axis = new Vector3(Math.sin(angle), roll() * .92 - .16, Math.cos(angle));
        const size = Math.min(.84, (14 - a.y) * .65) * (.6 + .58 * roll());
        spray(a, axis.normalize(), size, roll() - .5, .63 + roll() * .4);
      }
    }
  }

  function dressFork(i) {
    // Re-seat the lateral twig on its simplified parent, then shorten it
    // enough to leave room for the year's fresh growth.
    const old = ring(i), tip = ring(i + 4), span = tip.clone().sub(old);
    const points = limb.map(line => line.closestPointToPoint(old, true, new Vector3()));
    const base = points.reduce((a, b) => a.distanceTo(old) < b.distanceTo(old) ? a : b);
    const level = Math.min(1, base.y / 14);
    span.y = span.y * .65 - .08 * (1 - level);
    span.multiplyScalar(.70 + .14 * roll());
    const shift = base.clone().add(span).sub(tip);
    const anchor = base.clone().sub(old);
    for (let j = 0; j < 8; j++) pos.setXYZ(i + j, ...point(i + j).add(j < 4 ? anchor : shift));
    const dist = span.length(), outer = span.clone().normalize();
    const count = Math.ceil(dist * 6.6) + 2;
    const size = (.52 + .22 * (1 - level)) * Math.min(1, (14 - base.y) * .9);
    const shine = (.69 + roll() * .42) * (.91 + .15 * level);
    for (let k = 0; k < count; k++) {
      const t = (k + .5) / count;
      const root = base.clone().addScaledVector(span, t);
      const side = k % 2 ? 1 : -1;
      const dir = outer.clone().applyAxisAngle(up, side * (.58 + roll() * .49) * (1 - t * .58));
      dir.y = dir.y * .44 + .57 * level ** 5 + .26 * t + roll() * .84 - .56;
      const len = size * (.81 + roll() * .38);
      spray(root, dir.normalize(), len, side * (.18 + roll() * .88), shine * (.82 + .24 * t));
    }
    outer.y = outer.y * .7 + .34 + .36 * level ** 4;
    spray(base.clone().add(span), outer.normalize(), size * 1.12, roll() - .5, shine * 1.14);
  }

  // The pointed leader catches the light well above the highest tier.
  for (let j = 0; j < 12; j++) {
    const t = j / 12, a = j * 2.4;
    const axis = new Vector3(Math.sin(a), 1.4 + t * 5, Math.cos(a)).normalize();
    const base = leader.clone().addScaledVector(up, -.3 * (1 - t));
    spray(base, axis, .4 + t * .15, roll() - .5, 1.15);
  }

  for (const [name, data, size] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['uv', u, 2]])
    leaves.setAttribute(name, new Float32BufferAttribute(data, size));
  leaves.setAttribute('wind', new Uint8BufferAttribute(w, 4, true));
  leaves.setIndex(idx);
}
