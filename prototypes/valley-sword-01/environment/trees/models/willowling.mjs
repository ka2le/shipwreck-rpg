import { MathUtils, Vector3 } from 'three';
import { exportTree } from './generate.mjs';

await exportTree(new URL('./willowling.glb', import.meta.url), {
  lod: .046, maxTriangles: 6000, barkSize: 512, normalSize: 320, skirt: .24,
  recipe: {
    species: 'Weeping Willow', seed: 463, height: 3.49, radius: .176,
    branches: 12, forks: 5, start: .585, spread: .205, lift: .62, bend: .21, lean: .021,
    leaf: '#69853c', tips: '#d8de79', bark: '#81694b', ridges: 1.12,
    branchCards: 'crossed', density: 1.35, leafSize: .17, droop: .485,
    cardSplits: 0, cardLeaves: 19, cardFan: .91, cardDroop: .02,
    cardVariation: .13, cardAlignment: .11, cardThickness: .8,
    resolution: 512, barkResolution: 512, surfaceRoots: .18, trunkNoise: .1, flare: .41,
    tipRadius: .013, lichen: .14, barkDevelopment: .66, weathering: .29,
  },
  transform(model) {
    // Match willow leaf shape while shortening the extra terminal blades on
    // this younger tree. Each blade stays attached to its original shoot.
    const {position, uv} = model.children[1].geometry.attributes;
    const point = i => new Vector3().fromBufferAttribute(position, i);
    for (let i=0; i<position.count; i+=4) {
      if (uv.getX(i) >= .5 || uv.getY(i) >= .5) continue;
      const base = point(i).lerp(point(i+1), .5);
      for (let j=i; j<i+4; j++)
        position.setXYZ(j, ...point(j).lerp(base, .42));
    }

    // The pair of feeding trunks bend in opposite directions. Narrow the
    // attachment inside their last rings, clearing the jaws and the player.
    for (const [part, {geometry}] of model.children.entries()) {
      const {position:p, color} = geometry.attributes;
      for (let i=0; i<p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        // Match the old feeding bark at the joint with a band of shadow.
        if (!part) {
          const shade = .35 * MathUtils.smoothstep(y, 1.4, 1.66) * (1-MathUtils.smoothstep(y, 1.81, 2.26));
          color.setXYZ(i, color.getX(i)*(1-shade), color.getY(i)*(1-shade), color.getZ(i)*(1-shade));
        }
        const radial = Math.hypot(x,z);
        const spread = 1 - .16 * MathUtils.smoothstep(radial, .14, 1.22)
          - .07 * MathUtils.smoothstep(radial, 1.08, 1.52);
        if (!part && y < 1.95) {
          const join = MathUtils.smoothstep(y, 1.425, 1.645) * (1-MathUtils.smoothstep(y, 1.66, 2.02));
          const width = 1-.52*join;
          const bend = .078 * MathUtils.smoothstep(y, .75, 1.66);
          p.setXYZ(i, x*width, y, (z+bend)*width);
        } else {
          const bend = .078 * (1-MathUtils.smoothstep(y, 1.97, 2.39));
          const h = part ? y + .35 * Math.max(0, 2.2-y) : y;
          p.setXYZ(i, x*spread, h - .085*MathUtils.smoothstep(h, 2.6, 3.78), z*spread + bend);
        }
      }
    }
  },
});
