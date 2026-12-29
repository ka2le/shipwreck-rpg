import {Group,MathUtils,Vector3} from 'three';
import {clamp,lerp,smooth,wrapPi} from '../../../prototypes/valley-01/util.js';
import {stag} from './rig.js';
import {garden} from './garden.js';
import {spring} from './spring.js';
import {canPursue,foresee,guard,stagger,wander} from '../pursuit.js';
import {strength} from '../might.js';
import {feedingGround} from '../forage.js';

const {sin,cos,hypot,min,max,atan2,abs,PI}=Math;
const {damp}=MathUtils;
const homeYaw=1.135;
const swing=.48;
const distance=(p,q)=>hypot(q.x-p.x,q.z-p.z);
const heading=(p,q)=>atan2(q.x-p.x,q.z-p.z);

// In the frame of the skull, from the burr to each active edge of the
// mineral forks. Sample the swept tine against the player's vertical capsule.
function edge(head) {
  const edges=[], q=new Vector3();
  for(const s of [-1,1]) {
    const sample=(a,b,r)=>{
      const start=new Vector3(a[0]*s,a[1],a[2]),end=new Vector3(b[0]*s,b[1],b[2]);
      const n=Math.ceil(start.distanceTo(end)/.117);
      for(let i=0;i<=n;i++) edges.push({p:start.clone().lerp(end,i/n),r,prev:new Vector3()});
    };
    sample([.08,.09,.13],[.49,.59,-.24],.064);
    sample([.49,.59,-.24],[.71,.96,-.3],.09);
    sample([.71,.96,-.30],[.86,1.35,-.39],.076);
    sample([.71,.96,-.3],[.82,1.32,.02],.062);
    sample([.71,.96,-.3],[.91,.97,.46],.059);
    sample([.71,.96,-.30],[1.02,1.21,-.67],.044);
    sample([.1,.16,.11],[.24,.22,.49],.05);
    sample([.24,.22,.49],[.53,.45,.73],.049);
    sample([.53,.45,.73],[.73,.57,.79],.033);
    sample([.53,.45,.73],[.59,.63,.75],.03);
    sample([.32,.25,.59],[.38,.39,.89],.031);
  }
  return function touches(player) {
    let hit=false;
    for(const {p,r,prev} of edges) {
      q.copy(p).applyMatrix4(head.matrixWorld);
      if(player&&!hit) {
        const dx=q.x-prev.x,dz=q.z-prev.z;
        const t=clamp(((player.x-prev.x)*dx+(player.z-prev.z)*dz)/(dx*dx+dz*dz||1),0,1);
        const y=lerp(prev.y,q.y,t);
        hit=y>player.y-1.49 && y<player.y+.136 &&
          hypot(player.x-prev.x-t*dx,player.z-prev.z-t*dz)<.27+r;
      }
      prev.copy(q);
    }
    return hit;
  };
}

export function createEncounter(ctx,site) {
  const root=new Group(),{player,fullWorld:wild}=ctx, power=strength(ctx,site,{hp:74,damage:31});
  // The straight thrust chases a retreat. When crowded the stag plants
  // its feet and folds the rack to one side for a broad, short sweep.
  const warning=wild?.91:1.12, lock=wild?.49:.53, rest=wild?1.25:1.68;
  const home=site.point(-.52,-.23), facing=site.yaw+homeYaw;
  const snow=feedingGround(ctx,site,home);
  const patch=spring(ctx,site,root);
  const rig=stag(ctx,patch.height);
  const algae=garden(root,rig.head,patch.height,ctx.quality==='phone');
  root.add(rig.body);
  const touches=edge(rig.head);
  const target={id:site.id+'-stag',kind:'rimeantler',radius:.69,bodyRadius:.55,maxHp:power.hp,hit,
    get lockIn(){return lock-a.age;}};
  const a={},start={};
  let spent, attempts,hits,aim,travel,again,patchOf,sweeping;
  target.guard=guard(a,lock);
  function enter(state) {
    a.state=target.state=state;
    target.engaged=state==='approach'||state==='windup'||state==='lunge';
    a.age=0;
    start.x=a.x;
    start.z=a.z;
  }
  function hit({damage,impulse,heavy,glancing,side=1,knockback=2.4,dx=0,dz=0}) {
    if(!target.hp||!ctx.hostile()) return 'miss';
    target.hp=max(0,target.hp-damage);
    a.side=side;
    a.vx=dx*knockback;
    a.vz=dz*knockback;
    if(!target.hp) enter('dead');
    else if(impulse || stagger(ctx,a,heavy,glancing,true)) enter('flinch');
    else a.impact=1;
    return 'hit';
  }
  function reset() {
    a.steadyUntil=0;
    again=sweeping=false;
    patchOf=0;
    Object.assign(a,{x:home.x,z:home.z,yaw:facing,time:0,feed:0,neck:.94,pitch:.55,
      look:-.096,roll:0,brace:0,drive:0,spin:0,chew:0,impact:0,down:0,side:1,vx:0,vz:0});
    spent=false;
    attempts=hits=0;
    target.hp=target.maxHp;
    enter('graze');
    update(0,true);
  }
  function turn(goal,dt) {
    const delta=wrapPi(goal-a.yaw);
    a.yaw+=clamp(delta,-4.81*dt,4.81*dt);
    return abs(delta);
  }
  function move(x,z) {
    const p=ctx.constrain(x,z,a.x,a.z);
    if(distance(p,home)<(wild ? 27 : 1.17)) {a.x=p.x;a.z=p.z;}
  }
  function open() {
    return ctx.clearPath(a.x,a.z,player.x,player.z);
  }
  function pasture() {
    const bearing=facing+2.4*++patchOf, r=patchOf%3 ? 2.2+1.9*abs(sin(patchOf*1.7)) : .2;
    const p={x:home.x+sin(bearing)*r,z:home.z+cos(bearing)*r}, q=ctx.constrain(p.x,p.z,a.x,a.z);
    return distance(p,q)<.1 && distance(a,q)>1.2 && ctx.clearPath(a.x,a.z,q.x,q.z) ? q : null;
  }
  function defend(dt) {
    if(a.state==='windup') {
      if(a.age<lock) {
        if(sweeping) {
          aim=heading(a,player);
          travel=clamp(distance(a,player)-2.15,-.46,.34);
        } else if(wild) {
          const mark=foresee(a,player,warning-a.age+.3,.25);
          aim=mark.yaw;
          travel=clamp(mark.gap-2,-.35,3.9);
          // Those who back away are followed. It stops for the blow itself.
          const near=min(5.4*dt,distance(a,player)-2.5);
          if(near>0) move(a.x+sin(a.yaw)*near,a.z+cos(a.yaw)*near);
        } else {
          aim=heading(a,player);
          travel=clamp(distance(a,player)-2.38,-.47,.67);
        }
        start.x=a.x;
        start.z=a.z;
      }
      turn(aim,dt);
      if(a.age>=warning) {
        touches(null);
        spent=false;
        attempts++;
        enter('lunge');
      }
    } else if(a.state==='lunge') {
      const advance=travel*smooth(0,.3,a.age);
      if(wild) {
        const step=travel*(smooth(0,.3,a.age)-smooth(0,.3,a.age-dt));
        a.yaw=aim;
        move(a.x+sin(aim)*step,a.z+cos(aim)*step);
      } else move(start.x+sin(aim)*advance,start.z+cos(aim)*advance);
    } else if(a.state==='recover') {
      const back=.56*smooth(.28,1.05,a.age);
      move(start.x-sin(aim)*back,start.z-cos(aim)*back);
      if(a.age>=rest) enter('return');
    }
  }
  function behaviour(dt) {
    const threat=ctx.hostile();
    if(target.engaged&&!threat) enter('return');
    if(a.state==='windup'||a.state==='lunge'||a.state==='recover') defend(dt);
    else if(a.state==='flinch' || a.state==='dead') {
      const push=.104*(1-Math.exp(-11*a.age));
      move(start.x+a.vx*push,start.z+a.vz*push);
      if(a.state==='flinch'&&a.age>.51) enter('return');
    } else if(wild && canPursue(ctx,a,home,7.8,20,target.engaged)) {
      if(a.state!=='approach') enter('approach');
      aim=heading(a,a.trail??player);
      const off=turn(aim,dt), d=distance(a,player);
      if(off<.62 && (a.trail || d>2.9)) {
        // It breaks into a gallop over the first few strides.
        const pace=min(7.1,2.6+a.age*7.5,a.trail ? 9 : 1.6+(d-2.6)*3.4)*smooth(.75,.2,off);
        move(a.x+dt*pace*sin(a.yaw),a.z+dt*pace*cos(a.yaw));
      }
      if(!a.trail && d<3.5 && off<.3) {
        again=false;
        sweeping=d<2.95;
        enter('windup');
      }
    } else if(a.state==='approach') enter('return');
    else if(!ctx.fullWorld&&threat&&distance(a,player)<3.15&&open()) {
      aim=heading(a,player);
      enter('windup');
    } else if(a.state==='return') {
      if(wild) {
        if(wander(a,home,distance(home,a)>9 ? 3.1 : 1.5,dt,move)<.3 && turn(facing,dt*.4)<.03) {
          a.feed=4.8;
          enter('graze');
        }
        return;
      }
      const d=distance(home,a);
      if(d>.018) {
        const k=min(1,dt*1.04/d);
        move(lerp(a.x,home.x,k),lerp(a.z,home.z,k));
      } else if(turn(facing,dt)<.023) {
        a.feed=4.8;
        enter('graze');
      }
    } else if(a.state==='stroll' && snow) {
      if(wander(a,snow,1.85,dt,move,1.8)<.2) {
        a.feed=5.6;
        enter('browse');
      } else if(a.age>12) enter('return');
    } else if(a.state==='browse') {
      // The meal travels on the crown. Dip the forks twice on the snow
      // before returning to grow another film in the steam.
      a.feed=(5.6+a.age*1.5)%8.7;
      if(a.age>=10.8) enter('return');
    } else if(a.state==='stroll') {
      if(wander(a,a.pasture,1.35,dt,move,1.5)<.25 || a.age>9) enter('graze');
    } else {
      const before=a.feed;
      a.feed=(a.feed+dt)%8.7;
      // Head up, it looks around and walks on to the next mouthful.
      if(wild && before<4.6 && a.feed>=4.6 && (snow || (a.pasture=pasture()))) enter('stroll');
    }
  }
  function gesture(dt) {
    const {state,age,time:t}=a;
    const grazing=state==='graze'||state==='browse', charge=state==='approach' ? smooth(.1,.7,age) : 0;
    const dip=grazing?1-smooth(2.35,4.51,a.feed)+smooth(5.58,8.48,a.feed):0;
    const coil=state==='windup'?smooth(.11,warning,age):0;
    const strike=state==='lunge', k=strike?smooth(.012,.458,age):0;
    const away=state==='recover'?1-smooth(.04,.77,age):0;
    const hit=state==='flinch'||state==='dead';
    a.down=state==='dead'?smooth(.05,.71,age):0;
    a.impact=damp(a.impact,hit?1-smooth(.12,.49,age):0,23,dt);
    a.brace=damp(a.brace,state==='windup'||strike?1:away,9,dt);
    a.drive=damp(a.drive,strike?sin(PI*k):0,23,dt);
    const wide=sweeping ? 1.16 : wild ? .4 : 1.04;
    const sweep=(again ? -1 : 1)*(strike?lerp(-wide,wide+.07,k):(wide+.07)*away-wide*coil);
    // Drop the fork into the cut before release. The tips are already
    // travelling down when the shoulders turn through the locked bearing.
    const low=strike?1:away+.39*coil+.61*(state==='windup'?smooth(.83,warning,age):0);
    a.chew=dip*.5*(1+sin(13*t+.44*sin(3*t)));
    const calm=1-a.brace, lift=sin(1.47*t)*.044;
    const neck=lerp(-.734+lift,.935+.035*a.chew,dip)+low*.997-.15*a.impact+.47*charge+(state==='stroll' ? .3 : 0);
    const pitch=lerp(.072+lift,.55+.031*a.chew,dip)+low*1.13-.24*a.impact+.3*charge;
    const look=sweep+calm*(-.092+.12*sin(1.67*t))+.37*a.side*a.impact;
    const roll=-.28*sweep+.048*sin(t*2.7)+.4*a.side*a.impact;
    const follow=(v,goal,down,rate=10)=>lerp(damp(v,goal,strike?42:rate,dt),down,a.down);
    a.neck=follow(a.neck,neck,.09,7);
    a.pitch=follow(a.pitch,pitch,.18,8);
    a.look=follow(a.look,look,.32*a.side);
    a.roll=follow(a.roll,roll,.37*a.side);
  }
  function update(dt,resetting=false) {
    const {yaw}=a;
    if(!target.hp && a.state!=='dead') {enter('dead');a.age=1;}
    a.age+=dt;
    if(a.down<1) a.time+=dt;
    behaviour(dt);
    a.spin=dt?(a.yaw-yaw)/dt:0;
    gesture(dt);
    rig.pose(a,dt,resetting);
    a.y=rig.body.position.y;
    const range=distance(a,player);
    patch.update(dt,range,resetting);
    algae.update(a,dt,resetting,range<(ctx.quality==='phone'?10:20));
    target.x=a.x+sin(a.yaw)*.22;
    target.z=a.z+cos(a.yaw)*.22;
    target.y=rig.body.position.y+1.23-.91*a.down;
    if(a.state==='lunge') {
      // Out of the wide coil the rack first has to come forward.
      if(touches(!spent && (!wild || a.age>.09) ? player : null)&&open()) {
        spent=true;
        if(ctx.hurt({source:target,kind:'antler',x:a.x,z:a.z,damage:power.damage,knockback:4.7})==='hit') hits++;
      }
      if(a.age>=swing) {
        // A wounded stag can hook back with the other side of its rack,
        // but only if the walker stayed in reach of the first thrust.
        if(wild && !sweeping && target.hp<target.maxHp*.5 && distance(a,player)<3.15 && open()) {
          again=sweeping=true;
          enter('windup');
          a.age=.12;
        } else enter('recover');
      }
    }
  }
  function state() {
    return {state:a.state,age:a.age,x:a.x,z:a.z,yaw:a.yaw,hp:target.hp,engaged:target.engaged,
      locked:a.state==='lunge'||(a.state==='windup'&&a.age>=lock),attempts,hits,
      sweeping:sweeping && (a.state==='windup'||a.state==='lunge')};
  }
  const ready=rig.ready.then(()=>{
    patch.texture(rig.grain);
    algae.texture(rig.grain);
    if(a.state) rig.pose(a,0,true);
  });
  return {root,targets:[target],ready,dispose:rig.dispose,reset,update,state};
}
