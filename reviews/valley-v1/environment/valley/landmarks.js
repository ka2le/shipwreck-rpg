// Places to walk toward. Each builds itself, adds its solids before any tree is planted, and says how far
// its smallest parts are worth drawing.
import * as THREE from 'three';
import { TAU, Rand, place } from '../../../../prototypes/valley-01/util.js';
import { growElder } from './elder.js';
import { layHull } from './hull.js';
import { layBones } from './bones.js';
import { raiseStones } from './stones.js';
import { copies } from './relics.js';

const { hypot }=Math;

// The old walk ends among moonbells. Small drifts of them go on beside the new trail, first on one side and
// then on the other, down to the hollow tree.
function beckon({ parent, land, solids, root, seed, Q }) {
  const walk=land.trails.find(l=>l.id==='elder-walk').pts, R=Rand(seed*59+3), group=new THREE.Group(), bells=[]; group.name='moonbell-drifts'; parent.add(group);
  for (let s=9, k=0; s<166; k++, s+=R.range(8,13)) {
    const i=walk.findIndex(p=>p.s>s), a=walk[i-1], b=walk[i], l=hypot(b.x-a.x,b.z-a.z), ux=(b.x-a.x)/l, uz=(b.z-a.z)/l, side=k&1 ? 1 : -1;
    for (let j=0; j<(Q.name==='phone' ? 4 : 8); j++) {
      const out=side*(a.w+.75+Math.abs(R.gauss())*.9), on=R.gauss()*1.1, x=a.x+ux*on-uz*out, z=a.z+uz*on+ux*out;
      if (land.trail(x,z).d>1.6 && !solids.hits(x,z,.15)) bells.push(place(x,land.height(x,z)-.02,z,R()*TAU,R.range(.85,1.5)));
    }
  }
  copies(root,group,'moonbell',bells);
  return { group, x:-9, z:-150, reach:135, near:[] };
}

export function* createLandmarks(env) {
  const sites=[];
  sites.push(yield* growElder(env)); yield;
  sites.push(yield* layHull(env)); yield;
  sites.push(yield* layBones(env)); yield;
  const stones=yield* raiseStones(env); sites.push(...stones,beckon(env));
  let lx=1e9, lz=1e9;
  return {
    sites,
    update(time,dt,eye) {
      if (hypot(eye.x-lx,eye.z-lz)<1.5) return;
      lx=eye.x; lz=eye.z;
      for (const s of sites) {
        const d=hypot(lx-s.x,lz-s.z);
        s.group.visible=d<s.reach;
        for (const [list,reach] of s.near) for (const m of list) m.visible=d<reach;
      }
    },
    dispose() {}, // geometry and materials leave with the scene
  };
}
