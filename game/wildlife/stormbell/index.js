import * as T from 'three';
import {smooth,lerp} from '../../../prototypes/valley-01/util.js';
import {optics,canopy,corona} from './tissue.js';
import {fringe} from './fringe.js';
import {icePool} from './ice.js';
import {discharge} from './discharge.js';

const lock=.68, release=1.24;
const {sin,cos,hypot}=Math;

export function createEncounter(ctx,site) {
  const {player}=ctx;
  const root=new T.Group(),animal=new T.Group();
  const {uniforms,dispose}=optics(ctx);
  const bell=canopy(uniforms,ctx.quality),arms=fringe(ctx.quality,uniforms);
  root.name='Stormbell';
  root.add(animal);
  animal.rotation.y=site.yaw;
  const core=corona(uniforms);
  animal.add(bell,core,arms.mesh);
  const pool=icePool(ctx,site,root,uniforms,bell,arms.mesh);
  const target={id:site.id+'-mantle',kind:'stormbell',maxHp:74,radius:.66,bodyRadius:.63,hit};
  const bolt=discharge(root,ctx,target);
  const tips=arms.tips.map(()=>new T.Vector3());
  const aim=new T.Vector3(),push=new T.Vector3();
  const c=cos(site.yaw),s=sin(site.yaw);
  let time,age,charge,phase,facing,locked,attacks,hits,result,lastPose;
  let flinch,side,kick,drift,fall;

  function enter(next) {
    target.state=next;
    age=0;
    target.engaged=next==='windup'||next==='lunge';
    if(!target.engaged) {
      locked=false;
      bolt.cancel();
    }
  }

  function hit({damage,heavy,side:direction=1,dx=0,dz=0}) {
    if(target.hp<=0 || !ctx.hostile()) return 'miss';
    target.hp=Math.max(0,target.hp-damage);
    flinch=heavy?1:.74;
    side=direction;
    push.set(dx,0,dz).multiplyScalar(heavy?1.12:.72);
    if(ctx.fullWorld && target.hp && !heavy && locked) return 'hit';
    if(target.engaged) result='cut';
    enter(target.hp?'flinch':'dead');
    return 'hit';
  }

  function pose(distance) {
    const dead=target.state==='dead';
    const pulse=sin(phase);
    const settle=smooth(0,.71,fall);
    const lift=lerp(1.73+.081*pulse+.066*sin(time*1.12)-.21*charge-.12*flinch+.13*kick,.091,settle);
    target.y=pool.surface(target.x,target.z)+lift;
    animal.position.set(target.x,target.y,target.z);
    const tilt=.18*charge-.12*kick;
    const {slopeX,slopeZ}=pool;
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
    if(distance>13 && time-lastPose<.1 && target.state==='drift') return;
    lastPose=time;
    const enabled=ctx.hostile();
    const within=distance<(ctx.fullWorld?8.6:4.35) && Math.abs(player.y-pool.surface(site.x,site.z)-1.56)<1.95;
    const clear=()=>ctx.clearPath(target.x,target.z,player.x,player.z);
    if(!enabled && target.engaged) enter('recover');
    if(target.state==='drift' && enabled && within && dt && clear()) {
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
      phase+=dt*(2.94+1.91*charge);
      drift+=dt*(1-.82*charge);
      const x=.35*sin(drift*.82)+.11*sin(drift*1.67);
      const z=.24*cos(drift*.77)-.18;
      const follow=dt?1-Math.exp(-dt*3.9):0;
      target.x+=follow*(site.x+c*x+s*z-target.x)+dt*push.x;
      target.z+=follow*(site.z-s*x+c*z-target.z)+dt*push.z;
      push.multiplyScalar(Math.exp(-4.3*dt));
    }
    if(warning && !locked) {
      aim.set(player.x,player.y-.54,player.z);
      facing=Math.atan2(aim.x-target.x,aim.z-target.z)-site.yaw;
      locked=age>=lock;
    }
    pose(distance);
    if(warning && age>=release) {
      attacks++;
      bolt.launch(tips,aim);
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
    Object.assign(target,{x:site.x+.06*s,z:site.z+.06*c,hp:target.maxHp});
    enter('drift');
    update(0);
  }

  function state() {
    const {x,y,z,hp,state,engaged}=target;
    return {x,y,z,hp,state,engaged,age,charge,locked,attacks,hits,result};
  }
  reset();
  return {root,targets:[target],update,reset,state,dispose};
}
