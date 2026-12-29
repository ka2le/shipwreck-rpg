import {Group,Vector3} from 'three';
import {clamp,lerp,smooth} from '../../../prototypes/valley-01/util.js';
import {scales,coil} from './coil.js';
import {head} from './head.js';
import {leafBed} from './litter.js';
import {pursuit} from './pursuit.js';
import {strength} from '../might.js';

const {cos,sin,abs,hypot,atan2,min,max,PI}=Math;
const axes=['x','y','z','yaw','pitch','roll','ready','out','gape','tension'];
const free=new Set(['still','hunt','roam','withdraw']);

export function createEncounter(ctx,site) {
  const {player,fullWorld}=ctx, phone=ctx.quality==='phone';
  const [lock,warning,rush,rewind]=fullWorld?[.41,.7,.174,1.05]:[.58,1.13,.264,1.57];
  const root=new Group(), nest=new Group(), power=strength(ctx,site,{hp:440,damage:68});
  nest.position.set(site.x,0,site.z);
  nest.rotation.y=site.yaw;
  root.add(nest);
  const {skin,leaf,ready}=scales(phone,fullWorld);
  const body=coil(site,phone,skin,fullWorld && ctx.height), skull=head(phone,skin);
  const hunt=fullWorld && pursuit(ctx,site,body.trail.record);
  // Keep the alder litter and stationary ambush in the hostility clearing.
  const bed=fullWorld?null:leafBed(site,phone,leaf);
  nest.add(body.mesh,skull.root);
  if(bed) nest.add(bed.root);
  const target={id:site.id+'-viper',kind:'duskcoil',maxHp:power.hp,radius:.36,bodyRadius:0,hit,
    get lockIn(){return lock-a.age;}};
  const inside=hunt?.anchor ?? site.point(0,.69);
  const obstacles=hunt?[{
    get x(){return inside.x;},get z(){return inside.z;},
    get bodyRadius(){return target.hp && target.engaged ? .55 : 0;}
  }]:[[0,-.196,.96],[0,.49,.714],[-1.28,-.26,.714],[1.13,.061,.581]].map(([x,z,r])=>({
    ...site.point(x,z),get bodyRadius(){return target.hp?r:0;}
  }));
  let c=cos(site.yaw),s=sin(site.yaw);
  const a={},start={},aim={},rest={};
  const fang=new Vector3(),previous=new Vector3(),eye=new Vector3();
  const floor=(x,z)=>ctx.height(nest.position.x+c*x+s*z,nest.position.z-s*x+c*z);
  const clear=()=>ctx.clearPath(inside.x,inside.z,player.x,player.z);
  let spent, attempts, hits, lastPose, stagger;

  function enter(state) {
    for(const key of axes) start[key]=a[key];
    a.age=0;
    target.state=a.state=state;
    target.engaged=state==='hunt'||state==='windup'||state==='lunge';
    if(hunt && state==='windup') hunt.hiss();
  }
  function quiet() {
    const t=a.time;
    const x=.11+.027*sin(.854*t),z=.96+.042*sin(.74*t);
    const alert=a.state==='hunt';
    Object.assign(rest,{x,z,y:floor(x,z)+(alert ? .82 : .61)+.022*sin(1.38*t),
      yaw:(hunt ? .03 : .87)+.074*sin(t*.71),pitch:(alert ? -.11 : .096)+.031*sin(t*.97),
      roll:.018*sin(1.2*t),ready:0,out:0,gape:0,tension:0});
  }
  function reset() {
    target.hp=target.maxHp;
    spent=false;
    attempts=hits=stagger=0;
    if(hunt) {
      body.trail.reset();
      hunt.reset();
      orient();
    }
    lastPose=-1;
    Object.assign(a,{time:0,wave:0,down:0,side:1,dx:0,dz:0});
    quiet();
    Object.assign(a,rest);
    enter('still');
    update(0);
  }
  function hit({damage,side=1,knockback=2.4,dx=0,dz=0,heavy,impulse}) {
    if(!target.hp||!ctx.hostile()) return 'miss';
    target.hp=max(0,target.hp-damage);
    if(hunt && target.hp) {
      hunt.wake();
      // Repeated light cuts still wound the head, but cannot pin it in place.
      if(!impulse && (a.time<stagger || !heavy && a.state==='lunge')) return 'hit';
      stagger=a.time+2.55;
    }
    a.side=side;
    a.dx=(c*dx-s*dz)*knockback;
    a.dz=(s*dx+c*dz)*knockback;
    enter(target.hp?'flinch':'dead');
    return 'hit';
  }

  function windup() {
    const u=a.age/warning, lift=smooth(.04,.89,u);
    a.wave=7.6-7.9*u;
    a.tension=smooth(0,.11,u)*smooth(1,.84,u);
    a.ready=lift;
    a.yaw=lerp(start.yaw,aim.yaw,smooth(0,.83,u));
    a.pitch=lerp(start.pitch,-.268,smooth(.61,1,u));
    a.roll=-.088*sin(PI*lift);
    a.gape=smooth(hunt ? .42 : .683,.966,u);
    // Gather farther back to strike forward even at very close range.
    const chamber=lerp(-.098,hunt ? .22 : .464,smooth(.74,1.81,aim.span));
    a.x=lerp(start.x,chamber*sin(aim.yaw),lift)-.16*sin(PI*lift);
    a.z=lerp(start.z,.69+chamber*cos(aim.yaw),lift)-.198*sin(PI*lift);
    a.y=floor(a.x,a.z)+(hunt ? .82+.47*lift : .61+.38*lift)+.079*sin(PI*lift);
    if(u>=1) {
      spent=false;
      attempts++;
      enter('lunge');
    }
  }
  function strike() {
    const u=min(1,a.age/rush);
    const reach=smooth(.04,.89,u);
    const distance=max(.29,aim.span-.57);
    a.x=lerp(start.x,sin(aim.yaw)*distance,reach);
    a.z=lerp(start.z,.69+cos(aim.yaw)*distance,reach);
    a.y=lerp(start.y,floor(a.x,a.z)+(hunt ? 1.19 : .92),reach)+.126*sin(PI*reach);
    a.out=reach;
    a.roll=.069*sin(PI*reach);
    a.pitch=lerp(start.pitch,.072,smooth(.39,.91,u));
    a.gape=1-smooth(.62,.95,u);
  }
  // Sweep the actual upper jaw through this frame, including on slow devices.
  // Never update the aim from the instant the last pair of rings tightens.
  function bite() {
    const x=fang.x-previous.x,z=fang.z-previous.z;
    const t=clamp(((player.x-previous.x)*x+(player.z-previous.z)*z)/(x*x+z*z||1),0,1);
    const px=previous.x+t*x,pz=previous.z+t*z,py=lerp(previous.y,fang.y,t);
    if(!spent&&a.age>.021&&hypot(player.x-px,player.z-pz)<.417&&py>player.y-1.6&&py<player.y+.032&&clear()) {
      spent=true;
      if(ctx.hurt({source:target,kind:'bite',damage:power.damage,x:px,z:pz,knockback:5.4})==='hit') {
        hits++;
        if(hunt) hunt.bitten();
      }
    }
    if(a.age>=rush) enter('recover');
  }
  function recover() {
    const k=smooth(hunt ? .14 : .319,rewind-.17,a.age);
    for(const key of axes) a[key]=lerp(start[key],rest[key],k);
    const slack=(1-k)*smooth(0,.34,a.age);
    a.y-=.323*slack;
    a.x-=.207*slack;
    a.pitch+=.082*slack;
    a.gape*=1-smooth(0,.25,a.age);
    a.tension*=1-smooth(0,.33,a.age);
    if(a.age>=rewind) enter('still');
  }
  function reel(dead) {
    const t=a.age,jolt=sin(PI*smooth(0,.443,t));
    const push=dead?smooth(0,.294,t):jolt;
    const k=dead?0:smooth(.112,.76,t);
    for(const key of axes) a[key]=lerp(start[key],rest[key],k);
    a.x+=push*(.165*a.side+.041*a.dx);
    a.z+=push*.051*a.dz;
    a.y+=.134*jolt;
    a.pitch-=.18*jolt;
    a.yaw+=.34*a.side*jolt;
    a.roll+=.42*a.side*jolt;
    a.gape=lerp(a.gape,.39,jolt);
    a.tension*=1-smooth(0,.23,t);
    if(dead) {
      a.down=smooth(.027,.591,t);
      a.y=lerp(a.y,floor(a.x,a.z)+.226,a.down);
      a.yaw+=a.side*.37*a.down;
      a.roll=lerp(a.roll,a.side*1.03,a.down);
      a.gape=lerp(a.gape,.122,a.down);
      a.ready*=1-a.down;
      a.pitch=lerp(a.pitch,.069,a.down);
    } else if(t>=.83) enter('still');
  }

  function orient() {
    c=cos(inside.yaw);
    s=sin(inside.yaw);
    nest.position.set(inside.x-.69*s,0,inside.z-.69*c);
    nest.rotation.y=inside.yaw;
  }
  function update(dt) {
    a.age+=dt;
    if(target.hp||a.age<.61) a.time+=dt;
    const hostile=ctx.hostile();
    const distance=hypot(player.x-inside.x,player.z-inside.z);
    let tracking=false;
    if(hunt && target.hp) {
      tracking=hunt.sense(dt,hostile,distance);
      if(free.has(a.state)) {
        const mode=hunt.crawl(dt,distance);
        if(mode!==a.state) enter(mode);
      } else if(a.state==='windup' && tracking && a.age<lock) hunt.gather(dt,distance);
      orient();
    }
    const dx=player.x-inside.x,dz=player.z-inside.z;
    const X=c*dx-s*dz,Z=s*dx+c*dz+.69,range=hypot(dx,dz);
    if(!target.hp) {
      if(a.state!=='dead') {
        enter('dead');
        a.age=1;
      }
      reel(true);
    } else {
      quiet();
      const near=hunt?tracking && Z>.69 && abs(X)<1.53 && range<2.26:
        Z>.934 && abs(X)<2.33 && range<2.86;
      if(free.has(a.state)) {
        Object.assign(a,rest);
        if(near&&hostile&&clear()) enter('windup');
      }
      if((a.state==='windup'||a.state==='lunge') && (!hostile || hunt && !tracking ||
        (a.state==='windup'&&a.age<lock&&(range>3.32||!clear())))) enter('recover');
      if(a.state==='windup') {
        if(a.age<=lock && (near || hunt)) {
          // It feels the steps in the ground and strikes a little ahead of them.
          const beside=hunt ? (c*(player.vx||0)-s*(player.vz||0))*.3 : 0;
          aim.yaw=atan2(X+beside,Z-.69);
          const retreat=((player.vx||0)*dx+(player.vz||0)*dz)/(range||1);
          aim.span=hunt?min(4.05,range+clamp(retreat*.55,0,2.4)):range;
        }
        windup();
      }
      else if(a.state==='lunge') strike();
      else if(a.state==='recover') recover();
      else if(a.state==='flinch') reel(false);
    }
    skull.pose(a);
    // Attach combat contact and the health bar to the moving skull.
    previous.copy(fang);
    skull.root.localToWorld(fang.set(0,-.089,.588));
    skull.root.localToWorld(eye.set(0,.018,.318));
    target.x=eye.x;
    target.z=eye.z;
    target.y=eye.y;
    if(a.state==='lunge') bite();
    // Only the slow breathing of a distant animal needs occasional updates.
    if(dt===0||a.time-lastPose>.14||a.time!==lastPose&&(range<(phone?10:15)||a.state!=='still')) {
      body.pose(a,X,player.y,Z,hunt?.anchor);
      lastPose=a.time;
    }
    bed?.pose(a,dt);
  }
  function state() {
    return {state:a.state,age:a.age,hp:target.hp,x:target.x,y:target.y,z:target.z,
      engaged:target.engaged,locked:a.state==='lunge'||(a.state==='windup'&&a.age>=lock),
      attempts,hits,travel:inside.travel};
  }
  return {root,targets:[target],obstacles,anchor:hunt?.anchor,ready,reset,update,state};
}
