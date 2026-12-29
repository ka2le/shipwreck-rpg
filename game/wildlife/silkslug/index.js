import {Group,MathUtils} from 'three';
import {clamp,lerp,smooth,wrapPi} from '../../../prototypes/valley-01/util.js';
import {sculpt} from './animal.js';
import {ledge} from './ledge.js';
import {silk} from './silk.js';
import {foresee,stagger} from '../pursuit.js';
import {strength} from '../might.js';

const {damp}=MathUtils;
const {sin,cos,hypot,atan2,max,min}=Math;

export function createEncounter(ctx,site) {
  const {player}=ctx, phone=ctx.quality==='phone', wild=ctx.fullWorld, power=strength(ctx,site,{hp:40,damage:18});
  const lock=wild ? .34 : .32, release=wild ? .49 : .956, snap=wild ? .21 : .291, rest=wild ? .84 : 2.74, notice=wild ? 3.6 : 2.689;
  const root=new Group(), home=new Group();
  const c=cos(site.yaw), s=sin(site.yaw), ground=site.point(0,0).y;
  const target={id:site.id+'-slug',kind:'silkslug',maxHp:power.hp,radius:.602,bodyRadius:.555,hit};
  const floor=ledge(home,site,phone);
  const animal=sculpt(home,ctx.quality,floor,(x,z)=>site.point(x,z).y-ground);
  const lay=silk(home,floor,animal,phone);
  home.position.set(site.x,ground,site.z);
  home.rotation.y=site.yaw;
  root.add(home);
  const a={}, visitor={}, from={}, jaw={}, last={};
  let elapsed, strikes, hits, caught, armed;

  function enter(state) {
    target.state=a.state=state;
    target.engaged=state==='windup'||state==='lunge';
    a.age=0;
    from.x=a.x;
    from.z=a.z;
    from.yaw=a.yaw;
  }
  function reset() {
    Object.assign(a,{x:.252,z:.018,yaw:1.324,side:1,age:0,charge:0,
      drive:0,run:0,impact:0,down:0,time:0,steadyUntil:-1,travel:0,distance:0,aim:0});
    elapsed=strikes=hits=0;
    caught=false;
    armed=true;
    target.hp=target.maxHp;
    enter('crawl');
    pose();
  }
  function hit({damage,impulse,heavy,glancing,side=1}) {
    if(!ctx.hostile()||!target.hp) return 'miss';
    a.side=side;
    a.impact=1;
    target.hp=max(0,target.hp-damage);
    if(!target.hp || impulse || stagger(ctx,a,heavy,glancing,true)) enter(target.hp?'flinch':'dead');
    return 'hit';
  }
  function pose() {
    animal.pose(a);
    lay(a);
    const p=animal.saddle;
    target.x=site.x+p.x*c+p.z*s;
    target.y=ground+p.y;
    target.z=site.z-p.x*s+p.z*c;
    const j=animal.jaw;
    jaw.x=site.x+j.x*c+j.z*s;
    jaw.y=ground+j.y;
    jaw.z=site.z-j.x*s+j.z*c;
  }

  // Check precisely the moving, sticky front lip. A player can cross
  // behind it once it has swept past, even while the threads are visible.
  function strike() {
    const dx=jaw.x-last.x, dz=jaw.z-last.z;
    const t=clamp(((player.x-last.x)*dx+(player.z-last.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const x=last.x+dx*t, z=last.z+dz*t, y=lerp(last.y,jaw.y,t);
    if(hypot(player.x-x,player.z-z)>.27+(wild ? .12 : .242)||y>player.y+.16||y<player.y-1.654) return;
    // The saddle moves with the strike. Check cover from the takeoff point.
    const base=wild ? site.point(a.x,a.z) : target;
    if(!ctx.clearPath(base.x,base.z,player.x,player.z)) return;
    caught=true;
    if(ctx.hurt({source:target,x:target.x,z:target.z,kind:'smear',
      damage:power.damage,knockback:1.76,snare:.56})==='hit') hits++;
  }
  function retreat(dt) {
    const t=smooth(.12,min(1.63,rest*.95),a.age), back=.327*sin(t*Math.PI);
    a.yaw=from.yaw+wrapPi(1.324+.128*sin(a.travel*1.241)-from.yaw)*t;
    a.x=lerp(from.x,.252+.42*sin(a.travel*.436),t)-back*sin(from.yaw);
    a.z=lerp(from.z,.018+.08*sin(a.travel*.917),t)-back*cos(from.yaw);
    a.charge=damp(a.charge,0,9,dt);
    a.drive=damp(a.drive,0,5.23,dt);
    if(a.age>=rest) { armed||=wild; enter('crawl'); }
  }
  function update(dt) {
    const x=player.x-site.x,z=player.z-site.z;
    a.distance=hypot(x,z);
    a.range=a.distance/(ctx.sight ?? 1); // for what is drawn, not for what it does
    elapsed+=dt;
    const distant=a.state==='crawl'&&target.hp&&a.range>13;
    const still=a.state==='dead'&&a.age>1.3;
    if(dt&&(distant||still)&&elapsed<.144) return;
    dt=elapsed;
    elapsed=0;
    visitor.x=x*c-z*s;
    visitor.z=x*s+z*c;
    a.age+=dt;
    a.impact=damp(a.impact,0,5.32,dt);
    if(!target.hp) {
      if(a.state!=='dead') {
        enter('dead');
        a.age=1.3; // Retry can restore an already defeated target.
      }
      a.down=smooth(.024,.731,a.age);
      a.charge=damp(a.charge,0,9,dt);
      a.drive=damp(a.drive,0,6,dt);
      pose();
      return;
    }
    const active=ctx.hostile();
    a.time+=dt;
    if(!active&&target.engaged) enter('recover');
    if(!active||a.distance>3.32) armed=true;
    if(a.state==='crawl') {
      a.travel+=dt;
      a.x=.252+.42*sin(a.travel*.436);
      a.z=.018+.08*sin(a.travel*.917);
      a.yaw=1.324+.128*sin(a.travel*1.241);
      if(armed&&active&&hypot(a.x-visitor.x,a.z-visitor.z)<notice&&
          ctx.clearPath(target.x,target.z,player.x,player.z)) {
        enter('windup');
        a.aim=atan2(visitor.x-a.x,visitor.z-a.z);
      }
    } else if(a.state==='windup') {
      if(a.age<lock) {
        const at=wild ? foresee(target,player,release-a.age+snap,.69) : player, u=at.x-site.x, w=at.z-site.z;
        const dx=u*c-w*s-a.x, dz=u*s+w*c-a.z;
        a.aim=atan2(dx,dz);
        // Lock the distance with the direction. At full stretch the lip is
        // already 2.25 m ahead, and the slug drives a metre past its mark.
        if(wild) a.run=clamp(hypot(dx,dz)+1-2.25,0,2.85);
      }
      const turn=wrapPi(a.aim-from.yaw);
      a.yaw=from.yaw+turn*smooth(0,min(.721,release*.8),a.age);
      a.charge=smooth(.057,min(.817,release*.95),a.age);
      if(a.age>=release) {
        enter('lunge');
        strikes++;
        caught=false;
        armed=false;
      }
    } else if(a.state==='lunge') {
      a.drive=smooth(0,snap,a.age);
      a.charge=1-a.drive;
    } else if(a.state==='flinch') {
      a.charge=damp(a.charge,0,11,dt);
      a.drive=damp(a.drive,0,8,dt);
      if(a.age>.449) enter('recover');
    } else retreat(dt);
    Object.assign(last,jaw);
    pose();
    if(a.state==='lunge') {
      if(!caught) strike();
      if(a.age>=snap) enter('recover');
    }
  }
  function state() {
    return {state:a.state,age:a.age,x:target.x,y:target.y,z:target.z,
      yaw:a.yaw+site.yaw,hp:target.hp,engaged:target.engaged,
      locked:a.state==='lunge'||(a.state==='windup'&&a.age>=lock),strikes,hits,armed};
  }
  return {root,targets:[target],reset,update,state};
}
