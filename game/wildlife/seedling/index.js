import {Group,MathUtils} from 'three';
import {smooth, wrapPi} from '../../../prototypes/valley-01/util.js';
import {rig, warning, leap} from './rig.js';
import {guard} from '../pursuit.js';
import {woodland} from './woodland.js';

const {sin,cos,hypot,min,max,abs,atan2,PI}=Math;
const {clamp,damp}=MathUtils;
const range=(p,q)=>hypot(q.x-p.x,q.z-p.z);
const bearing=(p,q)=>atan2(q.x-p.x,q.z-p.z);
const seedlings=[
  {x:0,z:.55,yaw:.05,size:1,offset:.87},
  {x:-1.37,z:-.46,yaw:.62,size:.78,offset:2.31},
  {x:1.28,z:-1.1,yaw:-.58,size:.87,offset:4.15}
];

// Closest point of the curved digit's striking edge to the walker.
// Test against the player's actual upright cylinder, even on a slope.
function catches([a,b],p) {
  const x=b.x-a.x,z=b.z-a.z;
  const t=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1),0,1);
  const y=a.y+t*(b.y-a.y);
  return y>p.y-1.63 && y<p.y+.13 && hypot(a.x+t*x-p.x,a.z+t*z-p.z)<.292;
}

export function createEncounter(ctx,site) {
  const {player}=ctx, root=new Group(), shared={};
  let pause=0;
  const members=seedlings.map(({x,z,yaw,size,offset},i)=>{
    const home=site.point(x,z);
    const body=rig(ctx.quality,shared,size);
    root.add(body.model);
    const target={
      kind:'seedling',id:site.id+'-'+i,maxHp:40,bodyRadius:.277*size,radius:.321*size,
      hit({damage,glancing,knockback=2.4,side=1,dx=0,dz=0}) {
        if(!ctx.hostile()||!target.hp) return 'miss';
        target.hp=max(0,target.hp-damage);
        a.side=side;
        a.pushX=dx*knockback;
        a.pushZ=dz*knockback;
        if(ctx.fullWorld && glancing && target.hp) return 'hit';
        if(!ctx.fullWorld) pause=max(pause,.95);
        enter(target.hp?'flinch':'dead');
        return 'hit';
      }
    };
    const a={body,target,home,size,offset,facing:site.yaw+yaw,flank:Math.sign(x),enter};
    target.guard=guard(a,.36);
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
  function reset(){
    pause=0;
    for(const a of members) {
      Object.assign(a,{x:a.home.x,z:a.home.z,yaw:a.facing,time:a.offset,side:1,
        phase:0,drive:0,stride:1,alarm:0,look:.27,connected:false,pushX:0,pushZ:0});
      a.target.hp=a.target.maxHp;
      a.enter('dig');
    }
    update(0);
  }

  function move(a,dx,dz) {
    const next=ctx.constrain(a.x+dx,a.z+dz,a.x,a.z);
    if(range(next,site)>(ctx.fullWorld?7.9:3.02) || range(next,player)<a.target.bodyRadius+.272) return;
    if(members.some(b=>a!==b && b.target.hp && range(next,b)<.77)) return;
    a.x=next.x;
    a.z=next.z;
  }

  // The closest plant defends the disturbed bed. Its neighbours hesitate
  // until it has had time to land and back away.
  function challenge() {
    if(pause>0 || (!ctx.fullWorld && targets.some(t=>t.engaged))) return;
    let best,distance=2.44;
    for(const a of members) {
      if(a.state!=='dig'||!a.target.hp) continue;
      const d=range(a,player);
      if(d<distance && ctx.clearPath(a.x,a.z,player.x,player.z)){
        best=a;
        distance=d;
      }
    }
    if(best) {
      best.enter('windup');
      if(ctx.fullWorld) pause=.86;
    }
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
      else if(age<.36) {
        turn(bearing(a,player),11);
        a.rush=clamp(d-.62*a.size,0,1.91);
      } else if(age>=warning) {
        a.connected=false;
        a.enter('lunge');
      }
    } else if(state==='lunge') {
      const advance=a.rush*(smooth(0,.31,age)-smooth(0,.31,age-dt));
      move(a,sin(a.yaw)*advance,cos(a.yaw)*advance);
      if(age>=leap) {
        if(!ctx.fullWorld) pause=1.48;
        a.enter('recover');
      }
    } else if(state==='recover' && age<.64) {
      // Hold the empty hands low for the answering cut.
    } else if(ctx.fullWorld && hostile && range(site,player)<7.6 && ctx.clearPath(a.x,a.z,player.x,player.z)) {
      // Alert the whole bed. The two outside sprouts come in at an angle
      // while the first one leaps, then turn back at the edge of the roots.
      if(state!=='dig') a.enter('dig');
      const toward=bearing(a,player);
      turn(toward,7);
      if(d>2.16) {
        const path=toward+a.flank*.36;
        move(a,dt*3.86*sin(path),dt*3.86*cos(path));
      }
      target.engaged=true;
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

    const dx=a.x-beforeX,dz=a.z-beforeZ;
    const stride=dx*sin(a.yaw)+dz*cos(a.yaw);
    const walking=state==='dig'||state==='recover';
    const dist=walking?hypot(dx,dz):0;
    a.phase+=PI*dist/.22;
    a.drive=damp(a.drive,dist>.001?1:0,18,dt);
    if(abs(stride)>.0001) a.stride=Math.sign(stride);
    a.alarm=damp(a.alarm,target.engaged||state==='recover'?1:0,11,dt);
    a.look=damp(a.look,target.hp?.17+.36*smooth(5.2,.88,d):0,5,dt);
    target.x=a.x;
    target.z=a.z;
    target.y=a.body.pose(a,ctx,dt);
    if(state==='lunge' && hostile && !a.connected && age>.082 && age<.361 &&
        a.body.limbs.some(l=>catches(l.edge,player)) && ctx.clearPath(a.x,a.z,player.x,player.z)) {
      a.connected=true;
      ctx.hurt({source:target,kind:'thorn',x:a.x,z:a.z,damage:17,knockback:3.85});
    }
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
  return {root,targets,reset,update,state:()=>({
    members:members.map(({target,state,age,x,z,yaw})=>({state,age,x,z,yaw,hp:target.hp,engaged:target.engaged}))
  })};
}
