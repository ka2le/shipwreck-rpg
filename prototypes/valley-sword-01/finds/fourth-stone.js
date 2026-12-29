import { Group } from 'three';
import { CAVE } from '../environment/valley/gorge.js';
import { emerald } from '../sword/gear.js';
import { heartwood } from './heartwood.js';
import { jewel } from './jewel.js';
import { glow, motes } from './light.js';

// A shallow crescent above the den. Approach the sword, then walk between
// the two pairs. All five pickups use the hands and the real inventory.
export function fourthStone(ctx) {
  const {height,sword,gear}=ctx;
  const centre={x:CAVE.x,z:CAVE.z+15.65};
  function offer(id,dx,dz,lift) {
    const x=centre.x+dx,z=centre.z+dz,y=height(x,z);
    const up=lift+height(centre.x,centre.z)-y;
    const group=new Group(), colour=emerald(id).colour;
    group.position.set(x,y,z);
    const gem=jewel(id,{size:.31,shine:1.38,strength:.6,spin:1.1,bob:.055});
    const sparks=motes({count:38,radius:.34,height:up+.45,rise:.4,size:.034,colour,swirl:1.17});
    const light=glow(colour,.92,{strength:1.05,fit:(u,v)=>height(x+u,z+v)-y+.06});
    gem.group.position.y=up;
    group.add(gem.group,sparks.points,light.mesh);
    let taken,clock=0;
    return {
      id,x,z,y,group,reach:35,
      near(p) { return !taken && gear.sword && Math.hypot(p.x-x,p.z-z)<2.45; },
      set(gone) { taken=gone; },
      take() { taken=true; sword.set(id,gem.from()); },
      update(dt) {
        clock+=dt;
        gem.update(dt,taken ? 0 : 1);
        sparks.uniforms.uTime.value=clock;
        sparks.points.visible=light.mesh.visible=!taken;
      }
    };
  }
  return [
    heartwood(ctx,centre),
    offer('tailwind',-1.42,-1.15,1.18),offer('hare',1.42,-1.15,1.18),
    offer('moss',-.56,-2.36,1.55),offer('flame',.56,-2.36,1.55),
  ];
}
