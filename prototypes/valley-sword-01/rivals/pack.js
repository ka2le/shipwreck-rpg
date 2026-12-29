// Sword Island's Cinder hunt, on the western trail. Heading 0 is north (-Z)
// and increases clockwise, the opposite sign from the Grove's camera yaw.
import {clamp, mulberry, wrapPi} from '../../valley-01/util.js';
import {strength} from '../../../game/wildlife/might.js';
import {foresee,animalTime,noticesWalker} from '../../../game/wildlife/pursuit.js';

const den = [
  [-9.3, -38.4], [-6.25, -40.4], [-10.05, -43.0]
];
// Leave each Cinder's health and timing intact so removing one reduces pressure.
export const CINDER = {
  health: 212, damage: 13, speed: 6.7, windup: .58, gap: .91, rest: .95, attackers: 2, fury: .85,
  still: .2, reach: 4.1, leap: .22
};
// The Full world's packs run down whoever backs away. They aim where the walker will be and hook from farther off.
const WILD = {...CINDER, speed: 7.2, windup: .54, gap: .8, still: .17, reach: 5.6, leap: .26, pace: .84};
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const heading = (a,b) => Math.atan2(b.x-a.x,a.z-b.z);
const active = e => e.state === 'windup' || e.state === 'lunge';
const alive = e => e.hp > 0;
const enter = (e,state,t=0) => { e.state=state; e.t=t; };

export function createPack(ctx, seed=237, camp=null) {
  const {player, height, constrain, clearPath} = ctx;
  const targets=den.map(([x,z],slot)=>({
    slot, id:'cinder-'+(slot+1), kind:'rival', home:constrain(x,z), spec:CINDER,
    radius:.62, bodyRadius:.67, maxHp:CINDER.health,
    get lockIn() { return this.t-still; },
    hit(blow) { return receive(this,blow); }
  }));
  const {speed, windup, gap:turn, rest, attackers, fury:temper, still, reach, leap, pace=.45}=ctx.fullWorld ? WILD : CINDER;
  let engaged, wait, clock, random, stats, power;

  function reset() {
    random=mulberry(camp?.seed ?? seed);
    power=strength(ctx,{kind:'cinder',level:camp?.level},{hp:CINDER.health,damage:CINDER.damage});
    engaged=false; wait=clock=0;
    stats={time:0, warnings:0, interrupted:0, lunges:0, hits:0, dodged:0};
    for (const e of targets) {
      e.maxHp=power.hp;
      if(camp) {
        e.id=camp.id+'-'+(e.slot+1);
        e.home=camp.homes[e.slot];
      }
      const {x,z}=e.home;
      Object.assign(e,{x,z,y:height(x,z)+.85, hp:camp?.hp?.[e.slot] ?? e.maxHp, engaged:false, heading:random()*6.28,
        vx:0, vz:0, goal:null, pulse:random()*10, cooldown:0, lunge:null, struck:null,
        via:null, steer:0});
      enter(e,e.hp?'idle':'dead',e.hp?random()*3:-10);
    }
  }

  function wake() {
    if (engaged) return;
    engaged=true;
    wait=.5;
    for (const e of targets) if(alive(e)) {
      e.engaged=true; e.via=null; e.steer=0;
      enter(e,'alert',.55+random()*.4);
    }
  }

  function receive(e,{damage,dx,dz,knockback,heavy,side,impulse}) {
    if (!alive(e)) return 'miss';
    wake();
    e.hp=Math.max(0,e.hp-damage);
    e.vx+=dx*knockback; e.vz+=dz*knockback;
    e.struck={side,heavy};
    if (!e.hp) {
      e.engaged=false; e.lunge=null;
      enter(e,'dead');
      engaged=targets.some(alive);
    } else if (impulse || heavy && e.state!=='lunge') {
      // Only a heavy blow breaks a Cinder warning. Once airborne it follows through.
      if (e.state==='windup') stats.interrupted++;
      enter(e,'reel',.62);
      e.cooldown=Math.max(e.cooldown,.5);
    }
    return 'hit';
  }

  function move(e,x,z) {
    const next=constrain(x,z,e.x,e.z);
    e.x=next.x; e.z=next.z;
  }

  // When a buttress separates a hunter from the player (or its den),
  // run around the open side. Commit to the detour for a few strides,
  // otherwise the animal can keep changing its mind behind a trunk.
  function detour(e,goal) {
    if (e.via && distance(e,e.via)<.45) e.steer=0;
    if (e.steer>0) return e.via;
    e.steer=.28;
    e.via=null;
    if(clearPath(e.x,e.z,goal.x,goal.z)) return null;
    const direct=heading(e,goal);
    for (let i=1;i<=8;i++) for(const side of [-1,1]) {
      const a=direct+i*.33*side;
      const q=constrain(e.x+Math.sin(a)*3.2,e.z-Math.cos(a)*3.2);
      if(distance(e,q)<2.5 || !clearPath(e.x,e.z,q.x,q.z)) continue;
      e.via ||= q;
      if(clearPath(q.x,q.z,goal.x,goal.z)) {
        e.steer=.55;
        e.via=q;
        return q;
      }
    }
    return e.via;
  }

  function attack(e,dt) {
    const l=e.lunge;
    // The full-speed hook travels over half a metre in one coarse frame.
    // Split only that movement, preserving the Island's 120 Hz contact test.
    const steps=Math.ceil(dt*120);
    for(let i=0;i<steps;i++) {
      const d=distance(e,player);
      const pace=d<1.25 ? .25 : 1;
      e.vx=l.vx*pace; e.vz=l.vz*pace;
      if (!l.landed && d<1.3 && Math.abs(wrapPi(heading(e,player)-e.heading))<.8) {
        const outcome=ctx.hurt({source:e.id,kind:'hook',x:e.x,y:e.y,z:e.z,damage:power.damage,knockback:4.5});
        l.landed=outcome!=='miss';
        if(outcome==='hit') stats.hits++;
      }
      move(e,e.x+e.vx*dt/steps,e.z+e.vz*dt/steps);
    }
  }

  function step(e,foes,dt) {
    const d=distance(e,player), to=heading(e,player);
    let face=e.heading, spin=0, tx=0, tz=0;
    e.t-=dt;
    e.pulse+=dt;
    e.steer-=dt;
    e.cooldown=Math.max(0,e.cooldown-dt);
    function go(x,z,speed) {
      const k=speed/(Math.hypot(x,z)||1);
      tx=x*k; tz=z*k;
    }
    if (!alive(e)) {
      if(e.t>-.9) {
        const drag=Math.exp(-7.4*dt);
        e.vx*=drag; e.vz*=drag;
        move(e,e.x+e.vx*dt,e.z+e.vz*dt);
      }
      return;
    }
    // A fallen packmate brings the others back into the inner ring and
    // shortens their waits. Allow a second windup before the first lands.
    const fury=1-temper*(1-foes.length/targets.length);
    const lunging=e.state==='lunge';
    switch(e.state) {
      case 'idle':
      case 'home': {
        const home=e.state==='home';
        if (home) {
          e.goal=e.home;
          if(!ctx.fullWorld) e.hp=Math.min(e.maxHp,e.hp+e.maxHp*.5*dt);
        } else if (!e.goal && e.t<=0) {
          const a=random()*6.28;
          e.goal=constrain(e.home.x+Math.sin(a)*1.3,e.home.z+Math.cos(a)*1.3);
        }
        if (e.goal) {
          if (distance(e,e.goal)<.35) {
            e.goal=null;
            enter(e,'idle',2+random()*4);
          } else {
            const goal=home && detour(e,e.goal) || e.goal;
            go(goal.x-e.x,goal.z-e.z,home?speed*.8:1.1);
            face=heading(e,goal); spin=home?7:2.4;
          }
        }
        break;
      }
      case 'alert':
        face=to; spin=8;
        if(e.t<=0) enter(e,'stalk');
        break;
      case 'reel':
      case 'recover':
        if(e.t<=0) enter(e,'stalk');
        break;
      case 'stalk': {
        face=to; spin=9;
        const via=detour(e,player);
        if(via) {
          go(via.x-e.x,via.z-e.z,speed*.87);
          face=heading(e,via);
          break;
        }
        const ring=foes.indexOf(e)<attackers+1?3.5:5.2;
        const bearing=heading(player,e);
        let crowd=0;
        for (const o of foes) if(o!==e) {
          const a=wrapPi(bearing-heading(player,o));
          if(Math.abs(a)<.9) crowd+=Math.sign(a||e.slot-o.slot)*(.9-Math.abs(a));
        }
        // While one hooks, the others cross to either side of the player's
        // weapon. They only commit when their own line has opened.
        const cutting=ctx.fullWorld && foes.some(o=>o!==e && active(o));
        const drift=cutting ? (e.slot%2?-.74:.74) : Math.sin(e.pulse*.55+e.slot*2.1)*.25;
        const angle=bearing+drift+crowd*.7;
        const x=player.x+Math.sin(angle)*ring-e.x,z=player.z-Math.cos(angle)*ring-e.z;
        go(x,z,speed*clamp(Math.hypot(x,z)/1.4,.12,1)*(d<ring ? .55 : 1));
        if(d<5.4 && e.cooldown<=0 && wait<=0 && foes.filter(active).length<attackers &&
            clearPath(e.x,e.z,player.x,player.z)) {
          enter(e,'windup',windup);
          wait=turn*(.85+random()*.3)*fury;
          stats.warnings++;
        }
        break;
      }
      case 'windup':
        if(e.t>still) {
          const at=ctx.fullWorld ? foresee(e,player,e.t+leap*.7,.4) : player;
          face=heading(e,at); spin=ctx.fullWorld ? 10 : 7.5;
          e.span=clamp(distance(e,at)-.45,1.7,reach);
        }
        if(d>(ctx.fullWorld ? 2.6 : 3)) go(player.x-e.x,player.z-e.z,speed*pace);
        if(e.t<=0) {
          const v=(ctx.fullWorld ? e.span : clamp(d-.45,1.7,reach))/leap;
          e.lunge={vx:Math.sin(e.heading)*v,vz:-Math.cos(e.heading)*v,landed:false};
          enter(e,'lunge',leap);
          stats.lunges++;
        }
        break;
      case 'lunge':
        attack(e,Math.min(dt,dt+e.t));
        if(e.t<=0) {
          if(!e.lunge.landed) stats.dodged++;
          enter(e,'recover',.62);
          e.cooldown=rest*(.85+random()*.4)*fury+.62;
          e.vx*=.2; e.vz*=.2;
          e.lunge=null;
        }
        break;
    }
    if(!lunging) {
      if(spin) e.heading+=clamp(wrapPi(face-e.heading),-spin*dt,spin*dt);
      const grip=1-Math.exp(-(e.state==='reel'?6:9)*dt);
      e.vx+=(tx-e.vx)*grip; e.vz+=(tz-e.vz)*grip;
      move(e,e.x+e.vx*dt,e.z+e.vz*dt);
    }
    const room=lunging?1.12:1.75, gap=distance(e,player);
    if(gap<room && gap>1e-4) {
      const push=(room-gap)/gap*(gap<1.12 ? .8 : Math.min(1,dt*9));
      move(e,e.x+(e.x-player.x)*push,e.z+(e.z-player.z)*push);
    }
  }

  function update(dt) {
    if(!dt || !player.hp) return;
    clock+=dt;
    const foes=targets.filter(alive);
    if(!foes.length && targets.every(e=>e.t<-10)) return;
    // Notice the western approach from either direction. A tree line
    // separates this hunt from the pool, and the nest is a separate fight.
    const range=camp ? distance(player,camp) : Math.hypot(player.x+9,player.z+41);
    const noise=ctx.fullWorld && camp ? (ctx.tracks?.noise??0) : 0;
    if(!ctx.ring?.safe && !engaged && foes.length && (camp || player.x<-2.9) && range<10.8+noise &&
        foes.some(e=>distance(player,e)<9.5+noise && noticesWalker(ctx,e,Math.PI-e.heading) && (!camp || clearPath(e.x,e.z,player.x,player.z)))) wake();
    if(engaged && (ctx.ring?.safe || range>(ctx.fullWorld && camp ? 22 : 14.1) || !camp && (player.x>.7 || player.z< -53.7))) {
      engaged=false;
      for(const e of foes) {
        e.engaged=false; e.lunge=null; e.via=null; e.steer=0;
        if(ctx.ring?.safe) e.vx=e.vz=0;
        enter(e,'home');
      }
    }
    if(!engaged && range>23 && targets.every(e=>e.state==='idle' || (!e.hp && e.t<-10))) return;
    if(engaged) stats.time+=dt;
    wait-=dt;
    for(const e of targets) {
      const time=animalTime(e,dt);
      if(time || !dt) step(e,foes,time);
    }
    for(let i=0;i<foes.length;i++) for(let j=i+1;j<foes.length;j++) {
      const a=foes[i], b=foes[j], d=distance(a,b);
      if(d<1.35 && d>1e-4) {
        const push=(1.35-d)*.5/d*Math.min(1,dt*14), x=(b.x-a.x)*push,z=(b.z-a.z)*push;
        move(a,a.x-x,a.z-z); move(b,b.x+x,b.z+z);
      }
    }
    for(const e of foes) {
      const rise=e.state==='windup'? .45*(1-e.t/windup):0;
      e.y=height(e.x,e.z)+.85+rise;
    }
  }

  function state() {
    return {...stats,engaged,alive:targets.filter(alive).length,
      members:targets.map(({id,x,y,z,hp,state,heading,t})=>({id,x,y,z,hp,state,heading,t}))};
  }

  reset();
  return {targets,reset,update,state,get clock(){return clock;}};
}
