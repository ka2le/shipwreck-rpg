import { Vector3 } from 'three';
import { exportTree } from './generate.mjs';

// Find the first side leader after the trunk and surface root grids.
// The alder normally forks at soil level.
function firstLeader(wood) {
  const pos = wood.attributes.position;
  let start = 0, end = 0, high = 0;
  for (let t = 0; t < wood.index.count; t += 3) {
    const [a, b, c] = wood.index.array.subarray(t, t + 3);
    if (Math.min(a, b, c) > end) {
      if (start && high > 4) return start;
      start = end + 1;
      high = 0;
    }
    end = Math.max(end, a, b, c);
    high = Math.max(high, pos.getY(a), pos.getY(b), pos.getY(c));
  }
  throw Error('Alder leaders missing');
}

function smooth(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function bend(x, y, z, rooted) {
  if (rooted) {
    // Centre the bole on the player contact cylinder. Expose the root ridges.
    const shift = smooth(y / 1.15) * smooth((3.45 - y) / 1.44);
    x += .265 * shift;
    z += .086 * shift - .11 * smooth(y / .45) * smooth((1.32 - y) / .6);
    if (y < .85) x += .04 * Math.sin(y / .85 * Math.PI);
    const push = 1 + .47 * smooth((.4 - y) / .4) * smooth((Math.hypot(x, z) - .7) / .63);
    x *= push;
    z *= push;
  } else {
    // Lift both side leaders above the player's head and bury each collar
    // inside the trunk. Move their branches and leaves together.
    const lift = smooth((6.5 - y) / 6.5);
    const collar = 1 - .49 * smooth((1.3 - y) / .88);
    x = x * collar - .096 * lift;
    z = z * collar - .18 * lift;
    y += 2.17 * lift;
  }
  // Sweep the windward crown into the light above the river, towards +X.
  const flex = Math.max(0, y - 1.85);
  const widen = smooth(flex / 3);
  x += x * .26 * widen + flex * .255 + .25 * Math.sin(flex * .71) * widen;
  z += .05 * z * widen - .18 * x * widen;
  y -= .24 * Math.max(0, x - 3) * widen;
  return new Vector3(x, y * .96, z);
}

function bankside(model) {
  const leader = firstLeader(model.children[0].geometry);
  for (const [part, mesh] of model.children.entries()) {
    const { position: p, normal } = mesh.geometry.attributes;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const rooted = part === 0 && i < leader;
      const at = bend(x, y, z, rooted);
      p.setXYZ(i, ...at);
      if (part !== 0) continue;
      // Preserve the generator's smooth bark lighting across the UV seam.
      const u = bend(x + .001, y, z, rooted).sub(at);
      const v = bend(x, y + .001, z, rooted).sub(at);
      const w = bend(x, y, z + .001, rooted).sub(at);
      const n = new Vector3().crossVectors(v, w).multiplyScalar(normal.getX(i))
        .addScaledVector(new Vector3().crossVectors(w, u), normal.getY(i))
        .addScaledVector(new Vector3().crossVectors(u, v), normal.getZ(i));
      normal.setXYZ(i, ...n.normalize());
    }
  }
}

await exportTree(new URL('./alder.glb', import.meta.url), {
  lod: .125, barkSize: 768, normalSize: 512, skirt: .7, maxTriangles: 18000,
  recipe: {
    species: 'Black Alder', seed: 2231, height: 12.9, radius: .441,
    resolution: 512, barkResolution: 1024, surfaceRoots: .68, flare: .77,
    start: .33, spread: .47, lift: .65, branches: 21, forks: 7, bend: .47,
    bark: '#625445', lichen: .47, branchCards: 'crossed', leafSize: .128, density: 1.10,
    leaf: '#325d33', tips: '#97ad51', cardFan: .92, cardLeaves: 17, cardSplits: 2, cardDroop: .14,
  },
  transform: bankside,
});
