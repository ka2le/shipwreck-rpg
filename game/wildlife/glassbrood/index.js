import {MathUtils} from 'three';
import {v,smooth} from '../scavenger/surfaces.js';
import {wrapPi} from '../../../prototypes/valley-01/util.js';
import {bearing} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {rig} from './rig.js';
import {resting} from './spring.js';
import {spit,pace} from './spit.js';
import {foresee,stagger,shoveStep} from '../pursuit.js';
import {strength} from '../might.js';

const {abs,atan2,acos,sin,cos,hypot,max,PI}=Math;
const {damp,clamp}=MathUtils;

export function createEncounter(ctx,site) {
  const wild=ctx.fullWorld, notice=wild ? 10.5 : 3.63, retreat=wild ? 12.5 : 4.21, power=strength(ctx,site,{hp:68,damage:21});
  const lock=wild ? .5 : .49, release=wild ? .8 : 1.112, rest=wild ? .9 : 1.446;
  const body=rig(ctx,site),{player}=ctx;
  const a={muzzle:v(),egg:v(),aim:v()},home=site.yaw+resting;
  // In the Full world it walks round its egg to stand between it and the walker. How far from the egg it rests,
  // and how far it stands on guard, with the tail curled past it.
  const near=1.549,guarded=2.35,nest={x:site.x+near*sin(home),z:site.z+near*cos(home)};
  const target={
    id:site.id+'-adult',kind:'glassbrood',x:site.x,z:site.z,
    radius:.784,bodyRadius:.933,maxHp:power.hp,
    get lockIn(){return lock-a.age;},
    hit({damage,impulse,side=1,heavy=false,glancing,dx,dz,knockback}) {
      if(!ctx.hostile()||!target.hp) return 'miss';
      target.hp=max(0,target.hp-damage);
      a.side=side;
      a.force=heavy?1.39:1;
      if(impulse) a.shove={vx:dx*knockback,vz:dz*knockback};
      if(!target.hp) jet.cancel();
      if(target.hp && !impulse && !stagger(ctx,a,heavy,glancing)) return 'hit';
      enter(target.hp?'flinch':'dead');
      return 'hit';
    }
  };
  const jet=spit(ctx,body,target,power.damage);
  function enter(state) {
    a.state=target.state=state;
    a.age=0;
    target.engaged=['turn','guard','windup','lunge'].includes(state);
  }
  // Round the egg, never across it. Says whether it is there or cannot get any further.
  function circle(goal,out,pace,dt) {
    const arc=wrapPi(goal-a.round),step=pace*dt/a.out;
    const round=a.round+clamp(arc,-step,step),reach=a.out+clamp(out-a.out,-.6*pace*dt,.6*pace*dt);
    const x=nest.x+reach*sin(round),z=nest.z+reach*cos(round),p=ctx.constrain(x,z,a.x,a.z);
    const gap=hypot(player.x-x,player.z-z);
    if(hypot(p.x-x,p.z-z)>.02 || gap<1.3 && gap<hypot(player.x-a.x,player.z-a.z)) return true;
    Object.assign(a,{x,z,round,out:reach});
    return abs(arc)<.1 && abs(out-reach)<.05;
  }
  // It spits past one side of the egg and then past the other, and only from where it has stopped. With somebody at
  // its throat it goes further round to get room. Out of patience it plants itself wherever it is.
  function guard(dt,d,angle) {
    const far=max(.3,hypot(player.x-nest.x,player.z-nest.z));
    const room=acos(clamp((guarded**2+far**2-2.7**2)/(2*guarded*far),-1,1));
    const there=circle(atan2(player.x-nest.x,player.z-nest.z)+a.lean*max(.45,room),guarded,2.7,dt);
    if(abs(wrapPi(angle-a.yaw))>.5) return;
    if(a.age>2 || there && d>1.8 && abs(bearing(player,a))<1) enter('windup');
  }
  function reset(){
    a.shove=null;
    target.hp=target.maxHp;
    Object.assign(a,{time:0,steadyUntil:-1,turn:0,side:1,force:1,yaw:home,land:home,pair:1,beat:0,
      alarm:0,charge:0,snap:0,roll:0,offset:0,nudge:0,
      x:site.x,z:site.z,vx:0,vz:0,round:home+PI,out:near,lean:site.seed%2 ? 1 : -1});
    a.aim.set(site.x,0,site.z);
    body.reset();
    jet.cancel();
    enter('tend');
    update(0);
  }

  function update(dt) {
    const active=ctx.hostile() && target.hp>0,{x,z}=a;
    const dx=player.x-x,dz=player.z-z,d=hypot(dx,dz);
    const angle=atan2(dx,dz);
    const sees=reach=>active && d<reach && ctx.clearPath(x,z,player.x,player.z);
    a.time+=dt;
    a.age+=dt;
    shoveStep(a,dt,(u,v)=>{
      const {x,z}=ctx.constrain(a.x+u,a.z+v,a.x,a.z);
      const out=hypot(x-nest.x,z-nest.z);
      if(out>1.1) Object.assign(a,{x,z,out,round:atan2(x-nest.x,z-nest.z)});
    });
    if(!active) jet.cancel();
    if(!target.hp && a.state!=='dead') {
      // A retry can restore zero health after reset.
      enter('dead');
      a.age=1;
    }
    if(target.engaged && !active) enter('recover');
    if(a.state==='flinch' && a.age>.432) enter('recover');
    if(a.state==='lunge' && a.age>.307) enter('recover');
    if(a.state==='recover' && a.age>rest) enter(!wild ? 'tend' : sees(retreat) ? 'guard' : 'home');
    if((a.state==='tend'||a.state==='home') && sees(notice)) enter(wild ? 'guard' : 'turn');
    if(a.state==='home') {
      circle(home+PI,near,1.9,dt);
      if(abs(wrapPi(home+PI-a.round))<.01 && a.out<near+.01) enter('tend');
    }
    if(a.state==='turn' && abs(wrapPi(angle-a.yaw))<1.46) enter('windup');
    if(a.state==='guard') guard(dt,d,angle);
    // Whoever gets round behind it before the throat locks makes it start over.
    if(wild && a.state==='windup' && a.age<lock && abs(wrapPi(angle-a.yaw))>1.2) enter('guard');
    if(a.state==='turn'||a.state==='guard'||a.state==='windup') {
      if(!sees(retreat)) {
        enter('recover');
      } else if(a.state!=='windup'||a.age<lock) {
        const at=wild && a.state==='windup' ? foresee(a,player,release-a.age+d/pace,.8) : player;
        a.aim.set(at.x,player.y-.666,at.z);
      } else if(a.age>=release) {
        a.lean=-a.lean;
        enter('lunge');
      }
    }
    if(dt) {
      a.vx=(a.x-x)/dt;
      a.vz=(a.z-z)/dt;
    }
    target.x=a.x;
    target.z=a.z;

    const warning=a.state==='windup',firing=a.state==='lunge';
    const age=a.age,down=a.state==='dead';
    const tending=a.state==='tend'||(!wild && a.state==='recover' && age>.58),back=a.state==='home';
    if(!down) {
      const to=back?nest:a.aim;
      const desired=tending?home:atan2(to.x-a.x,to.z-a.z);
      const error=wrapPi(desired-a.yaw);
      const speed=tending?1.48:!wild?2.73:back||warning?2.6:4.2;
      a.yaw+=clamp(error,-dt*speed,dt*speed);
      // Plant ahead of the chest so neither forearm has to stretch
      // across the body even when the intruder comes from behind.
      a.land=a.yaw+clamp(wrapPi(desired-a.yaw),-.215*speed,.215*speed);
      a.turn=damp(a.turn,tending?0:clamp(wrapPi(desired-a.yaw),-.67,.67),17,dt);
      a.beat+=dt;
      if(a.beat>.15) {
        a.pair=-a.pair;
        a.beat-=.15;
      }
    }
    a.alarm=damp(a.alarm,tending||back||down?0:1,down?12:6.4,dt);
    const pressure=warning?smooth(.103,release*.85,age):firing?1-smooth(.012,.153,age):0;
    a.charge=damp(a.charge,pressure,firing?49:20,dt);
    a.snap=firing?smooth(0,.061,age)*(1-smooth(.088,.295,age)):0;
    a.impact=down||a.state==='flinch'?a.force*sin(11*age)*(1-smooth(.099,.39,age)):0;
    // The nodule rocks back in the hollow after each gentle shove.
    if(tending && abs(wrapPi(a.yaw-home))<.075){
      a.nudge+=dt;
      a.roll=.068*sin(a.nudge*1.59);
      a.offset=.119*sin(a.nudge*.795);
    }
    target.y=body.pose(a,dt,d);
    if(active) {
      jet.update(a,dt);
      if(firing && !age && dt>0) jet.launch(a.muzzle,a.aim);
    }
  }
  return {root:body.root,ready:body.ready,dispose:body.dispose,targets:[target],reset,update,state:()=>({
    state:a.state,age:a.age,x:a.x,z:a.z,hp:target.hp,engaged:target.engaged,
    locked:a.state==='windup' && a.age>=lock,egg:a.egg.toArray(),spit:jet.position?.toArray()??null
  })};
}
