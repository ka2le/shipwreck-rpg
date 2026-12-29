import {Group,MathUtils} from 'three';
import {smooth,lerp,clamp,wrapPi} from '../../../prototypes/valley-01/util.js';
import {bearing} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {sculpt} from './rig.js';
import {canPursue,foresee,stagger,wander} from '../pursuit.js';
import {strength} from '../might.js';

const {sin,cos,hypot,min,max,abs,atan2,PI}=Math;
const {damp}=MathUtils;
const range=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>atan2(b.x-a.x,b.z-a.z);

export function createEncounter(ctx,site) {
  const {player,height}=ctx;
  const wild=ctx.fullWorld, power=strength(ctx,site,{hp:67,damage:21});
  const lock=wild ? .56 : .414, release=wild ? .84 : 1.045, rest=wild ? 1.3 : 1.59;
  // In the Full world it leaves its garden, circles whoever it has seen and throws from a new side every time. It
  // casts again while they are still pulling the first net off, but has to wind in a net that missed.
  const detect=wild ? 10.5 : 3.67, throwing=wild ? 8.4 : 3.67, leash=22, speed=wild ? 15.5 : 6.9, duck=.16;
  const bound=2.9, landing=.54;
  const root=new Group();
  const spider=sculpt(root,ctx,site), net=spider.net;
  const target={id:site.id+'-weaver',kind:'veilspinner',maxHp:power.hp,radius:.58,bodyRadius:.53,hit,
    get lockIn(){return lock-a.age;}};
  const a={}, aim={}, from={}, flight={};
  let hits,casts,elapsed,alert,again;

  function enter(state) {
    target.state=a.state=state;
    target.engaged=state==='windup'||state==='lunge';
    a.age=a.swept=0;
    a.winded=false;
    if(state==='collect') {again=false; a.leaps=0;}
    from.x=a.x;
    from.z=a.z;
    if(!target.engaged) net.visible=false;
  }
  function reset() {
    Object.assign(a,{x:site.x,z:site.z,yaw:site.yaw-.206,dt:0,time:0,age:0,
      rise:0,down:0,impact:0,side:1,alert:0,charge:0,drive:0,look:0,
      pushX:0,pushZ:0,steadyUntil:-1,pace:0,orbit:1,leaps:0,way:0,sag:0});
    hits=casts=elapsed=0;
    alert=again=false;
    target.hp=target.maxHp;
    enter('collect');
    pose(true);
  }
  function hit({damage,impulse,heavy,glancing,side=1,knockback=2.4,dx=0,dz=0}) {
    if(!ctx.hostile()||!target.hp) return 'miss';
    target.hp=max(0,target.hp-damage);
    a.side=side;
    a.impact=1;
    a.pushX=knockback*dx*.087;
    a.pushZ=knockback*dz*.087;
    if(!target.hp) enter('dead');
    else if(impulse || stagger(ctx,a,heavy,glancing,true)) enter('flinch');
    alert=true;
    return 'hit';
  }
  function turn(goal,dt) {
    a.yaw+=clamp(wrapPi(goal-a.yaw),-dt*5.34,dt*5.34);
  }
  function face(dt) {
    if(a.age<lock) {
      const at=wild ? foresee(a,player,release-a.age+range(a,player)/speed,.75) : player;
      aim.x=at.x;
      aim.z=at.z;
      aim.y=player.y-.481;
    }
    turn(heading(a,aim),dt);
  }
  function knot(radius) {
    const tip=min(.903,range(a,aim)*.82);
    net.visible=true;
    net.scale.setScalar(radius);
    net.rotation.set(0,a.yaw,a.time*5.38,'YXZ');
    net.position.set(a.x+tip*sin(a.yaw),a.y+.832+a.rise,a.z+tip*cos(a.yaw));
  }
  function launch() {
    casts++;
    // Wounded, it throws two in a row.
    again=wild && !again && target.hp<target.maxHp*.5;
    const p=net.position;
    const run=max(.018,range(aim,p));
    Object.assign(flight,{x:p.x,y:p.y,z:p.z,range:run+.447,
      dx:sin(a.yaw),dy:clamp((aim.y-p.y)/run,-.65,.65),dz:cos(a.yaw)});
    enter('lunge');
  }

  // The thrown silk travels along a committed line. Sweep the actual
  // knot's last segment against the player's standing capsule.
  function fly() {
    const p=net.position;
    const x=p.x,y=p.y,z=p.z;
    const t=min(flight.range,speed*a.age);
    const u=t/flight.range;
    const radius=.145+.274*smooth(0,.72,t);
    p.set(flight.x+flight.dx*t,
      flight.y+flight.dy*t+.176*sin(u*PI)-.164*u**4,flight.z+flight.dz*t);
    net.scale.setScalar(radius);
    net.rotation.z=a.time*5.38;
    if(!ctx.clearPath(flight.x,flight.z,p.x,p.z)||p.y<height(p.x,p.z)+.066) return enter('recover');
    const dx=p.x-x,dz=p.z-z;
    const along=clamp(((player.x-x)*dx+(player.z-z)*dz)/(dx*dx+dz*dz||1),0,1);
    const cx=x+dx*along, cz=z+dz*along, cy=lerp(y,p.y,along);
    if(hypot(player.x-cx,player.z-cz)<.27+radius &&
        cy-radius<player.y+.097 && cy+radius>player.y-1.42 &&
        ctx.clearPath(cx,cz,player.x,player.z)) {
      if(ctx.hurt({source:target,x,z,kind:'silk',damage:power.damage,knockback:wild ? 1.6 : 3.85,snare:wild ? .9 : 0})==='hit') {
        hits++;
        again=true;
        a.leaps=0;
      }
      enter('recover');
    } else if(t>=flight.range) enter('recover');
  }
  // Says how far it got.
  function move(x,z) {
    const p=ctx.constrain(x,z,a.x,a.z);
    if(wild) {
      const step=range(a,p);
      if(step>.6 || range(p,player)<1.15 && range(p,player)<range(a,player)) return 0;
      a.x=p.x;
      a.z=p.z;
      return step;
    }
    const k=1/max(1,range(site,p)/.94);
    a.x=lerp(site.x,p.x,k);
    a.z=lerp(site.z,p.z,k);
  }
  function recoil() {
    const t=1-Math.exp(-a.age*9);
    move(from.x+a.pushX*t,from.z+a.pushZ*t);
    if(a.age>.521&&target.hp) enter('recover');
  }
  // Nose in and always the same way round, until something stands in its way. Somebody who turns their back on it
  // gets a moment longer before the net comes.
  function stalk(dt) {
    const d=range(a,player),to=heading(a,player);
    if(a.trail) {
      turn(heading(a,a.trail),dt);
      move(a.x+sin(a.yaw)*4.3*dt,a.z+cos(a.yaw)*4.3*dt);
      return;
    }
    turn(to,dt);
    if(d<3.2) return shy();
    const beside=a.orbit*(d>7.6 ? 1.2 : 4.2),ahead=clamp((d-6.2)*1.7,-3.1,4.6);
    const pace=hypot(beside,ahead),t=dt*min(1,4.8/pace);
    const step=move(a.x+(sin(to)*ahead+cos(to)*beside)*t,a.z+(cos(to)*ahead-sin(to)*beside)*t);
    a.swept+=abs(beside)*t/d;
    if(step<.4*pace*t) {
      a.orbit=-a.orbit;
      a.swept=1;
    }
    const ready=again ? a.age>.1 : a.swept>.6 || a.age>1.6;
    if(ready && d<throwing && abs(wrapPi(to-a.yaw))<.5 && (abs(bearing(player,a))<1 || a.age>2.4)) {
      enter('windup');
      face(dt);
    }
  }
  // A blade within reach. It springs back past one shoulder, twice at most and only onto open ground near its
  // garden, and throws from where it lands if there is room. After that it is out of breath.
  function shy() {
    const away=heading(player,a);
    if(a.leaps<2) for(const [side,off] of [[1,.6],[-1,.6],[1,1.3],[-1,1.3]]) {
      const orbit=side*a.orbit,way=away-off*orbit;
      const land={x:a.x+bound*sin(way),z:a.z+bound*cos(way)},p=ctx.constrain(land.x,land.z);
      if(range(p,land)>.1 || range(site,land)>14 || !ctx.clearPath(a.x,a.z,land.x,land.z)) continue;
      enter('spring');
      Object.assign(a,{way,orbit,leaps:a.leaps+1});
      return;
    }
    enter('recover');
    Object.assign(a,{winded:true,leaps:0});
  }
  function spring(dt) {
    turn(heading(a,player),dt);
    // Cover exactly the open ground surveyed before the leap. A long
    // frame at either end must not carry the spider past that foothold.
    const progress=t=>clamp((t-duck)/(landing-duck),0,1);
    const step=bound*(progress(a.age)-progress(a.age-dt));
    if(step>0) move(a.x+sin(a.way)*step,a.z+cos(a.way)*step);
    if(a.age<landing) return;
    if(!alert) return enter('home');
    if(a.trail) return enter('stalk');
    if(range(a,player)<2.2) return enter('stalk');
    enter('windup');
    face(dt);
  }
  function recover(dt) {
    if(wild) {
      if(a.age<(a.winded ? 1.6 : again ? .43 : rest)) return;
      enter(alert ? 'stalk' : 'home');
      return;
    }
    const back=.51*smooth(0,.49,a.age)*smooth(rest,.68,a.age);
    const home=smooth(.52,rest,a.age);
    move(lerp(from.x,site.x,home)-back*sin(a.yaw),lerp(from.z,site.z,home)-back*cos(a.yaw));
    if(a.age>=rest) enter('collect');
  }
  function pose(reset) {
    const {time,age,state,x,z,dt}=a;
    if(reset) Object.assign(from,{px:x,pz:z});
    a.pace=dt ? damp(a.pace,min(6,hypot(x-from.px,z-from.pz)/dt),9,dt) : 0;
    a.vx=dt ? (x-from.px)/dt : 0;
    a.vz=dt ? (z-from.pz)/dt : 0;
    Object.assign(from,{px:x,pz:z});
    const tell=state==='windup', dead=state==='dead';
    // It ducks before a spring as it does behind a throw, and sits low while it winds in silk or gasps for air.
    const strike=state==='lunge'||(state==='spring' && age<duck);
    const low=wild && state==='recover' ? a.winded ? 1 : .5 : 0;
    a.y=height(x,z);
    a.down=dead?smooth(.045,.639,age):0;
    a.breath=sin(time*2.761)*(1-a.down);
    a.impact=damp(a.impact,0,6.52,dt);
    a.alert=damp(a.alert,+(tell || state==='stalk' || state==='spring'),8,dt);
    a.sag=damp(a.sag,low,7,dt);
    a.charge=damp(a.charge,tell?smooth(.046,.814,age):0,tell?11:21,dt);
    a.drive=damp(a.drive,+strike,strike?24:7,dt);
    const watch=state==='collect'&&range(a,player)<5.2;
    a.look=damp(a.look,watch?clamp(wrapPi(heading(a,player)-a.yaw),-.48,.48):0,8,dt);
    a.rise=.023*a.breath+.129*a.alert+.117*a.charge-.131*a.drive-.139*a.impact-.16*a.sag-.471*a.down;
    a.watering=state==='collect'&&a.age>.18;
    spider.pose(a,reset);
    if(tell) knot(.001+.147*smooth(.278,.919,age));
    target.x=x+.065*sin(a.yaw);
    target.z=z+.065*cos(a.yaw);
    target.y=a.y+.822+a.rise;
  }
  function update(dt) {
    // At the far edge of the clearing only the fan motion reads.
    elapsed+=dt;
    if(dt&&a.state==='collect'&&target.hp&&range(site,player)>15*(ctx.sight ?? 1)&&elapsed<.102) return;
    dt=elapsed;
    elapsed=0;
    a.dt=dt;
    a.age+=dt;
    if(!target.hp) {
      if(a.state!=='dead') {
        enter('dead');
        a.age=1;
      }
      recoil();
    } else {
      a.time+=dt;
      const active=ctx.hostile();
      const near=wild ? alert=canPursue(ctx,a,site,detect,leash,alert) :
        active&&range(site,player)<detect&&ctx.clearPath(a.x,a.z,player.x,player.z);
      if(!active && (target.engaged || a.state==='lunge' || a.state==='windup')) enter('recover');
      if(a.state==='collect') {
        if(near && wild) enter('stalk');
        else if(near) {
          enter('windup');
          face(dt);
        } else turn(site.yaw-.206+.113*sin(a.time*1.22),dt);
      } else if(a.state==='stalk') {
        if(near) stalk(dt);
        else enter('home');
      } else if(a.state==='home') {
        if(near) enter('stalk');
        else if(wander(a,site,2.4,dt,move)<.12) enter('collect');
      } else if(a.state==='windup') {
        if(wild ? !near && a.age<lock : range(site,player)>detect+.62 || !ctx.clearPath(a.x,a.z,player.x,player.z)) {
          enter('recover');
        } else {
          face(dt);
          // One more step after somebody who backs off.
          if(wild && a.age<lock && range(a,player)>5.5) move(a.x+sin(a.yaw)*3.6*dt,a.z+cos(a.yaw)*3.6*dt);
          if(a.age>=release) launch();
        }
      } else if(a.state==='spring') spring(dt);
      else if(a.state==='lunge') fly();
      else if(a.state==='flinch') recoil();
      else recover(dt);
    }
    if(wild && target.hp) target.engaged=alert;
    pose(false);
  }

  function state() {
    return {state:a.state,age:a.age,x:a.x,y:target.y,z:a.z,yaw:a.yaw,hp:target.hp,
      engaged:target.engaged,watering:a.watering,winded:a.winded,casts,hits,
      locked:a.state==='lunge'||(a.state==='windup'&&a.age>=lock)};
  }
  return {root,targets:[target],reset,update,state};
}
