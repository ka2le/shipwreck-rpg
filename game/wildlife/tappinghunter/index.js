import {Group,MathUtils} from 'three';
import {clamp,smooth,TAU} from '../../../prototypes/valley-01/util.js';
import {bearing as playerBearing} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {hunter,cycle,rhythm} from './rig.js';
import {snowbells} from './snowbells.js';
import {canPursue,guard,stagger} from '../pursuit.js';

const {sin,cos,hypot,atan2,abs,min,max}=Math;
const {damp}=MathUtils;
const range=(p,q)=>hypot(q.x-p.x,q.z-p.z);
const bearing=(p,q)=>atan2(q.x-p.x,q.z-p.z);
const angle=a=>atan2(sin(a),cos(a));
const threatening=new Set(['listen','windup','lunge']);

// Pan each tap from the moving fingertip. A short pitched knock sits
// underneath the sound of the crust breaking.
function tap({forest,player},point) {
  if(!forest?.ctx||forest.muted) return;
  const volume=1-range(player,point)/11;
  if(volume<=0) return;
  const pan=sin(playerBearing(player,point));
  forest.sound(false,pan,0,.068,3500,510,.28*volume);
  forest.sound(true,pan,0,.084,890,380,.075*volume);
}

export function createEncounter(ctx,site) {
  const {player}=ctx, root=new Group();
  const body=hunter(ctx.quality);
  const home=site.point(-.255,-.175), facing=site.yaw+.636;
  const patch=snowbells(site,ctx);
  root.add(patch.root,body.model);
  const a={};
  const target={
    id:site.id+'-drummer',kind:'tappinghunter',radius:.551,bodyRadius:.379,maxHp:ctx.fullWorld?92:74,
    hit({damage,heavy,glancing,side=1,knockback=2.4,dx=0,dz=0}) {
      if(!ctx.hostile()||!target.hp) return 'miss';
      target.hp=max(0,target.hp-damage);
      a.side=side;
      a.hitX=dx*knockback;
      a.hitZ=dz*knockback;
      if(!target.hp) enter('dead');
      else if((heavy||a.state!=='lunge')&&stagger(ctx,a,heavy,glancing)) enter('flinch');
      return 'hit';
    }
  };
  target.guard=guard(a,.3);
  function enter(state) {
    a.state=target.state=state;
    target.engaged=threatening.has(state);
    a.age=0;
  }
  function reset() {
    a.steadyUntil=0;
    target.hp=target.maxHp;
    Object.assign(a,{x:home.x,z:home.z,yaw:facing,time:0,beat:0,taps:0,side:1,
      phase:0,drive:0,walk:0,turn:0,alert:0,gaze:-.321,struck:false,hitX:0,hitZ:0});
    patch.reset();
    enter('drum');
    update(0);
  }
  function move(dx,dz) {
    const p=ctx.constrain(a.x+dx,a.z+dz,a.x,a.z);
    if(range(p,site)<(ctx.fullWorld ? 18 : 2.23)) {
      a.x=p.x;
      a.z=p.z;
    }
  }
  function turn(goal,dt) {
    const diff=angle(goal-a.yaw);
    a.yaw+=clamp(diff,-4.76*dt,4.76*dt);
    return abs(diff);
  }
  function backToSnow(dt) {
    const d=range(a,home);
    if(d>.018) {
      const step=min(d,1.53*dt);
      turn(bearing(home,a),dt);
      move((home.x-a.x)*step/d,(home.z-a.z)*step/d);
    } else if(turn(facing,dt)<.036) {
      a.beat=0;
      enter('drum');
    }
  }

  // The head finds the intruder before the paws leave the snow. Commit
  // both distance and bearing before the hands open, even on a miss.
  function defend(dt) {
    if(a.state==='listen') {
      const error=turn(bearing(a,a.trail??player),dt);
      if(ctx.fullWorld && (a.trail || range(a,player)>2.64)) {
        if(error<.43 && a.age>.185) move(sin(a.yaw)*dt*5.25,cos(a.yaw)*dt*5.25);
      } else if(a.age>.185&&error<.1) enter('windup');
    } else if(a.state==='windup') {
      if(a.age<.3) {
        turn(bearing(a,player),dt);
        a.distance=clamp(range(a,player)-1.11,0,1.825);
      }
      if(a.age>=.817) {
        a.struck=false;
        enter('lunge');
      }
    } else if(a.state==='lunge') {
      const s=sin(a.yaw), c=cos(a.yaw);
      const dx=player.x-a.x,dz=player.z-a.z;
      const step=a.distance*(smooth(0,.348,a.age)-smooth(0,.348,a.age-dt));
      const forward=dx*s+dz*c;
      const close=abs(dx*c-dz*s)<.66&&forward>0;
      const advance=close?min(step,max(0,forward-.944)):step;
      move(s*advance,c*advance);
      if(a.age>=.47) enter('recover');
    } else {
      enter('listen');
    }
  }

  function rake({hands,toWorld}) {
    // Test the actual moving distal finger segments against the player's
    // body. The backswing on landing cannot inflict a second wound.
    if(a.struck||a.age<.109||a.age>.374||!ctx.hostile()) return;
    for(const hand of hands) for(const {point,h,b} of hand.points) {
      const hinge=toWorld(h.position);
      for(const p of [point,b.position]) {
        const q=toWorld(p), dx=q.x-hinge.x,dz=q.z-hinge.z;
        const k=clamp(((player.x-hinge.x)*dx+(player.z-hinge.z)*dz)/(dx*dx+dz*dz+1e-8),0,1);
        const y=hinge.y+(q.y-hinge.y)*k;
        if(hypot(hinge.x+dx*k-player.x,hinge.z+dz*k-player.z)>.303||abs(y-(player.y-.82))>.89) continue;
        if(!ctx.clearPath(a.x,a.z,player.x,player.z)) return;
        a.struck=true;
        ctx.hurt({source:target,kind:'rake',x:target.x,z:target.z,damage:26,knockback:5.7});
        return;
      }
    }
  }

  function update(dt) {
    const lastX=a.x,lastZ=a.z,lastYaw=a.yaw;
    a.age+=dt;
    a.time+=dt;
    const hostile=ctx.hostile();
    const distance=range(player,a);
    const near=ctx.fullWorld ? canPursue(ctx,a,site,9,18,target.engaged) :
      hostile&&distance<3.05&&range(player,site)<3.46&&
      ctx.clearPath(a.x,a.z,player.x,player.z);
    const committed=hostile&&(a.state==='lunge'||(a.state==='windup'&&a.age>=.3));
    if(!target.hp) {
      if(a.state!=='dead') {
        enter('dead');
        a.age=1;
      }
      if(a.age>1.16) {
        patch.update(a,dt);
        return;
      }
    } else if(a.state==='flinch'&&a.age<.453) {
      const push=dt*.66*smooth(.306,0,a.age);
      move(a.hitX*push,a.hitZ*push);
    } else if(a.state==='recover'&&a.age<1.38) {
      const step=dt*1.52*smooth(.209,.334,a.age)*smooth(.791,.45,a.age);
      move(-step*sin(a.yaw),-step*cos(a.yaw));
    } else if(near||committed) defend(dt);
    else if(a.state!=='drum') {
      if(a.state!=='retreat') enter('retreat');
      backToSnow(dt);
    }
    const dx=a.x-lastX,dz=a.z-lastZ;
    const stride=hypot(dx,dz,.437*(a.yaw-lastYaw));
    const speed=dt&&a.state!=='lunge'?min(1,stride/(dt*.78)):0;
    const scale=speed/max(.000001,stride);
    a.phase+=speed*TAU*stride/.73;
    a.turn=damp(a.turn,(a.yaw-lastYaw)*scale,18,dt);
    a.walk=damp(a.walk,(dx*sin(lastYaw)+dz*cos(lastYaw))*scale,18,dt);
    a.drive=damp(a.drive,speed,18,dt);
    a.alert=damp(a.alert,+target.engaged,target.engaged?10:5,dt);
    const look=target.engaged?clamp(angle(bearing(a,player)-a.yaw),-.42,.42):
      -.321+.29*smooth(.91,2.1,a.beat)-.17*smooth(3.21,4.6,a.beat);
    a.gaze=damp(a.gaze,look,6,dt);
    const before=a.beat;
    if(a.state==='drum') a.beat=(a.beat+dt)%cycle;
    patch.update(a,dt);
    const pose=body.pose(a,patch.height,distance/(ctx.sight ?? 1));
    Object.assign(target,pose.centre);
    if(a.state==='lunge') rake(pose);
    if(a.state==='drum') for(const {points,side,contact} of pose.hands) {
      const offset=side===1?2.12:0;
      if(contact&&rhythm.some(t=>before<t+offset&&a.beat>=t+offset)) {
        a.taps++;
        const point=pose.toWorld(points[1].point);
        patch.tap(point);
        tap(ctx,point);
      }
    }
  }
  return {root,targets:[target],reset,update,state:()=>({
    x:a.x,z:a.z,yaw:a.yaw,state:a.state,age:a.age,hp:target.hp,engaged:target.engaged,
    taps:a.taps,beat:a.beat,struck:a.struck
  })};
}
