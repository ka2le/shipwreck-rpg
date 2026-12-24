// Yew sprays bow in two directions over a branch. No camera-facing geometry.
// The lowest tier also gets individual needle-bearing shoots at hand height.
import {DataTexture, Vector3, DoubleSide, Mesh, MeshStandardMaterial, RepeatWrapping,
  SRGBColorSpace, TextureLoader, Vector2} from 'three';
import {Geo, TAU, sweep} from '../../../prototypes/valley-01/util.js';

// Keep the full silhouette and collision visible even during a slow or
// interrupted download. Each fallback cell is a tapered needle spray.
function fallback() {
  const n = 128, data = new Uint8Array(4*n*n);
  for (const [u,v,size] of atlas) {
    const side = n*size;
    for (let y=0; y<side; y++) for (let x=0; x<side; x++) {
      const t = y/side, a = Math.abs(x/side-.5);
      if (a > .46*(1-t) || a>.033 && (y+Math.floor(a*17))%4===0) continue;
      const offset = (x+u*n+(y+n*(1-v-size))*n)*4;
      data.set(v===.75 ? [141,92,51,255] : [63,97,51,255],offset);
    }
  }
  const map = new DataTexture(data,n,n);
  map.colorSpace = SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

export function surfaces() {
  const wood = new MeshStandardMaterial({
    name: 'Yew · peeling bark', vertexColors: true, roughness: .88, color:0x805038,
    normalScale: new Vector2(.85, .85)
  });
  const leaves = new MeshStandardMaterial({
    name: 'Yew · needles and ferns', vertexColors: true, roughness: .95,
    map: fallback(), alphaTest: .39, side: DoubleSide
  });
  const moss = new MeshStandardMaterial({
    name: 'Yew · moss', vertexColors: true, roughness: 1,
    color:0x59612c, alphaTest: .37
  });
  const loader = new TextureLoader();
  async function paint(material, url, key='map') {
    if (typeof document==='undefined') return;
    const map = await loader.loadAsync(url.href).catch(()=>null);
    if (!map) return;
    map.wrapS = map.wrapT = RepeatWrapping;
    map.anisotropy = 4;
    if (key==='map') {
      map.colorSpace = SRGBColorSpace;
      material.color.set(0xffffff);
    }
    material[key]?.dispose();
    material[key] = map;
    material.needsUpdate = true;
  }
  const ready = Promise.all([
    paint(wood,new URL('./yew.webp',import.meta.url)),
    paint(wood,new URL('./relief.webp',import.meta.url),'normalMap'),
    paint(leaves,new URL('./sprays.webp',import.meta.url)),
    paint(moss,new URL('./velvet.webp',import.meta.url))
  ]);
  return {wood, leaves, moss, ready};
}

export function batch(parent, name, geometry, material) {
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Each atlas cell is stored from tip to stem.
const atlas = [[0,0,.5], [.5,0,.5], [0,.5,.5], [.5,.5,.25],
  [.75,.5,.25], [.5,.75,.25], [.75,.75,.25]];
export function frond(g, kind, base, angle, rise, length, width, droop, roll, tint, rows = 3) {
  const [u,v,size] = atlas[kind], b = g.count;
  const dx = Math.sin(angle), dz = Math.cos(angle);
  const sx = -dz*Math.cos(roll), sy = Math.sin(roll), sz = dx*Math.cos(roll);
  for (let i=0; i<=rows; i++) {
    const t = i/rows, h = rise - droop*t, slope = h - droop*t;
    const ao = tint*(.6 + .47*t);
    for (const s of [-1,0,1]) {
      const w = s*width*.5, fold = Math.abs(w)*.18;
      const n = new Vector3(sy*dz-sz*slope+sx*s*.15, sz*dx-sx*dz, sx*slope-sy*dx+sz*s*.15).normalize();
      g.v(base.x+dx*length*t+sx*w, base.y+h*length*t+sy*w-fold, base.z+dz*length*t+sz*w,
        n.x,n.y,n.z, u+size*(.5+.494*s),1-v-size*(.968-.958*t), [ao,ao,ao]);
      if (s<1 && i<rows) {
        const a = b + 3*i + s+1;
        g.tri(a,a+1,a+3);
        g.tri(a+1,a+4,a+3);
      }
    }
  }
}

export function crown(parent, timber, leaves, rng, light) {
  const g = new Geo({color:3});
  // Low branches rise clear of the trunk, then trail under their own weight.
  // Pairs of sub-branches break the horizontal outline of the higher whorls.
  function fan(p, angle, scale, low) {
    const n = low ? 5 : light ? 3 : 5;
    for (let i=0; i<n; i++) {
      const a = angle + rng.range(-1.6,1.6);
      const size = rng.range(.73,1.25)*scale;
      const berries = low && rng()<.28;
      frond(g, berries ? 1 : 0, p, a, rng.range(.04,.79),
        size, size*rng.range(.83,1.24), rng.range(.38,.83),
        rng.range(-.92,.98), rng.range(.58,1.31), low ? 4 : 2);
    }
    if (low) {
      for (let i=0; i<(light ? 2 : 4); i++) {
        const a = angle+rng.range(-2.2,2.2);
        frond(g,4,p,a,rng.range(-.58,.74),rng.range(.21,.41),.17,.43,
          rng.range(-1.5,1.5),rng.range(.78,1.4),2);
      }
    }
  }
  function twig(p, a, len, radius, dy, low, primary) {
    const pts = [p], n = primary ? 9 : 5;
    const bend = rng.range(-.61,.61);
    for (let i=1; i<=n; i++) {
      const t = i/n;
      a += bend/n + rng.range(-.23,.23);
      p = p.clone().addScaledVector(new Vector3(Math.sin(a),dy+.38-.81*t+rng.range(-.16,.19),Math.cos(a)),len/n);
      pts.push(p);
      if (primary && i>=3 && i<=8 && (low || !light || i%2)) {
        const side = i%2 ? 1 : -1;
        twig(p,a+side*rng.range(.5,1.38),len*(1.55-t)*rng.range(.34,.52),
          radius*(1.32-t)*.51, rng.range(-.04,.39),low,false);
      }
      if (i===n || (!primary && (i===3 || (low && i===2)))) fan(p,a,low?.72:1.04,low);
    }
    sweep(timber,pts,(t,q)=>radius*(1.03-.99*t)*(1+.11*Math.cos(3*q+t*7)),
      primary ? 8 : 4, (t,u,l)=>[u,l],
      (t,a)=>{ const c = .54+.19*Math.cos(a); return [[c,c,c]]; });
  }
  for (const [x,y,z,a,len,radius,dy] of [
    [.33,2.51,.18,.99,3.3,.24,.13], [-.36,2.83,.21,-1.15,3.21,.19,.04],
    [-.18,3.21,.06,-.07,1.93,.14,-.23], [.24,3.3,-.17,2.37,3.1,.2,.2],
    [-.34,3.2,-.18,-2.62,3.67,.24,.09]
  ]) twig(new Vector3(x,y,z),a,len,radius,dy,true,true);

  for (let i=0; i<20; i++) {
    const t = i/19, a = TAU*.382*i;
    const y = 3.55+3.67*t;
    const x = .42*y/7.87-.28*Math.sin(y*.78)+.11*Math.sin(2.42*y);
    twig(new Vector3(x,y,-.12),a,3.55-2.27*t+rng.range(-.34,.46),
      .245-.16*t,.23+.5*t,false,true);
  }
  batch(parent,'Needled crown',g.build(),leaves).castShadow = true;
}
