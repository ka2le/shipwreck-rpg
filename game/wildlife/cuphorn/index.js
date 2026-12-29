import {Group, MathUtils} from 'three';
import {clamp, lerp, smooth, wrapPi} from '../../../prototypes/valley-01/util.js';
import {rig} from './rig.js';
import {bank} from './bank.js';
import {canPursue,foresee,guard,stagger,wander} from '../pursuit.js';
import {strength} from '../might.js';
import {feedingGround} from '../forage.js';

const {sin,cos,hypot,atan2,abs,min,max} = Math;
const {damp} = MathUtils;
const range = (p,q) => hypot(p.x-q.x,p.z-q.z);
const heading = (p,q) => atan2(q.x-p.x,q.z-p.z);

export function createEncounter(ctx,site) {
  const {player,fullWorld:wild} = ctx, power=strength(ctx,site,{hp:94,damage:31});
  // In the open it is a bull that owns the pond: it comes running and does not stop at the water's edge.
  const lock=wild ? .5 : .39, warning=.96, rest=wild ? 1 : 1.12;
  const root = new Group();
  const animal = rig(ctx,root);
  const shore = bank(ctx,site,root);
  const target = {id:site.id+'-digger',kind:'cuphorn',maxHp:power.hp,radius:1,bodyRadius:.87,hit,
    get lockIn(){return lock-a.age;}};
  const a = {}, from = {};
  const homeYaw = site.yaw+.32;
  const shallows=feedingGround(ctx,site);
  let reach, spent, attempts, hits, alarm, distantTime, aim, rush;

  target.guard=guard(a,lock);
  function enter(state) {
    a.state = target.state = state;
    target.engaged = state==='face' || state==='windup' || state==='lunge';
    a.age = 0;
    Object.assign(from,{x:a.x,z:a.z,yaw:a.yaw});
  }

  function reset() {
    a.steadyUntil=0;
    Object.assign(a,{x:site.x,z:site.z,yaw:homeYaw,time:0,drive:0,turn:0,
      side:1,pain:0,impact:0,pushX:0,pushZ:0,work:1,sip:0,brace:0,raise:0,thrust:0});
    spent = false;
    rush = .53;
    aim = homeYaw;
    attempts = hits = alarm = reach = distantTime = 0;
    target.hp = target.maxHp;
    animal.reset();
    enter('dig');
    update(0);
  }

  function hit({damage,impulse,heavy,glancing,side=1,knockback=2.4,dx=0,dz=0}) {
    if (!target.hp || !ctx.hostile()) return 'miss';
    target.hp = max(0,target.hp-damage);
    a.side = side;
    a.impact = heavy ? 1 : .72;
    a.pushX = dx*knockback;
    a.pushZ = dz*knockback;
    alarm = 3.2;
    if (!target.hp) enter('dead');
    else if (impulse || (heavy || !committed()) && stagger(ctx,a,heavy,glancing,true)) enter('flinch');
    return 'hit';
  }

  function committed() {
    return a.state==='lunge' || (a.state==='windup' && a.age>=lock);
  }

  function turn(goal,dt) {
    const most=(wild && a.state!=='dig' ? 4.4 : 3.1)*dt;
    a.yaw += clamp(wrapPi(goal-a.yaw),-most,most);
  }

  function move(x,z) {
    const p = ctx.constrain(x,z,a.x,a.z);
    const scale = max(1,range(p,site)/(wild ? 25 : 1.8));
    a.x = site.x+(p.x-site.x)/scale;
    a.z = site.z+(p.z-site.z)/scale;
  }

  function think(dt) {
    const near = ctx.fullWorld ? canPursue(ctx,a,site,7.3,19,target.engaged||alarm>0) :
      ctx.hostile() && range(site,player)<(alarm>0 ? 3.9 : 3.53)
      && ctx.clearPath(a.x,a.z,player.x,player.z);
    const goal = heading(a,a.trail??player);
    if (target.engaged && (!ctx.hostile() || (!near && !committed()))) enter('retreat');
    if (wild && near && (a.state==='retreat' || a.state==='wade' || a.state==='drink')) enter('face');
    if (a.state==='dig') {
      turn(homeYaw,dt);
      if (near) enter('face');
      else if(shallows && a.age>5.8) enter('wade');
    }
    if(a.state==='wade') {
      if(wander(a,shallows,1.94,dt,move,1.9)<.17) enter('drink');
      else if(a.age>12) enter('retreat');
    } else if(a.state==='drink') {
      if(a.age>=8.4) enter('retreat');
    } else if (a.state==='face') {
      turn(goal,dt);
      const off=abs(wrapPi(goal-a.yaw)), d=range(a,player);
      if(wild && !alarm && a.age<.52 && d>3.8) return;
      if(wild && (a.trail || d>5.7)) {
        const pace=min(6.2,1.6+a.age*7,a.trail ? 9 : 1.8+(d-3)*3)*smooth(.9,.25,off);
        move(a.x+dt*pace*sin(a.yaw),a.z+dt*pace*cos(a.yaw));
      } else if(off<.32) {
        enter('windup');
      }
    } else if (a.state==='windup') {
      // Fix both the bearing and the length of the rush before release.
      if (a.age<lock) {
        aim = goal;
        reach = clamp(range(a,player)-1.72,.12,1.77);
        if(wild) {
          // Both hooves planted. The horns carry on past the mark if
          // the walker is no longer there to stop them.
          const mark=foresee(a,player,warning-a.age+.44,.32);
          aim = mark.yaw;
          reach = clamp(mark.gap+1.65,3.8,9.3);
          rush = .26+.071*reach;
        }
      }
      if(wild || a.age<lock) turn(aim,dt);
      if (a.age>=warning) {
        attempts++;
        spent = false;
        enter('lunge');
      }
    } else if (a.state==='lunge') {
      if(wild) {
        const step=reach*(smooth(0,rush,a.age)-smooth(0,rush,a.age-dt));
        const x=a.x+sin(from.yaw)*step,z=a.z+cos(from.yaw)*step;
        if(!spent && ctx.clearPath(a.x,a.z,x,z)) move(x,z);
      } else {
        const travel=reach*smooth(0,rush,a.age);
        move(from.x+sin(from.yaw)*travel,from.z+cos(from.yaw)*travel);
      }
    } else if (a.state==='recover') {
      if (a.age>=(wild && !spent ? 1.78 : rest)) enter('retreat');
    } else if (a.state==='flinch') {
      const k = .06*(1-Math.exp(-9*a.age));
      move(from.x+a.pushX*k,from.z+a.pushZ*k);
      if (a.age>=.46) enter('retreat');
    } else if (a.state==='retreat') {
      if(wild) {
        if(wander(a,site,range(a,site)>8 ? 2.7 : 1.5,dt,move)<.2) enter('dig');
        return;
      }
      const k = smooth(0,.52+.57*range(from,site),a.age);
      move(lerp(from.x,site.x,k),lerp(from.z,site.z,k));
      if (k===1) enter('dig');
    }
  }

  function update(dt) {
    const close = range(a,player) < (ctx.quality==='phone' ? 8 : 15);
    if (!close && dt && a.state==='dig' && target.hp>0) {
      distantTime+=dt;
      if (distantTime<1/12) return;
      dt=distantTime;
    }
    distantTime=0;
    const x = a.x, z = a.z, yaw = a.yaw;
    a.age += dt;
    if (!target.hp) {
      // A retry can restore zero health immediately after reset.
      if (a.state!=='dead') {
        enter('dead');
        a.age = 2;
        a.work = 0;
      }
    } else {
      a.time += dt;
      alarm = max(0,alarm-dt);
      think(dt);
    }
    const turnStep = a.yaw-yaw;
    const distance = hypot(a.x-x,a.z-z)+.76*abs(turnStep);
    a.turn = damp(a.turn,clamp(turnStep/(dt*2.7||1),-1,1),12,dt);
    a.drive = damp(a.drive,min(1,distance/(dt*1.52||1)),19,dt);
    a.pain = damp(a.pain,a.impact,31,dt);
    a.impact = max(0,a.impact-3.7*dt);
    const tell = a.state==='windup', strike = a.state==='lunge';
    a.work = damp(a.work,+(a.state==='dig'),9,dt);
    // Two long draughts and a look up the bank between them.
    const gulp=a.age%4.2;
    a.sip=damp(a.sip,a.state==='drink' ? smooth(.1,.91,gulp)*(1-smooth(2.85,3.8,gulp)) : 0,12,dt);
    a.raise = damp(a.raise,tell ? 1-smooth(.22,.53,a.age) : 0,13,dt);
    a.brace = damp(a.brace,tell ? smooth(.24,.74,a.age) : strike ? 1-smooth(.06,.32,a.age) : 0,17,dt);
    a.thrust = damp(a.thrust,strike ? smooth(.03,.24,a.age) : 0,18,dt);

    animal.pose(a,dt,close,range(a,player) < (ctx.quality==='phone' ? 8 : 15)*(ctx.sight ?? 1));
    shore.update(a,close);
    target.x = a.x+.47*sin(a.yaw);
    target.z = a.z+.47*cos(a.yaw);
    target.bodyRadius = .87+.17*a.thrust;
    target.y = ctx.height(target.x,target.z)+1-.17*a.brace;
    if (strike) {
      if (!spent && animal.contact(player) && ctx.clearPath(a.x,a.z,player.x,player.z)) {
        spent = true;
        if (ctx.hurt({source:target,x:target.x,z:target.z,kind:'scoop',damage:power.damage,knockback:6.2})==='hit') hits++;
      }
      if (a.age>=rush || wild && spent) enter('recover');
    }
  }

  function state() {
    return {state:a.state,age:a.age,x:a.x,z:a.z,yaw:a.yaw,hp:target.hp,
      engaged:target.engaged,locked:committed(),attempts,hits,
      digging:a.dig,spilling:animal.spilling};
  }
  function dispose() {
    root.traverse(o=>{ if(o.isInstancedMesh) o.dispose(); });
  }
  return {root,targets:[target],reset,update,state,dispose};
}
