import {Group,MathUtils,Vector3} from 'three';
import {clamp,lerp,smooth,wrapPi} from '../../../prototypes/valley-01/util.js';
import {prowler} from './rig.js';
import {brambles} from './brambles.js';
import {foresee,guard,stagger,wander} from '../pursuit.js';
import {createBand,gather} from '../band.js';
import {strength} from '../might.js';

const {atan2,abs,cos,sin,hypot,min,max,exp,PI}=Math;
const {damp}=MathUtils;
const distance=(p,q)=>hypot(q.x-p.x,q.z-p.z);
const bearing=(p,q)=>atan2(q.x-p.x,q.z-p.z);
const leap=.56;

// Sweep the paw and hooked claw tips against the player's vertical capsule.
// Short frames and long frames trace the same path between poses.
function rake(paw) {
  const tips=[new Vector3(0,0,.06),new Vector3(-.072,-.07,.2),new Vector3(.072,-.07,.2)];
  const last=tips.map(()=>new Vector3()), point=new Vector3();
  return function touches(p) {
    let hit=false;
    for(const [i,tip] of tips.entries()) {
      const prev=last[i];
      point.copy(tip).applyMatrix4(paw.matrixWorld);
      if(p&&!hit) {
        const dx=point.x-prev.x,dz=point.z-prev.z;
        const t=clamp(((p.x-prev.x)*dx+(p.z-prev.z)*dz)/(dx*dx+dz*dz||1),0,1);
        const y=lerp(prev.y,point.y,t);
        hit=y>p.y-1.6 && y<p.y+.13 &&
          hypot(p.x-prev.x-dx*t,p.z-prev.z-dz*t)<.27+(i?.036:.105);
      }
      prev.copy(point);
    }
    return hit;
  };
}

// In the Full world they hunt as one family and leap from further off than any sword reaches. A den may say where each
// of them lies.
const family={at:2,beat:[1.03,1.03,1.49],ring:4.5,reach:4.3,pace:7,sight:8.1,notice:.48,leash:21,room:1.42,close:1.32,rest:.7};

export function createEncounter(ctx,site) {
  const first={...site.point(-.32,-.12),yaw:site.yaw+.84};
  if(!ctx.fullWorld) return createWolf(ctx,site,first);
  // The sentry overlooks the mouth. The flanks watch the brambles on either side.
  const band=site.pack ? site.pack.map(home=>({...home,yaw:site.yaw+.84*home.side})) : gather(ctx,site,first,site.many ?? 3,3.1);
  return createBand(ctx,{...site,band},family,(home,pack)=>createWolf(ctx,site,home,pack));
}

function createWolf(ctx,site,home,pack) {
  const {player}=ctx, slot=home.slot ?? 0, facing=home.yaw;
  const root=new Group(),rig=prowler(ctx);
  root.add(rig.body);
  const texture=slot ? null : brambles(ctx,site,root);
  const touches=rake(rig.claw);
  const power=strength(ctx,site,{hp:74,damage:28});
  const warning=pack ? .74 : .89, lock=pack ? .44 : .29, rest=pack ? .94 : 1.28;
  const id=site.id+'-wolf'+(pack ? '-'+(slot+1) : '');
  const target={kind:'thornprowler',id,maxHp:power.hp,radius:.66,bodyRadius:.58,hit,
    get lockIn(){return lock-a.age;}};
  const a={target,slot},start={};
  let spent, attempts, hits, travel, aim;
  if(!pack) target.guard=guard(a,lock);
  function enter(state) {
    a.state=target.state=state;
    target.engaged=['stalk','windup','lunge'].includes(state);
    a.age=0;
    start.x=a.x;
    start.z=a.z;
  }
  function hit({damage,impulse,heavy,glancing,side=1,knockback=2.4,dx=0,dz=0}) {
    if(!target.hp||!ctx.hostile()) return 'miss';
    a.provoked=true;
    target.hp=max(0,target.hp-damage);
    a.side=side;
    a.vx=knockback*dx;
    a.vz=knockback*dz;
    if(!target.hp) enter('dead');
    else if(impulse || stagger(ctx,a,heavy,glancing)) enter('flinch');
    else a.impact=1;
    return 'hit';
  }
  function reset() {
    Object.assign(a,{x:home.x,z:home.z,yaw:facing,time:slot*.52,look:-.61,spin:0,stride:0,steadyUntil:-1,
      side:1,brace:0,drive:0,lift:0,swipe:0,impact:0,down:0,vx:0,vz:0});
    spent=false;
    attempts=hits=travel=0;
    aim=facing;
    target.hp=target.maxHp;
    enter('watch');
    update(0,true);
  }
  function turn(goal,dt) {
    const delta=wrapPi(goal-a.yaw);
    a.yaw+=clamp(delta,-4.73*dt,4.73*dt);
    return abs(delta);
  }
  function open() {
    return ctx.clearPath(a.x,a.z,player.x,player.z);
  }
  function move(x,z) {
    if(pack) return pack.move(a,x,z);
    const p=ctx.constrain(x,z,a.x,a.z);
    if(distance(p,home)<=3.26) {
      a.x=p.x;
      a.z=p.z;
    }
  }
  function lockOn() {
    if(pack) {
      const mark=foresee(a,player,warning-a.age+.42,.5);
      aim=mark.yaw;
      travel=clamp(mark.gap-1.5,0,5.9);
      return;
    }
    aim=bearing(a,player);
    travel=clamp(distance(a,player)-1.55,0,2.38);
  }
  function act(dt) {
    const hostile=ctx.hostile(), d=distance(a,player);
    if(target.engaged&&!hostile&&a.state!=='return') enter('return');
    const hunting=()=>!!pack?.alert;
    switch(a.state) {
      case 'watch':
        if(pack) turn(a.watching ? bearing(a,player) : facing,dt*.46);
        if(pack ? hunting() : hostile&&d<3.86&&open()) enter('stalk');
        break;
      case 'stalk': {
        if(pack ? !hunting() : d>4.49||!open()) {
          enter('return');
          break;
        }
        if(pack) {
          if(pack.hunt(a,dt,turn)) {
            lockOn();
            enter('windup');
          }
          break;
        }
        const offset=turn(bearing(a,player),dt);
        if(offset<.62&&d>2.58&&distance(home,a)<.81) move(a.x+dt*.98*sin(a.yaw),a.z+dt*.98*cos(a.yaw));
        if(offset<.06&&a.age>=.16&&(d<3.38||a.age>=.62)) {
          lockOn();
          enter('windup');
        }
        break;
      }
      case 'windup':
        if(a.age<lock) {
          lockOn();
          // It creeps after a mark that backs away.
          if(pack && d>2.7) move(a.x+dt*min(5,(d-2.4)*6)*sin(a.yaw),a.z+dt*min(5,(d-2.4)*6)*cos(a.yaw));
        }
        turn(aim,dt);
        if(a.age>=warning) {
          spent=false;
          attempts++;
          enter('lunge');
        }
        break;
      case 'lunge': {
        // Once the hind legs push off, the whole leap follows the line
        // chosen at the end of the crouch. No steering in mid-air.
        const advance=travel*smooth(.018,.415,a.age);
        move(start.x+sin(aim)*advance,start.z+cos(aim)*advance);
        if(a.age>=leap) enter('recover');
        break;
      }
      case 'recover':
        if(a.age>=rest) {
          pack?.rest(a);
          enter(hunting()?'stalk':'return');
        }
        break;
      case 'return': {
        if(hunting()) return enter('stalk');
        const d=distance(a,home);
        if(pack && d>.09) wander(a,home,2.7,dt,move);
        else if(d>.018) {
          const k=min(1,dt*1.72/d);
          move(lerp(a.x,home.x,k),lerp(a.z,home.z,k));
        } else if(turn(facing,dt)<.03) enter('watch');
        break;
      }
      case 'flinch':
      case 'dead': {
        const push=.104*(1-exp(-11*a.age));
        move(start.x+push*a.vx,start.z+push*a.vz);
        if(a.state==='flinch'&&a.age>.51) enter(hunting()?'stalk':'return');
        break;
      }
    }
  }
  function gesture(dt) {
    const {state,age,time}=a;
    const wind=state==='windup', strike=state==='lunge', resting=state==='recover';
    const recoiling=state==='flinch'||state==='dead';
    const brace=wind?smooth(.03,.61,age):strike?1-smooth(0,.15,age):
      resting?.61*(1-smooth(.02,.46,age)):0;
    a.brace=damp(a.brace,brace,strike?31:12,dt);
    a.drive=strike?sin(PI*smooth(0,leap,age)):damp(a.drive,0,18,dt);
    a.impact=damp(a.impact,recoiling?1-smooth(.09,.49,age):0,23,dt);
    a.down=state==='dead'?smooth(.08,.72,age):0;
    const lift=strike?smooth(.018,.206,age)*(1-smooth(.41,leap,age)):0;
    a.landing=lift<.995&&a.lift>=.995;
    a.lift=strike?lift:damp(a.lift,0,18,dt);
    a.swipe=strike?smooth(.21,.41,age):damp(a.swipe,0,17,dt);
    const glance=distance(a,player)<6?wrapPi(bearing(a,player)-a.yaw):
      -.48+.19*sin(time*1.38);
    const look=strike||wind?0:clamp(glance,-.89,.89)+.043*sin(1.34*time);
    a.look=damp(a.look,look*(1-a.down),7,dt);
  }
  function update(dt,resetting=false) {
    const {x,z,yaw}=a;
    if(!target.hp&&a.state!=='dead') {enter('dead');a.age=1;}
    a.age+=dt;
    if(a.down<1) a.time+=dt;
    act(dt);
    a.spin=dt?(a.yaw-yaw)/dt:0;
    const pace=dt&&a.state!=='lunge'?hypot(x-a.x,z-a.z)/dt+abs(a.spin)*.51:0;
    a.stride=damp(a.stride,min(1,pace),10,dt);
    gesture(dt);
    rig.pose(a,dt,resetting);
    target.x=a.x+.406*sin(a.yaw);
    target.z=a.z+.406*cos(a.yaw);
    target.y=rig.body.position.y+.87-.21*a.brace+.21*a.drive-.56*a.down;
    const active=a.state==='lunge'&&a.age>=.205&&a.age<.46;
    if(touches(active&&!spent?player:null)&&open()) {
      spent=true;
      if(ctx.hurt({source:target,kind:'slash',x:a.x,z:a.z,damage:power.damage,knockback:4.9})==='hit') hits++;
    }
  }
  function state() {
    return {state:a.state,age:a.age,x:a.x,z:a.z,yaw:a.yaw,hp:target.hp,engaged:target.engaged,
      locked:a.state==='lunge'||(a.state==='windup'&&a.age>=lock),attempts,hits};
  }
  const ready=rig.ready.then(()=>{
    texture?.(rig.holly);
    if(a.state) rig.pose(a,0);
  });
  return {root,targets:[target],target,body:a,ready,dispose:rig.dispose,reset,update,state};
}
