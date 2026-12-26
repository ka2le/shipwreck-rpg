import {Group, MathUtils, RepeatWrapping, SRGBColorSpace, TextureLoader, Texture} from 'three';
import {bat} from './bat.js';
import {roost} from './roost.js';
import {lerp, smooth, wrapPi} from '../../../prototypes/valley-01/util.js';

const {sin,cos,hypot,atan2,min,max,PI}=Math;
const {clamp,damp}=MathUtils;
const range=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>atan2(b.x-a.x,b.z-a.z);
const warning=.92, lock=.49, rush=.74, rest=1.27;

function maps() {
  const ready=[];
  function paint(url,pixel) {
    // Keep a coloured fallback for headless simulation and interrupted loads.
    if (typeof document==='undefined') return null;
    const texture=new Texture(new ImageData(Uint8ClampedArray.from(pixel),1,1));
    texture.colorSpace=SRGBColorSpace;
    texture.wrapS=texture.wrapT=RepeatWrapping;
    texture.needsUpdate=true;
    ready.push(new TextureLoader().loadAsync(url.href).then(map=>{
      map.colorSpace=SRGBColorSpace;
      map.wrapS=map.wrapT=RepeatWrapping;
      map.anisotropy=4;
      texture.copy(map);
    },()=>{}));
    return texture;
  }
  const scale=paint(new URL('./calcite.webp',import.meta.url),[182,182,178,255]);
  const skin=paint(new URL('./patagium.webp',import.meta.url),[171,91,125,221]);
  return {scale,skin,ready:Promise.all(ready)};
}

export function createEncounter(ctx,site) {
  const {player,height}=ctx;
  const notice=ctx.fullWorld ? 6.85 : 3.29;
  const radius=notice+.67;
  const {scale,skin,ready}=maps();
  const root=new Group();
  const den=roost(site,ctx.quality==='phone',scale,ctx.fullWorld);
  const animal=bat(ctx.quality,skin);
  root.add(den.root,animal.model);
  const target={id:site.id+'-flier',kind:'singlewing',radius:.36,bodyRadius:0,maxHp:62,hit};
  const a={}, launch={}, aim={}, axis={};
  const c=cos(site.yaw),s=sin(site.yaw);
  const depth=p=>s*(p.x-site.x)+c*(p.z-site.z);
  const open=p=>depth(p)>-.43 && ctx.clearPath(a.x,a.z,p.x,p.z);
  let spent, attempts, hits, prev;

  function enter(state) {
    target.state=a.state=state;
    target.engaged=state==='windup'||state==='lunge';
    a.age=0;
    Object.assign(launch,{x:a.x,y:a.y,z:a.z,yaw:a.yaw});
  }
  function turn(goal,dt,rate=8) {
    a.yaw+=clamp(wrapPi(goal-a.yaw),-rate*dt,rate*dt);
  }
  function fly(x,z) {
    // Keep a crosswise pass out of the rear wall, even if the player
    // turns up beside one of the rock supports.
    const lift=max(0,-.478-depth({x,z}));
    const dx=x-site.x+s*lift,dz=z-site.z+c*lift;
    const scale=max(1,hypot(dx,dz)/radius);
    a.x=site.x+dx/scale;
    a.z=site.z+dz/scale;
  }
  // Clearance for the long outer hook along the direction of the span.
  // In a tight turn raise the wrist, letting the fingers clear the lip.
  function clearance() {
    const yaw=a.yaw-site.yaw-.27-.25*a.dive-a.sweep;
    const x=c*(a.x-site.x)-s*(a.z-site.z),z=depth(a);
    const spread=(.31+.23*a.dive)*smooth(.14,1.9,x*x+z*z);
    let reach=4;
    for (const angle of [yaw-spread,yaw,yaw+spread]) {
      const along=-x*cos(angle)+z*sin(angle);
      const side=Math.sqrt(along*along+(radius+.13)**2-x*x-z*z)-along;
      const rear=(z+1.33)/max(.001,-sin(angle));
      reach=min(reach,side,rear);
    }
    return smooth(3.6,1.22,reach);
  }
  function circle() {
    const p=site.point(1.13*cos(a.theta),.85+.735*sin(a.theta));
    p.y+=1.55+.193*sin(a.theta*2+.66)+.07*sin(a.phase-1.6);
    p.yaw=site.yaw+atan2(-1.13*sin(a.theta),.735*cos(a.theta));
    return p;
  }
  function reset() {
    Object.assign(a,{theta:-.463,phase:-.076,time:0,water:0,look:0,brake:0,alert:0,lift:.065,
      dive:0,bank:0,pitch:-.062,roll:-.123,tuck:0,impact:0,side:1,hitX:0,hitZ:0});
    Object.assign(a,circle());
    spent=false;
    attempts=hits=0;
    target.hp=target.maxHp;
    enter('circle');
    update(0);
  }
  function hit({damage,glancing,heavy,side=1,knockback=2.4,dx=0,dz=0}) {
    if (!ctx.hostile() || !target.hp || !open(player)) return 'miss';
    target.hp=max(0,target.hp-damage);
    a.side=side;
    a.hitX=knockback*dx;
    a.hitZ=knockback*dz;
    if(!target.hp) enter('dead');
    else if(!ctx.fullWorld || heavy || (!glancing && a.state!=='lunge')) enter('flinch');
    return 'hit';
  }

  // Pull up over the entrance and track the visitor with the ears.
  // Stop tracking before release, leaving a clear sidestep window.
  function windup(dt) {
    if (a.age<=lock && range(player,site)<notice) Object.assign(aim,{x:player.x,z:player.z});
    const p=site.point(.147,-.053);
    const k=smooth(0,warning,a.age);
    a.x=lerp(launch.x,p.x,k)+.204*sin(PI*k)*c;
    a.z=lerp(launch.z,p.z,k)-.204*sin(PI*k)*s;
    a.y=lerp(launch.y,p.y+2.234,k)+.109*sin(PI*k);
    turn(heading(a,aim),dt,10);
    if (a.age<warning) return;
    attempts++;
    spent=false;
    const yaw=heading(a,aim);
    Object.assign(axis,{x:sin(yaw),z:cos(yaw),span:range(a,aim),side:sin(yaw-site.yaw)<-.48?-1:1});
    enter('lunge');
    prev=animal.muzzle();
  }
  function sweep() {
    const now=animal.muzzle();
    const dx=now.x-prev.x,dz=now.z-prev.z;
    const t=clamp(((player.x-prev.x)*dx+(player.z-prev.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const x=prev.x+dx*t,z=prev.z+dz*t,y=lerp(prev.y,now.y,t);
    prev=now;
    if (spent || hypot(player.x-x,player.z-z)>.469 ||
      y>player.y+.161 || y<player.y-1.14 || !open(player)) return;
    spent=true;
    if (ctx.hurt({source:target,kind:'swoop',x,z,damage:23,knockback:4.2})==='hit') hits++;
  }
  function swoop(dt) {
    // Spiral down around a fixed line, shoot through the locked point,
    // then bank hard across the visitor's back to shed speed.
    const k=min(1,a.age/rush), u=min(1,k/.792);
    const post=smooth(.68,1,k);
    const station=axis.span*(u*u*(2.27-1.27*u))+.252*post;
    const lean=.57*sin(PI*u)**2;
    const side=axis.side*(lean*sin(u*PI*2.15)-.756*post);
    const x=launch.x+axis.x*station+axis.z*side;
    const z=launch.z+axis.z*station-axis.x*side;
    const floor=height(x,z);
    if (hypot(a.x-x,a.z-z)>.0001) turn(atan2(x-a.x,z-a.z),dt,11);
    fly(x,z);
    a.y=lerp(launch.y,floor+1.23,smooth(.023,.74,k))+lean*.53*cos(u*PI*2.15)-.165*post;
  }
  function recover(dt) {
    const u=smooth(0,rest,a.age);
    const x=lerp(launch.x,site.x+axis.x*1.21,u)-axis.side*axis.z*1.068*sin(PI*u);
    const z=lerp(launch.z,site.z+axis.z*1.21,u)+axis.side*axis.x*1.068*sin(PI*u);
    if (hypot(a.x-x,a.z-z)>.0001) turn(atan2(x-a.x,z-a.z),dt);
    fly(x,z);
    a.y=lerp(launch.y,height(x,z)+1.4,u)-.26*sin(PI*u);
    if (a.age>=rest) enter('return');
  }
  function recoil(dead) {
    const push=(1-Math.exp(-7*a.age))*.132;
    const x=launch.x+a.hitX*push, z=launch.z+a.hitZ*push;
    fly(x,z);
    const floor=height(a.x,a.z);
    const t=a.age;
    a.y=max(floor+.193,launch.y+.63*t-5.8*t*t);
    if (!dead && t>.41) enter('return');
  }
  function update(dt) {
    a.age+=dt;
    a.water+=dt;
    const was=a.yaw;
    if (!target.hp) {
      if (a.state!=='dead') {
        enter('dead');
        a.age=1;
      }
      recoil(true);
    } else {
      a.time+=dt;
      a.phase+=dt*(10.3+3.1*a.alert-5.9*a.dive);
      const near=ctx.hostile() && range(player,site)<notice && open(player);
      if (target.engaged && (!ctx.hostile() ||
        (a.state==='windup' && (range(player,site)>notice+.45 || !open(player))))) enter('return');
      if (a.state==='windup') windup(dt);
      else if (a.state==='lunge') swoop(dt);
      else if (a.state==='recover') recover(dt);
      else if (a.state==='flinch') recoil(false);
      else {
        a.theta+=dt*(1.46+.33*sin(a.time*1.94));
        const p=circle();
        const k=a.state==='circle'?1:smooth(0,.82,a.age);
        a.x=lerp(launch.x,p.x,k);
        a.z=lerp(launch.z,p.z,k);
        a.y=lerp(launch.y,p.y,k);
        turn(p.yaw,dt);
        if (a.state==='return' && k===1) enter('circle');
        if (near && (a.state==='circle'||a.age>.374)) {
          Object.assign(aim,{x:player.x,z:player.z});
          enter('windup');
        }
      }
    }

    const down=a.state==='dead'?smooth(.074,.608,a.age):0;
    const tell=a.state==='windup', strike=a.state==='lunge', flinch=a.state==='flinch';
    const curve=strike ? sin(2*PI*a.age/rush) : 0;
    const bank=dt ? clamp(wrapPi(a.yaw-was)/(dt*4),-1,1) : 0;
    a.bank=damp(a.bank,bank,10,dt);
    a.alert=damp(a.alert,+tell,8,dt);
    a.dive=damp(a.dive,+strike,14,dt);
    a.brake=damp(a.brake,tell ? smooth(.09,.67,a.age) : 0,14,dt);
    a.impact=damp(a.impact,flinch ? 1-smooth(.11,.41,a.age) : 0,24,dt);
    a.lift=damp(a.lift,.065+.086*a.alert+.19*a.dive*curve,9,dt);
    const out=(a.x-site.x)*sin(a.yaw)+(a.z-site.z)*cos(a.yaw);
    a.sweep=.59*smooth(1.59,3.54,range(site,a))*smooth(-1.28,1.96,out);
    a.tuck=damp(a.tuck,clearance(),24,dt);
    const roll=-.08+.31*a.bank+.51*a.dive*curve+.66*a.impact*a.side;
    a.roll=damp(a.roll,lerp(roll,-.39,a.tuck),13,dt);
    a.pitch=damp(a.pitch,-.046-.21*a.alert+.29*a.dive-.29*a.impact+.065*sin(a.phase),9,dt);
    const gaze=tell?aim:player;
    a.look=damp(a.look,strike||range(gaze,a)>5?0:clamp(wrapPi(heading(a,gaze)-a.yaw),-.42,.42),8,dt);
    animal.model.position.set(a.x,a.y,a.z);
    const details=range(a,player)<(ctx.quality==='phone'?9:13)*(ctx.sight ?? 1);
    animal.pose(a,down,details);
    den.pose(a,down,details);
    if (strike) {
      sweep();
      if (a.age>=rush) enter('recover');
    }
    target.x=a.x+.061*sin(a.yaw);
    target.z=a.z+.061*cos(a.yaw);
    target.y=a.y;
  }
  function state() {
    return {state:a.state,age:a.age,x:a.x,y:a.y,z:a.z,yaw:a.yaw,hp:target.hp,
      engaged:target.engaged,attempts,hits,locked:a.state==='lunge'||(a.state==='windup'&&a.age>=lock)};
  }
  return {root,targets:[target],obstacles:den.obstacles,ready,reset,update,state};
}
