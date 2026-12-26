// Small fragments spread downhill or run in low bars at the waterline.
// Everything here fits beneath a step. Past the walker's surroundings they
// wear a plainer shape, and the smallest are the first to go.
import * as THREE from 'three';
import { Rand, clamp, lerp, place, smooth } from '../../../valley-01/util.js';
import { melt } from '../leaf.js';
import { LAKE } from './geography.js';
import { mineral, stoneShape } from './mineral.js';
import { crag } from './relics.js';

const {abs, atan2, cos, sin, max, min, floor, hypot}=Math;
const CELL=6;

// For chips shallower than the relief of the soil, use the actual triangle
// under the centre. Its diagonal matches the one in tiles.js.
export function footing(land,x,z,step,n) {
  const u=x/step-floor(x/step), v=z/step-floor(z/step);
  const a=x-step*u, b=z-step*v, east=land.height(a+step,b), south=land.height(a,b+step);
  if (u+v<=1) {
    const h=land.height(a,b);
    n.set(h-east,step,h-south).normalize();
    return h+(east-h)*u+(south-h)*v;
  }
  const h=land.height(a+step,b+step);
  n.set(south-h,step,east-h).normalize();
  return h+(south-h)*(1-u)+(east-h)*(1-v);
}

export function createScree({parent,land,noise,room,seed,Q,mats,seasons,bare},spacing) {
  const phone=Q.name==='phone', high=Q.name==='high', reach=phone ? 26 : high ? 62 : 46, near=phone ? 9 : high ? 24 : 16;
  const cap=phone ? 128 : high ? 380 : 235, share=w=>clamp(3.1*w,.45,1); // of the reach, for a stone w metres wide
  const coat=melt(crag(mineral(mats.rock),seasons),[reach*.8,reach,reach*.04],'clamp(3.1*length(instanceMatrix[0].xyz), .45, 1.)');
  const piles=Array.from({length:6},(_,i)=>{
    const far=i>2, rows=far ? 3 : phone ? 4 : 5, cols=far ? 6 : 8;
    const m=new THREE.InstancedMesh(stoneShape(noise,seed+41*(i%3),rows,cols),coat,far ? cap*2 : cap);
    m.name='shore-and-scree'; m.castShadow=!far && (!phone || i===0); m.receiveShadow=true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled=false;
    m.matrixAutoUpdate=false; m.count=0; parent.add(m); return m;
  });
  const cells=new Map(), n=new THREE.Vector3();
  function scatter(i,j) {
    const R=Rand(seed*71+i*3571+j*1597), list=[];
    for (let k=0;k<6;k++) {
      const x=(i+R())*CELL, z=(j+R())*CELL;
      if (z>-86) continue;
      const {y,level,trail,half,snow,pool}=land.probe(x,z);
      const depth=max(level,LAKE)-y, bank=smooth(.92,0,abs(depth)), shoulder=trail-half;
      if (depth>.55 || shoulder<-.38 || pool<.89 || room(x,z)<0) continue;
      if (land.beds?.height(x,z)>y) continue;
      footing(land,x,z,spacing,n);
      const slope=smooth(.94,.48,n.y);
      const edge=smooth(1.7,.45,abs(shoulder)), f=land.season(x,z,snow);
      if (snow>.55 && slope<.4 && pool<1.38 || f.mineral>.68 && pool<1.29) continue;
      const patch=noise.n2(x*.117,z*.117);
      if (R()>.038+.69*bank+.45*slope+.29*f.hot+.18*edge+.30*patch-.07*snow) continue;
      if (bare.some(b=>abs(b.x-x)<b.r && (b.x-x)**2+(b.z-z)**2<b.r*b.r)) continue;
      const a=atan2(n.x,n.z)+R.gauss()*.39, c=cos(a), s=sin(a);
      const scale=min(.11+max(0,shoulder)*.47,R.range(.13,.25)+bank*.28+slope*.15);
      const count=R.range(2,7);
      for (let m=0;m<count;m++) {
        const out=m ? R.gauss()*(scale+.42) : 0, down=m ? R.range(-.21,1.7)*scale : 0;
        const X=x+out*c+down*s, Z=z-out*s+down*c;
        if (room(X,Z)<0) continue;
        const width=min(m ? scale*R.range(.15,.64) : scale,.48);
        const h=min(.22,width*R.range(.33,.68));
        const bed=footing(land,X,Z,spacing,n), drown=lerp(.13,.38,slope);
        const q=place(X,bed-h*drown,Z,a+R.gauss()*.67,width,n,.93,h,width*R.range(.48,.96));
        list.push({x:X,z:Z,kind:floor(R()*3),q,to:(reach*share(width)+2)**2});
      }
    }
    return list;
  }
  let lastX=Infinity,lastZ=Infinity;
  return {
    update(x,z) {
      if (hypot(x-lastX,z-lastZ)<1.9) return;
      lastX=x; lastZ=z;
      const range=reach+5, keep=new Set(), found=[];
      for (let i=floor((x-range)/CELL);i<=floor((x+range)/CELL);i++)
        for (let j=floor((z-range)/CELL);j<=floor((z+range)/CELL);j++) {
          const key=i+1024*j;
          keep.add(key);
          if (!cells.has(key)) cells.set(key,scatter(i,j));
          for (const p of cells.get(key)) {
            p.d=(p.x-x)**2+(p.z-z)**2;
            if (p.d<p.to) found.push(p);
          }
        }
      for (const key of cells.keys()) if (!keep.has(key)) cells.delete(key);
      for (const m of piles) m.count=0;
      // When a gravel bar fills a batch, keep the closest pieces.
      found.sort((a,b)=>a.d-b.d);
      for (const p of found) {
        let m=piles[p.kind];
        if (p.d>near*near || m.count>=cap) m=piles[p.kind+3];
        if (m.count<m.instanceMatrix.count) m.setMatrixAt(m.count++,p.q);
      }
      for (const m of piles) {
        m.visible=m.count>0;
        if (m.visible) m.instanceMatrix.needsUpdate=true;
      }
    },
  };
}
