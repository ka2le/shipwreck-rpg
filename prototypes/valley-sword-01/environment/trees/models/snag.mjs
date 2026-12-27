// Lightning-struck Scots pine at the upper treeline. Keep the TreeGen root
// flare, surface roots, weathered bark and the first six metres of the bole.
// Replace the lost crown with a torn rim and the remnant forks.
import { CatmullRomCurve3, Float32BufferAttribute, Vector3 } from 'three';
import { exportTree } from './generate.mjs';

await exportTree(new URL('./snag.glb', import.meta.url), {
  lod: .085, barkSize: 768, normalSize: 512, leaves: false, skirt: .8, maxTriangles: 7000,
  recipe: {
    species: 'Scots Pine', seed: 63, height: 11.2, radius: .406, bend: .19,
    start: .71, surfaceRoots: .24, branches: 3, forks: 2, resolution: 256,
    bark: '#aaa292', weathering: .92, lichen: .23, barkResolution: 1024,
  },
  transform: breakPine,
});

function breakPine(model, { seed }) {
  const geo = model.children[0].geometry;
  const { position, color, uv } = geo.attributes;
  const roll = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const p = [], c = [], u = [], indices = [], seams = [];
  const chain = (lo, hi, count) => {
    seams.push([hi, hi+count]);
    for (let i=0; i<count; i++) indices.push(lo+i,lo+i+1,hi+i+1, lo+i,hi+i+1,hi+i);
  };
  const vertex = (v, tint, s, t) => {
    p.push(...v);
    c.push(...tint);
    u.push(s, t);
    return p.length/3-1;
  };
  const sample = i => new Vector3().fromBufferAttribute(position, i);
  const wood = l => [l*.72, l*.79, l*.92];
  const heart = l => [l*1.12, l*.86, l*.52];

  // One grid per trunk, root or branch, each with a duplicate UV seam.
  const sides = 30, last = 24, stride = sides+1;
  if (position.getY(sides) !== 0 || !position.getY(stride)) throw Error('Unexpected pine grid');
  const rings = Array.from({length: last+1}, (_, j) => {
    let v = new Vector3();
    for (let i=0; i<sides; i++) v.add(sample(j*stride+i));
    return v.divideScalar(sides);
  });
  const point = y => {
    const j = rings.findIndex(v => v.y >= y);
    const a = rings[j-1], b = rings[j];
    return a.clone().lerp(b, (y-a.y)/(b.y-a.y));
  };

  // Hold the lower stem over the collision circle and leave the natural lean
  // higher up. The shoulder and all its branches share the original path.
  for (let j=0; j<=last; j++) {
    const center = rings[j];
    const weight = Math.max(0, Math.min(1, (center.y-.4)*1.8, (2.35-center.y)*1.6));
    for (let i=0; i<=sides; i++) {
      const k = j*stride+i, v = sample(k);
      position.setX(k,v.x*(1-.052*weight)-center.x*.8*weight);
      position.setZ(k,v.z*(1-.052*weight)-center.z*.8*weight);
    }
    center.x *= 1-.852*weight;
    center.z *= 1-.852*weight;
  }

  // A blackened groove widens through exposed strands of heartwood as it
  // reaches the break. Cool silver wood catches light along the far side.
  for (let j=0; j<=last; j++) {
    for (let i=0; i<=sides; i++) {
      const k = j*stride+i;
      const v = sample(k);
      const scar = Math.abs(i - 22 - Math.floor(.54*Math.sin(j*.6)+j*.086));
      const width = j < 3 ? 0 : j < 10 ? 1 : j < 19 ? 2 : 3;
      const erosion = .6 + .11*Math.sin(i*Math.PI/3+j*.24) + .09*Math.cos(i*Math.PI*.8);
      let tint = wood(erosion * Math.min(1, .32 + v.y*.36));
      if (width && scar <= width) {
        v.lerp(rings[j], scar ? .09 : .45);
        tint = !scar ? [.08,.057,.041] : heart(.9+.1*Math.cos(j));
      } else if (scar === width+1 && width) tint = wood(.22);
      vertex(v, tint, uv.getX(k), uv.getY(k));
    }
    if (j) chain((j-1)*stride, j*stride, sides);
    else seams.push([0,sides]);
  }

  // Pull the broken fibres apart along the grain. Separate the inner rim so
  // its normals and colour turn sharply where the weathered bark was lost.
  const heights = [6.82,7.28,7.02,6.65,6.88,6.48,6.51,6.34,6.8,6.67,
    6.93,6.68,7.54,7.8,7.24,7.12,6.77,7.21,6.64,6.56,
    6.32,6.46,6.23,6.32,6.25,6.43,6.39,6.81,6.6,6.85];
  const foot = rings[last], rim = [];
  for (let i=0; i<=sides; i++) {
    const k = last*stride+i;
    const h = heights[i%sides];
    const v = new Vector3().fromArray(p, k*3).sub(foot).multiplyScalar(1 + .26*(h-6.1));
    v.add(foot).setY(h).addScaledVector(new Vector3(-.085,0,-.128), h-6.1);
    rim.push(v);
    vertex(v, i>=20 && i<27 ? heart(.69) : wood(.76), uv.getX(k), uv.getY(k)+h-position.getY(k));
  }
  chain(last*stride,(last+1)*stride,sides);
  const edge = p.length/3;
  for (let i=0; i<=sides; i++) vertex(rim[i], heart(1), i/sides, rim[i].y);
  const pit = foot.clone().add(new Vector3(-.019,-.2,-.026));
  for (let i=0; i<=sides; i++) {
    const v = rim[i].clone().lerp(pit, .29);
    v.y = 6.16 + (v.y-6.16)*.46;
    vertex(v, heart(.43+.28*Math.sin(i*Math.PI*.8)), i/sides, v.y);
  }
  chain(edge,edge+stride,sides);
  const center = vertex(pit, heart(.16), .5, pit.y);
  for (let i=0; i<sides; i++) indices.push(edge+stride+i,edge+stride+i+1,center);

  // Root meshes follow the original stem. Retain the mossy soil shading.
  const roots = new Map();
  function root(i) {
    if (!roots.has(i)) {
      const tone = new Vector3().fromBufferAttribute(color,i).multiplyScalar(.55);
      roots.set(i, vertex(sample(i),tone,uv.getX(i),uv.getY(i)));
    }
    return roots.get(i);
  }
  let stemEnd = 0;
  for (let i=0; i<geo.index.count; i+=3) {
    const [a,b,d] = geo.index.array.subarray(i,i+3);
    if (Math.min(a,b,d)<=stemEnd) stemEnd = Math.max(a,b,d,stemEnd);
    else if (position.getY(a)<1) indices.push(root(a),root(b),root(d));
  }

  // The surviving limbs, in metres relative to their shoulder on the stem.
  // End each with a small torn cap and a pale edge, including the short stubs.
  function limb(y, path, n=7) {
    const shoulder = point(y);
    const knots = path.map(([x,y,z]) => shoulder.clone().add(new Vector3(x,y,z)));
    const curve = new CatmullRomCurve3(knots);
    const parts = 2*(knots.length-1);
    let side = new Vector3(0,0,1), length = 0, prev = knots[0];
    const rim = [];
    for (let j=0; j<=parts; j++) {
      const axis = curve.getTangent(j/parts), center = curve.getPoint(j/parts);
      side.addScaledVector(axis,-side.dot(axis)).normalize().applyAxisAngle(axis, .08);
      length += prev.distanceTo(center);
      prev = center;
      const r = (path[j>>1][3]+path[(j+1)>>1][3])*.5;
      const start = p.length/3;
      for (let i=0; i<=n; i++) {
        const a = i*2*Math.PI/n;
        const v = center.clone().addScaledVector(side.clone().applyAxisAngle(axis,a), r*(1+.09*Math.sin(3*a+j*.24)));
        const tip = j===parts;
        if (tip) {
          v.addScaledVector(axis, i===n ? rim[0].clone().sub(center).dot(axis) : r*(roll()*2.2-1));
          rim.push(v);
        }
        const light = (.66+.12*Math.sin(a)+.11*Math.cos(3*a+j*.6))*Math.min(1,.44+j*.21);
        vertex(v, tip ? heart(.84) : wood(light), i/n, length*1.5);
      }
      if (j) chain(start-n-1,start,n);
      else seams.push([start,start+n]);
    }
    const hub = vertex(knots.at(-1),heart(.9),.5,.5);
    for (let i=0; i<n; i++) {
      const a = i*2*Math.PI/n;
      vertex(rim[i],heart(1),.5+.06*Math.cos(a),.5+.06*Math.sin(a));
      indices.push(hub,hub+1+i,hub+1+(i+1)%n);
    }
  }
  limb(2.42, [[0,0,0,.135],[.3,.04,.113,.107],[.49,.18,.2,.08]],10);
  limb(2.95, [[0,0,0,.115],[-.38,-.04,-.17,.09],[-.59,-.23,-.2,.068]]);
  limb(3.43, [[0,0,0,.125],[.24,.05,-.36,.095],[.42,.09,-.91,.068],[.66,.35,-1.23,.038],[.6,.59,-1.62,.022]],10);
  limb(3.43, [[.42,.09,-.91,.044],[.21,.28,-1.15,.027],[.12,.28,-1.48,.013]]);
  limb(3.94, [[0,0,0,.16],[-.32,.08,.23,.121],[-.73,.26,.38,.096],[-1.21,.28,.46,.081],[-1.56,.42,.71,.051],[-1.72,.61,1.05,.034],[-2.15,.72,1.34,.011]],11);
  limb(3.94, [[-1.21,.28,.46,.063],[-1.52,.62,.34,.044],[-1.56,1.02,.08,.034],[-1.78,1.27,-.03,.02]]);
  limb(3.94, [[-1.56,1.02,.08,.024],[-1.45,1.36,-.11,.013],[-1.43,1.57,-.09,.009]],5);
  limb(3.94, [[-1.72,.61,1.05,.021],[-1.68,.78,1.29,.013],[-1.72,1,1.42,.008]],5);
  limb(4.44, [[0,0,0,.081],[.12,.09,.28,.055],[.41,.09,.58,.036],[.48,.19,.74,.03]]);
  limb(4.99, [[0,0,0,.141],[.28,.14,-.07,.126],[.63,.43,-.11,.09],[1.04,.47,-.25,.069],[1.41,.84,-.16,.045],[1.77,1.14,-.22,.029],[1.9,1.53,-.42,.017]],10);
  limb(4.99, [[1.04,.47,-.25,.048],[1.35,.49,-.55,.034],[1.59,.66,-.81,.023],[2.12,.68,-1.02,.015]]);
  limb(4.99, [[1.59,.66,-.81,.02],[1.68,.89,-.97,.012]],5);
  limb(4.99, [[1.77,1.14,-.22,.024],[2.02,1.24,-.11,.016],[2.27,1.41,-.09,.009]],5);
  limb(5.41, [[0,0,0,.091],[-.24,.12,-.17,.06],[-.65,.18,-.4,.039],[-.71,.56,-.63,.028]]);
  limb(5.83, [[0,0,0,.102],[-.08,.12,.19,.083],[-.38,.67,.67,.063],[-.45,.94,.81,.039]],9);

  for (const [name,data,size] of [['position',p,3],['color',c,3],['uv',u,2]])
    geo.setAttribute(name,new Float32BufferAttribute(data,size));
  geo.setIndex(indices);
  geo.deleteAttribute('normal');
  geo.computeVertexNormals();
  const normals = geo.attributes.normal;
  for (const [a,b] of seams) {
    const at = i => new Vector3().fromBufferAttribute(normals,i);
    const n = at(a).add(at(b)).normalize();
    normals.setXYZ(a,...n);
    normals.setXYZ(b,...n);
  }
}
