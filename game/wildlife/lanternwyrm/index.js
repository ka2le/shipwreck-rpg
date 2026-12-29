import {Group,Vector3} from 'three';
import {clamp,smooth,wrapPi,lerp,TAU} from '../../../prototypes/valley-01/util.js';
import {bearing} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {Hide,surfaces} from './surface.js';
import {basalt} from './basalt.js';
import {backbone} from './back.js';
import {visage} from './head.js';
import {legs} from './limbs.js';
import {ember,pace} from './ember.js';
import {foresee,stagger,wander} from '../pursuit.js';
import {strength} from '../might.js';

const {sin,cos,hypot,max,min,abs,atan2,PI}=Math;

export function createEncounter(ctx,site) {
  const {player}=ctx,phone=ctx.quality==='phone',wild=ctx.fullWorld,power=strength(ctx,site,{hp:62,damage:27});
  const lock=wild ? .53 : .625, warning=wild ? .84 : 1.19, rest=wild ? .8 : 1.55, notice=wild ? 11 : 3.65;
  // In the Full world it runs to another place after every ember. The tail whips that way first.
  const lose=wild ? 13 : 4.11, flick=.36;
  const c=cos(site.yaw),s=sin(site.yaw);
  const world=(x,z)=>({x:site.x+c*x+s*z,z:site.z+c*z-s*x});
  const here=wild ? world(0,0) : site,stand={x:0,z:0};
  const root=new Group(),nest=new Group();
  const {skin,honey,ready}=surfaces(phone);
  const reduced=ctx.quality!=='high';
  const ledge=basalt(site,skin,reduced,ctx.fullWorld);
  const g=new Hide(reduced);
  const spine=backbone(g),face=visage(g,honey),stride=legs(g,spine.links);
  const body=g.mesh(skin);
  body.castShadow=!phone;
  const feet=g.bones.filter(b=>b.name==='Digits');
  const target={id:site.id+'-wyrm',kind:'lanternwyrm',radius:.48,bodyRadius:.48,maxHp:power.hp,hit,
    get lockIn(){return lock-a.age;}};
  const shot=ember(ctx,target,power.damage);
  nest.position.set(site.x,ledge.base,site.z);
  nest.rotation.y=site.yaw;
  nest.add(ledge.mesh,body,ledge.shadow.mesh);
  root.add(nest,shot.bolt);

  const mouth=new Vector3(),centre=new Vector3(),aim=new Vector3();
  const a={},initial={};
  let attempts,hits,lastPose,range,perches;
  const clear=()=>ctx.clearPath(here.x,here.z,player.x,player.z);
  function enter(state){
    if(target.state==='scoot'||target.state==='home') Object.assign(stand,{x:a.x,z:a.z});
    target.state=state;
    target.engaged=['windup','lunge','signal','scoot'].includes(state);
    Object.assign(a,{age:0,turn:0,rest,cornered:false,stuck:false});
    if(state==='bask') Object.assign(a,{runs:1,patience:.8});
    Object.assign(initial,a);
  }
  // Blend the remaining turn along the nearest arc, even if a circling
  // player crosses the seam directly behind the wyrm during its windup.
  function faceYaw(goal,progress) {
    const fraction=a.turn<1?(progress-a.turn)/(1-a.turn):1;
    a.yaw+=fraction*wrapPi(goal-a.yaw);
    a.turn=progress;
  }
  function reset(){
    target.hp=target.maxHp;
    attempts=hits=0;
    lastPose=-1;
    shot.stop();
    Object.assign(a,{time:0,steadyUntil:-1,x:0,z:0,yaw:1.148,charge:0,look:-.22,side:1,dead:0,jolt:0,
      pushX:0,pushZ:0,puff:.65,heat:.43,twist:0,gape:.15,lash:0,spot:null});
    enter('bask');
    Object.assign(stand,{x:0,z:0});
    update(0);
  }
  function hit({damage,impulse,heavy,glancing,side=1,knockback=2.4,dx=0,dz=0}){
    if(!ctx.hostile()||!target.hp)return 'miss';
    target.hp=max(0,target.hp-damage);
    a.side=side;
    a.pushX=(c*dx-s*dz)*knockback;
    a.pushZ=(s*dx+c*dz)*knockback;
    if(!target.hp)shot.stop();
    a.state=target.state;
    if(target.hp && !impulse && !stagger(ctx,a,heavy,glancing)) return 'hit';
    a.runs=0;
    enter(target.hp?'flinch':'dead');
    return 'hit';
  }

  // It fires from its ledge or from the open ground a few strides round it.
  const survey=()=>Array.from({length:9},(_,i)=>{
    const r=i<8 ? 3.3 : 0,x=r*sin(i*TAU/8),z=r*cos(i*TAU/8);
    return {x,z,at:world(x,z)};
  }).filter(({at})=>{
    const p=ctx.constrain(at.x,at.z);
    return hypot(p.x-at.x,p.z-at.z)<.06 && ctx.clearPath(site.x,site.z,at.x,at.z);
  });
  // Pick one that leads away from the walker and leaves a line to fire along. Whoever stands between it and its
  // ledge leaves it none. Once it has been cornered for a while it dares to slip past.
  function escape() {
    const [apart,berth]=a.cornered ? [2.2,.8] : [3.4,1.5];
    let best=-Infinity;
    a.spot=null;
    perches??=survey();
    for(const [i,{x,z,at}] of perches.entries()) {
      const dx=at.x-here.x,dz=at.z-here.z,run=hypot(dx,dz),d=hypot(at.x-player.x,at.z-player.z);
      if(run<1.7 || run>5.2 || d<apart) continue;
      const k=clamp(((player.x-here.x)*dx+(player.z-here.z)*dz)/run**2,0,1);
      if(hypot(here.x+k*dx-player.x,here.z+k*dz-player.z)<min(berth,range-.05)) continue;
      const score=.8*sin(attempts*2.4+i*1.7)-abs(d-6.4)-.3*run;
      if(score>best && ctx.clearPath(here.x,here.z,at.x,at.z) && ctx.clearPath(at.x,at.z,player.x,player.z)) {
        best=score;
        a.spot={x,z};
      }
    }
    return a.spot;
  }
  // One run after each ember, then it has to fire again. Whoever is still at its heels by then has caught it
  // out of breath. It holds back for a moment before it fires at somebody who cannot see it.
  function next(dt) {
    if(range>=lose || !ctx.hostile() || !clear()) enter('home');
    else if(!a.runs && escape()) enter('signal');
    else if(range<(a.cornered ? 1.7 : 2.6)) {
      const again=a.cornered;
      enter('recover');
      Object.assign(a,{cornered:true,rest:again ? .4 : 1.2,runs:0});
    } else if(abs(bearing(player,here))<1 || (a.patience-=dt)<0) enter('windup');
  }
  function move(x,z) {
    const to=world(x,z),p=ctx.constrain(to.x,to.z,here.x,here.z),d=hypot(to.x-player.x,to.z-player.z);
    if(hypot(p.x-to.x,p.z-to.z)>.02 || d<1.2 && d<range) a.stuck=true;
    else Object.assign(a,{x,z});
  }
  function quiet(k,puff,heat,gape) {
    for(const part of ['charge','jolt','twist']) a[part]=initial[part]*(1-k);
    a.puff=lerp(initial.puff,puff,k);
    a.heat=lerp(initial.heat,heat,k);
    a.gape=lerp(initial.gape,gape,k);
  }
  function signal(){
    const way=wrapPi(atan2(a.spot.x-a.x,a.spot.z-a.z)-a.yaw),k=smooth(0,.12,a.age);
    quiet(k,.3,.16,.1);
    a.look=lerp(initial.look,clamp(way*.5,-.57,.57),k);
    a.lash=(way<0 ? 1.5 : -1.5)*sin(PI*min(1,a.age/flick));
  }
  function scoot(dt){
    const k=smooth(0,.2,a.age);
    quiet(k,.26,.12,.1);
    a.look=initial.look*(1-k);
    a.lash=.4*sin(a.age*15);
    return wander(a,a.spot,4.4,dt,move,9)<.2 || a.stuck || a.age>2;
  }
  // Flat on the ground with an empty throat, sweeping its tail. No ember comes out of that.
  function cower(dt){
    const to=atan2(player.x-here.x,player.z-here.z)-site.yaw,k=smooth(0,.25,a.age);
    a.yaw+=clamp(wrapPi(to-a.yaw),-6*dt,6*dt);
    quiet(k,.08,.04,.3);
    a.look=initial.look*(1-k);
    a.lash=.8*k*sin(a.age*8)*smooth(a.rest,a.rest-.15,a.age);
  }
  function goHome(dt){
    quiet(smooth(0,.4,a.age),.36,.19,.06);
    a.look*=1-smooth(0,.4,a.age);
    a.lash=0;
    return wander(a,{x:0,z:0},2.4,dt,move,4)<.1;
  }
  function bask(){
    const t=a.time,k=smooth(0,1.14,a.age);
    const inhale=.5+.5*sin(2.41*t+.31*sin(.82*t));
    const baskYaw=1.148+.119*sin(.68*t);
    faceYaw(baskYaw,k);
    a.x=lerp(initial.x,.068*sin(t*.71),k);
    a.z=lerp(initial.z,.047*sin(t*.92),k);
    a.look=lerp(initial.look,-.23+.191*sin(1.09*t)+.079*sin(.43*t),k);
    a.gape=lerp(initial.gape,.031+.31*inhale**4,k);
    a.puff=lerp(initial.puff,.36+.348*inhale,k);
    a.heat=lerp(initial.heat,.19+.24*inhale,k);
    a.charge=a.lash=a.twist=a.jolt=0;
  }
  function gather(){
    const t=a.age*1.19/warning,ramp=smooth(0,.935,t),coil=smooth(.03,.61,t);
    if(a.age<=lock) {
      const at=wild ? foresee(here,player,warning-a.age+range/pace,.8) : player;
      aim.set(at.x,player.y-.594,at.z);
    }
    const yaw=atan2(aim.x-here.x,aim.z-here.z)-site.yaw;
    faceYaw(yaw+.183,smooth(0,.88,t));
    a.x=lerp(initial.x,stand.x-.104*sin(yaw),coil);
    a.z=lerp(initial.z,stand.z-.104*cos(yaw),coil);
    a.look=lerp(initial.look,clamp(wrapPi(yaw-a.yaw)*1.46,-.57,.57),smooth(0,.21,t));
    a.charge=ramp;
    a.puff=lerp(initial.puff,1,ramp);
    a.heat=lerp(initial.heat,1,ramp)+.087*sin(29*t)*smooth(.71,.95,t);
    a.gape=lerp(initial.gape,1,smooth(.53,1.096,t));
    a.lash=sin(PI*coil);
    a.twist=.162*sin(PI*coil);
  }
  function recoil(){
    const t=a.age,k=smooth(0,.132,t);
    a.charge=initial.charge*(1-k);
    a.puff=lerp(initial.puff,.093,k);
    a.heat=lerp(initial.heat,.032,k);
    a.gape=initial.gape*(1-smooth(.067,.27,t));
    a.jolt=sin(PI*smooth(0,.274,t));
    a.lash=-.55*a.jolt;
  }
  function retreat(){
    const t=a.age;
    const hop=smooth(.136,.51,t),settle=smooth(.45,rest*.95,t);
    a.x=lerp(initial.x,stand.x-.274*sin(a.yaw)+.104*cos(a.yaw),hop);
    a.z=lerp(initial.z,stand.z-.274*cos(a.yaw)-.104*sin(a.yaw),hop);
    a.puff=lerp(initial.puff,.38,settle);
    a.heat=lerp(initial.heat,.204,settle);
    a.gape=initial.gape*(1-hop);
    a.charge=initial.charge*(1-hop);
    a.lash=initial.lash*(1-hop)+.42*sin(PI*hop);
    a.jolt=initial.jolt*(1-hop);
    a.twist=lerp(initial.twist,0,hop);
  }
  function flinch(){
    const t=a.age,down=target.hp?0:smooth(.056,.496,t);
    const kick=sin(PI*smooth(0,.362,t));
    a.jolt=kick;
    a.dead=down;
    a.x=clamp(initial.x+.042*a.pushX*max(down,kick),stand.x-.36,stand.x+.36);
    a.z=clamp(initial.z+.042*a.pushZ*max(down,kick),stand.z-.36,stand.z+.36);
    a.look=initial.look+.39*kick*a.side;
    a.gape=lerp(initial.gape,.21,smooth(0,.226,t));
    a.lash=.65*a.side*kick;
    a.twist=.83*a.side*kick;
    a.charge=initial.charge*(1-smooth(0,.292,t));
    a.puff=lerp(initial.puff,.187,smooth(0,.194,t))*(1-down);
    a.heat=initial.heat*(1-smooth(0,.274,t));
  }
  function pose(dt,resetFeet){
    const c=cos(a.yaw),s=sin(a.yaw);
    a.y=ledge.top(a.x,a.z);
    const floor=(x,z)=>ledge.top(a.x+c*x+s*z,a.z+c*z-s*x)-a.y;
    body.position.set(a.x,a.y,a.z);
    body.rotation.y=a.yaw;
    a.breath=(1-a.dead)*sin(2.41*a.time);
    a.stepWave=(1-a.dead)*sin(a.time*19)*(target.state==='bask'?.12:1);
    const pivot=spine.pose(a,floor);
    stride(a,dt,ledge.top,resetFeet);
    face.pose(a,pivot);
    body.localToWorld(mouth.copy(face.mouth));
    body.localToWorld(centre.copy(spine.links[3].position));
    target.x=centre.x;
    target.y=centre.y+.041;
    target.z=centre.z;
    ledge.light(a,face.flash);
    ledge.shadow.pose(a,spine.links,feet);
  }
  function update(dt){
    const hostile=ctx.hostile();
    if(wild) Object.assign(here,world(a.x,a.z));
    range=hypot(player.x-here.x,player.z-here.z);
    ledge.shadow.mesh.visible=range<19*(ctx.sight ?? 1);
    a.age+=dt;
    if(target.hp||a.age<.5)a.time+=dt;
    if(!target.hp && target.state!=='dead'){
      enter('dead');
      a.age=1;
    }
    if(!hostile || !target.hp)shot.stop();
    if(target.engaged && !hostile)enter('recover');
    if(shot.update(dt)==='hit')hits++;
    if(target.state==='bask'){
      bask();
      if(hostile && range<notice && clear()) {
        if(wild) next(dt);
        else enter('windup');
      }
    }
    if(target.state==='windup'){
      gather();
      if(a.age<lock && (range>lose||!clear()))enter('recover');
    } else if(target.state==='lunge'){
      recoil();
      if(!shot.active && a.age>.3) enter('recover');
    } else if(target.state==='recover'){
      if(a.cornered) cower(dt);
      else retreat();
      if(a.age>a.rest) {
        if(wild) next(dt);
        else enter('bask');
      }
    } else if(target.state==='signal'){
      signal();
      if(a.age>flick) {
        a.runs++;
        enter('scoot');
      }
    } else if(target.state==='scoot'){
      if(scoot(dt)) next(dt);
    } else if(target.state==='home'){
      const there=goHome(dt);
      if(hostile && range<notice && clear()) next(dt);
      else if(there) enter('bask');
    } else if(target.state==='flinch'||target.state==='dead'){
      flinch();
      if(target.hp && a.age>.41)enter('recover');
    }
    if(dt===0 || a.time-lastPose>.145 || (a.time!==lastPose && (range<(phone?9:14)*(ctx.sight ?? 1)||target.engaged))){
      pose(lastPose<0?dt:a.time-lastPose,lastPose<0);
      lastPose=a.time;
    }
    if(target.state==='windup' && a.age>=warning){
      attempts++;
      a.runs=0;
      a.patience=.8;
      shot.launch(mouth,aim);
      enter('lunge');
    }
  }
  function state(){
    return {state:target.state,age:a.age,hp:target.hp,engaged:target.engaged,
      x:target.x,y:target.y,z:target.z,
      locked:target.state==='windup'&&a.age>=lock,flight:shot.active,
      cornered:a.cornered,charge:a.charge,attempts,hits};
  }
  return {root,targets:[target],reset,update,state,ready};
}
