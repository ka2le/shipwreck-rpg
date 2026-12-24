import {BufferGeometry,Float32BufferAttribute,MathUtils,Points,PointsMaterial,Vector3} from 'three';
import {Rand,lerp,smooth,wrapPi,TAU} from '../../../prototypes/valley-01/util.js';
import {rig} from './rig.js';

const {sin,cos,hypot,atan2,abs,min,max}=Math;
const {damp,clamp}=MathUtils;
const warning=1.09,lock=.38;
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);

function spores(seed,light) {
  const random=Rand(seed),count=light?68:144,g=new BufferGeometry();
  const positions=new Float32BufferAttribute(new Float32Array(count*3),3);
  const grains=Array.from({length:count},()=>{
    const a=TAU*random(),speed=random.range(.19,1.34);
    return {x:sin(a)*speed,y:random.range(.42,1.76),z:cos(a)*speed};
  });
  g.setAttribute('position',positions);
  const cloud=new Points(g,new PointsMaterial({
    color:0xffd26e,transparent:true,size:.015,depthWrite:false
  }));
  cloud.frustumCulled=false;
  let age;
  function burst(origin) {
    cloud.position.copy(origin);
    age=0;
  }
  function update(dt) {
    age+=dt;
    cloud.visible=age<1.38;
    if(!cloud.visible) return;
    const spread=.19+.59*(1-Math.exp(-4*age));
    grains.forEach((v,i)=>positions.setXYZ(i,v.x*spread+.47*age,
      v.y*spread-.22-.37*age*age,v.z*spread));
    positions.needsUpdate=true;
    cloud.material.opacity=.81*(1-smooth(.39,1.38,age));
  }
  return {cloud,burst,update,reset:()=>{age=2;cloud.visible=false;}};
}

// Swept snout against the player's upright capsule. Only the outgoing
// stroke can hurt, once. Never redirect it after the caps have shaken.
function touches(a,b,p) {
  const x=b.x-a.x,z=b.z-a.z;
  const t=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1),0,1);
  const y=lerp(a.y,b.y,t);
  return y>p.y-1.72 && y<p.y+.28 && hypot(a.x+x*t-p.x,a.z+z*t-p.z)<.608;
}

export function createEncounter(ctx,site) {
  const {player}=ctx,animal=rig(ctx,site),dust=spores(site.seed,ctx.quality==='phone');
  const {root,ready}=animal;
  root.add(dust.cloud);
  const target={kind:'mantleback',id:site.id+'-grazer',radius:1.55,bodyRadius:1.49,maxHp:134,hit};
  const a={strike:new Vector3(),gills:new Vector3()},previous=new Vector3();
  const clear=()=>ctx.clearPath(a.x,a.z,player.x,player.z);
  const bearing=()=>atan2(player.x-a.x,player.z-a.z);
  const forward=site.yaw+.669;

  function enter(state) {
    target.state=a.state=state;
    target.engaged=['turn','windup','lunge'].includes(state);
    a.age=0;
    if(state==='windup') a.aim=bearing();
    if(state==='lunge') {
      a.spent=false;
      a.attempts++;
    }
  }
  function hit({damage,heavy,side=1}) {
    if(!target.hp||!ctx.hostile()) return 'miss';
    target.hp=max(0,target.hp-damage);
    a.side=side;
    a.impact=heavy?1:.66;
    dust.burst(a.gills);
    if(!target.hp) enter('dead');
    else if(heavy || a.state!=='lunge') enter('flinch');
    return 'hit';
  }
  function reset() {
    Object.assign(a,{x:site.x,z:site.z,yaw:forward,turn:0,alarm:0,time:1.76,
      side:1,impact:0,pair:1,aim:forward,spent:false,attempts:0,hits:0});
    target.hp=target.maxHp;
    enter('feed');
    dust.reset();
    animal.reset();
    update(0);
  }
  function pivot(goal,speed,dt) {
    a.yaw+=clamp(wrapPi(goal-a.yaw),-dt*speed,dt*speed);
  }
  function behaviour(dt,d) {
    const {state,age}=a;
    const canDefend=ctx.hostile();
    if(!target.hp) {
      if(state!=='dead') {
        enter('dead');
        a.age=1;
      }
      return;
    }
    a.time+=dt;
    a.pair=sin(a.time*5.83)>0?1:-1;
    if(target.engaged && !canDefend) return enter('recover');
    if(state==='feed') {
      if(canDefend && d<3.36 && clear()) return enter('turn');
      const drift=.292*sin(.649*(a.time-1.76));
      const x=site.x+drift*sin(forward),z=site.z+drift*cos(forward);
      const next=ctx.constrain(damp(a.x,x,3,dt),damp(a.z,z,3,dt),a.x,a.z);
      if(distance(next,site)<.38 && distance(next,player)>1.77) {
        a.x=next.x;
        a.z=next.z;
      }
      pivot(forward+.13*sin(.68*a.time),.34,dt);
    } else if(state==='turn') {
      if(d>3.74||!clear()) return enter('feed');
      pivot(bearing(),.75,dt);
      if(abs(wrapPi(bearing()-a.yaw))<.56) enter('windup');
    } else if(state==='windup') {
      if(age<lock) a.aim=bearing();
      if(age>=lock && age-dt<lock) dust.burst(a.gills);
      pivot(a.aim,.63,dt);
      if(age>=warning) enter('lunge');
    } else if(state==='lunge' && age>=.55) enter('recover');
    else if(state==='flinch' && age>.39) enter('recover');
    else if(state==='recover' && age>1.41) enter('feed');
  }
  function update(dt) {
    const d=distance(player,a);
    a.age+=dt;
    behaviour(dt,d);
    a.alarm=damp(a.alarm,target.engaged||a.state==='flinch'?1:0,6,dt);
    a.impact=damp(a.impact,0,6.35,dt);
    const watch=target.engaged?wrapPi((a.state==='turn'?bearing():a.aim)-a.yaw):
      .137*sin(1.37*a.time)*(1-a.alarm);
    a.turn=damp(a.turn,clamp(watch,-.517,.517),11,dt);
    target.x=a.x;
    target.z=a.z;
    target.y=animal.pose(a,dt,d);
    dust.update(dt);
    if(a.state!=='lunge') return;
    if(!a.age) previous.copy(a.strike);
    if(!a.spent && a.age>0 && a.age<=.296 && touches(previous,a.strike,player) && clear()) {
      a.spent=true;
      if(ctx.hurt({source:target,kind:'shove',x:a.x,z:a.z,damage:31,knockback:7.8})==='hit') a.hits++;
    }
    previous.copy(a.strike);
  }
  function state() {
    return {state:a.state,age:a.age,x:a.x,y:target.y,z:a.z,yaw:a.yaw,hp:target.hp,
      engaged:target.engaged,attempts:a.attempts,hits:a.hits,
      locked:a.state==='lunge'||(a.state==='windup'&&a.age>=lock)};
  }
  return {root,ready,targets:[target],reset,update,state};
}
