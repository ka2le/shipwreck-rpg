import {Group,MathUtils} from 'three';
import {smooth,lerp,clamp,wrapPi} from '../../../prototypes/valley-01/util.js';
import {sculpt} from './rig.js';
import {canPursue,foresee,stagger,wander} from '../pursuit.js';
import {strength} from '../might.js';

const {sin,cos,hypot,min,max,atan2,PI}=Math;
const {damp}=MathUtils;
const range=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>atan2(b.x-a.x,b.z-a.z);

export function createEncounter(ctx,site) {
  const {player,height}=ctx;
  const wild=ctx.fullWorld, power=strength(ctx,site,{hp:67,damage:21});
  const lock=wild ? .56 : .414, release=wild ? .84 : 1.045, rest=wild ? .95 : 1.59;
  // In the Full world it leaves its garden, stays within a throw of whoever it has seen and casts again while they
  // are still pulling the first net off.
  const detect=wild ? 10.5 : 3.67, throwing=wild ? 8.4 : 3.67, leash=22, speed=wild ? 15.5 : 6.9;
  const root=new Group();
  const spider=sculpt(root,ctx,site), net=spider.net;
  const target={id:site.id+'-weaver',kind:'veilspinner',maxHp:power.hp,radius:.58,bodyRadius:.53,hit};
  const a={}, aim={}, from={}, flight={};
  let hits,casts,elapsed,alert,again;

  function enter(state) {
    target.state=a.state=state;
    target.engaged=state==='windup'||state==='lunge';
    a.age=0;
    from.x=a.x;
    from.z=a.z;
    if(!target.engaged) net.visible=false;
  }
  function reset() {
    Object.assign(a,{x:site.x,z:site.z,yaw:site.yaw-.206,dt:0,time:0,age:0,
      rise:0,down:0,impact:0,side:1,alert:0,charge:0,drive:0,look:0,
      pushX:0,pushZ:0,steadyUntil:-1,pace:0});
    hits=casts=elapsed=0;
    alert=again=false;
    target.hp=target.maxHp;
    enter('collect');
    pose(true);
  }
  function hit({damage,heavy,glancing,side=1,knockback=2.4,dx=0,dz=0}) {
    if(!ctx.hostile()||!target.hp) return 'miss';
    target.hp=max(0,target.hp-damage);
    a.side=side;
    a.impact=1;
    a.pushX=knockback*dx*.087;
    a.pushZ=knockback*dz*.087;
    if(!target.hp) enter('dead');
    else if(stagger(ctx,a,heavy,glancing,true)) enter('flinch');
    alert=true;
    return 'hit';
  }
  function turn(goal,dt) {
    a.yaw+=clamp(wrapPi(goal-a.yaw),-dt*5.34,dt*5.34);
  }
  function face(dt) {
    if(a.age<lock) {
      const at=wild ? foresee(a,player,release-a.age+range(a,player)/speed,.75) : player;
      aim.x=at.x;
      aim.z=at.z;
      aim.y=player.y-.481;
    }
    turn(heading(a,aim),dt);
  }
  function knot(radius) {
    const tip=min(.903,range(a,aim)*.82);
    net.visible=true;
    net.scale.setScalar(radius);
    net.rotation.set(0,a.yaw,a.time*5.38,'YXZ');
    net.position.set(a.x+tip*sin(a.yaw),a.y+.832+a.rise,a.z+tip*cos(a.yaw));
  }
  function launch() {
    casts++;
    // Wounded, it throws two in a row.
    again=wild && !again && target.hp<target.maxHp*.5;
    const p=net.position;
    const run=max(.018,range(aim,p));
    Object.assign(flight,{x:p.x,y:p.y,z:p.z,range:run+.447,
      dx:sin(a.yaw),dy:clamp((aim.y-p.y)/run,-.65,.65),dz:cos(a.yaw)});
    enter('lunge');
  }

  // The thrown silk travels along a committed line. Sweep the actual
  // knot's last segment against the player's standing capsule.
  function fly() {
    const p=net.position;
    const x=p.x,y=p.y,z=p.z;
    const t=min(flight.range,speed*a.age);
    const u=t/flight.range;
    const radius=.145+.274*smooth(0,.72,t);
    p.set(flight.x+flight.dx*t,
      flight.y+flight.dy*t+.176*sin(u*PI)-.164*u**4,flight.z+flight.dz*t);
    net.scale.setScalar(radius);
    net.rotation.z=a.time*5.38;
    if(!ctx.clearPath(flight.x,flight.z,p.x,p.z)||p.y<height(p.x,p.z)+.066) return enter('recover');
    const dx=p.x-x,dz=p.z-z;
    const along=clamp(((player.x-x)*dx+(player.z-z)*dz)/(dx*dx+dz*dz||1),0,1);
    const cx=x+dx*along, cz=z+dz*along, cy=lerp(y,p.y,along);
    if(hypot(player.x-cx,player.z-cz)<.27+radius &&
        cy-radius<player.y+.097 && cy+radius>player.y-1.42 &&
        ctx.clearPath(cx,cz,player.x,player.z)) {
      if(ctx.hurt({source:target,x,z,kind:'silk',damage:power.damage,knockback:wild ? 1.6 : 3.85,snare:wild ? .9 : 0})==='hit') {
        hits++;
        again=true;
      }
      enter('recover');
    } else if(t>=flight.range) enter('recover');
  }
  function move(x,z) {
    const p=ctx.constrain(x,z,a.x,a.z);
    if(wild) {
      if(range(a,p)<.6 && (range(p,player)>1.15 || range(p,player)>range(a,player))) {
        a.x=p.x;
        a.z=p.z;
      }
      return;
    }
    const k=1/max(1,range(site,p)/.94);
    a.x=lerp(site.x,p.x,k);
    a.z=lerp(site.z,p.z,k);
  }
  function recoil() {
    const t=1-Math.exp(-a.age*9);
    move(from.x+a.pushX*t,from.z+a.pushZ*t);
    if(a.age>.521&&target.hp) enter('recover');
  }
  // It keeps its distance: closer when somebody leaves, backwards when they come at it.
  function stalk(dt) {
    const d=range(a,player),to=heading(a,player),far=d>7.4 ? 1 : d<5 ? -1 : 0;
    turn(a.trail ? heading(a,a.trail) : to,dt);
    if(a.trail) move(a.x+sin(a.yaw)*4.3*dt,a.z+cos(a.yaw)*4.3*dt);
    else if(far) {
      const pace=far>0 ? 4.6 : 3.1, way=to+(far>0 ? .22 : .5)*a.side;
      move(a.x+sin(way)*far*pace*dt,a.z+cos(way)*far*pace*dt);
    } else move(a.x+cos(to)*a.side*1.7*dt,a.z-sin(to)*a.side*1.7*dt);
    if(d<throwing && a.age>(again ? .1 : .55) && !a.trail && Math.abs(wrapPi(to-a.yaw))<.5) {
      a.side=-a.side;
      enter('windup');
      face(dt);
    }
  }
  function recover(dt) {
    if(wild) {
      if(a.age<rest*(again ? .45 : 1)) return;
      enter(alert ? 'stalk' : 'home');
      return;
    }
    const back=.51*smooth(0,.49,a.age)*smooth(rest,.68,a.age);
    const home=smooth(.52,rest,a.age);
    move(lerp(from.x,site.x,home)-back*sin(a.yaw),lerp(from.z,site.z,home)-back*cos(a.yaw));
    if(a.age>=rest) enter('collect');
  }
  function pose(reset) {
    const {time,age,state,x,z,dt}=a;
    if(reset) Object.assign(from,{px:x,pz:z});
    a.pace=dt ? damp(a.pace,min(6,hypot(x-from.px,z-from.pz)/dt),9,dt) : 0;
    a.vx=dt ? (x-from.px)/dt : 0;
    a.vz=dt ? (z-from.pz)/dt : 0;
    Object.assign(from,{px:x,pz:z});
    const tell=state==='windup', strike=state==='lunge', dead=state==='dead';
    a.y=height(x,z);
    a.down=dead?smooth(.045,.639,age):0;
    a.breath=sin(time*2.761)*(1-a.down);
    a.impact=damp(a.impact,0,6.52,dt);
    a.alert=damp(a.alert,+(tell || state==='stalk'),8,dt);
    a.charge=damp(a.charge,tell?smooth(.046,.814,age):0,tell?11:21,dt);
    a.drive=damp(a.drive,+strike,strike?24:7,dt);
    const watch=state==='collect'&&range(a,player)<5.2;
    a.look=damp(a.look,watch?clamp(wrapPi(heading(a,player)-a.yaw),-.48,.48):0,8,dt);
    a.rise=.023*a.breath+.129*a.alert+.117*a.charge-.131*a.drive-.139*a.impact-.471*a.down;
    a.watering=state==='collect'&&a.age>.18;
    spider.pose(a,reset);
    if(tell) knot(.001+.147*smooth(.278,.919,age));
    target.x=x+.065*sin(a.yaw);
    target.z=z+.065*cos(a.yaw);
    target.y=a.y+.822+a.rise;
  }
  function update(dt) {
    // At the far edge of the clearing only the fan motion reads.
    elapsed+=dt;
    if(dt&&a.state==='collect'&&target.hp&&range(site,player)>15*(ctx.sight ?? 1)&&elapsed<.102) return;
    dt=elapsed;
    elapsed=0;
    a.dt=dt;
    a.age+=dt;
    if(!target.hp) {
      if(a.state!=='dead') {
        enter('dead');
        a.age=1;
      }
      recoil();
    } else {
      a.time+=dt;
      const active=ctx.hostile();
      const near=wild ? alert=canPursue(ctx,a,site,detect,leash,alert) :
        active&&range(site,player)<detect&&ctx.clearPath(a.x,a.z,player.x,player.z);
      if(!active&&target.engaged) enter('recover');
      if(a.state==='collect') {
        if(near && wild) enter('stalk');
        else if(near) {
          enter('windup');
          face(dt);
        } else turn(site.yaw-.206+.113*sin(a.time*1.22),dt);
      } else if(a.state==='stalk') {
        if(near) stalk(dt);
        else enter('home');
      } else if(a.state==='home') {
        if(near) enter('stalk');
        else if(wander(a,site,2.4,dt,move)<.12) enter('collect');
      } else if(a.state==='windup') {
        if(wild ? !near && a.age<lock : range(site,player)>detect+.62 || !ctx.clearPath(a.x,a.z,player.x,player.z)) {
          enter('recover');
        } else {
          face(dt);
          // One more step after somebody who backs off.
          if(wild && a.age<lock && range(a,player)>5.5) move(a.x+sin(a.yaw)*3.6*dt,a.z+cos(a.yaw)*3.6*dt);
          if(a.age>=release) launch();
        }
      } else if(a.state==='lunge') fly();
      else if(a.state==='flinch') recoil();
      else recover(dt);
    }
    if(wild && target.hp) target.engaged=alert;
    pose(false);
  }

  function state() {
    return {state:a.state,age:a.age,x:a.x,y:target.y,z:a.z,yaw:a.yaw,hp:target.hp,
      engaged:target.engaged,watering:a.watering,casts,hits,
      locked:a.state==='lunge'||(a.state==='windup'&&a.age>=lock)};
  }
  return {root,targets:[target],reset,update,state};
}
