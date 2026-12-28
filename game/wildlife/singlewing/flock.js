import {CircleGeometry,Float32BufferAttribute,Group,MathUtils,Mesh,MeshBasicMaterial} from 'three';
import {bat} from './bat.js';
import {roost} from './roost.js';
import {maps} from './maps.js';
import {foresee,stagger} from '../pursuit.js';
import {strength} from '../might.js';
import {lerp,smooth,wrapPi} from '../../../prototypes/valley-01/util.js';

const {sin,cos,hypot,atan2,min,max,abs,exp,sign,PI}=Math;
const {clamp,damp}=MathUtils;
const range=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>atan2(b.x-a.x,b.z-a.z);
const sight=11, leash=27, at=2, beat=.85;
// The stall before the dive, how long of it still follows the walker, the dive, and the low glide after it.
const warning=.7, lock=.46, rush=.54, low=1;
const clearance=.84, biteRadius=.56;

// The Full world's roosts. The flock wheels above the walker, out of the sword's reach, and comes down in turns: a
// stall with both wings spread, a fast dive along a fixed line and a low, exposed backstroke on the same side.
// A bat that dives into a trunk drops like a stone.
export function createFlock(ctx,site) {
  const {player,height}=ctx, root=new Group(), light=ctx.quality==='phone';
  const {scale,skin,ready}=maps(), power=strength(ctx,site);
  const den=roost(site,light,scale,true);
  root.add(den.root);
  const front=site.point(0,4.3);
  let alert,lost,wait;

  const flock=Array.from({length:site.many ?? 3},(_,slot)=>{
    const animal=bat(ctx.quality,skin,true), shade=shadow();
    root.add(animal.model,shade);
    const target={id:site.id+'-flier'+(slot ? '-'+(slot+1) : ''),kind:'singlewing',radius:.42,bodyRadius:0,maxHp:power.hp,
      hit:blow=>strike(a,blow)};
    const a={slot,animal,shade,target,launch:{},axis:{}};
    return a;
  });

  function shadow() {
    const g=new CircleGeometry(1,16), rgba=[];
    for(let i=0;i<g.attributes.position.count;i++) rgba.push(.006,.009,.012,i ? 0 : 1);
    g.rotateX(-PI/2);
    g.setAttribute('color',new Float32BufferAttribute(rgba,4));
    const mesh=new Mesh(g,new MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-2}));
    mesh.scale.set(1.5,1,.85);
    mesh.rotation.order='YXZ';
    return mesh;
  }
  function enter(a,state) {
    a.state=a.target.state=state;
    a.age=0;
    Object.assign(a.launch,{x:a.x,y:a.y,z:a.z,yaw:a.yaw});
  }
  // Their rounds in front of the roost, each at a height and in a direction of its own.
  function round(a,ahead=0) {
    const turn=a.slot%2 ? -1 : 1, t=(a.time+ahead)*(.92+.07*a.slot)*turn+a.slot*2.2, r=2.9+.5*a.slot;
    const x=front.x+sin(t)*r, z=front.z+cos(t)*r;
    return {x,z,y:height(x,z)+2.5+.42*a.slot+.3*sin(a.time*.8+a.slot*2)};
  }
  function reset() {
    alert=false;
    lost=wait=0;
    for(const a of flock) {
      Object.assign(a,{time:a.slot*1.7,phase:a.slot*2.1,water:0,vx:0,vy:0,vz:0,steadyUntil:-1,pause:0,held:0,orbit:a.slot%2 ? 1 : -1,
        look:0,brake:0,alert:0,lift:.065,dive:0,bank:0,pitch:-.05,roll:0,tuck:0,sweep:0,impact:0,side:1,
        attempts:0,hits:0,down:0});
      const p=round(a),q=round(a,.1);
      Object.assign(a,p,{yaw:heading(p,q)});
      a.target.hp=a.target.maxHp;
      enter(a,'circle');
    }
    update(0);
  }
  function strike(a,{damage,heavy,glancing,side=1,knockback=2.4,dx=0,dz=0}) {
    const {target}=a;
    if(!ctx.hostile() || !target.hp) return 'miss';
    target.hp=max(0,target.hp-damage);
    a.side=side;
    if(!target.hp || stagger(ctx,a,heavy,glancing)) {
      Object.assign(a,{vx:dx*knockback*1.1,vz:dz*knockback*1.1,vy:.5});
      enter(a,target.hp ? 'flinch' : 'dead');
    } else a.impact=.7;
    alert=true;
    lost=0;
    return 'hit';
  }

  // It flies over banks and boulders that stop anybody on foot. Trunks are in its way. True when it ran into one.
  const solid=(x,z,pad=.24)=>!!ctx.blocked?.(x,z,pad);
  function glide(a,dt,floor=.95) {
    if(!dt) return false;
    const step=hypot(a.vx,a.vz)*dt,course=atan2(a.vx,a.vz);
    const way=[0,.7,-.7,1.4,-1.4].map(off=>course+off*a.orbit)
      .find(yaw=>!solid(a.x+sin(yaw)*(step+.1),a.z+cos(yaw)*(step+.1)));
    const free=way===course || solid(a.x,a.z);
    if(free || way!==undefined) {
      a.x+=sin(free ? course : way)*step;
      a.z+=cos(free ? course : way)*step;
    }
    // Give way if the walker steps into the low glide, without shoving them off the trail.
    if(a.target.hp && a.y<player.y+.45 && range(a,player)<clearance) {
      const away=heading(player,a);
      const x=player.x+clearance*sin(away),z=player.z+clearance*cos(away);
      if(!solid(x,z)) {a.x=x;a.z=z;}
    }
    const ground=height(a.x,a.z)+floor;
    a.y+=a.vy*dt;
    if(a.y<ground) {
      a.y=ground;
      a.vy=max(0,a.vy);
    }
    return !free;
  }
  // Steer for a point in the air. It has weight: the way it flies changes little by little, and it looks along it.
  function fly(a,goal,pace,dt,grip=3.2) {
    const dx=goal.x-a.x,dy=goal.y-a.y,dz=goal.z-a.z,d=hypot(dx,dz)||1,k=1-exp(-grip*dt),v=min(pace,d*2.4);
    a.vx+=(dx/d*v-a.vx)*k;
    a.vz+=(dz/d*v-a.vz)*k;
    a.vy+=(clamp(dy*2.6,-4,3.2)-a.vy)*k;
    if(glide(a,dt)) {
      // Round the trunk on the side it is already on.
      const s=a.orbit*3.4;
      a.vx+=dz/d*s*k;
      a.vz-=dx/d*s*k;
      a.vy+=2*k;
    }
    if(hypot(a.vx,a.vz)>.6) turn(a,atan2(a.vx,a.vz),dt,5.5);
  }
  function turn(a,goal,dt,rate) { a.yaw+=clamp(wrapPi(goal-a.yaw),-rate*dt,rate*dt); }
  const sees=a=>ctx.clearPath(a.x,a.z,player.x,player.z);

  // The next attacker cuts across the ring to give its warning in view. The others keep circling.
  const toFront=a=>wrapPi(player.yaw-heading(a,player));
  function nextDiver(alive) {
    if(!alert || wait>.55 || alive.filter(a=>a.state==='windup'||a.state==='lunge').length>=at) return;
    let best=Infinity, next;
    for(const a of alive) {
      if(a.state!=='hunt' || a.pause) continue;
      const score=abs(toFront(a))+.25*max(0,range(a,player)-6);
      if(score<best && sees(a)) {next=a;best=score;}
    }
    return next;
  }
  function wheel(a,dt,alive,approach) {
    const from=heading(player,a),spread=min(1.7,1.8*PI/alive.length);
    let push=0;
    for(const b of alive) if(a!==b) {
      const off=wrapPi(from-heading(player,b));
      if(abs(off)<spread) push+=sign(off||a.slot-b.slot)*(spread-abs(off));
    }
    if(abs(push)>.5) a.orbit=sign(push);
    const angle=from+clamp(approach ? toFront(a) : push*.6+a.orbit*.62,-1.2,1.2), r=4.7+.35*sin(a.time*1.3+a.slot);
    const x=player.x+sin(angle)*r,z=player.z+cos(angle)*r;
    fly(a,{x,z,y:max(height(x,z),player.y-1.62)+2.35+.3*sin(a.time*1.9+a.slot*2)},range(a,player)>7.5 ? 8.6 : 6.1,dt);
  }
  // It hangs in the air on spread wings and keeps up with whoever backs away.
  function aim(a,dt) {
    const d=range(a,player),to=heading(a,player);
    if(a.age<lock) {
      const mark=foresee(a,player,warning-a.age+rush*.55,.5);
      Object.assign(a.axis,{x:sin(mark.yaw),z:cos(mark.yaw),yaw:mark.yaw,span:clamp(mark.gap,2,8.5),
        y:height(mark.x,mark.z)+1.25});
    }
    const pull=a.age<lock ? clamp((d-3.9)*3,-2.4,5.2) : 0,k=1-exp(-7*dt);
    a.vx+=(sin(to)*pull-a.vx)*k;
    a.vz+=(cos(to)*pull-a.vz)*k;
    a.vy+=(clamp((player.y+.95-a.y)*3,-2,2.5)-a.vy)*k;
    glide(a,dt);
    turn(a,a.axis.yaw,dt,9);
    if(a.age<warning) return;
    a.attempts++;
    enter(a,'lunge');
    a.prev=a.animal.muzzle();
  }
  function dive(a,dt) {
    const {axis,launch}=a,u=min(1,a.age/rush),before=min(1,max(0,a.age-dt)/rush);
    // Close just as fast, but stop the body short of the walker's chest. Never turn across a sidestep.
    const dx=player.x-a.x,dz=player.z-a.z,way=t=>(axis.span+2.3)*t*(.62+.38*t);
    const along=dx*axis.x+dz*axis.z,across=dx*axis.z-dz*axis.x;
    const room=(abs(across)>biteRadius ? min(along,axis.span-way(before)) : along)-clearance;
    const step=min(max(0,room),way(u)-way(before));
    a.vx=axis.x*step/(dt||1);
    a.vz=axis.z*step/(dt||1);
    const goal=lerp(launch.y,axis.y,smooth(.05,.8,way(u)/axis.span));
    a.vy=(goal-a.y)/(dt||1);
    turn(a,axis.yaw,dt,11);
    if(glide(a,dt,.7) && a.age>.08) {
      // Stunned by the trunk it hit.
      Object.assign(a,{vx:-axis.x*2,vz:-axis.z*2,vy:.6,impact:1});
      enter(a,'flinch');
      return;
    }
    return room<=step || a.age>=rush;
  }
  function bite(a) {
    const now=a.animal.muzzle(),{prev}=a,dx=now.x-prev.x,dz=now.z-prev.z;
    const t=clamp(((player.x-prev.x)*dx+(player.z-prev.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const x=prev.x+dx*t,z=prev.z+dz*t,y=lerp(prev.y,now.y,t);
    a.prev=now;
    if(hypot(player.x-x,player.z-z)>biteRadius || y>player.y+.2 || y<player.y-1.25 || !sees(a)) return false;
    if(ctx.hurt({source:a.target,kind:'swoop',x,z,damage:power.damage,knockback:4.2})==='hit') a.hits++;
    return true;
  }
  function screech(a) {
    const {forest}=ctx,d=range(a,player);
    if(!forest?.ctx || forest.muted || d>20) return;
    const pan=((a.x-player.x)*cos(player.yaw)-(a.z-player.z)*sin(player.yaw))/(d||1);
    forest.sound(true,pan,0,.24,2600+a.slot*240,4300,.055*(1-d/20));
    forest.sound(true,pan,.1,.3,4100,2300+a.slot*200,.045*(1-d/20));
  }

  function behave(a,dt,alive,next) {
    a.held=max(0,a.held-dt);
    a.pause=max(0,a.pause-dt);
    if(a.state==='windup') {
      if(alert) aim(a,dt);
      else enter(a,'circle');
    } else if(a.state==='lunge') return dive(a,dt);
    else if(a.state==='recover') {
      // Fan the wings to drift back low, then bank out to rejoin the circle.
      const k=1-exp(-5.5*dt),s=sin(a.launch.yaw),c=cos(a.launch.yaw);
      a.vx+=(c*a.orbit*.6-s*.24-a.vx)*k;
      a.vz+=(-s*a.orbit*.6-c*.24-a.vz)*k;
      a.vy+=((height(a.x,a.z)+1.35-a.y)*4-a.vy)*k;
      glide(a,dt);
      if(alert) turn(a,heading(a,player),dt,3.8*smooth(.06,.4,a.age));
      if(a.age>=low) {
        a.pause=.5+.5*abs(sin(a.time*5));
        enter(a,alert ? 'hunt' : 'circle');
      }
    } else if(a.state==='flinch') {
      a.vx*=exp(-4*dt);
      a.vz*=exp(-4*dt);
      a.vy-=5*dt;
      glide(a,dt,.85);
      if(a.age>.5) enter(a,'recover');
    } else if(alert && !a.held) {
      if(a.state!=='hunt') enter(a,'hunt');
      const d=range(a,player);
      // Widen the angle if the walker keeps turning away.
      const arc=.47+PI*smooth(1.2,2.7,-wait);
      if(a===next && wait<=0 && abs(toFront(a))<arc && d>2.6 && d<6.4 && a.age>.35) {
        wait=beat*(alive.length<3 ? .8 : 1);
        screech(a);
        enter(a,'windup');
        aim(a,dt);
      } else wheel(a,dt,alive,a===next);
    } else {
      if(a.state!=='circle') enter(a,'circle');
      const p=round(a,.55);
      fly(a,p,range(a,p)>6 ? 6 : 3.9,dt,2.6);
    }
  }
  function fall(a,dt) {
    if(a.state!=='dead') {
      enter(a,'dead');
      a.age=2;
    }
    if(a.age>4) return;
    a.vx*=exp(-2.4*dt);
    a.vz*=exp(-2.4*dt);
    a.vy-=10.5*dt;
    glide(a,dt,.19);
  }
  function posture(a,dt,was) {
    const {state,age}=a, tell=state==='windup', strike=state==='lunge';
    a.down=state==='dead' ? smooth(.05,.5,age) : 0;
    const bank=dt ? clamp(wrapPi(a.yaw-was)/(dt*3.4),-1,1) : 0, climb=clamp(a.vy,-3,3);
    a.phase+=dt*(9.4+3*a.alert-5*a.dive+1.5*max(0,climb))*(1-a.down);
    a.bank=damp(a.bank,bank,7,dt);
    a.alert=damp(a.alert,+(tell || state==='hunt'),6,dt);
    a.dive=damp(a.dive,+strike,14,dt);
    a.brake=damp(a.brake,tell ? smooth(.04,.4,age) : state==='recover' ? .9*(1-smooth(.1,.6,age)) : 0,13,dt);
    a.impact=damp(a.impact,state==='flinch' ? 1-smooth(.15,.5,age) : 0,20,dt);
    a.lift=damp(a.lift,.065+.086*a.alert,9,dt);
    a.sweep=.3*a.dive;
    // Fold the wings instead of pushing them through a trunk.
    let tight=0;
    if(range(a,player)<24 && dt) for(const side of [-1,1]) {
      if(solid(a.x+cos(a.yaw)*side*1.35,a.z-sin(a.yaw)*side*1.35,.1)) tight=.8;
    }
    a.tuck=damp(a.tuck,tight,9,dt);
    a.roll=damp(a.roll,(-.7*a.bank+.6*a.impact*a.side)*(1-.5*a.tuck),9,dt);
    a.pitch=damp(a.pitch,-.05-.24*a.brake+.32*a.dive-.29*a.impact-.055*climb*(1-a.dive)+.05*sin(a.phase),9,dt);
    a.look=damp(a.look,strike || range(a,player)>9 ? 0 : clamp(wrapPi(heading(a,player)-a.yaw),-.5,.5),7,dt);
    const {animal:{model,pose},shade,target}=a, d=range(a,player);
    model.position.set(a.x,a.y,a.z);
    pose(a,a.down,d<(light ? 9 : 13)*(ctx.sight ?? 1));
    const floor=height(a.x,a.z),rise=a.y-floor;
    shade.visible=d<30;
    if(shade.visible) {
      const s=sin(a.yaw),c=cos(a.yaw);
      shade.position.set(a.x,floor+.03,a.z);
      shade.rotation.set(-atan2(height(a.x+s*.5,a.z+c*.5)-floor,.5),a.yaw,atan2(height(a.x+c*.5,a.z-s*.5)-floor,.5));
      shade.material.opacity=clamp(.62-.13*rise,.12,.5);
    }
    target.x=a.x+.061*sin(a.yaw);
    target.z=a.z+.061*cos(a.yaw);
    target.y=a.y;
  }
  function update(dt) {
    wait-=dt;
    const alive=flock.filter(a=>a.target.hp>0),called=alert;
    if(!alive.length || !ctx.hostile() || range(player,site)>leash) alert=false;
    else if(alive.some(a=>range(a,player)<(called ? leash : sight+(ctx.tracks?.noise ?? 0)) && sees(a))) {
      alert=true;
      lost=0;
    } else if(called && (lost+=dt)>2.8) alert=false;
    if(alert && !called) {
      wait=.7;
      for(const a of alive) a.held=.12+.17*a.slot;
    }
    const next=nextDiver(alive);
    // Only count time spent lining up. The last flier still needs to come round after its rest.
    if(!next) wait=max(0,wait);
    for(const a of flock) {
      const was=a.yaw;
      let endDive=false;
      a.age+=dt;
      a.water+=dt;
      if(!a.target.hp) fall(a,dt);
      else {
        a.time+=dt;
        endDive=behave(a,dt,alive,next);
      }
      posture(a,dt,was);
      if(a.state==='lunge' && (bite(a) || endDive)) {
        Object.assign(a,{vx:-a.axis.x*4.4,vz:-a.axis.z*4.4,vy:1.55});
        enter(a,'recover');
      }
      a.target.engaged=alert && a.target.hp>0;
    }
    den.pose({...flock[0],y:9},0,range(site,player)<(light ? 9 : 13)*(ctx.sight ?? 1));
  }
  const report=a=>({state:a.state,age:a.age,x:a.x,y:a.y,z:a.z,yaw:a.yaw,hp:a.target.hp,engaged:a.target.engaged,
    attempts:a.attempts,hits:a.hits,locked:a.state==='lunge'||(a.state==='windup'&&a.age>=lock)});
  return {root,targets:flock.map(a=>a.target),obstacles:den.obstacles,activeRadius:34,ready,reset,update,
    members:flock.map(a=>({target:a.target,body:a,state:()=>report(a)})),
    state:()=>({engaged:alert,members:flock.map(report)})};
}
