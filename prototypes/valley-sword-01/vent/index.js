import { MathUtils, Vector3 } from 'three';
import { animate } from './motion.js';
import { farther } from '../../../game/wildlife/distant.js';
import { strength } from '../../../game/wildlife/might.js';
import { foresee, animalTime, shoveStep } from '../../../game/wildlife/pursuit.js';

const { clamp, damp, smoothstep }=MathUtils;
const { hypot, cos, sin, atan2, abs }=Math;
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const angle=a=>atan2(sin(a),cos(a));
// The parent faces local -X. Keep the two patrol stops on the bare side
// of the clutch so the outer scree trail is always an escape route.
const facing=(a,b)=>atan2(b.z-a.z,a.x-b.x);
const between=(p,a,b)=>{
  const dx=b.x-a.x,dz=b.z-a.z,k=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
  return hypot(a.x+k*dx-p.x,a.z+k*dz-p.z);
};

// How it guards its nest. The Full world's own way is quicker to turn, to walk and to bite, and it throws itself
// after somebody who backs away. In the wild it also leaves the nest behind to do so.
const calm={near:3.98,ring:3.86,away:6.1,off:7.5,spin:1.62,pace:1.83,stop:3.85,bite:4.22,rest:.13,lock:.38,hold:1.25,tempo:1,push:.72,graze:1.17,room:2.62};
const fierce={near:3.98,ring:3.86,away:7,off:10,spin:2.5,pace:2.5,stop:3.3,bite:3.95,rest:.05,lock:.36,hold:3,tempo:1.2,push:3.2,graze:1.05,room:4.3};
const wild={...fierce,near:6.4,ring:7,away:13,off:17,pace:2.9,room:10};

export function createVent(ctx,site) {
  const {root,gltf,clutch,id}=site;
  let {x,z}=site;
  const {player}=ctx;
  const eggs=clutch.localToWorld(new Vector3(1.97,0,1.68));
  eggs.yaw=clutch.rotation.y;
  const stops=[{x:x-1.6,z:z-1.09},{x:x-1.27,z:z+1.6}];
  const rig=animate(root,gltf), reach=site.sight ?? (site.regional ? 46 : 32);
  const far=site.steps && [root,clutch].map(o=>farther(o,site.steps));
  // The held sword lands about 50 damage/s including the heavy third cut.
  const target={id,kind:'vent',maxHp:3900,bodyRadius:0,hit};
  const body={target,eggs,y:ctx.height(x,z),height:site.regional || ctx.fullWorld ? ctx.height : null};
  const own=ctx.fullWorld ? site.regional ? wild : fierce : calm;
  // The first nest lies beside the very first trail. Whoever stays on that trail is watched, but left alone.
  const passing=()=>own===fierce && ctx.terrain?.pathDist(player.x,player.z)<1.35;
  let next,spent,hits,attacks,might;

  function enter(state) {
    target.state=state;
    body.age=0;
  }
  function reset() {
    if(site.regional) {
      ({x,z}=site);
      target.id=site.id;
      Object.assign(stops[0],{x:x-1.6,z:z-1.09});
      Object.assign(stops[1],{x:x-1.27,z:z+1.6});
      clutch.position.set(x,0,z);
      clutch.localToWorld(eggs.set(1.97,0,1.68));
      clutch.position.y=ctx.height(eggs.x,eggs.z);
      body.y=ctx.height(stops[0].x,stops[0].z);
    }
    Object.assign(body,stops[0],{yaw:1.55,turn:0,clock:0,flinch:0,side:1,
      vx:0,vz:0,strike:0,look:0,push:.72,hop:0,wary:false,shove:null});
    might=strength(ctx,{kind:'vent',level:site.level},{hp:3900,damage:90});
    target.maxHp=might.hp;
    target.hp=site.hp?.[0] ?? target.maxHp;
    target.engaged=spent=false;
    hits=attacks=0;
    next=1;
    enter(target.hp?'patrol':'dead');
    if(!target.hp) body.age=1;
    rig.reset(body);
    present();
    root.visible=clutch.visible=distance(player,site)<reach;
  }
  function hit({damage,heavy,side,impulse,dx,dz,knockback}) {
    if (!target.hp) return 'miss';
    target.hp=Math.max(0,target.hp-damage);
    body.side=Math.sign(side)||1;
    body.flinch=heavy?1:.64;
    if (!target.hp) {
      target.engaged=false;
      enter('dead');
    } else if (impulse) {
      target.engaged=spent=true;
      body.strike=body.hop=0;
      body.shove={vx:dx*knockback*.8,vz:dz*knockback*.8};
      enter('flinch');
    } else if (!target.engaged) {
      target.engaged=true;
      enter('guard');
    }
    return 'hit';
  }

  // Offer one sword target even when a cut passes through both the head
  // and a shoulder. Use the closest part of the animal to place the sparks.
  function present() {
    const c=cos(body.yaw),s=sin(body.yaw);
    const along=clamp(c*(player.x-body.x)-s*(player.z-body.z),-1.2,1.58);
    target.x=body.x+c*along;
    target.z=body.z-s*along;
    target.y=body.y+1.17;
    target.radius=1.26;
    if (distance(player,rig.skull)+.4<distance(player,target)) {
      target.x=rig.skull.x;
      target.z=rig.skull.z;
      target.y=rig.skull.y;
      target.radius=.86;
    }
  }

  // Resolve the moving silhouette after the stride, including the stationary
  // snow lip. A single sphere around the entire animal would block the trail.
  function separate() {
    const c=cos(body.yaw),s=sin(body.yaw);
    const along=clamp(c*(player.x-body.x)-s*(player.z-body.z),-1.14,1.35);
    const chestX=body.x+c*along,chestZ=body.z-s*along;
    function clear(px,pz,r) {
      const dx=player.x-px,dz=player.z-pz;
      const d=hypot(dx,dz);
      if (d>=r) return;
      player.x=px+(d?dx/d:1)*r;
      player.z=pz+(d?dz/d:0)*r;
    }
    clear(eggs.x,eggs.z,1.03);
    clear(chestX,chestZ,1.76);
    clear(rig.skull.x,rig.skull.z,1.31);
  }

  function move(dt,range) {
    const b=body;
    const d=distance(b,player), nest=distance(eggs,player);
    const stop=stops[next];
    const oldX=b.x, oldZ=b.z;
    let speed=0, turn=0;
    const close=range<own.ring || nest<1.6 || d<own.near;
    b.wary=!target.engaged && target.hp>0 && player.hp>0 && close && passing();
    if (!ctx.ring?.safe && !target.engaged && target.hp && player.hp && close && !b.wary) {
      target.engaged=true;
      enter('guard');
    }
    const pastEggs=own!==wild && !close && d>4.22 && distance(b,eggs)<3.19 && b.age>.8;
    if (target.engaged && !b.strike && (!player.hp || (range>own.away && d>5.18) || range>own.off || pastEggs)) {
      target.engaged=false;
      enter('patrol');
    }
    b.age+=dt;
    const delta=angle(facing(b,player)-b.yaw);
    b.look=0;
    if (b.wary) {
      b.look=clamp(delta,-.35,.35);
      turn=clamp(delta*3,-1.1,1.1);
    } else if (target.state==='patrol') {
      const error=angle(facing(b,stop)-b.yaw);
      turn=clamp(error*3,-.88,.88);
      const gap=distance(b,stop);
      speed=Math.min(.91,gap*1.95)*smoothstep(cos(error),.38,.98);
      if (gap<.16) enter('watch');
    } else if (target.state==='watch') {
      if (b.age>1.82) {
        next=1-next;
        enter('patrol');
      }
    } else if (target.state==='flinch') {
      shoveStep(b,dt,(dx,dz)=>{b.x+=dx;b.z+=dz;});
      if(b.age>.67) enter('guard');
    } else if (target.state==='guard') {
      b.look=clamp(delta,-.35,.35);
      // Out in the wild it walks round its eggs to get at somebody who hides behind them.
      let way=delta;
      if (own===wild && d>3.4 && between(eggs,b,player)<2.9) {
        const at=atan2(b.z-eggs.z,b.x-eggs.x);
        const on=at+.6*(Math.sign(angle(atan2(player.z-eggs.z,player.x-eggs.x)-at))||1);
        way=angle(facing(b,{x:eggs.x+4*cos(on),z:eggs.z+4*sin(on)})-b.yaw);
      }
      turn=clamp(way*4.8,-own.spin,own.spin);
      speed=clamp((way===delta ? d-own.stop : 1)*3.2,0,own.pace)*smoothstep(cos(way),.45,.95);
      // Somebody who waits for an opening a few steps away is within its leap.
      const leap=own!==calm && b.age>1.1 && foresee(b,player,.76,0).gap<own.push+2.7 && way===delta;
      if ((d<own.bite || leap) && abs(delta)<.25 && b.age>own.rest) {
        b.strike=.001;
        spent=false;
        enter('windup');
      }
    } else if (b.strike && target.hp) {
      const before=b.strike;
      b.strike+=dt*own.tempo;
      // The hiss, rising shoulders and opening jaw precede the shove.
      // No tracking for the last .34 s of the load or any of the thrust.
      if (b.strike<own.lock) {
        let goal=delta, grip=5;
        if (own!==calm) {
          // It reckons with somebody who backs away and leaps as far as that takes.
          const ahead=foresee(b,player,(.93-b.strike)/own.tempo,.9);
          grip=11;
          goal=angle(facing(b,ahead)-b.yaw);
          b.push=clamp(ahead.gap-3.1,.72,own.push);
        }
        turn=clamp(goal*grip,-own.hold,own.hold);
      }
      if (target.state==='windup' && b.strike>=.72) {
        attacks++;
        enter('lunge');
      }
      if (target.state==='lunge' && b.strike>=1.035) enter('recover');
      const drive=t=>-.14*smoothstep(t,0,.62)+b.push*smoothstep(t,.72,.993)-.46*smoothstep(t,1.24,1.91);
      speed=(drive(b.strike)-drive(before))/dt;
      b.hop=b.push>.9 ? Math.max(0,sin(clamp((b.strike-.72)/.273,0,1)*Math.PI)) : 0;
      if (b.strike>=1.94) {
        b.strike=0;
        enter('guard');
      }
    }
    b.turn=turn;
    b.yaw+=turn*dt;
    b.x-=cos(b.yaw)*speed*dt;
    b.z+=sin(b.yaw)*speed*dt;
    // The approach is fenced by the egg drift and the level stone, never
    // by the player. A sidestep leaves the planted animal facing empty air.
    const outward=Math.max(1,distance(b,site)/own.room);
    b.x=x+(b.x-x)/outward;
    b.z=z+(b.z-z)/outward;
    const room=Math.min(1,distance(b,eggs)/3.18);
    b.x=eggs.x+(b.x-eggs.x)/room;
    b.z=eggs.z+(b.z-eggs.z)/room;
    // Beyond the nest there are trunks and boulders.
    if(own===wild && ctx.blocked?.(b.x,b.z,1.4) && !ctx.blocked(oldX,oldZ,1.4)) { b.x=oldX; b.z=oldZ; }
    if(b.height) b.y=b.height(b.x,b.z);
    b.vx=damp(b.vx,(b.x-oldX)/dt,18,dt);
    b.vz=damp(b.vz,(b.z-oldZ)/dt,18,dt);
  }
  function update(dt) {
    // A locked thrust normally cannot turn or stop. Drop it before the
    // tusks advance and before time can stop for a frozen guardian.
    if(ctx.ring?.safe && target.engaged) {
      spent=true;
      target.engaged=false;
      body.strike=body.hop=0;
      enter('patrol');
    }
    dt=animalTime(target,dt);
    const range=distance(player,site);
    root.visible=clutch.visible=range<reach;
    if(site.coverage) site.coverage.value=1-smoothstep(range,site.sight ? reach*.78 : 37,site.sight ? reach : 46);
    if(far) for(const f of far) f.at(range);
    if ((!root.visible && !target.engaged) || !dt) return;
    if (target.hp || body.age<1) {
      body.clock+=dt;
      body.flinch=Math.max(0,body.flinch-3.5*dt);
      move(dt,range);
      rig.update(dt,body,range);
      present();
    }
    const mouth=rig.tusks;
    if (!spent && target.state==='lunge' && body.strike>=.828 &&
        distance(player,mouth)<own.graze && Math.abs(player.y-mouth.y-.62)<1) {
      spent=true;
      const result=ctx.hurt({source:target.id,x:rig.skull.x,y:mouth.y,z:rig.skull.z,
        kind:'tusks',damage:might.damage,knockback:9});
      if (result==='hit') hits++;
    }
    if (range<7 && !player.debugFlight && !ctx.ring?.safe) separate();
  }
  function state() {
    const {x,y,z,yaw,age,strike}=body;
    return {x,y,z,yaw,age,strike,locked:strike>own.lock,state:target.state,engaged:target.engaged,hp:target.hp,
      attacks,hits,visible:root.visible,tusks:rig.tusks.toArray()};
  }

  return {target,update,reset,state,dispose() { if(far) for(const f of far) f.dispose(); rig.dispose(); }};
}
