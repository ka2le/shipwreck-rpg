import {Group,MathUtils} from 'three';
import {clamp,smooth} from '../../../prototypes/valley-01/util.js';
import {bearing as playerBearing} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {hunter,cycle,rhythm} from './rig.js';
import {snowbells} from './snowbells.js';
import {foresee,guard,stagger,wander} from '../pursuit.js';
import {createBand,gather} from '../band.js';
import {strength} from '../might.js';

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

// In the Full world they swarm. One of them opens its hands while the next is already on its way in.
const swarm={at:2,beat:.72,ring:3.75,reach:3.1,pace:6.7,sight:10.5,leash:26,room:1.12,close:1.05,rest:1};

export function createEncounter(ctx,site) {
  const patch=snowbells(site,ctx), first={...site.point(-.255,-.175),yaw:site.yaw+.636};
  if(!ctx.fullWorld) return createHunter(ctx,site,patch,first);
  const band=gather(ctx,site,first,site.many ?? 4,3.4);
  const pack=createBand(ctx,{...site,band},swarm,(home,pack)=>createHunter(ctx,site,patch,home,pack));
  pack.root.add(patch.root);
  return pack;
}

function createHunter(ctx,site,patch,home,pack) {
  const {player}=ctx, root=new Group();
  const body=hunter(ctx.quality,!!pack);
  const facing=home.yaw, solo=!home.slot, power=strength(ctx,site,{hp:74,damage:26});
  const warning=pack ? .64 : .817, lock=pack ? .42 : .3, rest=pack ? .92 : 1.38;
  root.add(body.model);
  if(!pack) root.add(patch.root);
  const a={slot:home.slot ?? 0};
  const target={
    id:site.id+'-drummer'+(solo ? '' : '-'+(home.slot+1)),kind:'tappinghunter',radius:.551,bodyRadius:.379,maxHp:power.hp,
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
  if(!pack) target.guard=guard(a,lock);
  function enter(state) {
    a.state=target.state=state;
    target.engaged=threatening.has(state);
    a.age=0;
  }
  function reset() {
    a.steadyUntil=0;
    target.hp=target.maxHp;
    Object.assign(a,{x:home.x,z:home.z,yaw:facing,time:a.slot*2.7,beat:a.slot*1.37%cycle,taps:0,side:1,
      phase:0,drive:0,walk:0,turn:0,alert:0,gaze:-.321,struck:false,hitX:0,hitZ:0,distance:0,aim:facing,fresh:true});
    if(solo) patch.reset();
    enter('drum');
    update(0);
  }
  function move(dx,dz) {
    if(pack) return pack.move(a,a.x+dx,a.z+dz,a.state==='lunge' ? .82 : undefined);
    const p=ctx.constrain(a.x+dx,a.z+dz,a.x,a.z);
    if(range(p,site)<2.23) {
      a.x=p.x;
      a.z=p.z;
    }
  }
  const committed=()=>a.state==='lunge'||(a.state==='windup'&&a.age>=lock);
  function turn(goal,dt) {
    const diff=angle(goal-a.yaw);
    a.yaw+=clamp(diff,-4.76*dt,4.76*dt);
    return abs(diff);
  }
  function backToSnow(dt) {
    const d=pack ? wander(a,home,2.7,dt,(x,z)=>move(x-a.x,z-a.z),3.4) : range(a,home);
    if(pack) {
      if(d<.09 && turn(facing,dt)<.036) enter('drum');
    } else if(d>.018) {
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
      if(pack) {
        if(pack.hunt(a,dt,turn)) enter('windup');
        return;
      }
      const error=turn(bearing(a,player),dt);
      if(a.age>.185&&error<.1) enter('windup');
    } else if(a.state==='windup') {
      if(pack && a.age<lock) {
        // It keeps coming on its hind legs while the hands open.
        const mark=foresee(a,player,warning-a.age+.27,.6), d=range(a,player);
        turn(a.aim=mark.yaw,dt);
        a.distance=clamp(mark.gap-1.02,0,3.3);
        if(d>1.75) move(sin(a.yaw)*dt*min(6,(d-1.5)*9),cos(a.yaw)*dt*min(6,(d-1.5)*9));
      } else if(pack) turn(a.aim,dt);
      else if(a.age<lock) {
        turn(bearing(a,player),dt);
        a.distance=clamp(range(a,player)-1.11,0,1.825);
      }
      if(a.age>=warning) {
        a.struck=false;
        enter('lunge');
      }
    } else if(a.state==='lunge') {
      if(pack && a.age<.16) a.yaw+=clamp(angle(bearing(a,player)-a.yaw),-1.3*dt,1.3*dt);
      const s=sin(a.yaw), c=cos(a.yaw);
      const dx=player.x-a.x,dz=player.z-a.z;
      const step=a.distance*(smooth(0,.348,a.age)-smooth(0,.348,a.age-dt));
      const forward=dx*s+dz*c;
      const close=abs(dx*c-dz*s)<.66&&forward>0;
      const advance=close?min(step,max(0,forward-.944)):step;
      move(s*advance,c*advance);
      if(a.age>=.47) enter('recover');
    } else {
      if(pack && a.state==='recover') pack.rest(a);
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
        ctx.hurt({source:target,kind:'rake',x:target.x,z:target.z,damage:power.damage,knockback:5.7});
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
    const near=pack ? pack.alert :
      hostile&&distance<3.05&&range(player,site)<3.46&&
      ctx.clearPath(a.x,a.z,player.x,player.z);
    if(!target.hp) {
      if(a.state!=='dead') {
        enter('dead');
        a.age=1;
      }
      if(a.age>1.16) {
        if(solo) patch.update(a,dt);
        return;
      }
    } else if(a.state==='flinch'&&a.age<.453) {
      const push=dt*.66*smooth(.306,0,a.age);
      move(a.hitX*push,a.hitZ*push);
    } else if(a.state==='recover'&&a.age<rest) {
      const step=dt*1.52*smooth(.209,.334,a.age)*smooth(.791,.45,a.age);
      move(-step*sin(a.yaw),-step*cos(a.yaw));
    } else if(near||(hostile&&committed())) defend(dt);
    else if(a.state!=='drum') {
      if(a.state!=='retreat') enter('retreat');
      backToSnow(dt);
    }
    const dx=a.x-lastX,dz=a.z-lastZ;
    const stride=hypot(dx,dz,.437*(a.yaw-lastYaw));
    const speed=dt&&a.state!=='lunge'?min(1,stride/(dt*.78)):0;
    const scale=speed/max(.000001,stride);
    a.turn=damp(a.turn,(a.yaw-lastYaw)*scale,18,dt);
    a.walk=damp(a.walk,(dx*sin(lastYaw)+dz*cos(lastYaw))*scale,18,dt);
    a.drive=damp(a.drive,speed,18,dt);
    a.alert=damp(a.alert,+target.engaged,target.engaged?10:5,dt);
    const look=target.engaged?clamp(angle(bearing(a,player)-a.yaw),-.42,.42):
      -.321+.29*smooth(.91,2.1,a.beat)-.17*smooth(3.21,4.6,a.beat);
    a.gaze=damp(a.gaze,look,6,dt);
    const before=a.beat;
    if(a.state==='drum') a.beat=(a.beat+dt)%cycle;
    if(solo) patch.update(a,dt);
    const pose=body.pose(a,patch.height,distance/(ctx.sight ?? 1),dt);
    Object.assign(target,pose.centre);
    if(a.state==='lunge') rake(pose);
    if(a.state==='drum') for(const {points,side,contact} of pose.hands) {
      const offset=side===1?2.12:0;
      if(contact&&rhythm.some(t=>before<t+offset&&a.beat>=t+offset)) {
        a.taps++;
        const point=pose.toWorld(points[1].point);
        if(solo) patch.tap(point);
        tap(ctx,point);
      }
    }
  }
  return {root,target,body:a,targets:[target],reset,update,state:()=>({
    x:a.x,z:a.z,yaw:a.yaw,state:a.state,age:a.age,hp:target.hp,engaged:target.engaged,
    taps:a.taps,beat:a.beat,struck:a.struck,locked:committed()
  })};
}
