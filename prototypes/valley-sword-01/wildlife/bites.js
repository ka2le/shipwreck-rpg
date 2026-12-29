import { MathUtils } from 'three';
import { Sound } from '../sword/audio.js';
import { bearing } from '../sword/combat.js';
import { clearance } from './rosette.js';

const {hypot, cos, sin, atan2, abs} = Math;
const {smoothstep} = MathUtils;
const reach = clearance+.42;
const distance = (a,b)=>hypot(a.x-b.x,a.z-b.z);

// Spit back towards the approach. Try shorter throws and the neighbouring
// gaps if a trunk, a cliff, deep water or another animal blocks the way.
export function landing(ctx, origin, from) {
  const angle=atan2(from.z-origin.z,from.x-origin.x);
  for (const turn of [0,.28,-.28,.56,-.56,.91,-.91,1.3,-1.3]) {
    const dx=cos(angle+turn), dz=sin(angle+turn);
    for (const r of [7.6,6.6,5.6,4.8]) {
      const x=origin.x+dx*r, z=origin.z+dz*r, y=ctx.height(x,z)+1.62;
      if (abs(y-from.y)>2.35 || ctx.terrain.normal(x,z).y<.76 ||
          ctx.terrain.pond(x,z)<.97 || distance(ctx.constrain(x,z),{x,z})>.02 ||
          ctx.targets.some(t=>t.hp>0 && distance(t,{x,z})<(t.bodyRadius||.4)+1.1) ||
          ctx.obstacles.some(o=>distance(o,{x,z})<o.bodyRadius+.6)) continue;
      const start=clearance+.05;
      if (ctx.clearPath(origin.x+dx*start,origin.z+dz*start,x,z)) return {x,y,z};
    }
  }
  return {x:from.x,y:ctx.height(from.x,from.z)+1.62,z:from.z};
}

// One grip across the grove and all streamed sites. Keep the last walkable
// pose for retry and detail changes while the eye rides the moving pouch.
export function createBites(forest,clearInput) {
  const plants=new Set(), audio=new Sound(forest);
  let plant, phase, age, from, exit, hit;
  const captured=()=>phase==='Grabbing' || phase==='Inside' || phase==='Spitting';
  const enter=name=>{phase=name;age=0;};
  function release() {
    plant?.reset();
    plant=null;
    from=exit=null;
    hit=false;
    enter('Feeding');
  }
  release();
  function reset(retry) {
    release();
    for (const rig of plants) rig.meal?.reset(retry);
  }

  function step(dt,ctx,sword) {
    const p=ctx.player;
    // An open bill can already be following the player when they enter.
    // Let go without throwing them away from their new foothold.
    if (ctx.ring?.safe && plant) release();
    if (!p.hp || !dt) return;
    for (const rig of plants) rig.meal?.step(dt,ctx,audio,plant===rig);
    if (ctx.ring?.safe) return;
    if (!plant) {
      for (const rig of plants) {
        // One with a fish in its bill has no room for anybody else.
        if (rig.meal?.phase || distance(p,rig.origin)>reach) continue;
        plant=rig;
        enter('Warning');
        plant.focus(p);
        audio.windup(sin(bearing(p,plant.origin)),1,'vent');
        break;
      }
      if (!plant) return;
    }
    const d=distance(p,plant.origin);
    age+=dt;
    if (phase==='Warning') {
      plant.warn(p,smoothstep(age,0,.8));
      if (d>reach+.18) {
        enter('Missed');
      } else if (age>=1.05) {
        if (d>reach) { enter('Missed'); return; }
        from={...p};
        exit=landing(ctx,plant.origin,from);
        clearInput();
        sword.clear();
        audio.lunge(sin(bearing(p,plant.origin)));
        plant.grab(from,0);
        enter('Grabbing');
      }
    } else if (phase==='Grabbing') {
      plant.grab(from,age/.82);
      if (age>=.82) {
        enter('Inside');
        if (audio.ctx) {
          const out=audio.out();
          audio.tone(out,{time:.42,from:220,till:52,gain:.62});
          audio.hiss(out,{time:.7,from:560,till:125,gain:.86,q:2});
        }
      }
    } else if (phase==='Inside') {
      plant.swallow(age/1.65);
      if (!hit && age>=.76) {
        hit=true;
        sword.hurt({source:plant.id,kind:'swallow',x:plant.origin.x,z:plant.origin.z,damage:25,knockback:0});
      }
      if (age>=1.65) {
        enter('Spitting');
        if (audio.ctx) {
          const out=audio.out();
          audio.tone(out,{time:.3,from:86,till:352,gain:.48});
          audio.hiss(out,{time:.6,from:440,till:5000,gain:.78,q:1.6,attack:.16});
        }
      }
    } else if (phase==='Spitting') {
      plant.spit(exit,Math.min(1,age/1.02));
      if (age>=1.02) {
        const yaw=atan2(exit.x-plant.origin.x,exit.z-plant.origin.z);
        Object.assign(p,exit,{yaw,pitch:plant.pitch,vx:0,vz:0,bob:0});
        clearInput();
        sword.clear();
        enter('Recovering');
      }
    } else {
      const missed=phase==='Missed';
      plant.recover(smoothstep(age,0,missed?.7:1.3));
      // Standing still at the rim cannot start a second bite.
      if (age>(missed?1:5) && d>reach+.2) release();
    }
  }

  return {
    step, reset,
    add(rig) {plants.add(rig);},
    remove(rig) {
      if (plant===rig) release();
      rig.meal?.reset(true);
      plants.delete(rig);
    },
    motion(rig) {return plant===rig?phase:rig.meal?.phase ?? 'Feeding';},
    view(camera) {if (captured()) plant.view(camera);},
    get captured() {return captured();},
    get lowerArm() {
      return phase==='Grabbing'?smoothstep(age,.08,.56):
        phase==='Inside'?1:phase==='Spitting'?1-smoothstep(age,.45,1):0;
    },
    state() {return {phase,age,id:plant?.id,hit,exit};}
  };
}
