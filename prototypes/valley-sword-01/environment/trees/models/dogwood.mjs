import { Line3, Vector3, Float32BufferAttribute, Uint8BufferAttribute } from 'three';
import { exportTree } from './generate.mjs';

// The simplified Common Dogwood frame has two segments per cane and one
// segment per fork. Reseat the forks on the remaining arches, extend every
// cane into the bank, and leave the buried root geometry out of the mesh.
function branches(wood) {
  const pos = wood.attributes.position, faces = wood.index.array;
  const twigs = [], indices = [], vertices = [];
  let cane;
  for (let i = 0; i < faces.length;) {
    const start = i, first = faces[i], stride = faces[i+5] - first;
    let last = first;
    while (i < faces.length && faces[i] <= last) {
      last = faces[i+2];
      i += 6;
    }
    const path = [];
    for (let j = first; j <= last; j += stride) {
      const centre = new Vector3();
      for (let k = j; k < j + stride - 1; k++) centre.add(new Vector3().fromBufferAttribute(pos,k));
      path.push(centre.divideScalar(stride - 1));
    }
    if (path.length > 2 && path.at(-1).y < .045) continue;
    const offset = first - vertices.length;
    for (let k = start; k < i; k++) indices.push(faces[k] - offset);
    for (let k = first; k <= last; k++) vertices.push(k);
    if (path.length === 3) {
      cane = path;
      for (let j = first; j < first + stride; j++) pos.setY(j,-.13);
      path[0].y = -.13;
      const bend = path[2].clone().multiplyScalar(-.09).setY(.056);
      for (let j = first + stride; j < first + 2 * stride; j++)
        pos.setXYZ(j, ...new Vector3().fromBufferAttribute(pos,j).add(bend));
      path[1].add(bend);
    } else {
      if (path.length !== 2 || !cane) throw Error('Unexpected dogwood branch grid');
      const [base, tip] = path;
      const [a,b] = [0,1].map(k => new Line3(cane[k],cane[k+1]).closestPointToPoint(base,true,new Vector3()));
      const seat = a.distanceTo(base) < b.distanceTo(base) ? a : b;
      twigs.push(new Line3(seat,tip));
      // Leave enough width to read the copper-red shoot between the leaves.
      for (let j = first; j <= last; j++) {
        const end = j - first >= stride;
        const v = new Vector3().fromBufferAttribute(pos,j).sub(end ? tip : base);
        v.setLength(Math.max(v.length(), end ? .0018 : .003));
        pos.setXYZ(j,...v.add(end ? tip : seat));
      }
    }
  }
  for (const name of ['position','normal','uv','color']) {
    const { array, itemSize } = wood.attributes[name];
    const packed = vertices.flatMap(j => [...array.subarray(j * itemSize, (j+1) * itemSize)]);
    wood.setAttribute(name,new Float32BufferAttribute(packed,itemSize));
  }
  wood.deleteAttribute('tangent');
  wood.setIndex(indices);
  return twigs;
}

// Draw the individual blades and four-petalled flowers from the dogwood atlas.
// Each pair turns a quarter turn from the previous pair along the shoot.
function dress(geometry,twigs,seed) {
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const p = [], n = [], c = [], w = [], uv = [], indices = [];
  const up = new Vector3(0,1,0);
  function card(base, axis, edge, normal, tint, phase, flower) {
    const i = p.length / 3, v = flower ? .5 : 0;
    for (let k = 0; k < 4; k++) {
      const side = k % 2, tip = k > 1;
      p.push(...base.clone().addScaledVector(edge,side-.5).addScaledVector(axis,+tip));
      n.push(...normal);
      c.push(...tint.clone().multiplyScalar(tip ? 1.1 : .83));
      uv.push(side ? .497 : .003, v + (tip ? .495 : .008));
      w.push(!flower && tip ? 38 : 0,phase,0,0);
    }
    indices.push(i,i+1,i+3,i,i+3,i+2);
  }
  const heads = [];
  for (const twig of twigs) {
    const dir = twig.delta(new Vector3()).normalize();
    const phase = Math.floor(rand()*256);
    const out = twig.end.clone().setY(0).normalize();
    const side = dir.clone().cross(up).normalize().applyAxisAngle(dir,rand()*3);
    const light = .78 + .12*twig.end.y + .25*rand();
    const count = Math.max(3,Math.round(twig.distance()/.071));
    for (let j = 0; j < count; j++) {
      const t = 1 - (j + rand()*.16)/count;
      const base = twig.at(t,new Vector3());
      side.applyAxisAngle(dir,1.42+.3*rand());
      for (const sign of [-1,1]) {
        const axis = side.clone().multiplyScalar(sign).addScaledVector(dir,.47+.51*t);
        axis.y = Math.max(-base.y*2,axis.y*.5 + .49*rand() - .22);
        axis.normalize();
        const edge = axis.clone().cross(up).normalize().applyAxisAngle(axis,rand()*1.8-.9);
        const normal = edge.clone().cross(axis).addScaledVector(out,.38).normalize();
        const length = (.16+.064*rand()) * (1-.09*t*t) * Math.min(1,.73+base.y);
        const tint = new Vector3(.78+rand()*.24,.94+rand()*.13,.68+rand()*.28).multiplyScalar(light);
        card(base,axis.multiplyScalar(length),edge.multiplyScalar(length*.64),normal,tint,phase,false);
      }
    }
    // A few exposed tips carry shallow, outward-facing cream flower heads.
    if (twig.end.y > .5 && rand() < .62 && heads.every(pt => pt.distanceTo(twig.end) > .3)) {
      heads.push(twig.end);
      const axis = up.clone().addScaledVector(out,.5+rand()*.5).normalize();
      const around = axis.clone().cross(up).normalize();
      for (let j = 0; j < 4; j++) {
        around.applyAxisAngle(axis,1.45+.2*rand());
        const normal = axis.clone().addScaledVector(around,.5).normalize();
        const edge = normal.clone().cross(around).normalize();
        const direction = edge.clone().cross(normal);
        const size = .067+.016*rand();
        const start = twig.end.clone().addScaledVector(direction,-size*.19);
        card(start,direction.multiplyScalar(size),edge.multiplyScalar(size),normal,new Vector3(.96,.96,.93),phase,true);
      }
    }
  }
  for (const [name,data,size] of [['position',p,3],['color',c,3],['normal',n,3],['uv',uv,2]])
    geometry.setAttribute(name,new Float32BufferAttribute(data,size));
  geometry.setAttribute('wind',new Uint8BufferAttribute(w,4,true));
  geometry.setIndex(indices);
}

await exportTree(new URL('./dogwood.glb', import.meta.url), {
  lod: .028, barkSize: 192, normalSize: 128, skirt: false, dress: false, trim: false, maxTriangles: 2100,
  recipe: {
    species: 'Common Dogwood', seed: 79, height: 1.17, radius: .04, branches: 7, forks: 5,
    start: .19, variant: 'fountain', spread: .62, lift: .5, bend: .67,
    resolution: 512, barkResolution: 512, surfaceRoots: 0, irregularity: .79, flare: .18,
    trunkNoise: .1, lichen: .07, weathering: .21, tipRadius: .004,
    bark: '#963c31', leaf: '#476923', tips: '#fff5dd', density: 1.1, leafSize: .44,
    organ: 'native', branchCards: 'crossed', cardLeaves: 9,
  },
  transform(model,recipe) {
    const [wood,crown] = model.children.map(m => m.geometry);
    dress(crown,branches(wood),recipe.seed);
    const p = crown.attributes.position;
    let radius = 0, height = 0;
    for (let i = 0; i < p.count; i++) {
      radius = Math.max(radius,Math.hypot(p.getX(i),p.getZ(i)));
      height = Math.max(height,p.getY(i));
    }
    for (const g of [wood,crown]) g.scale(.96/radius,1.15/height,.96/radius);
  },
});
