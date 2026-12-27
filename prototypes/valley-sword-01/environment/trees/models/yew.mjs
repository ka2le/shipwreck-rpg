import { Line3, Vector3 } from 'three';
import { exportTree } from './generate.mjs';

const up = new Vector3(0, 1, 0);
const { sin, hypot, min, max } = Math;

// The alarmcaller perches below +X. Keep the low sweeps and the tips
// of their sprays above its display. Both encounters retain their roots.
await exportTree(new URL('./yew.glb', import.meta.url), {
  lod: .061, barkSize: 640, normalSize: 512, maxTriangles: 12000,
  recipe: {
    species: 'English Yew', seed: 414, height: 6.06, radius: .448,
    start: .481, spread: .324, branches: 14, forks: 5, lift: .18, bend: .27,
    irregularity: .72, twist: .81, surfaceRoots: .39, barkResolution: 1024, resolution: 1024,
    bark: '#89523e', peelAmount: 0, ridges: 1.55, leaf: '#1a432d', tips: '#6b994f',
  },
  transform(model) {
    const [wood, leaves] = model.children.map(child => child.geometry);
    const twigs = shapeBoughs(wood);
    seatNeedles(leaves, twigs);
  },
});

function fade(y, lo, hi) {
  const t = min(1, max(0, (y - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

function twist(y) {
  return .51 * fade(y, .25, 2.3) + .19 * sin(1.7 * y);
}

// Coil the fluted stem, open gaps between the end clusters and raise
// the lowest spray without flattening the long sweep behind it.
function shape(a) {
  const { x, y, z } = a;
  const crown = fade(y, 1.8, 2.4);
  const reach = fade(hypot(x, z), .27, 2.4);
  const rise = crown * reach * (.32 * sin(4 * Math.atan2(x, z) + y * .82) - .23)
    + .2 * fade(y, 1.8, 2.36) * (1 - fade(y, 2.5, 3.8));
  const width = 1 + .37 * crown * (1 - reach) - .21 * crown * reach;
  return a.clone().multiplyScalar(width).applyAxisAngle(up, twist(y)).setY(y + rise);
}

function nearest(lines, a) {
  let best = Infinity;
  const hit = new Vector3(), result = new Vector3();
  for (const line of lines) {
    line.closestPointToPoint(a, true, hit);
    const distance = hit.distanceToSquared(a);
    if (distance < best) {
      best = distance;
      result.copy(hit);
    }
  }
  return result;
}

function shapeBoughs(wood) {
  const { position: p, normal: n } = wood.attributes;
  const point = i => new Vector3().fromBufferAttribute(p, i);
  for (let i = 0; i < p.count; i++) {
    const a = point(i);
    p.setXYZ(i, ...shape(a));
    n.setXYZ(i, ...new Vector3().fromBufferAttribute(n, i).applyAxisAngle(up, twist(a.y)));
  }

  // The reduced mesh stores separate tubes in growth order. Each bough
  // has five forks, each bearing six fine twigs. Seat the first ring on
  // its new parent and preserve a visible stem under every spray.
  const twigs = [];
  let trunk, arm, fork, order = 0;
  function fit(start, end) {
    if (start && p.getY(start) < 1) return; // ground roots
    const size = end - start + 1;
    const cols = !start ? 27 : size >= 36 ? 9 : size === 8 ? 4 : 5;
    if (size % cols) throw Error('Unexpected yew reduction.');
    const path = [];
    for (let j = start; j <= end; j += cols) {
      const centre = new Vector3();
      for (let i = 0; i < cols - 1; i++) centre.add(point(j + i));
      path.push(centre.divideScalar(cols - 1));
    }
    const main = cols === 9;
    if (main) order = 0;
    const side = start && !main && order++ % 7 === 0;
    const parent = main ? trunk : side ? arm : fork;
    if (parent) {
      const offset = nearest(parent, path[0]).sub(path[0]);
      for (let j = start; j < start + cols; j++) p.setXYZ(j, ...point(j).add(offset));
      path[0].add(offset);
      for (let k = 0; k < path.length; k++) {
        const radius = (main ? .027 : side ? .015 : .0075) * (1 - .41 * k / (path.length - 1));
        const first = start + cols * k;
        const scale = max(1, radius / path[k].distanceTo(point(first)));
        for (let j = first; j < first + cols; j++)
          p.setXYZ(j, ...point(j).sub(path[k]).multiplyScalar(scale).add(path[k]));
      }
    }
    const lines = path.slice(1).map((b, j) => new Line3(path[j], b));
    if (!start) trunk = lines;
    else if (main) arm = lines;
    else if (side) fork = lines;
    else twigs.push(...lines);
  }

  const idx = wood.index.array;
  let start = 0, last = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    if (min(a, b, c) > last) {
      fit(start, last);
      start = last + 1;
    }
    last = max(last, a, b, c);
  }
  fit(start, last);
  return twigs;
}

// Shape a spray as a unit so the spine and two rows of needles stay
// straight when a curved bough turns. Preserve the native wind phase.
function seatNeedles(leaves, twigs) {
  const { position: p, normal: n } = leaves.attributes;
  const point = i => new Vector3().fromBufferAttribute(p, i);
  for (let i = 0; i < p.count; i += 4) {
    const a = point(i).lerp(point(i + 1), .5);
    const b = nearest(twigs, shape(a));
    const size = .49 + .17 * fade(hypot(a.x, a.z), .27, 2.4) + .27 * fade(a.y, 4.6, 5.38);
    for (let j = i; j < i + 4; j++) {
      p.setXYZ(j, ...point(j).sub(a).multiplyScalar(size).applyAxisAngle(up, twist(a.y)).add(b));
      n.setXYZ(j, ...new Vector3().fromBufferAttribute(n, j).applyAxisAngle(up, twist(a.y)));
    }
  }
}
