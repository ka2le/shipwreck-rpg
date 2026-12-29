import {Group,MathUtils} from 'three';
import {smooth, wrapPi} from '../../../prototypes/valley-01/util.js';
import {rig, warning, leap} from './rig.js';
import {foresee,guard,stagger,wander} from '../pursuit.js';
import {createBand,foothold} from '../band.js';
import {strength} from '../might.js';
import {woodland} from './woodland.js';

const {sin,cos,hypot,min,max,abs,atan2,PI}=Math;
const {clamp,damp}=MathUtils;
const range=(p,q)=>hypot(q.x-p.x,q.z-p.z);
const bearing=(p,q)=>atan2(q.x-p.x,q.z-p.z);
const seedlings=[
  {x:0,z:.55,yaw:.05,size:1,offset:.87},
  {x:-1.37,z:-.46,yaw:.62,size:.78,offset:2.31},
  {x:1.28,z:-1.1,yaw:-.58,size:.87,offset:4.15},
  // More of them grow in the beds of the Full world.
  {x:-2.4,z:1.24,yaw:.83,size:.71,offset:.36},
  {x:2.31,z:.79,yaw:-.94,size:.93,offset:5.22},
  {x:-.9,z:-2.17,yaw:.21,size:.9,offset:1.44},
  {x:-3.02,z:-.83,yaw:1.12,size:.82,offset:3.38},
  {x:3.12,z:-.94,yaw:-1.16,size:.75,offset:4.79}
];
// Each root feels the footsteps above its own patch. Walk around the edge
// to draw one out. Cutting straight across disturbs the whole bed.
const thicket={independent:true,notice:.26,at:2,beat:.7,ring:3.1,reach:2.95,pace:5.3,sight:3.05,leash:12,room:.82,close:.62,rest:.65};

// Closest point of the curved digit's striking edge to the walker.
// Test against the player's actual upright cylinder, even on a slope.
function catches([a,b],p) {
  const x=b.x-a.x,z=b.z-a.z;
  const t=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1),0,1);
  const y=a.y+t*(b.y-a.y);
  return y>p.y-1.63 && y<p.y+.13 && hypot(a.x+t*x-p.x,a.z+t*z-p.z)<.292;
}

export function createEncounter(ctx,site) {
  const {player}=ctx, root=new Group(), shared={}, power=strength(ctx,site,{hp:40,damage:17});
  const tell=ctx.fullWorld ? .73 : warning, lock=ctx.fullWorld ? .41 : .36, rest=ctx.fullWorld ? .82 : .64;
  let pause=0, band;
  const members=seedlings.slice(0,ctx.fullWorld ? site.many ?? 5 : 3).map(({x,z,yaw,size,offset},i)=>{
    const home=ctx.fullWorld ? foothold(ctx,site,site.point(x,z)) : site.point(x,z);
    const body=rig(ctx.quality,shared,size);
    root.add(body.model);
    const target={
      kind:'seedling',id:site.id+'-'+i,maxHp:power.hp,bodyRadius:.277*size,radius:.321*size,
      get lockIn(){return lock-a.age;},
      hit({damage,impulse,heavy,glancing,knockback=2.4,side=1,dx=0,dz=0}) {
        if(!ctx.hostile()||!target.hp) return 'miss';
        a.provoked=true;
        target.hp=max(0,target.hp-damage);
        a.side=side;
        a.pushX=dx*knockback;
        a.pushZ=dz*knockback;
        if(target.hp && !impulse && !stagger(ctx,a,heavy,glancing)) return 'hit';
        pause=max(pause,.95);
        enter(target.hp?'flinch':'dead');
        return 'hit';
      }
    };
    const a={slot:i,body,target,home,size,offset,facing:site.yaw+yaw,enter};
    target.guard=guard(a,lock);
    function enter(state) {
      a.state=target.state=state;
      a.age=0;
      target.engaged=state==='windup'||state==='lunge';
    }
    return a;
  });
  const targets=members.map(a=>a.target);
  const patch=woodland(ctx,site,members);
  root.add(patch.root);
  function restore(a) {
    Object.assign(a,{x:a.home.x,z:a.home.z,yaw:a.facing,time:a.offset,side:1,steadyUntil:-1,
      phase:0,drive:0,stride:1,alarm:0,look:.27,connected:false,pushX:0,pushZ:0,rush:0,aim:a.facing});
    a.target.hp=a.target.maxHp;
    a.enter('dig');
  }
  function reset(){
    pause=0;
    members.forEach(restore);
    update(0);
  }

  function move(a,dx,dz) {
    const next=ctx.constrain(a.x+dx,a.z+dz,a.x,a.z);
    if(range(next,site)>3.02 || range(next,player)<a.target.bodyRadius+.272) return;
    if(members.some(b=>a!==b && b.target.hp && range(next,b)<.77)) return;
    a.x=next.x;
    a.z=next.z;
  }

  // The closest plant defends the disturbed bed. Its neighbours hesitate
  // until it has had time to land and back away.
  function challenge() {
    if(pause>0 || targets.some(t=>t.engaged)) return;
    let best,distance=2.44;
    for(const a of members) {
      if(a.state!=='dig'||!a.target.hp) continue;
      const d=range(a,player);
      if(d<distance && ctx.clearPath(a.x,a.z,player.x,player.z)){
        best=a;
        distance=d;
      }
    }
    best?.enter('windup');
  }

  function animate(a,dt,hostile) {
    const {state,target,age}=a;
    const beforeX=a.x,beforeZ=a.z;
    const d=range(a,player);
    const turn=(goal,speed)=>{
      a.yaw+=clamp(wrapPi(goal-a.yaw),-dt*speed,dt*speed);
    };
    if(!target.hp) {
      if(state!=='dead') {
        a.enter('dead');
        a.age=1;
      }
      if(age<.36) move(a,a.pushX*dt*(1-smooth(0,.29,age)),a.pushZ*dt*(1-smooth(0,.29,age)));
    } else if(state==='flinch'){
      const push=dt*(1-smooth(0,.3,age));
      move(a,a.pushX*push,a.pushZ*push);
      if(age>.48) a.enter('recover');
    } else if(state==='windup'){
      if(!hostile) a.enter('recover');
      else if(age<lock) {
        turn(bearing(a,player),11);
        a.rush=clamp(d-.62*a.size,0,1.91);
      } else if(age>=tell) {
        a.connected=false;
        a.enter('lunge');
      }
    } else if(state==='lunge') {
      const advance=a.rush*(smooth(0,.31,age)-smooth(0,.31,age-dt));
      move(a,sin(a.yaw)*advance,cos(a.yaw)*advance);
      if(age>=leap) {
        pause=1.48;
        a.enter('recover');
      }
    } else if(state==='recover' && age<rest) {
      // Hold the empty hands low for the answering cut.
    } else if(range(a,a.home)>.028 && (state!=='dig'||d>1.3)){
      target.engaged=false;
      const bearingHome=bearing(a,a.home);
      const step=min(range(a,a.home),.97*dt);
      turn(bearingHome+PI,4.6);
      move(a,step*sin(bearingHome),step*cos(bearingHome));
      if(state==='recover' && age>1.58) a.enter('dig');
    } else {
      target.engaged=false;
      if(state==='recover') a.enter('dig');
      turn(d<4.2?bearing(a,player):a.facing,1.25);
    }
    show(a,dt,beforeX,beforeZ,hostile);
  }

  // The same sprout in a thicket that hunts together: ../band.js says where it runs and when it may leap.
  function chase(a,dt) {
    if(ctx.ring?.safe && a.state==='lunge') a.enter('recover');
    const {state,age,target}=a,x=a.x,z=a.z,d=range(a,player);
    const turn=(goal,speed)=>{
      const off=wrapPi(goal-a.yaw),step=clamp(off,-dt*speed,dt*speed);
      a.yaw+=step;
      return abs(off-step);
    };
    const go=(step,yaw=a.yaw,tight)=>band.move(a,a.x+sin(yaw)*step,a.z+cos(yaw)*step,tight);
    const knock=()=>{
      const push=dt*(1-smooth(0,.3,age));
      band.move(a,a.x+a.pushX*push,a.z+a.pushZ*push);
    };
    if(!target.hp) {
      if(state!=='dead') {
        a.enter('dead');
        a.age=1;
      }
      knock();
    } else if(state==='flinch') {
      knock();
      if(age>.42) a.enter('recover');
    } else if(state==='windup') {
      if(!a.awake) a.enter('recover');
      else if(age<lock) {
        const mark=foresee(a,player,tell-age+.29,.66);
        a.aim=mark.yaw;
        a.rush=clamp(mark.gap-.5*a.size,.3,3.85);
        if(d>1.9) go(min(5,(d-1.9)*6)*dt);
      }
      turn(a.aim,10);
      if(a.awake && age>=tell) {
        a.connected=false;
        a.enter('lunge');
      }
    } else if(state==='lunge') {
      go(a.rush*(smooth(0,.33,age)-smooth(0,.33,age-dt)),a.yaw,a.target.bodyRadius+.272);
      if(age>=leap) a.enter('recover');
    } else if(state==='recover' && age<rest) {
      // Bent over the empty hands.
    } else if(a.awake) {
      if(state==='recover') band.rest(a);
      if(state!=='hunt') a.enter('hunt');
      if(band.hunt(a,dt,yaw=>turn(yaw,9))) a.enter('windup');
    } else {
      if(state!=='dig') a.enter('dig');
      if(range(a,a.home)>.28) wander(a,a.home,2.6,dt,(x,z)=>band.move(a,x,z));
      else turn(d<4.2?bearing(a,player):a.facing,1.25);
    }
    show(a,dt,x,z,ctx.hostile());
  }

  function show(a,dt,beforeX,beforeZ,hostile) {
    const {state,target,age}=a, d=range(a,player);
    const dx=a.x-beforeX,dz=a.z-beforeZ;
    const stride=dx*sin(a.yaw)+dz*cos(a.yaw);
    const walking=state==='dig'||state==='recover'||state==='hunt'||band&&state==='windup';
    const dist=walking?hypot(dx,dz):0;
    // Running, each of its short steps carries farther.
    a.phase+=PI*dist/(band ? .24+.085*min(6,dist/(dt||1)) : .22);
    a.drive=damp(a.drive,dist>.001?1:0,18,dt);
    if(abs(stride)>.0001) a.stride=Math.sign(stride);
    a.alarm=damp(a.alarm,target.engaged||state==='recover'||state==='hunt'?1:0,11,dt);
    a.look=damp(a.look,target.hp?.17+.36*smooth(5.2,.88,d):0,5,dt);
    target.x=a.x;
    target.z=a.z;
    target.y=a.body.pose(a,ctx,dt);
    if(state==='lunge' && hostile && !a.connected && age>.082 && age<.361 &&
        a.body.limbs.some(l=>catches(l.edge,player)) && ctx.clearPath(a.x,a.z,player.x,player.z)) {
      a.connected=true;
      ctx.hurt({source:target,kind:'thorn',x:a.x,z:a.z,damage:power.damage,knockback:3.85});
    }
  }

  const report=a=>({state:a.state,age:a.age,x:a.x,z:a.z,yaw:a.yaw,hp:a.target.hp,engaged:a.target.engaged,
    locked:a.state==='lunge'||(a.state==='windup'&&a.age>=lock)});
  if(ctx.fullWorld) {
    const homes=members.map(a=>({x:a.home.x,z:a.home.z,yaw:a.facing}));
    return createBand(ctx,{...site,band:homes},thicket,({slot},pack)=>{
      const a=members[slot];
      band=pack;
      return {root:new Group(),target:a.target,body:a,state:()=>report(a),reset() { restore(a); chase(a,0); },
        update(dt) {
          a.age+=dt;
          if(a.target.hp) a.time+=dt;
          chase(a,dt);
          if(slot===members.length-1) patch.update();
        }};
    },root);
  }

  function update(dt) {
    pause=max(0,pause-dt);
    const hostile=ctx.hostile();
    if(hostile) challenge();
    for(const a of members) {
      a.age+=dt;
      if(a.target.hp) a.time+=dt;
      animate(a,dt,hostile);
    }
    patch.update();
  }
  return {root,targets,reset,update,state:()=>({members:members.map(report)})};
}
