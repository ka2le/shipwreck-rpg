import {BufferGeometry,Float32BufferAttribute,MathUtils,Points,PointsMaterial,Vector3} from 'three';
import {Rand,lerp,smooth,wrapPi,TAU} from '../../../prototypes/valley-01/util.js';
import {rig} from './rig.js';
import {foresee,stagger} from '../pursuit.js';
import {strength} from '../might.js';

const {sin,cos,hypot,atan2,abs,min,max,PI}=Math;
const {damp,clamp}=MathUtils;
const gap=1.77;
// Full world only. Metres from the animal, the leash from its nest.
const sight=10,giveUp=18,leash=23,reach=5.1,top=6.9;
const intent=['notice','turn','chase','windup','lunge'];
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
  // In Full world it hunts intruders. Studies keep the small defended nest.
  const roam=!!ctx.fullWorld,lock=roam?.32:.38,stroke=roam?.46:.296,warning=roam?.66:1.09;
  const power=strength(ctx,site,{hp:134,damage:31});
  const target={kind:'mantleback',id:site.id+'-grazer',radius:1.55,bodyRadius:1.49,maxHp:power.hp,hit,
    get lockIn(){return lock-a.age;}};
  const a={roam,strike:new Vector3(),gills:new Vector3()},previous=new Vector3();
  const clear=()=>ctx.clearPath(a.x,a.z,player.x,player.z);
  const bearing=()=>atan2(player.x-a.x,player.z-a.z);
  const forward=site.yaw+.669;

  function voice(length,from,to,level,delay=0) {
    const {forest}=ctx,d=distance(player,a);
    if(!forest?.ctx || forest.muted || d>=17) return;
    const pan=((a.x-player.x)*cos(player.yaw)-(a.z-player.z)*sin(player.yaw))/(d||1);
    forest.sound(true,pan,delay,length,from,to,level*(1-d/17));
  }
  function footfall(weight) {
    a.thud=weight;
    voice(.17,94,38,.17*weight);
  }
  function enter(state) {
    target.state=a.state=state;
    target.engaged=intent.includes(state);
    a.age=0;
    if(state==='windup') a.aim=bearing();
    if(state==='lunge') {
      a.spent=false;
      a.attempts++;
      a.course=a.aim;
      a.lead=a.surge;
      a.step=.33;
      a.beat++;
    }
    if(state==='notice') {
      voice(.62,128,58,.15);
      voice(.5,84,46,.13,.16);
    }
    if(state==='chase') Object.assign(a,{seenX:player.x,seenZ:player.z,lost:0});
    if(state==='chase'||state==='return') a.stuck=0;
    if(state==='flinch') a.speed*=.35;
    if(state==='feed'||state==='lunge'||state==='dead') a.speed=0;
  }
  function locked() {
    return a.state==='lunge'||(a.state==='windup'&&a.age>=lock);
  }
  function staggers(heavy,glancing) {
    if(!roam) return heavy || a.state!=='lunge';
    return !locked() && stagger(ctx,a,heavy,glancing,true);
  }
  function hit({damage,heavy,glancing,side=1,impulse,dx,dz,knockback}) {
    if(!target.hp||!ctx.hostile()) return 'miss';
    target.hp=max(0,target.hp-damage);
    a.side=side;
    a.impact=heavy?1:.66;
    // Keep the spore puff unambiguous. A clean heavy can break the brace
    // before the puff, but once committed the animal follows through.
    if(!roam) dust.burst(a.gills);
    if(!target.hp) enter('dead');
    else if(impulse) {
      enter('flinch');
      a.speed=abs(knockback)*.52;
      a.course=atan2(dx*knockback,dz*knockback);
    } else if(staggers(heavy,glancing)) enter('flinch');
    return 'hit';
  }
  function reset() {
    Object.assign(a,{x:site.x,z:site.z,yaw:forward,turn:0,alarm:0,time:1.76,
      side:1,impact:0,pair:1,aim:forward,spent:false,attempts:0,hits:0,
      speed:0,course:forward,spin:0,pace:0,stride:0,step:.46,beat:0,thud:0,lead:0,
      steadyUntil:0,surge:0,again:false,stuck:0,veer:1,lost:0,seenX:site.x,seenZ:site.z});
    target.hp=target.maxHp;
    enter('feed');
    dust.reset();
    animal.reset();
    update(0);
  }
  function pivot(goal,speed,dt) {
    a.yaw+=clamp(wrapPi(goal-a.yaw),-dt*speed,dt*speed);
  }
  // Slide along whatever the ground allows. A correction from the terrain
  // is spread over several steps, so the body can never jump.
  function advance(length,course) {
    if(!length) return 0;
    const next=ctx.constrain(a.x+sin(course)*length,a.z+cos(course)*length,a.x,a.z);
    const moved=distance(next,a),near=distance(next,player),nest=distance(next,site);
    if(!moved || (near<gap && near<distance(a,player)) ||
      (nest>leash+1 && nest>distance(a,site))) return 0;
    const k=min(1,1.6*length/moved);
    a.x+=k*(next.x-a.x);
    a.z+=k*(next.z-a.z);
    return k*moved;
  }
  // Turn before gathering speed. When blocked, veer to one side, then the other.
  function travel(x,z,speed,turn,dt) {
    const goal=atan2(x-a.x,z-a.z)+1.15*a.veer*smooth(.25,.6,a.stuck);
    pivot(goal,turn,dt);
    const wanted=speed*max(0,cos(wrapPi(goal-a.yaw)))**2;
    a.speed=damp(a.speed,wanted,wanted>a.speed?2.8:7,dt);
    a.course=a.yaw;
    const length=a.speed*dt;
    if(length && advance(length,a.yaw)<.4*length) {
      if(a.stuck<1.3 && a.stuck+dt>=1.3) a.veer=-a.veer;
      a.stuck+=dt;
      a.speed=min(a.speed,1.1);
    } else a.stuck=max(0,a.stuck-.8*dt);
  }
  function chase(dt,d) {
    const seen=clear();
    if(seen) Object.assign(a,{seenX:player.x,seenZ:player.z,lost:0});
    else a.lost+=dt;
    if(seen && d<reach && abs(wrapPi(bearing()-a.yaw))<.4) {
      a.again=false;
      return enter('windup');
    }
    if(d>giveUp || a.lost>2.5 || a.stuck>2.4 ||
      (d>=reach && distance(a,site)>leash)) return enter('return');
    const far=hypot(a.seenX-a.x,a.seenZ-a.z);
    travel(a.seenX,a.seenZ,far>2.6?top:0,2.7,dt);
  }
  // Come well inside the leash before giving chase again.
  function goHome(dt,d) {
    const nest=distance(a,site);
    if(ctx.hostile() && a.age>1.2 && nest<leash-5 && d<sight && clear()) return enter('notice');
    if(nest<.3) return enter('feed');
    if(a.stuck>2.4) {
      a.stuck=.6;
      a.veer=-a.veer;
    }
    travel(site.x,site.z,(nest>8 ? 2.4 : 1.5)*min(1,.2+nest/1.2),1.3,dt);
  }
  // The whole body follows the snout along the locked line and stops on contact.
  function drive(dt) {
    const covered=a.surge*smooth(0,.42,a.age);
    a.lead=a.spent?0:a.surge-covered;
    if(!a.spent) advance(covered-a.surge*smooth(0,.42,max(0,a.age-dt)),a.aim);
    if(a.age>=.36 && a.age-dt<.36) footfall(1.3);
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
      if(canDefend && d<(roam?sight:3.36) && clear()) return enter(roam?'notice':'turn');
      const drift=.292*sin(.649*(a.time-1.76));
      const x=site.x+drift*sin(forward),z=site.z+drift*cos(forward);
      const next=ctx.constrain(damp(a.x,x,3,dt),damp(a.z,z,3,dt),a.x,a.z);
      if(distance(next,site)<.38 && distance(next,player)>gap) {
        a.x=next.x;
        a.z=next.z;
      }
      pivot(forward+.13*sin(.68*a.time),.34,dt);
    } else if(state==='notice') {
      pivot(bearing(),1.1,dt);
      if(age>=.5) enter('chase');
    } else if(state==='chase') chase(dt,d);
    else if(state==='return') goHome(dt,d);
    else if(state==='turn') {
      if(d>3.74||!clear()) return enter('feed');
      pivot(bearing(),.75,dt);
      if(abs(wrapPi(bearing()-a.yaw))<.56) enter('windup');
    } else if(state==='windup') {
      if(roam && age<lock) {
        if(d>reach+2.6) return enter('chase');
        // Lead a steady strafe until the puff. The snout extends over
        // the first quarter second of the shove.
        a.aim=foresee(a,player,warning-age+.23,1).yaw;
        // Carry the run into the brace. Aim the shoulders at the player's
        // position so the neck can catch a step straight back.
        a.course=bearing();
        a.speed=clamp((d-2.65)*7,0,top);
        a.surge=min(d,4.7);
      } else if(age<lock) a.aim=bearing();
      if(age>=lock && age-dt<lock) dust.burst(a.gills);
      pivot(a.aim,roam?3:.63,dt);
      if(age>=warning) enter('lunge');
    } else if(state==='lunge') {
      if(roam) drive(dt);
      if(age>=.55) {
        // Badly hurt, it shoves twice.
        if(roam && !a.again && target.hp<target.maxHp*.5 && d<5) {
          a.again=true;
          enter('windup');
          a.age=.1;
        } else enter('recover');
      }
    } else if(state==='flinch' && age>.39) enter(roam?'chase':'recover');
    else if(state==='recover' && roam) {
      if(canDefend && age>.45) pivot(bearing(),1.3,dt);
      if(age>1) enter(canDefend?'chase':'return');
    } else if(state==='recover' && age>1.41) enter('feed');
  }
  // Momentum and footfalls. The rig swings one diagonal pair on every beat.
  function gait(dt,yaw) {
    a.nest=distance(player,site);
    if(!dt) return;
    const {state}=a,still=state==='lunge'||state==='dead';
    a.thud=damp(a.thud,0,8,dt);
    a.spin=damp(a.spin,(a.yaw-yaw)/dt,12,dt);
    if(a.speed && state!=='chase' && state!=='return') {
      advance(a.speed*dt,a.course);
      a.speed=damp(a.speed,0,6,dt);
      if(a.speed<.05) a.speed=0;
    }
    const effort=still?0:max(a.speed/top,.5*min(1,abs(a.spin)/1.7));
    a.pace=damp(a.pace,effort>.1?effort:0,10,dt);
    if(a.pace<.03) a.pace=0;
    if(!a.pace||still) return;
    a.step=lerp(.46,.31,a.pace);
    a.stride+=dt*PI/a.step;
    if(a.stride>=PI) {
      a.stride%=PI;
      a.beat++;
      footfall(a.pace);
    }
    a.pair=a.beat%2?1:-1;
  }
  function update(dt) {
    const d=distance(player,a),{yaw}=a;
    a.age+=dt;
    behaviour(dt,d);
    if(roam) gait(dt,yaw);
    const wary=target.engaged||(roam&&a.state==='recover');
    a.alarm=damp(a.alarm,wary||a.state==='flinch'?1:0,6,dt);
    a.impact=damp(a.impact,0,6.35,dt);
    const committed=a.state==='windup'||a.state==='lunge';
    const watch=wary?wrapPi((committed?a.aim:bearing())-a.yaw):
      .137*sin(1.37*a.time)*(1-a.alarm);
    a.turn=damp(a.turn,clamp(watch,-.517,.517),11,dt);
    target.x=a.x;
    target.z=a.z;
    target.y=animal.pose(a,dt,d);
    dust.update(dt);
    if(a.state!=='lunge') return;
    if(!a.age) previous.copy(a.strike);
    if(!a.spent && a.age>0 && a.age<=stroke && touches(previous,a.strike,player) && clear()) {
      a.spent=true;
      if(ctx.hurt({source:target,kind:'shove',x:a.x,z:a.z,damage:power.damage,knockback:7.8})==='hit') a.hits++;
    }
    previous.copy(a.strike);
  }
  function state() {
    return {state:a.state,age:a.age,x:a.x,y:target.y,z:a.z,yaw:a.yaw,hp:target.hp,
      engaged:target.engaged,attempts:a.attempts,hits:a.hits,
      locked:locked()};
  }
  return {root,ready,targets:[target],reset,update,state};
}
