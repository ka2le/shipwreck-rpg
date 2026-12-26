import {Group,MathUtils,Vector3} from 'three';
import {clamp,lerp,smooth,wrapPi} from '../../../prototypes/valley-01/util.js';
import {stag} from './rig.js';
import {garden} from './garden.js';
import {spring} from './spring.js';
import {canPursue,guard,stagger} from '../pursuit.js';

const {sin,cos,hypot,min,max,atan2,abs,PI}=Math;
const {damp}=MathUtils;
const homeYaw=1.135;
const warning=1.12, lock=.53, swing=.48, rest=1.68;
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
  const root=new Group(),{player}=ctx;
  const home=site.point(-.52,-.23), facing=site.yaw+homeYaw;
  const patch=spring(ctx,site,root);
  const rig=stag(ctx,patch.height);
  const algae=garden(root,rig.head,patch.height,ctx.quality==='phone');
  root.add(rig.body);
  const touches=edge(rig.head);
  const target={id:site.id+'-stag',kind:'rimeantler',radius:.69,bodyRadius:.55,maxHp:ctx.fullWorld?108:74,hit};
  const a={},start={};
  let spent, attempts,hits,aim,travel;
  target.guard=guard(a,lock);
  function enter(state) {
    a.state=target.state=state;
    target.engaged=state==='approach'||state==='windup'||state==='lunge';
    a.age=0;
    start.x=a.x;
    start.z=a.z;
  }
  function hit({damage,heavy,glancing,side=1,knockback=2.4,dx=0,dz=0}) {
    if(!target.hp||!ctx.hostile()) return 'miss';
    target.hp=max(0,target.hp-damage);
    a.side=side;
    a.vx=dx*knockback;
    a.vz=dz*knockback;
    if(!target.hp) enter('dead');
    else if(stagger(ctx,a,heavy,glancing)) enter('flinch');
    else a.impact=1;
    return 'hit';
  }
  function reset() {
    a.steadyUntil=0;
    Object.assign(a,{x:home.x,z:home.z,yaw:facing,time:0,feed:0,step:0,neck:.94,pitch:.55,
      look:-.096,roll:0,brace:0,drive:0,spin:0,stride:0,chew:0,impact:0,down:0,side:1,vx:0,vz:0});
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
    if(distance(p,home)<(ctx.fullWorld ? 19 : 1.17)) {a.x=p.x;a.z=p.z;}
  }
  function open() {
    return ctx.clearPath(a.x,a.z,player.x,player.z);
  }
  function defend(dt) {
    if(a.state==='windup') {
      if(a.age<lock) {
        aim=heading(a,player);
        travel=clamp(distance(a,player)-2.38,-.47,.67);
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
      move(start.x+sin(aim)*advance,start.z+cos(aim)*advance);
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
    } else if(ctx.fullWorld && canPursue(ctx,a,home,10,19,target.engaged)) {
      if(a.state!=='approach') enter('approach');
      aim=heading(a,a.trail??player);
      if(turn(aim,dt)<.21) {
        if(a.trail || distance(a,player)>2.77) move(a.x+dt*5.7*sin(a.yaw),a.z+dt*5.7*cos(a.yaw));
        else enter('windup');
      }
    } else if(a.state==='approach') enter('return');
    else if(!ctx.fullWorld&&threat&&distance(a,player)<3.15&&open()) {
      aim=heading(a,player);
      enter('windup');
    } else if(a.state==='return') {
      const d=distance(home,a);
      if(d>.018) {
        const k=min(1,dt*1.04/d);
        move(lerp(a.x,home.x,k),lerp(a.z,home.z,k));
      } else if(turn(facing,dt)<.023) {
        a.feed=4.8;
        enter('graze');
      }
    } else a.feed=(a.feed+dt)%8.7;
  }
  function gesture(dt) {
    const {state,age,time:t}=a;
    const grazing=state==='graze';
    const dip=grazing?1-smooth(2.35,4.51,a.feed)+smooth(5.58,8.48,a.feed):0;
    const coil=state==='windup'?smooth(.11,warning,age):0;
    const strike=state==='lunge', k=strike?smooth(.012,.458,age):0;
    const away=state==='recover'?1-smooth(.04,.77,age):0;
    const hit=state==='flinch'||state==='dead';
    a.down=state==='dead'?smooth(.05,.71,age):0;
    a.impact=damp(a.impact,hit?1-smooth(.12,.49,age):0,23,dt);
    a.brace=damp(a.brace,state==='windup'||strike?1:away,9,dt);
    a.drive=damp(a.drive,strike?sin(PI*k):0,23,dt);
    const sweep=strike?lerp(-1.04,1.11,k):1.11*away-1.04*coil;
    // Drop the fork into the cut before release. The tips are already
    // travelling down when the shoulders turn through the locked bearing.
    const low=strike?1:away+.39*coil+.61*(state==='windup'?smooth(.83,warning,age):0);
    a.chew=dip*.5*(1+sin(13*t+.44*sin(3*t)));
    const calm=1-a.brace, lift=sin(1.47*t)*.044;
    const neck=lerp(-.734+lift,.935+.035*a.chew,dip)+low*.997-.15*a.impact;
    const pitch=lerp(.072+lift,.55+.031*a.chew,dip)+low*1.13-.24*a.impact;
    const look=sweep+calm*(-.092+.12*sin(1.67*t))+.37*a.side*a.impact;
    const roll=-.28*sweep+.048*sin(t*2.7)+.4*a.side*a.impact;
    const follow=(v,goal,down,rate=10)=>lerp(damp(v,goal,strike?42:rate,dt),down,a.down);
    a.neck=follow(a.neck,neck,.09,7);
    a.pitch=follow(a.pitch,pitch,.18,8);
    a.look=follow(a.look,look,.32*a.side);
    a.roll=follow(a.roll,roll,.37*a.side);
  }
  function update(dt,resetting=false) {
    const {x,z,yaw}=a;
    if(!target.hp && a.state!=='dead') {enter('dead');a.age=1;}
    a.age+=dt;
    if(a.down<1) a.time+=dt;
    behaviour(dt);
    a.spin=dt?(a.yaw-yaw)/dt:0;
    const pace=dt?hypot(x-a.x,z-a.z)/dt+abs(a.spin)*.54:0;
    a.step+=dt*pace*6;
    a.stride=damp(a.stride,min(1,pace),10,dt);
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
      if(!spent&&touches(player)&&open()) {
        spent=true;
        if(ctx.hurt({source:target,kind:'antler',x:a.x,z:a.z,damage:31,knockback:4.7})==='hit') hits++;
      }
      if(a.age>=swing) enter('recover');
    }
  }
  function state() {
    return {state:a.state,age:a.age,x:a.x,z:a.z,yaw:a.yaw,hp:target.hp,engaged:target.engaged,
      locked:a.state==='lunge'||(a.state==='windup'&&a.age>=lock),attempts,hits};
  }
  const ready=rig.ready.then(()=>{
    patch.texture(rig.grain);
    algae.texture(rig.grain);
    if(a.state) rig.pose(a,0,true);
  });
  return {root,targets:[target],ready,dispose:rig.dispose,reset,update,state};
}
