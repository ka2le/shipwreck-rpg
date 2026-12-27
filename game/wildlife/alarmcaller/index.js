import {Group,MathUtils} from 'three';
import {smooth} from '../../../prototypes/valley-01/util.js';
import {songbird} from './bird.js';
import {grove,perch} from './grove.js';
import {strength} from '../might.js';

const {sin,cos,hypot,min,max,PI}=Math;
const {damp}=MathUtils;

export function createEncounter(ctx,site) {
  const {player}=ctx, root=new Group(), wild=ctx.fullWorld, power=strength(ctx,site,{hp:35,damage:22});
  const inhale=wild ? .26 : .42, cry=wild ? .5 : .66, stroke=wild ? .22 : .28, quiet=wild ? 2.3 : 5.2;
  const tree=grove(site,ctx.quality==='phone',ctx.graft);
  const {parent,obstacles,rootlet}=tree;
  const bird=songbird(ctx.quality);
  parent.add(bird.model);
  root.add(parent);
  const target={id:site.id+'-bird',kind:'alarmcaller',bodyRadius:0,radius:.28,maxHp:power.hp,hit};
  const c=cos(site.yaw),s=sin(site.yaw);
  const motion={};
  let age, lift, lash, fromLift, fromLash, latched, connected, result, calls, hits;

  function enter(next) {
    target.state=next;
    target.engaged=next==='inhale'||next==='call'||next==='lunge';
    age=0;
    fromLift=lift;
    fromLash=lash;
  }

  function reset() {
    Object.assign(motion,{time:0,voice:0,air:.39,effort:0,flinch:0,fall:0,side:1});
    lift=lash=calls=hits=0;
    latched=connected=false;
    result=null;
    target.hp=target.maxHp;
    enter('perch');
    pose();
  }

  function hit({damage,side=1}) {
    if(!target.hp||!ctx.hostile()) return 'miss';
    if(target.engaged && !connected) result='cut';
    target.hp=max(0,target.hp-damage);
    motion.side=side;
    latched=true;
    enter(target.hp?'flinch':'dead');
    return 'hit';
  }

  function pose() {
    const {fall,flinch,side}=motion;
    const x=-.09*flinch+.21*side*fall, z=-.037*flinch-.53*Math.sqrt(fall);
    const drop=fall ? fall*(tree.ground(x,z)+.158-perch)+.13*sin(PI*fall) : 0;
    const y=perch+flinch*.082+drop;
    bird.model.position.set(x,y,z);
    bird.model.rotation.set(-1.53*fall,-.152+side*.189*flinch,.058*flinch+.23*fall);
    bird.pose(motion);
    rootlet.pose(lift,lash);
    const tx=x+.028+.043*motion.air;
    target.x=site.x+c*tx+s*z;
    target.z=site.z-s*tx+c*z;
    target.y=parent.position.y+y+.318*(1-fall);
  }

  // This is a fixed bank of loose roots on one side of the tree.
  // Crossing the bank laterally or stepping back spoils the strike.
  function strike(x,z) {
    if(connected) return;
    const p=rootlet.touches(x,player.y-parent.position.y,z);
    if(!p||!ctx.clearPath(site.x,site.z,player.x,player.z)) return;
    connected=true;
    result=ctx.hurt({source:target,kind:'lash',damage:power.damage,knockback:4.7,
      x:site.x+c*p.x+s*p.z,z:site.z-s*p.x+c*p.z});
    if(result==='hit') hits++;
  }

  function update(dt) {
    const dx=player.x-site.x,dz=player.z-site.z;
    const x=c*dx-s*dz,z=s*dx+c*dz;
    const distance=hypot(dx,dz);
    const hostile=ctx.hostile();
    const inLane=z>.14 && z<2.77 && x>-.79 && x<.98;
    age+=dt;
    if(!target.hp && target.state!=='dead') {
      // The world restores HP after reset on a retry.
      enter('dead');
      age=1;
      motion.air=0;
    }
    if(!hostile&&target.engaged) {
      result='quiet';
      enter('recover');
    }
    if(distance>3.32) latched=false;
    if(target.state==='perch'&&distance>10) return;
    if(target.state==='dead'&&motion.fall===1&&lift===0) return;
    motion.time+=dt;
    const t=motion.time;
    // A soft rehearsal advertises the pouch even with hostility off.
    const practice=hostile ? -1 : (t+.06)%7.3-.91;
    let effort=0, voice=0;
    if(target.state==='perch') {
      if(hostile && inLane && !latched && ctx.clearPath(site.x,site.z,player.x,player.z)){
        latched=true;
        connected=false;
        result=null;
        enter('inhale');
      }
      effort=smooth(0,.41,practice)*smooth(1.65,1.04,practice);
      voice=smooth(.37,.48,practice)*smooth(1.16,.94,practice);
    } else if(target.state==='inhale') {
      effort=smooth(0,inhale,age);
      if(age>=inhale) {
        enter('call');
        calls++;
        ctx.call?.(target);
        // Everything that hunts within earshot looks up.
        ctx.tracks?.betray?.(3.4);
      }
    } else if(target.state==='call') {
      effort=1;
      voice=smooth(0,.072,age)*smooth(cry+.085,cry-.132,age);
      lift=smooth(.018,cry-.235,age);
      if(age>=cry) enter('lunge');
    } else if(target.state==='lunge') {
      lash=smooth(0,stroke,age);
      effort=smooth(stroke,0,age);
    } else {
      const cut=target.state!=='recover';
      const k=smooth(cut?.39:.89,0,age);
      lash=fromLash*k;
      lift=fromLift*k;
      if(target.state==='dead') motion.fall=min(1,(age/.537)**2);
      else if(cut && age>.51) enter('recover');
      else if(!cut && age>quiet) { latched&&=!wild; enter('perch'); }
    }

    motion.effort=damp(motion.effort,effort,15,dt);
    motion.voice=damp(motion.voice,voice*(.941+.059*sin(t*49)),35,dt);
    motion.air=damp(motion.air,target.hp ? .39+.578*motion.effort+.031*sin(4*t)+.019*motion.voice : 0,10,dt);
    motion.flinch=target.state==='flinch' || target.state==='dead' ?
      smooth(0,.089,age)*smooth(.49,.12,age):0;
    pose();
    if(target.state==='lunge'){
      strike(x,z);
      if(age>=stroke){
        result??='miss';
        enter('recover');
      }
    }
  }

  reset();
  return {root,targets:[target],obstacles,reset,update,ready:Promise.all([tree.ready,bird.ready]),
    state:()=>({state:target.state,age,hp:target.hp,engaged:target.engaged,calls,hits,
      air:motion.air,lift,lash,result,ready:target.state==='perch'&&!latched})};
}
