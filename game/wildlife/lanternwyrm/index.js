import {Group,Vector3} from 'three';
import {clamp,smooth,wrapPi,lerp} from '../../../prototypes/valley-01/util.js';
import {Hide,surfaces} from './surface.js';
import {basalt} from './basalt.js';
import {backbone} from './back.js';
import {visage} from './head.js';
import {legs} from './limbs.js';
import {ember,pace} from './ember.js';
import {foresee,stagger} from '../pursuit.js';
import {strength} from '../might.js';

const {sin,cos,hypot,max,atan2,PI}=Math;

export function createEncounter(ctx,site) {
  const {player}=ctx,phone=ctx.quality==='phone',wild=ctx.fullWorld,power=strength(ctx,site,{hp:62,damage:27});
  const lock=wild ? .53 : .625, warning=wild ? .84 : 1.19, rest=wild ? .92 : 1.55, notice=wild ? 11 : 3.65;
  const root=new Group(),nest=new Group();
  const {skin,honey,ready}=surfaces(phone);
  const reduced=ctx.quality!=='high';
  const ledge=basalt(site,skin,reduced,ctx.fullWorld);
  const g=new Hide(reduced);
  const spine=backbone(g),face=visage(g,honey),stride=legs(g,spine.links);
  const body=g.mesh(skin);
  body.castShadow=!phone;
  const feet=g.bones.filter(b=>b.name==='Digits');
  const target={id:site.id+'-wyrm',kind:'lanternwyrm',radius:.48,bodyRadius:.48,maxHp:power.hp,hit};
  const shot=ember(ctx,target,power.damage);
  nest.position.set(site.x,ledge.base,site.z);
  nest.rotation.y=site.yaw;
  nest.add(ledge.mesh,body,ledge.shadow.mesh);
  root.add(nest,shot.bolt);

  const mouth=new Vector3(),centre=new Vector3(),aim=new Vector3();
  const a={},initial={};
  let attempts,hits,lastPose;
  function enter(state){
    target.state=state;
    target.engaged=state==='windup'||state==='lunge';
    a.age=0;
    a.turn=0;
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
      pushX:0,pushZ:0,puff:.65,heat:.43,twist:0,gape:.15,lash:0});
    enter('bask');
    update(0);
  }
  function hit({damage,heavy,glancing,side=1,knockback=2.4,dx=0,dz=0}){
    if(!ctx.hostile()||!target.hp)return 'miss';
    target.hp=max(0,target.hp-damage);
    const c=cos(site.yaw),s=sin(site.yaw);
    a.side=side;
    a.pushX=(c*dx-s*dz)*knockback;
    a.pushZ=(s*dx+c*dz)*knockback;
    if(!target.hp)shot.stop();
    a.state=target.state;
    if(target.hp && !stagger(ctx,a,heavy,glancing)) return 'hit';
    enter(target.hp?'flinch':'dead');
    return 'hit';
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
      const d=hypot(player.x-site.x,player.z-site.z), at=wild ? foresee(site,player,warning-a.age+d/pace,.8) : player;
      aim.set(at.x,player.y-.594,at.z);
    }
    const yaw=atan2(aim.x-site.x,aim.z-site.z)-site.yaw;
    faceYaw(yaw+.183,smooth(0,.88,t));
    a.x=lerp(initial.x,-.104*sin(yaw),coil);
    a.z=lerp(initial.z,-.104*cos(yaw),coil);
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
    a.x=lerp(initial.x,-.274*sin(a.yaw)+.104*cos(a.yaw),hop);
    a.z=lerp(initial.z,-.274*cos(a.yaw)-.104*sin(a.yaw),hop);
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
    a.x=clamp(initial.x+.042*a.pushX*max(down,kick),-.36,.36);
    a.z=clamp(initial.z+.042*a.pushZ*max(down,kick),-.36,.36);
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
    const range=hypot(player.x-site.x,player.z-site.z);
    ledge.shadow.mesh.visible=range<19*(ctx.sight ?? 1);
    const clear=()=>ctx.clearPath(site.x,site.z,player.x,player.z);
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
      if(hostile && range<notice && clear())enter('windup');
    }
    if(target.state==='windup'){
      gather();
      if(a.age<lock && (range>(wild ? 13 : 4.11)||!clear()))enter('recover');
    } else if(target.state==='lunge'){
      recoil();
      if(!shot.active && a.age>.3) enter('recover');
    } else if(target.state==='recover'){
      retreat();
      if(a.age>rest)enter('bask');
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
      shot.launch(mouth,aim);
      enter('lunge');
    }
  }
  function state(){
    return {state:target.state,age:a.age,hp:target.hp,engaged:target.engaged,
      x:target.x,y:target.y,z:target.z,
      locked:target.state==='windup'&&a.age>=lock,flight:shot.active,
      charge:a.charge,attempts,hits};
  }
  return {root,targets:[target],reset,update,state,ready};
}
