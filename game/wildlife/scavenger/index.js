import {Group,MathUtils} from 'three';
import {rig} from './rig.js';
import {stores} from './stores.js';
import {smooth,TAU} from './surfaces.js';
import {canPursue,guard,stagger} from '../pursuit.js';

const {sin,cos,hypot,atan2,abs,min,max}=Math;
const {damp,clamp}=MathUtils;
const angle=a=>atan2(sin(a),cos(a));
const bearing=(p,q)=>atan2(q.x-p.x,q.z-p.z);
const range=(p,q)=>hypot(q.x-p.x,q.z-p.z);
const names=['fish','fungi'];
const threatening=new Set(['guard','windup','lunge']);

export function createEncounter(ctx,site) {
  const {player}=ctx;
  const root=new Group();
  const body=rig(ctx.quality);
  const trail=stores(site,body.mask);
  root.add(body.model,trail.root);
  const {sources,caches}=trail;
  const start=site.point(-.61,-.495);
  const a={};
  const target={
    id:site.id+'-keeper',kind:'scavenger',radius:.514,bodyRadius:.343,maxHp:ctx.fullWorld?88:74,
    hit({damage,heavy,glancing,side=1,dx=0,dz=0,knockback=2.4}) {
      if (!ctx.hostile() || !target.hp) return 'miss';
      target.hp=max(0,target.hp-damage);
      a.side=side;
      a.hitX=dx*knockback;
      a.hitZ=dz*knockback;
      a.startled=2.47;
      if (!target.hp) enter('dead');
      else if((heavy||a.state!=='lunge')&&stagger(ctx,a,heavy,glancing)) enter('flinch');
      return 'hit';
    }
  };

  target.guard=guard(a,.42);
  function enter(state) {
    a.state=target.state=state;
    target.engaged=threatening.has(state);
    a.age=0;
  }
  function reset() {
    a.steadyUntil=0;
    target.hp=target.maxHp;
    Object.assign(a,{x:start.x,z:start.z,yaw:site.yaw+.48,time:0,phase:0,side:1,
      diet:0,carrying:true,fill:[1,0],stock:[0,.95],reserves:[.42,.74],meals:0,
      alarm:0,feed:0,watch:.48,turn:0,walk:0,drive:0,gaze:0,startled:0,
      hitX:0,hitZ:0,blocked:0,struck:false});
    enter('sniff');
    update(0);
  }

  function turn(goal,dt) {
    const delta=angle(bearing(a,goal)-a.yaw);
    a.yaw+=clamp(delta,-4.7*dt,4.7*dt);
    return abs(delta);
  }
  function move(dx,dz) {
    const next=ctx.constrain(a.x+dx,a.z+dz,a.x,a.z);
    if(range(next,site)<(ctx.fullWorld ? 16 : 4.87)){
      a.x=next.x;
      a.z=next.z;
    }
  }
  function walk(goal,speed,stop,dt) {
    const remaining=range(a,goal)-stop;
    const facing=turn(goal,dt);
    if (remaining<=.006) return facing<.108;
    const step=min(remaining,dt*speed*smooth(1.02,.16,facing));
    move(step*sin(a.yaw),step*cos(a.yaw));
    return false;
  }

  // Never substitute one food for the other. On an obstructed route
  // stop and test the missing side again, even among abundant supplies.
  function forage(dt) {
    const i=a.diet;
    const goal=a.carrying?caches[i]:sources[i];
    const travel=a.carrying?'carry':'cross';
    if (a.state==='sniff' && a.age<1.27) return;
    if (a.state==='pace') {
      turn(goal,dt);
      if (a.age>.76) enter(travel);
      return;
    }
    if (a.state==='store') {
      const transfer=smooth(.3,.93,a.age);
      a.fill[i]=1-transfer;
      a.stock[i]=transfer;
      if (a.age>1.24) {
        a.reserves[i]=1;
        a.carrying=false;
        a.diet=1-i;
        if (a.stock[0] && a.stock[1]) {
          a.meals++;
          a.stock[0]=a.stock[1]=0;
        }
        enter('cross');
      }
      return;
    }
    if (a.state===names[i]) {
      a.fill[i]=smooth(.47,1.58,a.age);
      if(a.age>1.86) {
        a.carrying=true;
        enter('carry');
      }
      return;
    }
    if (a.state!==travel) enter(travel);
    const d=range(a,goal);
    if(!ctx.clearPath(a.x,a.z,goal.x,goal.z)) {
      enter('pace');
      return;
    }
    if (walk(goal,a.carrying?1.06:1.43,.626,dt)) {
      enter(a.carrying?'store':names[i]);
      a.blocked=0;
    } else {
      a.blocked=d-range(a,goal)<dt*.11?a.blocked+dt:0;
      if(a.blocked>1.19){
        a.blocked=0;
        enter('pace');
      }
    }
  }

  // Defend the stores, never chase across the meadow. The last part of
  // the warning locks the line of the bite, before the back feet push off.
  function defend(dt) {
    if(a.state==='guard'){
      walk(a.trail??player,ctx.fullWorld ? 5.3 : 1.97,a.trail ? .12 : 2.4,dt);
      if(!a.trail && range(a,player)<=2.63 && abs(angle(bearing(a,player)-a.yaw))<.17 && a.age>.22)
        enter('windup');
    } else if(a.state==='windup'){
      if(a.age<.42) turn(player,dt);
      if(a.age>=.83) {
        a.struck=false;
        a.rush=clamp(range(a,player)-.73,.19,2.24);
        enter('lunge');
      }
    } else if(a.state==='lunge') {
      const s=sin(a.yaw),c=cos(a.yaw);
      const step=a.rush*(smooth(0,.35,a.age)-smooth(0,.35,a.age-dt));
      const dx=player.x-a.x,dz=player.z-a.z;
      const forward=dx*s+dz*c,side=abs(dx*c-dz*s);
      const close=side<.46 && forward>0;
      const distance=close ? min(step,max(0,forward-.78)) : step;
      move(distance*s,distance*c);
      if(close && !a.struck && forward-distance<=1.047 && a.age>=.064 &&
          ctx.clearPath(a.x,a.z,player.x,player.z)) {
        a.struck=true;
        ctx.hurt({source:target,kind:'rush',x:a.x+.48*s,z:a.z+.48*c,damage:24,knockback:5.25});
      }
      if(a.age>=.35) enter('recover');
    } else {
      // Keep provisions already taken. A half-finished bite is lost.
      a.fill[a.diet]=+a.carrying;
      if (a.carrying) a.stock[a.diet]=0;
      enter('guard');
    }
  }

  function update(dt) {
    a.age+=dt;
    if (target.hp) a.time+=dt;
    a.startled=max(0,a.startled-dt);
    const lastX=a.x,lastZ=a.z,lastYaw=a.yaw;
    const d=range(player,a);
    const near=ctx.fullWorld ? canPursue(ctx,a,site,8.5,16,target.engaged||a.startled>0) :
      ctx.hostile() && (caches.some(site=>range(player,site)<2.06) ||
      (a.startled>0 && range(player,site)<3.54)) &&
      ctx.clearPath(a.x,a.z,player.x,player.z);
    const pursue=near || (a.state==='lunge' && ctx.hostile());
    if(!target.hp){
      if(a.state!=='dead'){
        enter('dead');
        a.age=1;
      }
      if(a.age>1.5) return;
    } else if(a.state==='flinch' && a.age<.41) {
      const push=dt*.69*(1-smooth(0,.29,a.age));
      move(a.hitX*push,a.hitZ*push);
    } else if(a.state==='recover' && a.age<1.29) {
      const back=dt*1.65*(1-smooth(0,.59,a.age));
      move(-back*sin(a.yaw),-back*cos(a.yaw));
    } else if(pursue) defend(dt);
    else forage(dt);

    const dead=a.state==='dead';
    const dx=a.x-lastX,dz=a.z-lastZ;
    const forward=dx*sin(lastYaw)+dz*cos(lastYaw);
    const pivot=(a.yaw-lastYaw)*.39;
    const stride=hypot(dx,dz,pivot);
    const pace=dt>0?min(1,stride/(dt*.78)):0;
    a.phase+=(stride/.65)*TAU;
    a.drive=damp(a.drive,pace,19,dt);
    a.turn=damp(a.turn,pace*pivot/max(.00001,stride),17,dt);
    a.walk=damp(a.walk,pace*forward/max(.00001,stride),21,dt);
    const feed=names.includes(a.state)||a.state==='store';
    a.feed=damp(a.feed,feed?1:0,11,dt);
    a.alarm=damp(a.alarm,+target.engaged,7,dt);
    a.watch=damp(a.watch,d<4.8&&!feed&&!dead?.74:0,5,dt);
    const gaze=a.state==='sniff' || (d<3.36 && !feed && !dead && !target.engaged)
      ? clamp(angle(bearing(a,player)-a.yaw),-.31,.31) : 0;
    a.gaze=damp(a.gaze,gaze,7,dt);
    for(let i=0;i<2;i++) a.reserves[i]=max(0,a.reserves[i]-dt/34);
    body.pose(a,dt,ctx);
    trail.pose(a);
    target.x=a.x+.161*sin(a.yaw);
    target.z=a.z+.161*cos(a.yaw);
    target.y=body.model.position.y+.432;
  }

  return {root,targets:[target],reset,update,state:()=>({
    x:a.x,z:a.z,yaw:a.yaw,state:a.state,age:a.age,hp:target.hp,engaged:target.engaged,
    diet:names[a.diet],carrying:a.carrying,pouches:[...a.fill],stock:[...a.stock],
    reserves:[...a.reserves],meals:a.meals
  })};
}
