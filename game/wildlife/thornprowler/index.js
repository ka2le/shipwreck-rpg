import {Group,MathUtils,Vector3} from 'three';
import {clamp,lerp,smooth,wrapPi} from '../../../prototypes/valley-01/util.js';
import {prowler} from './rig.js';
import {brambles} from './brambles.js';
import {canPursue,guard,stagger} from '../pursuit.js';
import {createPack} from './pack.js';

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

export function createEncounter(ctx,site) {
  if(ctx.fullWorld && site.pack) return createPack(ctx,site,createWolf);
  return createWolf(ctx,site);
}

function createWolf(ctx,site,pack,den) {
  const {player}=ctx;
  const root=new Group(),rig=prowler(ctx);
  root.add(rig.body);
  const texture=den?.side ? null : brambles(ctx,site,root);
  const touches=rake(rig.claw);
  const home=den ?? site.point(-.32,-.12), facing=den ? site.yaw-.34*den.side : site.yaw+.84;
  const warning=ctx.fullWorld ? .76 : .89, lock=ctx.fullWorld ? .36 : .29, rest=ctx.fullWorld ? .88 : 1.28;
  const id=site.id+'-wolf'+(den ? '-'+(den.side+2) : '');
  const target={kind:'thornprowler',id,maxHp:ctx.fullWorld?104:74,radius:.66,bodyRadius:.58,hit};
  const a={target},start={};
  let spent, attempts, hits, travel, aim;
  if(!pack) target.guard=guard(a,lock);
  function enter(state) {
    a.state=target.state=state;
    target.engaged=['stalk','windup','lunge'].includes(state);
    a.age=0;
    start.x=a.x;
    start.z=a.z;
  }
  function hit({damage,heavy,glancing,side=1,knockback=2.4,dx=0,dz=0}) {
    if(!target.hp||!ctx.hostile()) return 'miss';
    target.hp=max(0,target.hp-damage);
    a.side=side;
    a.vx=knockback*dx;
    a.vz=knockback*dz;
    if(!target.hp) enter('dead');
    else if(stagger(ctx,a,heavy,glancing)) enter('flinch');
    else a.impact=1;
    return 'hit';
  }
  function reset() {
    Object.assign(a,{x:home.x,z:home.z,yaw:facing,time:den?den.side*.52:0,look:-.61,spin:0,stride:0,steadyUntil:-1,
      step:0,side:1,brace:0,drive:0,lift:0,swipe:0,impact:0,down:0,vx:0,vz:0});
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
    if(distance(p,home)<=(ctx.fullWorld ? 17 : 3.26)) {
      a.x=p.x;
      a.z=p.z;
    }
  }
  function lockOn() {
    const away=ctx.fullWorld ? .21 : 0;
    const mark={x:player.x+away*(player.vx??0),z:player.z+away*(player.vz??0)};
    aim=bearing(a,mark);
    travel=clamp(distance(a,mark)-1.55,0,ctx.fullWorld?2.77:2.38);
  }
  function act(dt) {
    const hostile=ctx.hostile(), d=distance(a,player);
    if(target.engaged&&!hostile) enter('return');
    const hunting=()=>pack ? pack.alert : canPursue(ctx,a,home,12,17,target.engaged);
    switch(a.state) {
      case 'watch':
        if(ctx.fullWorld ? hunting() : hostile&&d<3.86&&open()) enter('stalk');
        break;
      case 'stalk': {
        if(ctx.fullWorld ? !hunting() : d>4.49||!open()) {
          enter('return');
          break;
        }
        if(pack) {
          if(pack.stalk(a,home,dt,turn)) {
            lockOn();
            enter('windup');
          }
          break;
        }
        const offset=turn(bearing(a,a.trail??player),dt);
        if(offset<.62&&(a.trail||d>2.58)&&(ctx.fullWorld||distance(home,a)<.81)) {
          const pace=ctx.fullWorld ? min(6.3,1.8+d*.89) : .98;
          move(a.x+dt*pace*sin(a.yaw),a.z+dt*pace*cos(a.yaw));
        }
        if(!a.trail&&offset<.06&&a.age>=.16&&(d<3.38||(!ctx.fullWorld&&a.age>=.62))) {
          lockOn();
          enter('windup');
        }
        break;
      }
      case 'windup':
        if(a.age<lock) lockOn();
        turn(aim,dt);
        if(a.age>=warning) {
          spent=false;
          attempts++;
          enter('lunge');
        }
        break;
      case 'lunge': {
        const advance=travel*smooth(.018,.415,a.age);
        move(start.x+sin(aim)*advance,start.z+cos(aim)*advance);
        if(a.age>=leap) enter('recover');
        break;
      }
      case 'recover':
        if(a.age>=rest) enter(hunting()?'stalk':'return');
        break;
      case 'return': {
        if(hunting()) return enter('stalk');
        const d=distance(a,home);
        if(d>.018) {
          if(pack && turn(bearing(a,home),dt)>.79) break;
          const k=min(1,dt*1.72/d);
          move(lerp(a.x,home.x,k),lerp(a.z,home.z,k));
        } else if(turn(facing,dt)<.03) enter('watch');
        break;
      }
      case 'flinch':
      case 'dead': {
        const push=.104*(1-exp(-11*a.age));
        move(start.x+push*a.vx,start.z+push*a.vz);
        if(a.state==='flinch'&&a.age>.51) enter('return');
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
    if(pack && pack.alert && target.hp) target.engaged=true;
    a.spin=dt?(a.yaw-yaw)/dt:0;
    const pace=dt&&a.state!=='lunge'?hypot(x-a.x,z-a.z)/dt+abs(a.spin)*.51:0;
    a.stride=damp(a.stride,min(1,pace),10,dt);
    a.step+=dt*pace*8;
    gesture(dt);
    rig.pose(a,dt,resetting);
    target.x=a.x+.406*sin(a.yaw);
    target.z=a.z+.406*cos(a.yaw);
    target.y=rig.body.position.y+.87-.21*a.brace+.21*a.drive-.56*a.down;
    const active=a.state==='lunge'&&a.age>=.205&&a.age<.46;
    if(touches(active&&!spent?player:null)&&open()) {
      spent=true;
      if(ctx.hurt({source:target,kind:'slash',x:a.x,z:a.z,damage:ctx.fullWorld?34:28,knockback:4.9})==='hit') hits++;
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
