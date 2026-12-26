import { Float32BufferAttribute, Uint8BufferAttribute, Vector3 } from 'three';
import { exportTree } from './generate.mjs';

// Young spruce for the heath, shaded thickets and the spray above the spring.
await exportTree(new URL('./spruce.glb', import.meta.url), {
  // The contact shader packs the young bark into a 32px strip below the
  // 512px needles. Keep the two source bark maps smaller than the foliage.
  lod: .006, barkSize: 256, normalSize: 256, skirt: .125, maxTriangles: 2000,
  recipe: {
    species: 'Blue Spruce', seed: 750, height: 1.695, radius: .022, tipRadius: .06,
    branches: 40, forks: 1, start: .104, spread: .212, lift: .09, bend: .04,
    droop: .23, irregularity: .62, flare: .34, surfaceRoots: 0, baseRoots: 'off', trunkNoise: .15,
    leaf: '#285953', tips: '#94ba58', bark: '#816347', ridges: 1.2,
    leafSize: .107, density: 1.12, resolution: 512, barkResolution: 256,
  },
  transform: whorls,
});

function whorls(model, { seed, branches }) {
  const wood = model.children[0].geometry, leaves = model.children[1].geometry;
  const pos = wood.attributes.position, uv = leaves.attributes.uv;
  const up = new Vector3(0, 1, 0);
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const point = i => new Vector3().fromBufferAttribute(pos, i);
  const centre = (i, sides) => {
    const p = new Vector3();
    for (let k = 0; k < sides; k++) p.add(point(i+k));
    return p.divideScalar(sides);
  };

  // At this reduction the trunk has 12 rings of 8 sides plus the seam.
  // Each bough has three 4-vertex rings, a cap and one short secondary fork.
  // Preserve the main wood and replace the fine twigs with TreeGen's own
  // needle atlas. Free the top of the leader above the last whorl.
  const trunk = 12 * 9, stride = 28;
  const trunkIndices = 8 * 11 * 6, boughIndices = 3 * 2 * 6, indexStride = 60;
  if (pos.count !== trunk + stride * branches || wood.index.count !== trunkIndices + indexStride * branches)
    throw Error('Unexpected spruce skeleton');
  const height = 1.7, stretch = height / centre(trunk - 9, 8).y;
  for (let i = 0; i < trunk; i++) pos.setY(i, pos.getY(i) * stretch);
  const axis = Array.from({ length: 12 }, (_, k) => centre(k*9, 8));
  const keep = Array.from({ length: trunk }, (_, k) => k);
  const indices = [...wood.index.array.slice(0, trunkIndices)];
  const p = [], n = [], c = [], wind = [], tex = [], faces = [];

  function spray(root, dir, length, roll, tint, fresh) {
    const first = p.length / 3;
    const edge = dir.clone().cross(up).normalize().applyAxisAngle(dir, roll);
    const light = root.clone().setY(.25).normalize().addScaledVector(dir,.46).addScaledVector(up,.58);
    const width = length * (.49 + rand() * .18);
    const tile = Math.floor(rand() * uv.count / 4) * 4;
    const phase = Math.floor(rand() * 256);
    for (let k = 0; k < 4; k++) {
      const tip = k > 1, side = k % 2 ? 1 : -1;
      p.push(...root.clone().addScaledVector(dir, tip ? length : 0).addScaledVector(edge, side * width * .5));
      n.push(...light.clone().addScaledVector(edge,.35*side).normalize());
      const level = tint * (tip ? 1.09 : .63);
      c.push(level * (tip && fresh ? 1.3 : .86), level, level * (fresh ? .75 : 1.07));
      tex.push(uv.getX(tile+k),uv.getY(tile+k));
      wind.push(tip ? 190 : 0, phase, 0, 0);
    }
    faces.push(first, first+1, first+3, first, first+3, first+2);
  }

  for (let j = 0; j < branches - 3; j++) {
    const i = trunk + stride*j, base = keep.length;
    const branch = [centre(i,3),centre(i+4,3),centre(i+8,3)];
    // Reattach the boughs to the reduced trunk before dressing each shoot.
    const y = branch[0].y, level = y / height;
    const ring = axis.findIndex(a => a.y >= y);
    const low = axis[ring-1], high = axis[ring];
    const anchor = low.clone().lerp(high, (y - low.y) / (high.y - low.y));
    const shift = anchor.clone().sub(branch[0]);
    for (let k = 0; k < 12; k++) {
      keep.push(i+k);
      pos.setXYZ(i+k,...point(i+k).add(shift));
    }
    const start = trunkIndices + j * indexStride;
    for (const a of wood.index.array.subarray(start, start + boughIndices)) indices.push(base+a-i);
    branch.forEach(q => q.add(shift));
    const outward = branch[2].clone().sub(anchor).setY(0);
    const reach = outward.length();
    outward.normalize();
    const length = (.145 + rand()*.07) * (1 - .79 * level**3);
    const count = 11 + Math.floor(reach*25);
    const shade = .8 + rand() * .35 + .10*level;
    for (let k = 0; k < count; k++) {
      const t = (k + rand()) / count, side = k%2 ? 1 : -1;
      const root = t < .32 ? anchor.clone().lerp(branch[1],t/.32)
        : branch[1].clone().lerp(branch[2], (t-.32)/.68);
      const dir = outward.clone().applyAxisAngle(up, side * (.55 + .72*rand()) * (1-.6*t**3));
      dir.y = (.64*rand()-.45) + .26*t + .69*level**2;
      spray(root,dir.normalize(),length*(.72 + rand()*.48),side*(.12+1.28*rand()),shade*(.8 + .27*t),t>.81);
    }
    const end = outward.clone().setY(.13+.33*rand()+level**2).normalize();
    for (const roll of [.1,1.52]) spray(branch[2],end,length*1.14,roll,shade*1.13,true);
  }

  for (const name of ['position','normal','uv','color']) {
    const attr = wood.attributes[name];
    const data = keep.flatMap(i=>[...attr.array.subarray(i*attr.itemSize,(i+1)*attr.itemSize)]);
    wood.setAttribute(name,new Float32BufferAttribute(data,attr.itemSize));
  }
  wood.setIndex(indices);
  for (const [name, data, size] of [['position',p,3],['normal',n,3],['uv',tex,2],['color',c,3]])
    leaves.setAttribute(name,new Float32BufferAttribute(data,size));
  leaves.setAttribute('wind',new Uint8BufferAttribute(wind,4,true));
  leaves.setIndex(faces);
}
