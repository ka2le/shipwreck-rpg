import { Vector3, Float32BufferAttribute, Uint8BufferAttribute } from 'three';
import { exportTree } from './generate.mjs';

await exportTree(new URL('./spire.glb', import.meta.url), {
  lod: .056, barkSize: 896, normalSize: 512, maxTriangles: 18000,
  recipe: {
    species: 'Subalpine Fir', seed: 5629, height: 16.4, radius: .39, branches: 43, forks: 4,
    start: .247, spread: .115, lift: .06, bend: .08, droop: .48,
    trunkNoise: .054, trunkNoiseScale: 1.1, surfaceRoots: .25, barkType: 'plate', flare: .6,
    density: 1.91, leafSize: .147, leaf: '#294c40', tips: '#79aa87',
    bark: '#816e5d', ridges: 1.12, resolution: 1024, barkResolution: 1024,
  },
  transform(model) {
    const [wood, leaves] = model.children;
    const pos = wood.geometry.attributes.position;
    for (let i=0; i<pos.count; ++i) pos.setXYZ(i, ...hang(new Vector3().fromBufferAttribute(pos,i)));
    sprays(leaves.geometry);
  }
});

// Narrow and bunch the whorls. Let older, longer branches hang lowest.
// Move their shoot anchors by exactly the same amount.
function hang(point) {
  const {x, y, z} = point;
  const offset = Math.max(0, Math.hypot(x, z) - .4) * Math.min(1, Math.max(0, y - 2));
  const lean = Math.sin(y*1.65 + Math.atan2(x, z)*2);
  const tier = (y-3.85)*2.57 + .44*Math.cos(Math.atan2(z,x));
  const width = 1 - offset * (.067 - .022*lean - .041*Math.cos(tier));
  const sweep = offset*(.465 + .095*lean) + Math.sin(tier)*.27 * Math.min(1,offset);
  return point.set(x*width - .04, y - sweep, z*width);
}

// Branch tips catch the light edge-on. Turn a second, smaller spray around
// the most exposed shoots, keeping their original phase and wind gradient.
function sprays(geo) {
  const {position, normal, color, uv, wind} = geo.attributes;
  const p = [], n = [], c = [], u = [], w = [], indices = [];
  const point = i => new Vector3().fromBufferAttribute(position, i);
  const up = new Vector3(0,1,0);
  for (let i=0; i<position.count; i+=4) {
    const pivot = ((uv.getX(i) < .5 ? .25 : .75) - uv.getX(i)) / (uv.getX(i+1) - uv.getX(i));
    const base = hang(point(i).lerp(point(i+1), pivot));
    const tip = hang(point(i+2).lerp(point(i+3), pivot));
    const direction = tip.clone().sub(base).normalize();
    const side = point(i+1).sub(point(i));
    const width = side.length() * .85;
    side.addScaledVector(direction, -direction.dot(side)).normalize();
    const outer = Math.hypot(base.x,base.z) > 1.55 - .067*base.y;
    const shoots = base.y > 14 || (outer && i%12) ? 2 : 1;
    for (let k=0; k<shoots; k++) {
      const first = p.length/3;
      const end = tip.clone().lerp(base, .24*k);
      if (k) {
        side.applyAxisAngle(direction, 1.4);
        end.addScaledVector(up, -.18*base.distanceTo(tip));
      }
      for (let j=i; j<i+4; j++) {
        const along = j >= i+2;
        const axis = (j%2 - pivot) * width * (1-.18*k);
        const light = new Vector3().fromBufferAttribute(normal,j).addScaledVector(direction,.22);
        p.push(...(along ? end : base).clone().addScaledVector(side, axis));
        n.push(...light.normalize());
        u.push(uv.getX(j),uv.getY(j));
        c.push(...new Vector3().fromBufferAttribute(color,j).multiplyScalar((along ? 1.08 : .82)*(1-.16*k)));
        w.push(...wind.array.subarray(j*4,j*4+4));
      }
      indices.push(first, first+1, first+3, first, first+3, first+2);
    }
  }
  for(const [name, data, size] of [['position',p,3],['normal',n,3],['color',c,3],['uv',u,2]])
    geo.setAttribute(name,new Float32BufferAttribute(data,size));
  geo.setAttribute('wind',new Uint8BufferAttribute(w,4,true));
  geo.setIndex(indices);
}
