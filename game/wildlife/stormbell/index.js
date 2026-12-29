import * as T from 'three';
import {smooth,lerp} from '../../../prototypes/valley-01/util.js';
import {optics,canopy,corona} from './tissue.js';
import {fringe} from './fringe.js';
import {icePool} from './ice.js';
import {discharge} from './discharge.js';
import {createBand,foothold} from '../band.js';
import {foresee,stagger} from '../pursuit.js';
import {strength} from '../might.js';

const {sin,cos,hypot,exp,min}=Math;
// A shoal keeps its distance and floats after whoever leaves. One stings while another draws breath.
const shoal={at:1,beat:[1.6,1.6,2.32],ring:6.2,reach:7.4,pace:3.8,sight:7.3,notice:.62,leash:17,room:1.9,close:2.1,rest:.85};
const recharge=1.52;

export function createEncounter(ctx,site) {
  if(!ctx.fullWorld) return createBell(ctx,site,{x:site.x,z:site.z,slot:0});
  const shared={}, n=site.many ?? 2;
  const band=Array.from({length:n},(_,i)=>{
    const a=site.yaw+i*Math.PI*2/n+.4, r=n>1 ? 1.45+.22*(n-2) : 0;
    return foothold(ctx,site,{x:site.x+sin(a)*r,z:site.z+cos(a)*r});
  });
  return createBand(ctx,{...site,band},shoal,(home,pack)=>createBell(ctx,site,home,pack,shared));
}

function createBell(ctx,site,home,band,shared={}) {
  const {player}=ctx, power=strength(ctx,site,{hp:74,damage:25});
  const lock=band ? .61 : .68, release=band ? 1.08 : 1.24;
  const root=new T.Group(),animal=new T.Group();
  const {uniforms,dispose}=optics(ctx);
  const bell=canopy(uniforms,ctx.quality),arms=fringe(ctx.quality,uniforms);
  root.name='Stormbell';
  root.add(animal);
  animal.rotation.y=site.yaw;
  const core=corona(uniforms);
  animal.add(bell,core,arms.mesh);
  // The first one's light and mirror image lie on the ice. The others only float above it.
  const pool=shared.pool ? {surface:shared.pool.surface,slopeX:0,slopeZ:0,
    reflect(distance) { uniforms.uFade.value=T.MathUtils.clamp((42-distance)/11,0,1); }} : icePool(ctx,site,root,uniforms,bell,arms.mesh);
  shared.pool??=pool;
  const target={id:site.id+'-mantle'+(home.slot ? '-'+(home.slot+1) : ''),kind:'stormbell',maxHp:power.hp,radius:.66,bodyRadius:.63,hit,
    get lockIn(){return lock-age;}};
  const bolt=discharge(root,ctx,target,power.damage);
  const body={slot:home.slot,steadyUntil:-1};
  const tips=arms.tips.map(()=>new T.Vector3());
  const aim=new T.Vector3(),fan=new T.Vector3(),push=new T.Vector3();
  const c=cos(site.yaw),s=sin(site.yaw);
  let time,age,charge,phase,facing,locked,attacks,hits,result,lastPose;
  let flinch,side,kick,drift,fall,floor;

  function enter(next) {
    target.state=body.state=next;
    age=0;
    target.engaged=next==='windup'||next==='lunge';
    if(!target.engaged) {
      locked=false;
      bolt.cancel();
    }
  }

  function hit({damage,impulse,heavy,glancing,side:direction=1,dx=0,dz=0}) {
    if(target.hp<=0 || !ctx.hostile()) return 'miss';
    body.provoked=true;
    target.hp=Math.max(0,target.hp-damage);
    flinch=heavy?1:.74;
    side=direction;
    push.set(dx,0,dz).multiplyScalar(heavy?1.12:.72);
    if(!impulse && band && target.hp && (heavy ? target.state==='lunge' : !stagger(ctx,body,heavy,glancing))) return 'hit';
    if(target.engaged) result='cut';
    enter(target.hp?'flinch':'dead');
    return 'hit';
  }

  function pose(distance) {
    const dead=target.state==='dead';
    const pulse=sin(phase);
    const settle=smooth(0,.71,fall);
    // The discharged bell sinks toward the ice while its arms refill.
    const low=band && target.state==='recover' ? smooth(0,.35,age)*(1-smooth(1,recharge,age)) : 0;
    const lift=lerp(1.73+.081*pulse+.066*sin(time*1.12)-.21*charge-.12*flinch+.13*kick-.73*low,.091,settle);
    target.y=floor+lift;
    animal.position.set(target.x,target.y,target.z);
    const tilt=.18*charge-.12*kick;
    const {slopeX,slopeZ}=band ? {slopeX:0,slopeZ:0} : pool;
    bell.rotation.set(lerp(.044*sin(time)+tilt*cos(facing),-slopeZ,settle),
      .19*sin(time*.45)*(1-settle),lerp(-.106-.076*sin(time*.72)-tilt*sin(facing)+side*flinch*.31,slopeX,settle));
    const width=1-.075*pulse+.13*charge-.15*kick+.065*flinch+.11*settle;
    bell.scale.set(width,(1+.14*pulse-.21*charge+.33*kick-.14*flinch)*(1-.81*settle),width);
    core.scale.set(1+.036*pulse,1-.74*settle,1+.036*pulse);
    uniforms.uCore.value.copy(animal.position);
    uniforms.uCore.value.y+=.109*(1-settle);
    uniforms.uLife.value=smooth(.82,0,fall);
    uniforms.uCharge.value=charge;
    uniforms.uPulse.value=pulse;
    arms.pose({time,pulse,charge,aim:facing,fall:settle,lift,flinch,slopeX,slopeZ});
    for(let i=0;i<tips.length;i++) {
      const {x,y,z}=arms.tips[i];
      tips[i].set(target.x+c*x+s*z,target.y+y,target.z-s*x+c*z);
    }
    pool.reflect(distance);
    if(dead) bolt.cancel();
    else bolt.strike(time,charge,tips);
  }

  // Off the ice it floats over the bare ground.
  function below(dt) {
    const {x,z}=target, off=hypot(x-site.x,z-site.z), own=pool.surface(x,z);
    const y=band && off>2.2 ? lerp(own,Math.max(ctx.height(x,z)+.05,off<5 ? own : -Infinity),smooth(2.2,3.7,off)) : own;
    floor=dt && band ? floor+(y-floor)*(1-exp(-dt*7)) : y;
  }

  // Where the shoal wants it, and when it may sting.
  function hunt(dt) {
    const {state}=target, d=hypot(player.x-target.x,player.z-target.z);
    body.time=time;
    if(state==='windup') {
      if(!band.alert) enter('recover');
      else if(!locked) {
        const to=Math.atan2(player.x-target.x,player.z-target.z), step=min(2.9,(d-6.2)*2)*dt;
        if(step>0) band.move(body,body.x+sin(to)*step,body.z+cos(to)*step);
      }
    } else if(state==='lunge') {
      result=bolt.fly(dt);
      if(result) {
        if(result==='hit') hits++;
        enter('recover');
      }
    } else if(state==='flinch' && age<.6 || state==='recover' && age<recharge) {
      // Drift in place long enough to reach it with the plain sword.
    } else if(band.alert) {
      if(state==='recover') band.rest(body);
      if(state!=='hunt') enter('hunt');
      if(body.pause>0) {
        // Change flanks between volleys. The sidelong dart has a fixed
        // duration and cannot keep opening the gap to a pursuing player.
        const to=Math.atan2(player.x-body.x,player.z-body.z);
        const side=body.orbit*3.35*dt,away=Math.max(0,4.7-d)*dt;
        band.move(body,body.x+cos(to)*side-sin(to)*away,body.z-sin(to)*side-cos(to)*away);
      } else if(band.hunt(body,dt,yaw=>{body.yaw=yaw; return 0;})) {
        result=null;
        enter('windup');
      }
    } else {
      if(state!=='drift') enter('drift');
      const dx=home.x-body.x,dz=home.z-body.z,way=hypot(dx,dz),step=min(way,1.9*dt);
      if(way>.01) band.move(body,body.x+dx/way*step,body.z+dz/way*step);
    }
  }

  function update(dt) {
    const distance=hypot(player.x-site.x,player.z-site.z);
    if(target.state==='dead' && fall>=1) {
      pool.reflect(distance);
      return;
    }
    if(!target.hp && target.state!=='dead') {
      enter('dead');
      fall=1;
    }
    age+=dt;
    time+=dt;
    if(!band && distance>13 && time-lastPose<.1 && target.state==='drift') return;
    lastPose=time;
    const enabled=ctx.hostile();
    const within=distance<4.35 && Math.abs(player.y-pool.surface(site.x,site.z)-1.56)<1.95;
    const clear=()=>ctx.clearPath(target.x,target.z,player.x,player.z);
    if(!enabled && target.engaged) enter('recover');
    if(band && target.state!=='dead') hunt(dt);
    else if(target.state==='drift' && enabled && within && dt && clear()) {
      result=null;
      enter('windup');
    } else if(target.state==='windup') {
      if(!locked && (!within || !clear())) enter('recover');
    } else if(target.state==='lunge') {
      result=bolt.fly(dt);
      if(result) {
        if(result==='hit') hits++;
        enter('recover');
      }
    } else if(target.state==='recover' && age>=1.88) enter('drift');
    else if(target.state==='flinch' && age>=.72) enter('recover');
    else if(target.state==='dead') fall=Math.min(1,fall+dt);

    const warning=target.state==='windup';
    const dead=target.state==='dead';
    charge=warning?smooth(0,release-.07,age):Math.max(0,charge-dt*3.1);
    flinch=Math.max(0,flinch-dt*2.9);
    kick=Math.max(0,kick-dt*2.87);
    if(!dead) {
      phase+=dt*(2.94+1.91*charge+(target.state==='hunt' ? 2.1 : 0));
      drift+=dt*(1-.82*charge);
      const x=.35*sin(drift*.82)+.11*sin(drift*1.67);
      const z=.24*cos(drift*.77)-.18;
      const follow=dt?1-Math.exp(-dt*3.9):0;
      target.x+=follow*((band ? body : site).x+c*x+s*z-target.x)+dt*push.x;
      target.z+=follow*((band ? body : site).z-s*x+c*z-target.z)+dt*push.z;
      push.multiplyScalar(Math.exp(-4.3*dt));
    }
    if(warning && !locked) {
      // The volley fans out from where somebody is to where they are running. Turning back is what saves them.
      const at=band ? foresee(target,player,release-age+hypot(player.x-target.x,player.z-target.z)/16.5,1) : player;
      fan.set((at.x-player.x)/2,0,(at.z-player.z)/2);
      aim.set(player.x+fan.x,player.y-.54,player.z+fan.z);
      facing=Math.atan2(aim.x-target.x,aim.z-target.z)-site.yaw;
      locked=age>=lock;
    }
    below(dt);
    pose(distance);
    if(warning && target.state==='windup' && age>=release) {
      attacks++;
      bolt.launch(tips,aim,fan);
      kick=1;
      enter('lunge');
    }
  }

  function reset() {
    age=time=phase=charge=attacks=hits=flinch=kick=drift=fall=facing=0;
    side=1;
    lastPose=-Infinity;
    push.set(0,0,0);
    result=null;
    Object.assign(target,{x:home.x+.06*s,z:home.z+.06*c,hp:target.maxHp});
    Object.assign(body,{x:home.x,z:home.z,yaw:0,time:0,steadyUntil:-1,pause:0,held:0});
    drift=time=home.slot*2.4;
    phase=home.slot*1.9;
    enter('drift');
    update(0);
  }

  function state() {
    const {x,y,z,hp,state,engaged}=target;
    return {x,y,z,hp,state,engaged,age,charge,locked,attacks,hits,result};
  }
  reset();
  return {root,target,body,targets:[target],update,reset,state,dispose};
}
