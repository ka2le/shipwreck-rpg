// The loose stones of the valley at three resolutions. A stone changes model, and in the end lets go, by how
// large it still is in the picture. A pebble does so nearby, a block the size of a hut half a kilometre away.
import * as THREE from 'three';
import { melt } from '../leaf.js';
import { STEP } from '../vegetation.js';
import { seasonal } from './habitat.js';
import { looseStone, mineral, seatedStones } from './mineral.js';

const { floor, hypot, max, min }=Math;
// Rows of each model and the distance it serves up to, in radii of the stone. Every model holds on until
// the next one stands complete behind it.
const TIERS={
  high:[[18,68],[9,190],[6,400]],
  low:[[13,46],[8,130],[5,275]],
  phone:[[9,30],[7,84],[5,170]],
};
const HORIZON=640, SHAPES=8;

export function createBoulders({ rocks, land, Q, seed, rock, seasons, parent, near }) {
  const seats=seatedStones(rocks,land), grey=seasonal(mineral(rock),seasons,{snow:.95});
  let from=0;
  const tiers=TIERS[Q.name].map(([rows,to],i)=>{
    const band=to*(i<2 ? .16 : .3), tier={ from, to, m:melt(grey,[to-band,to,0],true) };
    tier.batches=Array.from({length:SHAPES},(_,k)=>{
      const cap=i<2 ? 90 : 220, b=new THREE.InstancedMesh(looseStone(land.noise,seed+7*k,rows,k),tier.m,cap);
      b.name=i ? 'valley-stones-far' : 'valley-stones'; b.receiveShadow=true; b.frustumCulled=b.matrixAutoUpdate=false; b.count=0; b.cap=cap;
      b.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(b); return b;
    });
    from=to-band;
    return tier;
  });
  // From knee height down to the smallest that lifts a foot, somebody who climbs can stand on every one of them.
  if (land.holds) for (let i=0; i<rocks.x.length; i++) if (rocks.h[i]>.22) land.holds.stone(tiers[0].batches[floor(rocks.v[i]*SHAPES)%SHAPES].geometry,seats,i*16);
  // The sun needs the stones behind the walker as well. They go into the shadow map alone.
  const veil=new THREE.MeshBasicMaterial({ colorWrite:false, depthWrite:false }), casters=tiers[0].batches.map(b=>{
    const c=new THREE.InstancedMesh(b.geometry,veil,160);
    c.name='valley-stone-shade'; c.castShadow=true; c.frustumCulled=c.matrixAutoUpdate=c.visible=false; c.count=0; c.cap=160;
    c.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(c); return c;
  });
  const send=(b,i)=>{ if (b.count<b.cap) b.instanceMatrix.array.set(seats.subarray(i*16,i*16+16),b.count++*16); };
  const reach=tiers[2].to, shape=i=>floor(rocks.v[i]*SHAPES)%SHAPES;
  const done=b=>{ b.visible=b.count>0; if (b.visible) { b.instanceMatrix.clearUpdateRanges(); b.instanceMatrix.addUpdateRange(0,b.count*16); b.instanceMatrix.needsUpdate=true; } };
  return {
    gather(x,z,view) {
      for (const t of tiers) for (const b of t.batches) b.count=0;
      const visit=i=>{
        const r=rocks.r[i], d=hypot(rocks.x[i]-x,rocks.z[i]-z), slack=STEP+.1, [close,...away]=tiers;
        // The snails look for a seat among all the stones close by, seen or not.
        if (d-slack<max(35,r*close.to)) send(close.batches[shape(i)],i);
        if (d-slack>r*reach || view && !view.includes(rocks.x[i],rocks.y[i],rocks.z[i],r*1.5)) return;
        for (const t of away) if (d+slack>r*t.from && d-slack<r*t.to) send(t.batches[shape(i)],i);
      };
      near(x,z,min(HORIZON,reach*2.6),visit);
      for (const t of tiers) t.batches.forEach(done);
    },
    stage(x,z,inside) {
      for (const c of casters) c.count=0;
      near(x,z,104,i=>{ if (inside(rocks.x[i],rocks.y[i],rocks.z[i],rocks.r[i]*1.5)) send(casters[shape(i)],i); });
      casters.forEach(done);
    },
    strike() { for (const c of casters) c.visible=false; },
    dispose() {
      for (const t of tiers) { t.m.dispose(); for (const b of t.batches) b.geometry.dispose(); }
      veil.dispose();
    },
  };
}
