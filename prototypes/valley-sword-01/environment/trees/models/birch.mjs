import { Vector3, Float32BufferAttribute, Uint8BufferAttribute } from 'three';
import { exportTree } from './generate.mjs';

// Give each shoot a fine point outside the planes of the cutout.
// Reuse the single serrated blade in tile zero and the supporting twig's wind.
function edgeLeaves(geometry, seed) {
  const { position, normal, color, uv, wind } = geometry.attributes;
  const points = [...position.array], normals = [...normal.array], colors = [...color.array];
  const coords = [...uv.array], motion = [...wind.array], index = [...geometry.index.array];
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const up = new Vector3(0, 1, 0);
  const point = i => new Vector3().fromBufferAttribute(position, i);
  for (let i = 0; i < position.count; i += 4) {
    const center = (.25 - uv.getX(i) % .5) / (uv.getX(i+1) - uv.getX(i));
    const a = point(i).lerp(point(i+1), center);
    const b = point(i+2).lerp(point(i+3), center);
    const at = .67 + random() * .28;
    const base = a.clone().lerp(b, at);
    const out = b.clone().sub(a).normalize();
    const side = point(i+1).sub(point(i)).normalize().cross(out).multiplyScalar(random() < .5 ? 1 : -1);
    const axis = side.clone().addScaledVector(out, .45 + random() * .95).addScaledVector(up, -.64).normalize();
    const edge = side.clone().cross(axis).normalize().applyAxisAngle(axis, random() * 2.4);
    const light = new Vector3().fromBufferAttribute(normal, i).addScaledVector(side, .45).normalize();
    const size = .10 + random() * .062;
    const tint = new Vector3().fromBufferAttribute(color, i+2).multiplyScalar(.84 + .3 * random());
    const start = points.length / 3;
    const weight = wind.getX(i) * (1 - at) + wind.getX(i+2) * at;
    for (let j = 0; j < 4; j++) {
      const t = j >> 1, s = j % 2;
      points.push(...base.clone().addScaledVector(axis, size*t).addScaledVector(edge, (s-.5)*size*.78));
      normals.push(...light);
      colors.push(...tint);
      coords.push(.002 + .496*s, .002 + .496*t);
      motion.push(Math.min(255, Math.round(255*weight) + 16*t), wind.array[4*i + 1], 0, 0);
    }
    index.push(start, start+1, start+3, start, start+3, start+2);
  }
  for (const [name, data, size] of [['position', points, 3], ['normal', normals, 3], ['color', colors, 3], ['uv', coords, 2]]) {
    geometry.setAttribute(name, new Float32BufferAttribute(data, size));
  }
  geometry.setAttribute('wind', new Uint8BufferAttribute(motion, 4, true));
  geometry.setIndex(index);
}

await exportTree(new URL('./birch.glb', import.meta.url), {
  lod: .094, barkSize: 1024, normalSize: 512, maxTriangles: 18000,
  recipe: {
    species: 'Silver Birch', seed: 2716, height: 12.78, radius: .329,
    bend: .15, spread: .31, start: .217, branches: 24, forks: 8,
    lift: .405, droop: .71, irregularity: .62, tipRadius: .016,
    flare: .43, trunkNoise: .096, surfaceRoots: .22, bark: '#c9c8c0',
    lichen: .095, weathering: .7, scars: .34, barkScale: .88,
    branchCards: 'crossed', density: 1.2, leafSize: .093, cardSplits: 0,
    cardLeaves: 15, cardFan: .98, cardDroop: .09, cardVariation: .21,
    leaf: '#729839', tips: '#d8da55', resolution: 1024, barkResolution: 1024,
  },
  transform(model, recipe) {
    edgeLeaves(model.children[1].geometry, recipe.seed);
    // Offset only the upper stem and keep the lower trunk plumb.
    for (const { geometry } of model.children) {
      const pos = geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = Math.max(0, pos.getY(i) - 1.8);
        pos.setX(i, pos.getX(i) + .16 * (1 - Math.cos(y*.68)));
      }
    }
    // Deepen dark scars while retaining the silver highlights.
    const { data } = model.maps.bark.albedo.image;
    for (let i = 0; i < data.length; i += 4) {
      const gain = .55 + .45 * Math.min(1, data[i + 1] / 180);
      for (let channel = 0; channel < 3; channel++) data[i+channel] *= gain;
    }
    // Young twigs are much darker than the papery bole.
    const { color, position } = model.children[0].geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const t = Math.max(0, Math.min(1, (Math.hypot(position.getX(i), position.getZ(i))-.5)*.84));
      const base = Math.min(1, Math.max(0, position.getY(i) / 1.1));
      const k = (1 - .94 * t) * (.44 + .56 * Math.sqrt(base));
      color.setXYZ(i, k*color.getX(i), k*color.getY(i), k*color.getZ(i));
    }
  },
});
