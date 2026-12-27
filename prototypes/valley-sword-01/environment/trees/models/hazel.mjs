import { Line3, Vector3 } from 'three';
import { exportTree } from './generate.mjs';

// The simplified twigs skip a few bends. Put each fork back on its parent
// and close any gap between a leaf's petiole and the twig supporting it.
function seatTwigs(wood, leaves) {
  const segments = [];
  function nearest(point) {
    const candidate = new Vector3(), result = point.clone();
    let best = Infinity;
    for (const segment of segments) {
      segment.closestPointToPoint(point, true, candidate);
      const d = candidate.distanceToSquared(point);
      if (d < best) {
        best = d;
        result.copy(candidate);
      }
    }
    return result;
  }

  const p = wood.attributes.position, faces = wood.index.array;
  for (let i = 0; i < faces.length;) {
    // Each connected cane consists of rings with a doubled UV seam.
    const first = faces[i], stride = faces[i+5] - first;
    let last = first;
    while (i < faces.length && faces[i] <= last) {
      last = faces[i+2];
      i += 6;
    }
    let previous;
    for (let j = first; j <= last; j += stride) {
      let centre = new Vector3();
      for (let k = j; k < j + stride - 1; k++)
        centre.add(new Vector3().fromBufferAttribute(p, k));
      centre.divideScalar(stride - 1);
      if (!previous && centre.y < .035 && p.getY(last) > .3) {
        // The five rods have separate bases. Extend each into the bank.
        for (let k = j; k < j + stride; k++) p.setY(k, -.13);
        centre.y = -.13;
      } else if (!previous && centre.y > .035) {
        const seat = nearest(centre);
        const delta = seat.clone().sub(centre);
        for (let k = j; k < j + stride; k++)
          p.setXYZ(k, ...new Vector3().fromBufferAttribute(p, k).add(delta));
        centre = seat;
      }
      if (centre.y > .04) {
        // Retain a visible sliver of wood on the highest, lightest shoots.
        for (let k = j; k < j + stride; k++) {
          const r = new Vector3().fromBufferAttribute(p, k).sub(centre);
          if (r.length() < .0019) p.setXYZ(k, ...r.setLength(.0019).add(centre));
        }
      }
      if (previous) segments.push(new Line3(previous, centre));
      previous = centre;
    }
  }

  const q = leaves.attributes.position;
  for (let i = 0; i < q.count; i += 4) {
    const point = k => new Vector3().fromBufferAttribute(q, i+k);
    const stem = point(0).lerp(point(1), .5);
    const delta = nearest(stem).sub(stem);
    for (let k = 0; k < 4; k++)
      q.setXYZ(i+k, ...point(k).add(delta));
  }
}

// The live sapling material uses a 32-pixel bark strip and the full leaf atlas.
await exportTree(new URL('./hazel.glb', import.meta.url), {
  lod: .037, skirt: .125, maxTriangles: 2200, barkSize: 256, normalSize: 256,
  recipe: {
    species: 'Common Hazel', seed: 71, height: 2, radius: .064, branches: 5, forks: 3,
    start: .19, variant: 'fountain', spread: .37, lift: .55, bend: .52,
    resolution: 512, barkResolution: 512, surfaceRoots: 0, irregularity: .58, flare: .2,
    trunkNoise: .15, trunkNoiseScale: 2.5, lichen: .08, weathering: .19, tipRadius: .005,
    bark: '#816347', leaf: '#48732e', tips: '#a3c753', density: 1.24, leafSize: .192,
  },
  transform(model) {
    const [wood, leaves] = model.children.map(m => m.geometry);
    for (const g of [wood, leaves]) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i), t = y / 2.1;
        const arc = .62 + .5*Math.sin(t*Math.PI*.72);
        // Snap the collar seam to the soil for the shared root skirt.
        const h = Math.abs(y) < 1e-8 ? 0 : y;
        p.setXYZ(i, p.getX(i)*arc - .16*t*t, h, p.getZ(i)*arc);
      }
    }
    seatTwigs(wood, leaves);
    const p = leaves.attributes.position;
    let reach = 0, height = 0;
    for (let i = 0; i < p.count; i++) {
      reach = Math.max(reach, Math.hypot(p.getX(i), p.getZ(i)));
      height = Math.max(height, p.getY(i));
    }
    for (const g of [wood, leaves]) g.scale(.8/reach, 2.05/height, .8/reach);
  }
});
