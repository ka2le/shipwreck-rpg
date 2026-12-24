import {CubicBezierCurve3,Group,MathUtils} from 'three';
import {createModel} from './model.js';
import {pose} from './motion.js';
import {createWake} from './wake.js';
import {vec,smoothstep as step} from './sculpt.js';

const {sin,cos,hypot,atan2,abs,min,max}=Math;
const {clamp,damp}=MathUtils;
const delta=a=>atan2(sin(a),cos(a));
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const facing=(a,b)=>atan2(b.x-a.x,b.z-a.z);

export function createEncounter(ctx,site) {
  const {player,height}=ctx;
  const root=new Group(), model=createModel(ctx.quality);
  const wake=createWake(ctx,site,root);
  root.add(model.mesh);
  const target={id:site.id+'-swimmer',kind:'snowkeel',maxHp:168,hit};
  const b={};
  const c=cos(site.yaw),s=sin(site.yaw);
  const heading=site.yaw+atan2(.8,.6);
  const feeding=[-1,1].map(side=>site.point(side*2.66,-side*1.005));
  const next=vec(),tangent=vec();
  let route,destination,locked,spent,hits,attacks;

  // The paths lie wholly inside a smaller concentric ellipse. Keeping
  // all four control points inside also keeps the Bezier hull inside.
  function snowDistance(x,z,margin=0) {
    const dx=x-site.x,dz=z-site.z;
    return hypot((c*dx-s*dz)/(6.7-margin),(s*dx+c*dz)/(5.3-margin));
  }
  function inside(p) {
    const r=max(1,snowDistance(p.x,p.z,1.59));
    return vec(site.x+(p.x-site.x)/r,0,site.z+(p.z-site.z)/r);
  }
  function along(a,angle,d) {
    return {x:a.x+sin(angle)*d,z:a.z+cos(angle)*d};
  }
  function enter(state,duration=0) {
    b.age=0;
    b.duration=duration;
    target.state=b.state=state;
    target.engaged=state==='windup'||state==='lunge';
  }
  function reset() {
    Object.assign(b,feeding[0],{yaw:heading,time:0,turn:0,phase:0,speed:0,
      depth:-.038,flinch:0,side:1,roll:0,pitch:0,stroke:0,bite:0,warning:0});
    destination=hits=attacks=0;
    locked=spent=false;
    target.hp=target.maxHp;
    enter('graze',4.68);
    wake.reset(b);
    update(0);
  }
  function hit({damage,heavy,side}) {
    if(!target.hp || b.depth<-.67) return 'miss';
    target.hp=max(0,target.hp-damage);
    b.flinch=heavy?1:.72;
    b.side=Math.sign(side)||1;
    if(!target.hp) enter('dead');
    else if(!ctx.hostile() && b.state==='graze') enter('dive',.79);
    return 'hit';
  }
  function swim() {
    destination=distance(b,feeding[1])>distance(b,feeding[0])?1:0;
    const end=feeding[destination], endYaw=heading+destination*Math.PI;
    const lead=along(b,b.yaw,3.98);
    const curve=inside(lead);
    if(distance(b,curve)<1.17) curve.copy(inside(site.point(0,destination?2.45:-2.45)));
    route=new CubicBezierCurve3(inside(b),curve,inside(along(end,endYaw,-3.82)),inside(end));
    enter('swim',route.getLength()/1.89);
  }
  function follow(dt) {
    const f=min(1,b.age/b.duration);
    const u=f-.56*sin(2*Math.PI*f)/(2*Math.PI);
    route.getPointAt(u,next);
    route.getTangentAt(u,tangent);
    b.x=next.x; b.z=next.z;
    b.yaw+=clamp(delta(atan2(tangent.x,tangent.z)-b.yaw),-dt*4,dt*4);
    if(f>=1) enter('surface',.77);
  }
  function warning(dt,close) {
    const remaining=b.duration-b.age;
    if(!locked) {
      if(!close) return enter('dive',.79);
      const aim=delta(facing(b,player)-b.yaw);
      b.yaw+=clamp(aim,-4.16*dt,4.16*dt);
      if(remaining<=.58) {
        locked=true;
        // Stop on the same line at the last covered point. Clamping
        // radially would bend a committed charge back toward the player.
        let lo=0,hi=min(4.81,distance(b,player)+.34);
        for(let i=0;i<10;i++) {
          const mid=(lo+hi)/2,p=along(b,b.yaw,mid);
          if(snowDistance(p.x,p.z,1.59)<=1) lo=mid;
          else hi=mid;
        }
        next.set(b.x,0,b.z);
        tangent.set(sin(b.yaw)*lo,0,cos(b.yaw)*lo);
      }
    }
    if(remaining<=0) {
      attacks++;
      spent=false;
      enter('lunge',.54+tangent.length()*.051);
    }
  }
  function plow() {
    const f=min(1,b.age/b.duration), progress=step(f,.055,.985);
    b.x=next.x+tangent.x*progress;
    b.z=next.z+tangent.z*progress;
    const dx=player.x-b.x,dz=player.z-b.z;
    const forward=sin(b.yaw)*dx+cos(b.yaw)*dz;
    const across=cos(b.yaw)*dx-sin(b.yaw)*dz;
    if(!spent && f>.18 && f<.94 && forward>-.23 && forward<1.38 &&
        abs(across)<1.17 && snowDistance(player.x,player.z)<.94 &&
        abs(player.y-height(b.x,b.z)-1.6)<1 &&
        ctx.clearPath(b.x,b.z,player.x,player.z)) {
      spent=true;
      const result=ctx.hurt({source:target,kind:'plow',x:b.x,z:b.z,damage:29,knockback:7.2});
      if(result==='hit') hits++;
    }
    if(f===1) enter('recover',1.53);
  }
  function update(dt) {
    if(!target.hp && b.state!=='dead') {
      enter('dead');
      b.age=4; b.depth=-1.65;
    }
    const beforeX=b.x,beforeZ=b.z,beforeYaw=b.yaw;
    b.time+=dt;
    b.age+=dt;
    const close=ctx.hostile() && snowDistance(player.x,player.z)<.94 &&
      distance(b,player)<5.35 && ctx.clearPath(b.x,b.z,player.x,player.z);
    const alert=b.state==='graze' || (b.state==='swim' && b.age>.75);
    if(!ctx.hostile() && target.engaged) enter('dive',.79);
    else if(close && alert && dt>0) {
      locked=false;
      enter('windup',1.08+abs(delta(facing(b,player)-b.yaw))*.207);
    }
    switch(b.state) {
      case 'windup': warning(dt,close); break;
      case 'lunge': plow(); break;
      case 'graze':
      case 'recover':
        if(b.age>=b.duration) enter('dive',.79);
        break;
      case 'dive':
        if(b.age>=b.duration) swim();
        break;
      case 'swim': follow(dt); break;
      case 'surface':
        b.yaw+=delta(heading+destination*Math.PI-b.yaw)*(1-Math.exp(-dt*9));
        if(b.age>=b.duration) enter('graze',4.68);
        break;
    }
    if(dt) {
      b.flinch=max(0,b.flinch-dt*3.12);
      b.speed=hypot(b.x-beforeX,b.z-beforeZ)/dt;
      b.phase+=dt*(4.8+min(5.3,b.speed*1.63));
      b.turn=damp(b.turn,clamp((b.yaw-beforeYaw)/dt,-1.8,1.8),9,dt);
    }
    b.ground=height(b.x,b.z);
    const fore=along(b,b.yaw,.92),right=along(b,b.yaw+Math.PI/2,.92);
    b.pitch=clamp(atan2(b.ground-height(fore.x,fore.z),.92),-.24,.24);
    b.roll=clamp(atan2(height(right.x,right.z)-b.ground,.92),-.24,.24);
    pose(model,b,dt);
    model.mesh.visible=b.state!=='dead'||b.age<4;
    wake.update(b,dt);

    const projection=(player.x-b.x)*sin(b.yaw)+(player.z-b.z)*cos(b.yaw);
    const contact=along(b,b.yaw,clamp(projection,-.42,.65));
    target.x=contact.x; target.z=contact.z;
    target.y=b.ground+max(.14,.485+b.depth);
    target.radius=b.depth<-.67 ? .14 : .57;
    target.bodyRadius=b.depth<-.46 || !target.hp || b.state==='lunge'?0:.534;
  }
  function state() {
    const {x,z,yaw,age,depth}=b;
    return {x,z,yaw,age,depth,state:b.state,hp:target.hp,engaged:target.engaged,
      locked:locked&&target.engaged,attacks,hits,destination};
  }
  reset();
  return {root,targets:[target],reset,update,state};
}
