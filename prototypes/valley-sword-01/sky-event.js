import * as T from 'three';
import { Rand, lerp, smooth, TAU } from '../valley-01/util.js';
import { REACH, brow, whirlpool } from './sky-cloud.js';
import { HEAVY, createDebris } from './sky-debris.js';
import { downpour } from './sky-rain.js';
import { farFalls } from './sky-afar.js';
import { voices } from './sky-sounds.js';
import { openingDelay, stormCooldown } from './sky-timing.js';
import { haul } from './loot/haul.js';

const {sin,cos,exp,hypot,max,min}=Math;
const CLOUD=54;      // metres from the ground below it to the ceiling around the eye
const FADE=4.2;      // seconds from the last landing to a clear sky
const FIRST=3.6;     // when the first pieces land
const pieces={plank:.44,fish:.8,barrel:.91,crate:1};

// A hole in the sea opens somewhere ahead, comes over and passes. Everything it drops is planned when it opens
// and lands on time. Where, is settled only as each piece lets go, so that a walker stays in the thick of it.
export function createSkyEvent(ctx,seed=521) {
  const {player,scene,targets,world}=ctx, phone=ctx.quality==='phone';
  const root=new T.Group();
  root.name='Storm';
  scene.add(root);
  const say=voices(ctx), spiral=whirlpool(ctx.shared,phone), {cloud,bolt}=spiral;
  const weather=downpour(ctx,root), debris=createDebris(ctx,root,say), afar=farFalls(ctx,root);
  root.add(cloud);
  let elapsed,random,start,showers,opening,quiet,clearUntil,course=null,plan,bolts,light,rumble,runs=0;

  const fighting=()=>targets.some(t=>t.hp && t.engaged);
  function clearForecast() { world?.avoidDebris?.([]); }
  function still() {
    course=null;
    plan=[]; bolts=[]; light=0;
    spiral.update(0,0);
    weather.update(0);
    afar.update(0,0);
    world?.overcast?.(0,0,0,0);
  }
  function reset() {
    debris.reset(seed+7);
    still();
    clearForecast();
    random=Rand(seed+97*runs++);
    start=rumble=-Infinity;
    elapsed=showers=quiet=clearUntil=0;
    opening=true;
  }

  function altitude(age) {
    const i=min(6,age/3|0), t=min(1,age/3-i), {y}=course;
    return lerp(y[i],y[i+1],t*t*(3-2*t));
  }
  // Where whatever comes down at x, z has left the cloud: up its slope, some way towards the eye.
  function above(x,z,rise=0) {
    const {x:ex,y,z:ez}=cloud.position, dx=ex-x, dz=ez-z, d=hypot(dx,dz) || 1, lean=min(21,d*.5), m=d-lean;
    return new T.Vector3(x+dx/d*lean,y-2+rise+brow(m),z+dz/d*lean);
  }

  function approach(intro=false) {
    if(elapsed<clearUntil || elapsed-start<stormCooldown) return false;
    const {x,z,yaw}=player, fx=-sin(yaw), fz=-cos(yaw);
    const ahead=intro ? 126 : random.range(92,102), side=intro ? -5 : random.sign()*random.range(11,17), end=intro ? 9.6 : 14.6;
    const speed=intro ? 4.5 : 8; // the first one hangs in the gap between the trees that the walk sets out through
    course={intro,end,x:x+fx*ahead-fz*side,z:z+fz*ahead+fx*side,vx:-fx*speed,vz:-fz*speed};
    // It rides over the hills, always high enough to throw something down on the walker.
    const here=ctx.height(x,z);
    course.y=Array.from({length:8},(_,i)=>{
      const u=course.x+course.vx*3*i, v=course.z+course.vz*3*i, ground=ctx.height(u,v);
      return max(ground+CLOUD-8,min(ground,here)+CLOUD-4,here+42-brow(hypot(u-x,v-z)));
    });
    start=elapsed;
    showers++;
    ctx.ring?.storm();
    schedule();
    afar.begin(new T.Vector3(course.x,altitude(end*.5),course.z),{x:course.vx,z:course.vz},end,random);
    say('gust');
    return true;
  }
  function schedule() {
    const {intro,end}=course;
    plan=[]; bolts=[];
    const add=(at,kind,how={},takes=4.2)=>plan.push({at,kind,how,go:max(0,at-takes)});
    const count=intro ? (phone ? 18 : 30) : (phone ? 34 : 58);
    for(let i=0;i<count;i++) {
      const k=random(), kind=Object.keys(pieces).find(name=>k<pieces[name]);
      add(lerp(FIRST,end,(i+random())/count),kind);
    }
    if(intro) add(6.3,'mast',{ahead:true,from:12.5,to:21},3.4);
    else {
      // A few come straight for the walker. Their shadows give them away.
      for(const at of [5.6,8.6,11.8]) add(at+random.range(-.7,.7),random.pick(['plank','plank','barrel','crate']),{aim:true});
      const large=[...HEAVY].sort(()=>random()-.5), n=1+(random()*(phone ? 2 : 3)|0);
      for(let i=0;i<n;i++) add(random.range(5,end-1.5),large[i],{ahead:!i,from:11,to:i ? 34 : 24},3.6);
    }
    const things=ctx.drops && ctx.satchel ? haul(random,ctx.satchel.bag) : [];
    if(things.length>1) add(random.range(6,8.5),'chest',{ahead:true,from:5,to:12,contents:things});
    else for(const id of things) add(intro ? 7.4 : random.range(5.5,10.5),'treasure',{id,ahead:true,from:4.4,to:9.5},3);
    plan.sort((a,b)=>a.go-b.go);
    if(!ctx.reduced) for(let i=0,n=intro ? 2 : 3;i<n;i++) bolts.push({at:lerp(3.1,end-.5,(i+random.range(.15,.85))/n),x:random.range(-.42,.42),y:random.range(-.42,.42),wide:random.range(.35,.8),power:random.range(.65,1)});
  }
  function treasure(id,how) {
    const spot=debris.spot(how) ?? debris.spot({from:2.7,to:14});
    if(spot) ctx.drops.drop(id,spot,{from:above(spot.x,spot.z,-6),time:how.eta});
  }
  function release({at,kind,how},age) {
    const eta=max(2,at-age);
    if(kind==='treasure') { treasure(how.id,{...how,eta}); return; }
    if(how.aim && fighting()) return;
    if(debris.release(kind,above,{...how,eta})) return;
    for(const id of how.contents ?? []) treasure(id,{...how,eta});
  }

  // Lightning flickers twice inside the cloud. Thunder needs a moment to arrive.
  function lightning(age) {
    light=0; bolt.w=0;
    for(const b of bolts) {
      const t=age-b.at;
      if(t<0 || t>.6) continue;
      if(!b.heard) { b.heard=true; say('thunder',{x:cloud.position.x+b.x*REACH,z:cloud.position.z+b.y*REACH},b.power*.8,random.range(.5,1.4)); }
      light=b.power*max(exp(-t*13),t>.13 ? .8*exp(-(t-.13)*9) : 0);
      bolt.set(b.x,b.y,b.wide,light*2.2);
    }
  }
  function squall(age,dt) {
    const {end}=course;
    if(age>=end+FADE) { still(); return; }
    cloud.position.set(course.x+course.vx*age,altitude(age),course.z+course.vz*age);
    const dark=smooth(0,2.6,age)*(1-smooth(end-.6,end+3.4,age));
    const wet=smooth(1.1,3.2,age)*(1-smooth(end-1,end+2.8,age));
    const gale=smooth(.2,3.8,age)*(1-smooth(end-.5,end+FADE,age));
    lightning(age);
    // The wind goes round the eye and in towards it, and dies away right underneath.
    const dx=player.x-cloud.position.x, dz=player.z-cloud.position.z, r=hypot(dx,dz)+.5, blow=13.5*gale*smooth(0,12,r)/r;
    const air={x:(-dz*.92-dx*.34)*blow+1.4*wet,z:(dx*.92-dz*.34)*blow+.9*wet};
    spiral.update(age,smooth(0,2.2,age)*(1-smooth(end,end+FADE-.1,age)));
    weather.update(age,dt,{dark,wet,gale,air,light});
    afar.update(age,dark,light);
    world?.overcast?.(cloud.position.x,cloud.position.z,dark,1.3*gale,REACH);
    while(plan.length && plan[0].go<=age) release(plan.shift(),age);
    if(elapsed-rumble>.4) {
      const s=afar.strikes(age-dt,age).find(p=>hypot(p.x-player.x,p.z-player.z)<120);
      if(s) { say('far',s,random.range(.5,1)); rumble=elapsed; }
    }
  }
  function update(dt) {
    if(dt<=0 || player.hp<=0) return;
    elapsed+=dt;
    // The storm that opens the walk lets a fight finish first.
    quiet=fighting() ? 0 : quiet+dt;
    const delay=ctx.practice?.active==='fairy-ring' ? 2.5 : openingDelay;
    if(opening && elapsed>=delay && quiet>=2.5 && approach(true)) opening=false;
    if(course) squall(elapsed-start,dt);
    debris.update(dt,weather.darkness.value);
    world?.avoidDebris?.(debris.forecast(dt));
  }
  function state() {
    return {elapsed,showers,eye:cloud.visible?cloud.position.toArray():null,
      darkness:weather.darkness.value,rain:weather.rain.value,drops:debris.state()};
  }
  function dispose() {
    reset();
    root.removeFromParent();
    const resources=new Set();
    root.traverse(o=>{if(o.geometry) resources.add(o.geometry);if(o.material) resources.add(o.material);if(o.isInstancedMesh) resources.add(o);});
    for(const resource of resources) resource.dispose();
    afar.dispose();
  }
  // Give a passing sight time to finish before the next storm gathers.
  function defer(seconds) { clearUntil=max(clearUntil,elapsed+seconds); }
  // A storm stays on its own side of a gate.
  function leave() { if(!course) return; still(); debris.reset(seed+7*runs); clearForecast(); start=elapsed; opening=false; }
  return {update,reset,state,dispose,leave,defer,get raging() { return !!course; },get opening() { return opening; },
    clear:debris.clear,clearForecast,approach,dust:debris.dust,
    // What the mole waits for comes out of the same cloud, only lower.
    source(spot) {
      if(!cloud.visible) return null;
      const p=above(spot.x,spot.z), k=min(1,25/max(1,p.y-spot.y));
      return new T.Vector3(lerp(spot.x,p.x,k),lerp(spot.y,p.y,k),lerp(spot.z,p.z,k));
    }};
}
