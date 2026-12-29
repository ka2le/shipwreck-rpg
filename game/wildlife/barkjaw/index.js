import {Group, MathUtils} from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {rigBarkjaw} from './motion.js';
import {willow} from './willow.js';
import {foresee,shoveStep} from '../pursuit.js';
import {createBand} from '../band.js';
import {strength} from '../might.js';

const {sin,cos,hypot,atan2,abs,min,max,PI} = Math;
const {smoothstep,clamp,damp} = MathUtils;
const angle = a => atan2(sin(a),cos(a));
const facing = (a,b) => atan2(b.x-a.x,b.z-a.z);
const range = (a,b) => hypot(a.x-b.x,a.z-b.z);
const guard = new Set(['defend','windup','lunge','recover']);

// One cutting per animal. They take turns watching the approach while the
// other's head is locked to the stem. A cut through the flank breaks the hold.
export function createEncounter(ctx, site) {
  const root = new Group(), {player} = ctx;
  let time, alarm, flee, defender;
  // In the Full world the lookout can leave the other animal at its willow.
  const power=strength(ctx,site,{hp:155,damage:29});
  const warning=ctx.fullWorld ? .74 : .83, lock=ctx.fullWorld ? .43 : .44, rest=ctx.fullWorld ? .95 : 1.41;
  let pack;
  const models=[ctx.barkjaw,clone(ctx.barkjaw)];
  const pair = [-1,1].map((side,i) => {
    const home = site.point(side*1.98,-.45);
    const tree = site.point(side*1.04,1.065);
    const yaw = facing(home,tree);
    const food = willow(tree,yaw,side,site.seed+i,ctx);
    const rig = rigBarkjaw(models[i],i);
    root.add(food.root,rig.model);
    const a = {side,i,slot:i,home,tree,food,rig,heading:yaw,
      lookout:site.point(side*1.36,-.77), hide:site.point(side*2.35,-2.61)};
    a.target = {
      id:site.id+'-'+(i+1), kind:'barkjaw', maxHp:power.hp, radius:.93, bodyRadius:.8,
      get lockIn(){return lock-a.age;},
      hit({damage,heavy,glancing,impulse,dx,dz,knockback}) {
        if (!ctx.hostile() || a.target.hp<=0) return 'miss';
        a.provoked=true;
        a.target.hp = max(0,a.target.hp-damage);
        alarm = 5.3;
        a.pain = heavy ? 1 : .72;
        if(impulse) a.shove={vx:dx*knockback,vz:dz*knockback};
        a.shock += damage;
        if (ctx.fullWorld) {
          // A badly wounded animal falls back. Its mate stays to defend
          // the willow instead of abandoning the entire feeding ground.
          if(a.shock>max(84,power.hp*.42)) {a.withdraw=2.1;a.shock=0;}
        } else if (a.shock > 53 || a.target.hp < 60) flee = 6.4;
        const committed=a.state==='lunge' || (a.state==='windup' && a.age>=lock);
        if (!a.target.hp) enter(a,'dead');
        else if (flee>0 || a.withdraw>0) enter(a,'retreat');
        else if (!glancing && (heavy || !committed && (!ctx.fullWorld || a.shock<=20))) enter(a,'recoil');
        return 'hit';
      }
    };
    return a;
  });

  function enter(a,state) {
    if (a.state===state) return;
    a.state = state;
    a.age = 0;
    if (state==='lunge') a.struck=false;
  }

  function reset(some=pair) {
    time = alarm = flee = 0;
    defender = null;
    for (const a of some) {
      const watch = !!a.i;
      const p = watch ? a.lookout : a.home;
      a.target.hp = a.target.maxHp;
      Object.assign(a,{x:p.x,z:p.z,yaw:watch ? site.yaw-a.side*.69 : a.heading,
        state:watch?'lookout':'strip', age:0, pain:0, shock:0, struck:false,withdraw:0,shove:null,
        time:a.i*2.6, rush:0, aim:0, stride:0, fresh:true, gaze:0,
        brace:+!watch, unfurl:+!watch, close:+!watch});
    }
    if(!pack) update(0);
    else for(const a of some) updateOne(a,0);
  }

  function turn(a,yaw,dt) {
    const off=angle(yaw-a.yaw), most=(target(a) ? 3.9 : 2.35)*dt;
    a.yaw += clamp(off,-most,most);
    return abs(off);
  }
  const target=a=>a.awake && a.state!=='retreat';

  function walk(a,goal,speed,dt,stop=0) {
    const d = range(a,goal);
    if (d<=stop+.001 || !dt) return;
    const t = min(speed*dt,d-stop)/d;
    let x = a.x+(goal.x-a.x)*t, z = a.z+(goal.z-a.z)*t;
    const partner = pair[1-a.i];
    // Keep both bodies in the browse patch. Allow a route between the
    // saplings for the sentry and the player.
    for (const p of [pair[0].tree,pair[1].tree,partner,player]) {
      const r = p===partner ? 1.53 : p===player ? 1.33 : .86;
      const dx=x-p.x, dz=z-p.z, len=hypot(dx,dz);
      if (len>=r || len<.0001) continue;
      const shift = min(speed*dt,r-len)/len;
      x+=dx*shift;
      z+=dz*shift;
    }
    const next=ctx.constrain(x,z,a.x,a.z);
    if (range(next,site)<(pack?24:3.89)) {
      a.x=next.x;
      a.z=next.z;
    }
  }

  function selectDefender() {
    if (!ctx.hostile() || flee>0) return null;
    if (defender && (['lunge','recover'].includes(defender.state) || (defender.state==='windup' && defender.age>=lock)))
      return defender;
    const near = pair.some(a=>a.target.hp && (range(a,player)<2.33 || (a.state==='strip' && range(a.tree,player)<1.55)));
    if (!near && (!alarm || range(player,site)>4.4)) return null;
    const available=a=>a.target.hp && a.state!=='recoil' && !a.withdraw;
    if (defender && available(defender)) return defender;
    const awake = pair.filter(available);
    return awake.find(a=>!['strip','brace','unfold'].includes(a.state)) ||
      awake.find(a=>a.age>.69) || null;
  }

  function updateOne(a,dt) {
    if (a.state==='dead' && a.age>=.9) return;
    a.age+=dt;
    a.time+=dt;
    a.withdraw=max(0,a.withdraw-dt);
    a.shock=max(0,a.shock-dt*7);
    a.pain=max(0,a.pain-dt*2.41);
    if(pack) shoveStep(a,dt,(dx,dz)=>pack.move(a,a.x+dx,a.z+dz));
    const x=a.x, z=a.z, yaw=a.yaw;
    const d=range(a,player), towards=facing(a,player);
    let brace=0, unfurl=0, close=0, swing=0, gaze=0, thrust=0;
    if (!a.target.hp) {
      enter(a,'dead');
    } else if (flee>0 || a.withdraw>0) {
      enter(a,'retreat');
      if(pack) {
        // Out of the sword's reach, eyes on it.
        turn(a,towards,dt);
        if(d<5.5) pack.move(a,a.x-sin(towards)*2.9*dt,a.z-cos(towards)*2.9*dt);
      } else {
        walk(a,a.hide,2.1,dt);
        turn(a,range(a,a.hide)>.65 ? facing(a,a.hide) : towards,dt);
      }
      gaze=clamp(angle(towards-a.yaw),-.31,.31);
    } else if (a.state==='recoil' && a.age<.49) {
      unfurl=.65;
      brace=.68;
    } else if (pack ? !ctx.ring?.safe && (a.awake || ['windup','lunge','recover'].includes(a.state)) : a===defender) {
      if (!guard.has(a.state)) enter(a,'defend');
      if (a.state==='defend' && pack) {
        unfurl=.31;
        if (pack.hunt(a,dt,(yaw,dt)=>turn(a,yaw,dt))) enter(a,'windup');
      } else if (a.state==='defend') {
        turn(a,towards,dt);
        if (d>2.02) walk(a,player,1.88,dt,2.02);
        unfurl=.31;
        if (d<2.22 && abs(angle(towards-a.yaw))<.24 && a.age>.22) enter(a,'windup');
      } else if (a.state==='windup') {
        // Commit the aim before striking. Stepping sideways or backing out
        // now clears the actual animated hooks.
        if (a.age<lock) {
          a.aim=towards;
          if(pack) {
            const mark=foresee(a,player,warning-a.age+.3,.45), step=min(5,(d-2.05)*7)*dt;
            a.aim=mark.yaw;
            a.rush=clamp(mark.gap-1.95,0,3.2);
            if(step>0) pack.move(a,a.x+sin(a.yaw)*step,a.z+cos(a.yaw)*step,1.75);
          }
        }
        if(pack || a.age<lock) turn(a,a.aim,dt);
        brace=1;
        unfurl=1;
        swing=-a.side*smoothstep(a.age,0,.68);
        if (a.age>=warning) enter(a,'lunge');
      } else if (a.state==='lunge') {
        const k=smoothstep(a.age,0,.43);
        swing=a.side*(2*k-1);
        thrust=sin(PI*k);
        if(pack) {
          const step=a.rush*(smoothstep(a.age,0,.34)-smoothstep(a.age-dt,0,.34));
          pack.move(a,a.x+sin(a.yaw)*step,a.z+cos(a.yaw)*step,1.5);
        }
        brace=unfurl=1;
        if (a.age>=.43) enter(a,'recover');
      } else {
        const k=1-smoothstep(a.age,0,.65);
        swing=a.side*k;
        brace=unfurl=k;
        if (a.age>rest) { pack?.rest(a); enter(a,'defend'); }
      }
    } else {
      const cycle=(time+3.45+9*a.i)%18;
      const feeding=cycle<8.5;
      const goal=feeding?a.home:a.lookout;
      const look=site.yaw-a.side*.69;
      const far=pack && range(a,goal)>1.6;
      turn(a,far ? facing(a,goal) : feeding?a.heading:look,dt);
      walk(a,goal,far ? 2.3 : 1.09,dt);
      if (range(a,goal)>.018 || abs(angle(a.yaw-(feeding?a.heading:look)))>.1) {
        enter(a,'walk');
      } else if (!feeding) {
        enter(a,'lookout');
        gaze=d<5.4?clamp(angle(towards-a.yaw),-.33,.33):.275*sin(time*1.09+a.side);
      } else {
        if (!['brace','unfold','strip'].includes(a.state)) enter(a,'brace');
        if (a.state==='brace' && a.age>.69) enter(a,'unfold');
        if (a.state==='unfold' && a.age>.62) enter(a,'strip');
        brace=1;
        unfurl=+(a.state!=='brace');
        close=+(a.state==='strip');
      }
    }

    const down=a.state==='dead' ? smoothstep(a.age,0,.86) : 0;
    const distance=hypot(a.x-x,a.z-z,.43*(a.yaw-yaw));
    const walking=dt>0 ? min(1,distance/(dt*1.1)) : 0;
    a.stride=damp(a.stride,walking,14,dt);
    a.gaze=damp(a.gaze,gaze,6,dt);
    a.brace=damp(a.brace,brace,6,dt);
    a.unfurl=damp(a.unfurl,unfurl,6.8,dt);
    a.close=damp(a.close,close,8.35,dt);
    const chew=time*5.2+a.i*PI;
    const pull=a.close*(.5-.5*cos(chew));
    const jaw=a.rig.pose(ctx,a,time,{
      dt,fresh:a.fresh,stride:a.stride,
      brace:a.brace,unfurl:a.unfurl,close:a.close,chew:sin(chew)*a.close,
      pull,bite:sin(chew+.9)*a.close,swing,thrust,gaze:a.gaze,flinch:a.pain,down
    });
    a.fresh=false;
    a.food.strip(time,chew,pull,a.close,jaw);
    const target=a.target;
    target.state=a.state;
    target.engaged=a.state==='windup'||a.state==='lunge'||a.state==='defend';
    target.x=a.x+(jaw.x-a.x)*.31;
    target.z=a.z+(jaw.z-a.z)*.31;
    target.y=ctx.height(a.x,a.z)+1;
    if (a.state==='lunge' && !a.struck && a.rig.touches(player) && (!pack || ctx.clearPath(a.x,a.z,player.x,player.z))) {
      a.struck=true;
      ctx.hurt({source:target, kind:'sweep', x:target.x,z:target.z,damage:power.damage,knockback:5.7});
    }
  }

  function tick(dt) {
    time+=dt;
    alarm=max(0,alarm-dt);
    flee=max(0,flee-dt);
  }
  function update(dt) {
    tick(dt);
    defender=selectDefender();
    for (const a of pair) updateOne(a,dt);
  }
  const report=a=>({id:a.target.id, x:a.x,z:a.z, yaw:a.yaw,state:a.state,age:a.age,
    hp:a.target.hp,engaged:a.target.engaged,grip:a.close,locked:a.state==='lunge'||(a.state==='windup'&&a.age>=lock)});
  const obstacles=pair.map(a=>({...a.tree,bodyRadius:.125}));

  if(ctx.fullWorld) {
    const rules={independent:true,notice:.65,at:1,beat:1.05,ring:4.4,reach:3.7,pace:5.2,leash:15,room:1.7,close:1.6,rest:.6,
      sight:a=>a.state==='lookout' ? 6.4 : a.state==='strip' ? 2.5 : 3.9,
      around:pair.map(a=>({...a.tree,r:.86}))};
    const band=pair.map(a=>({x:a.home.x,z:a.home.z,yaw:a.heading}));
    return createBand(ctx,{...site,band,obstacles},rules,(home,hunt)=>{
      const a=pair[home.slot];
      pack=hunt;
      return {root:new Group(),target:a.target,body:a,state:()=>report(a),reset:()=>reset([a]),
        update(dt) { if(!a.i) tick(dt); updateOne(a,dt); }};
    },root);
  }
  return {
    root,reset,update,
    targets:pair.map(a=>a.target),
    obstacles,
    state:()=>({members:pair.map(report)})
  };
}
