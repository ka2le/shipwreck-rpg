// Rock in the gorge breaks in long, imperfect horizontal beds. The slabs run
// back into the cliff and grow smaller in the spray along the bottom.
import * as THREE from 'three';
import { Geo, Rand, TAU, place, smooth } from '../../../valley-01/util.js';
import { copies, crag, still } from './relics.js';
import { BRIDGE, FALLS } from './gorge.js';

export function escarpment({parent,land,root,mats,seasons,seed,Q,bare}) {
  const R=Rand(seed*71+23), g=new Geo(), group=new THREE.Group(), hanging=[], ferns=[];
  group.name='ravine'; parent.add(group);
  const half=Q.name==='phone', n=half ? 7 : 11;
  function slab(x,y,z,rx,ry,rz) {
    const rings=[[-1,.61],[-.62,.92],[.54,1],[.89,.84],[1,.48],[1,.02]], P=[];
    const turn=R()*TAU, dip=R.range(-.14,.14), slant=R.range(-.18,.18);
    for (const [t,f] of rings) for (let k=0;k<n;k++) {
      const a=turn-k*TAU/n, scale=f*R.range(.86,1.08), c=Math.cos(a), s=Math.sin(a);
      P.push(x+rx*(c*scale+slant*t),y+ry*(t+dip*c+R.range(-.06,.06)),z+rz*s*scale);
    }
    g.surface(rings.length,n,P,true,()=>[0,0],()=>[]);
  }
  for (const side of [-1,1]) {
    for (let x=FALLS.x;x<-40;x+=R.range(2,4.2)) {
      const bank=4.1*smooth(48,24,x-FALLS.x);
      const z=FALLS.z+side*(R.range(8,9.5)+bank), high=land.height(x,FALLS.z+side*(11+bank))-1;
      if (Math.abs(x-BRIDGE.x)<3) continue;
      for (let y=FALLS.pool-.75;y<high;) {
        const h=R.range(2.2,5.2);
        slab(x,y,z,R.range(2.3,4.6),h,R.range(1.7,3.8));
        y+=h*1.6;
      }
      if (high<FALLS.pool+5) continue;
      slab(x,high-1,z,R.range(2.5,4.1),2.1,3.2);
      for (let k=0;k<6;k++) {
        const X=x+R.gauss()*.94, Z=z-side*2.35;
        hanging.push(place(X,high+.19,Z,R()*TAU,R.range(.7,1.3),null,0,R.range(2.2,6)));
        ferns.push(place(X,high+.43,z-side*1.47,R()*TAU,R.range(1.5,3.5)));
      }
    }
  }
  for (let i=0;i<42;i++) {
    const z=FALLS.z+R.range(-9,9), h=R.range(1.5,5.3);
    slab(FALLS.x+R.range(-2,.4),R.range(-63,-17),z,R.range(1.4,2.8),h,R.range(1.2,2.4));
  }
  still(group,g.build(),crag(mats.rock,seasons),'gorge-cliff');
  const plants=[copies(root,group,'hanging',hanging),copies(root,group,'limb-ferns',ferns)].filter(Boolean);
  for (let x=FALLS.x;x<=-49;x+=6) bare.push({x,z:FALLS.z,r:9.5,shade:.65});
  return {group,x:BRIDGE.x,z:BRIDGE.z,reach:430,near:[[plants,60]]};
}
