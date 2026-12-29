import {Bone,Group,MathUtils,MeshPhysicalMaterial,Skeleton} from 'three';
import {Rand,wrapPi,clamp,smooth,lerp} from '../../../prototypes/valley-01/util.js';
import {v,surface,grain} from '../scavenger/surfaces.js';
import {carapace} from './carapace.js';
import {legs} from './legs.js';
import {den,shade} from './den.js';
import {canPursue,foresee,stagger,wander} from '../pursuit.js';
import {strength} from '../might.js';

const {sin,cos,hypot,min,max,abs,atan2,PI}=Math;
const {damp}=MathUtils;
const range=(p,q)=>hypot(q.x-p.x,q.z-p.z);
const bearing=(p,q)=>atan2(q.x-p.x,q.z-p.z);
const leap=.317;

function sculpt(root,ctx,site) {
  const model=new Group(),bones=[];
  const phone=ctx.quality==='phone',density=phone?.311:ctx.quality==='high'?1.26:.81;
  function joint(name,p,parent=model) {
    const bone=new Bone();
    bone.name=name;
    bone.slot=bones.push(bone)-1;
    bone.position.copy(p);
    bone.rest=p;
    if(parent.isBone) bone.position.sub(parent.rest);
    parent.add(bone);
    return bone;
  }
  const [skin,fur,nacre,lens]=['skin','fur','nacre','lens'].map(part=>surface(true,'spindler '+part+ctx.quality));
  const rig={joint,skin,fur,nacre,lens,random:Rand(2121),phone,density};
  const body=carapace(rig), walk=legs(rig,body.breast);
  model.updateMatrixWorld(true);
  const skeleton=new Skeleton(bones), map=grain(2121,3.8);
  const armour=skin.build('Umber cuticle',{map,bumpMap:map,bumpScale:.0026,roughness:.53},skeleton);
  const hairs=fur.build('Tactile combs',{roughness:.83},skeleton);
  const enamel=lens.build('Teal lenses and copper hooks',{roughness:.19},skeleton);
  const glaze={map,bumpMap:map,bumpScale:.0021,roughness:.47,metalness:.07};
  const shell=nacre.build('Opaline silk gland',glaze,skeleton);
  if(!phone) {
    shell.material.dispose();
    shell.material=new MeshPhysicalMaterial({...glaze,name:shell.name,vertexColors:true,
      iridescence:.53,iridescenceIOR:1.41,iridescenceThicknessMap:map,
      iridescenceThicknessRange:[167,543]});
  }
  armour.castShadow=shell.castShadow=!phone;
  for(const part of [armour,hairs,enamel,shell]) {
    part.boundingSphere.center.set(0,.82,0);
    part.boundingSphere.radius=3.12;
    model.add(part);
  }
  model.name='Spindler';
  root.add(model);
  const wire=den(root,site,phone,map), shadow=shade(root,ctx,walk.feet);

  return {wire,jaws:body.jaws,pose(a,tip,reset) {
    model.position.set(a.x,a.y,a.z);
    model.rotation.y=a.yaw;
    const dx=.69*sin(a.yaw),dz=.69*cos(a.yaw);
    a.slope=clamp((ctx.height(a.x-dx,a.z-dz)-ctx.height(a.x+dx,a.z+dz))/1.38,-.29,.29);
    body.pose(a);
    walk.pose(a,ctx,tip,reset);
    const d=range(a,ctx.player)/(ctx.sight ?? 1);
    hairs.visible=d<(phone?6:11);
    enamel.visible=d<15;
    shadow(a,d<9);
  }};
}

// Closest point of a moving hook edge to the upright walker. A gap
// between the player's flank and both hooks is a clean miss.
function contact(a,b,p,wide) {
  const x=b.x-a.x,z=b.z-a.z;
  const t=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1),0,1);
  const y=lerp(a.y,b.y,t);
  return y>p.y-1.621&&y<p.y+.08&&hypot(a.x+x*t-p.x,a.z+z*t-p.z)<wide;
}

export function createEncounter(ctx,site) {
  const root=new Group(), {player,fullWorld:wild}=ctx, power=strength(ctx,site,{hp:72,damage:28});
  // In the Full world the silk only wakes it. Then it leaves the den, runs its prey down and leaps.
  const [lock,launch,rest,wide]=wild ? [.44,.78,.96,.4] : [.392,.945,1.638,.297];
  const spider=sculpt(root,ctx,site),wire=spider.wire;
  const target={id:site.id+'-hunter',kind:'spindler',radius:.703,bodyRadius:.763,maxHp:power.hp,hit};
  // Keep the eye camera clear of the high gland on a rear approach.
  const abdomen={get bodyRadius(){return target.hp?.612:0}};
  const a={},from={},aim={};
  let connected,hits,elapsed,again;

  function enter(state) {
    target.state=a.state=state;
    target.engaged=state==='stalk'||state==='windup'||state==='lunge';
    a.age=0;
    from.x=a.x;
    from.z=a.z;
    if(state==='windup') {
      aim.x=player.x;
      aim.z=player.z;
    }
  }

  function reset() {
    Object.assign(a,{x:site.x,z:site.z,yaw:site.yaw,time:0,dt:0,stride:0,
      impact:0,side:1,pushX:0,pushZ:0,look:0,vx:0,vz:0,steadyUntil:0,coil:0,flight:0,land:0,
      raise:0,roll:0,alert:0});
    hits=elapsed=0;
    target.hp=target.maxHp;
    connected=false;
    wire.reset();
    enter('listen');
    pose(wire.update(a,player,true).tip,true);
  }

  function hit({damage,impulse,heavy,glancing,side=1,knockback=2.4,dx=0,dz=0}) {
    if(!ctx.hostile()||!target.hp) return 'miss';
    target.hp=max(0,target.hp-damage);
    a.impact=1;
    a.side=side;
    a.pushX=knockback*dx*.112;
    a.pushZ=knockback*dz*.112;
    if(!target.hp || impulse || stagger(ctx,a,heavy,glancing,true)) enter(target.hp?'flinch':'dead');
    else if(wild && a.state==='listen') enter('stalk');
    return 'hit';
  }

  function move(x,z) {
    const p=ctx.constrain(x,z,a.x,a.z);
    if(wild) {
      if(range(site,p)<26 && range(p,player)>min(.95,range(a,player))) { a.x=p.x; a.z=p.z; }
      return;
    }
    const k=1/max(1,range(site,p)/2.429);
    a.x=lerp(site.x,p.x,k);
    a.z=lerp(site.z,p.z,k);
  }

  function turn(goal,speed) {
    a.yaw+=clamp(wrapPi(goal-a.yaw),-a.dt*speed,a.dt*speed);
  }

  function animate(hostile,tripped) {
    const {state,age}=a;
    if(!target.hp||state==='flinch') {
      if(!target.hp&&state!=='dead') {
        enter('dead');
        a.age=1;
      }
      const kick=1-Math.exp(-age*10);
      move(from.x+a.pushX*kick,from.z+a.pushZ*kick);
      if(age>(wild ? .4 : .491)&&target.hp) enter(wild && hostile ? 'stalk' : 'recover');
    } else if(!hostile&&target.engaged) {
      enter('recover');
    } else if(wild && (state==='listen'||state==='stalk'||state==='return')) {
      roam(tripped);
    } else if(state==='listen') {
      turn(site.yaw,3.25);
      if(hostile&&(tripped||range(site,player)<2.414)&&ctx.clearPath(a.x,a.z,player.x,player.z)) {
        enter('windup');
      }
    } else if(state==='windup') {
      if(age<lock) {
        Object.assign(aim,wild ? foresee(a,player,launch-age+.2,.55) : {x:player.x,z:player.z});
        // Make room for the high foreclaws if the walker is already on
        // the line. The sideways escape still starts at the same instant.
        if(wild) {
          const step=clamp((range(a,player)-2.94)*7,-3.6,5)*a.dt;
          move(a.x+sin(a.yaw)*step,a.z+cos(a.yaw)*step);
          from.x=a.x;
          from.z=a.z;
        }
      }
      if(!wild || age<lock) turn(bearing(wild ? a : site,aim),wild ? 6.4 : 5.24);
      const rock=wild?.153*smooth(lock,launch,age):.186*smooth(.074,.801,age);
      move(from.x-rock*sin(a.yaw),from.z-rock*cos(a.yaw));
      if(age>=launch) {
        a.travel=clamp(range(a,aim)-1.079,0,wild ? 5.2 : 2.52);
        connected=false;
        enter('lunge');
      }
    } else if(state==='lunge') {
      const advance=smooth(0,.248,age)*a.travel;
      const x=from.x+sin(a.yaw)*advance, z=from.z+cos(a.yaw)*advance;
      if(hypot(player.x-x,player.z-z)>.991) move(x,z);
    } else if(wild) {
      if(age>.6) turn(bearing(a,player),2.4);
      if(age>=rest) enter(hostile ? 'stalk' : 'return');
    } else {
      // Stay within reach for a riposte before scuttling back to the line.
      const t=smooth(.607,rest,age);
      move(lerp(from.x,site.x,t),lerp(from.z,site.z,t));
      if(age>.724) turn(site.yaw,3.81);
      if(age>=rest) enter('listen');
    }
  }

  // It holds the strand until somebody touches it or comes close, and goes back to it when the prey is gone.
  function roam(tripped) {
    if(a.state==='listen') {
      turn(site.yaw,3.25);
      // Wait behind the silk. Ordinary footfalls turn its head but only a
      // tug, a weapon, an alarm or somebody inside the line breaks cover.
      if(!tripped && range(site,player)>2.43 && !(ctx.tracks?.noise>3.2)) return;
    }
    const hunting=canPursue(ctx,a,site,tripped ? 12 : 7.5,24,target.engaged);
    if(hunting && a.state!=='stalk') return enter('stalk');
    if(a.state==='stalk') {
      if(!hunting) return enter('return');
      const goal=a.trail??player, d=range(a,player), off=abs(wrapPi(bearing(a,goal)-a.yaw));
      turn(bearing(a,goal),5.6);
      if(a.trail || d>3.6) {
        const step=min(6.6,1+a.age*11)*smooth(1.2,.3,off)*a.dt;
        move(a.x+sin(a.yaw)*step,a.z+cos(a.yaw)*step);
      } else if(off<.4) {
        again=false;
        enter('windup');
      }
    } else if(a.state==='return' && wander(a,site,2.4,a.dt,move,3)<.12) {
      if(abs(wrapPi(site.yaw-a.yaw))<.05) {
        a.x=site.x;
        a.z=site.z;
        enter('listen');
      } else turn(site.yaw,2.6);
    }
  }

  function pose(thread,reset) {
    const {age,time,state,x,z,dt}=a;
    const lunge=state==='lunge', listen=state==='listen';
    a.down=state==='dead'?smooth(.032,.661,age):0;
    a.y=ctx.height(x,z);
    a.breath=sin(time*2.813)*(1-a.down);
    a.impact=damp(a.impact,0,6.52,dt);
    const attention=listen?smooth(10.5,4.7,range(a,player)):0;
    a.alert=damp(a.alert,target.engaged?1:attention,6,dt);
    a.look=damp(a.look,attention*clamp(wrapPi(bearing(a,player)-a.yaw),-.54,.54),8,dt);
    const running=state==='stalk'||state==='return';
    const pace=running?smooth(.42,4,hypot(a.vx,a.vz)):0;
    a.roll=damp(a.roll,pace*sin(a.stride*2*PI),21,dt);
    if(state==='windup') {
      a.coil=smooth(.044,launch,age);
      a.raise=smooth(.052,lock,age);
    } else if(lunge) {
      a.coil=1-smooth(0,.098,age);
      a.raise=1-smooth(.009,.151,age);
    } else {
      a.coil=damp(a.coil,0,9,dt);
      a.raise=damp(a.raise,0,9,dt);
    }
    a.flight=lunge?sin(PI*smooth(0,leap,age)):damp(a.flight,0,11,dt);
    a.land=lunge?smooth(.177,.311,age):damp(a.land,0,4.32,dt);
    a.rise=.027*a.breath-.105*a.coil+.061*a.raise+.392*a.flight-.137*a.land-.085*a.impact-.39*a.down
      +.052*pace*cos(a.stride*4*PI)+.032*attention;
    spider.pose(a,thread,reset);
    target.x=x;
    target.y=a.y+.741+a.rise;
    target.z=z;
    abdomen.x=x-1.08*sin(a.yaw);
    abdomen.z=z-1.08*cos(a.yaw);
  }

  function update(dt) {
    elapsed+=dt;
    const d=range(site,player);
    if(dt&&a.state==='listen'&&target.hp&&d>13&&elapsed<.113) return;
    a.dt=elapsed;
    elapsed=0;
    if(target.hp) a.time+=a.dt;
    a.age+=a.dt;
    const {tip,tripped}=wire.update(a,player,d<17);
    const {x,z,yaw}=a;
    animate(ctx.hostile(),tripped);
    const moved=hypot(a.x-x,a.z-z)+abs(a.yaw-yaw)*1.329;
    a.vx=a.dt ? (a.x-x)/a.dt : 0;
    a.vz=a.dt ? (a.z-z)/a.dt : 0;
    a.stride+=moved/1.26+(a.state==='windup'?a.dt*2.745:0);
    pose(tip,false);
    if(a.state!=='lunge') return;
    if(!connected&&a.age>.052&&spider.jaws.some(({points:[u,w,t],last})=>
        contact(u,w,player,wide)||contact(w,t,player,wide)||contact(last,t,player,wide))&&
        ctx.clearPath(a.x,a.z,player.x,player.z)) {
      connected=true;
      if(ctx.hurt({source:target,x:a.x,z:a.z,kind:'fang',damage:power.damage,knockback:4.7})==='hit') hits++;
    }
    if(a.age>=leap) {
      // Badly hurt, it leaps again from where it lands.
      if(wild && !again && target.hp<target.maxHp*.5 && range(a,player)<5.5) {
        again=true;
        enter('windup');
        a.age=.2;
      } else enter('recover');
    }
  }
  return {root,targets:[target],obstacles:[abdomen,...wire.obstacles],reset,update,state:()=>({
    state:a.state,age:a.age,x:a.x,y:target.y,z:a.z,yaw:a.yaw,hp:target.hp,engaged:target.engaged,
    locked:a.state==='lunge'||a.state==='windup'&&a.age>=lock,hits,vibration:wire.tension()
  })};
}
