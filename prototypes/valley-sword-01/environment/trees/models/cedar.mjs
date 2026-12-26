import { exportTree } from './generate.mjs';

function blend(x, start, end) {
  const t = Math.min(1, Math.max(0, (x - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

await exportTree(new URL('./cedar.glb', import.meta.url), {
  lod: .091, barkSize: 768, normalSize: 512, skirt: .72, maxTriangles: 18000,
  recipe: {
    species: 'Cedar of Lebanon', seed: 327, height: 19.8, radius: .457,
    branches: 23, forks: 8, start: .225, spread: .309, lift: .104, bend: .13,
    leaf: '#335b4d', tips: '#88aa7b', bark: '#81604a', ridges: 1.41,
    resolution: 1024, barkResolution: 1024, flare: .83, trunkNoise: .24,
    surfaceRoots: .28, irregularity: .79, density: 1.65, leafSize: .248,
  },
  transform(model) {
    // Shape the wood and its needle sprays together so the shoots keep their anchors.
    for (const { geometry } of model.children) {
      const p = geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        // Keep the walkable section centred. Let the bole thicken at the first limbs.
        const waist = blend(y, 0, 1.3) * (1 - blend(y, 1.75, 3));
        const bole = blend(y, 2.1, 4) * (1 - blend(Math.hypot(x, z), .6, 3));
        // Alternate the long arms, then spread the crown towards the light.
        const arm = Math.tanh((x + .5 * z) / 3);
        const width = 1 - .016 * waist + .17 * bole
          + .16 * arm * Math.sin(y * .62) + .37 * blend(y, 11, 16);
        const drift = blend(y, 8, 17);
        const shelf = .155 * Math.sin((y - 3.85) * 1.76) + .30 * arm * Math.cos(y * .83);
        const rise = shelf * (1 - blend(y, 14.6, 16.3)) - .3 * Math.max(0, y - 16.35);
        p.setXYZ(i,
          x * width + .028 * waist + 1.35 * drift,
          y + blend(y, 2.5, 4) * (rise + .12 * arm + .22),
          z * width - .075 * waist - .61 * drift);
      }
    }
  }
});
