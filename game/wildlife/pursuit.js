// Keep the last few seconds of actual footsteps, including the path around
// a boulder. Never give a hunter a straight route through cover or let it
// follow a teleport. Waiting behind cover lets the trail go cold.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Only the struck animal slows. Its family and the valley stay on the
// player's clock. Some rigs are shared by several distant dens in turn.
export function animalTime(target,dt) {
  const ice=target.frost;
  return ice && target.hp>0 && ice.id===target.id ? dt*ice.pace : dt;
}

// Heavy bodies that normally plant their feet are shaken loose by a wave.
// Integrate drag over the frame, leaving collision to the animal's own ground.
export function shoveStep(body,dt,move) {
  if(!body.shove) return;
  const {vx,vz}=body.shove, k=Math.exp(-10*dt);
  move(vx*(1-k)*.1,vz*(1-k)*.1);
  if(Math.hypot(vx,vz)*k<.32) body.shove=null;
  else { body.shove.vx*=k; body.shove.vz*=k; }
}
export function tracks({player,clearPath,gear,footing}) {
  const steps=[];
  let time=0,known=-1;
  return {
    // swinging is how far off a blow can be heard. True stands for the plain sword.
    update(dt,swinging) {
      time+=dt;
      while(steps.length && steps[0].expires<time) steps.shift();
      const last=steps.at(-1),d=last?distance(player,last):0;
      if(d>3) steps.length=0;
      if(!last || d>.48) steps.push({x:player.x,z:player.z,expires:time+2.35});
      const step=footing?.airborne ? 0 : Math.min(3.2,Math.hypot(player.vx,player.vz)*.64);
      const feet=gear?.has('moss') ? (footing?.landing ? 0 : step*.5) : Math.max(step,Math.min(8,footing?.landing || 0));
      this.noise=Math.max(time<known ? 15 : 0,swinging===true ? 4.5 : +swinging||0,feet);
    },
    // Somebody called out where the walker is.
    betray(seconds) { known=time+seconds; },
    visibleFrom(animal) {
      for(let i=steps.length-1;i>=0;i--) {
        const p=steps[i];
        if(distance(animal,p)>.42 && clearPath(animal.x,animal.z,p.x,p.z)) return p;
      }
    },
    reset() {steps.length=0;this.noise=0;known=-1;}
  };
}

// Moss lets you skirt a feeding animal. Walk straight at its eyes, brush up
// against it, or let it hear the sword and it still notices.
export function noticesWalker(ctx, animal, yaw=animal.yaw) {
  if(!ctx.gear?.has('moss') || yaw==null) return true;
  const noise=ctx.tracks?.noise ?? 0;
  const x=ctx.player.x-animal.x, z=ctx.player.z-animal.z, d=Math.hypot(x,z);
  const touching=!ctx.footing?.airborne && d<Math.max(.92,noise);
  return noise>1.6 || touching || x*Math.sin(yaw)+z*Math.cos(yaw)>.975*d;
}

// A predator can investigate the last visible bend in a chase. Only
// moving or fighting expands the radius of a new encounter.
export function canPursue(ctx, animal, home, sight, limit, alerted) {
  const {player}=ctx;
  animal.trail=null;
  const range=alerted ? limit : sight+(ctx.tracks?.noise??0);
  if(!ctx.fullWorld || !ctx.hostile() || distance(home,player)>=limit || distance(animal,player)>=range) return false;
  if(ctx.clearPath(animal.x,animal.z,player.x,player.z)) return alerted || noticesWalker(ctx,animal);
  if(alerted && !['windup','lunge'].includes(animal.state))
    animal.trail=ctx.tracks?.visibleFrom(animal);
  return !!animal.trail;
}

// The animal runs behind its brow and shoulders. A clean heavy can break
// the warning before lock. Afterwards, get beside it or wait for the miss.
export function guard(animal,lock) {
  return (dx,dz,heavy)=>{
    if(animal.state==='recover' || animal.state==='flinch') return false;
    if(heavy && animal.state!=='lunge' && (animal.state!=='windup' || animal.age<lock)) return false;
    return dx*Math.sin(animal.yaw)+dz*Math.cos(animal.yaw)<-.56;
  };
}

// A clean cut buys a short opening. Further light wounds still deal damage
// but cannot keep restarting the recoil. What hunts alone only gives way to
// a heavy cut, and then not again for a while.
export function stagger(ctx,animal,heavy,glancing,alone=false) {
  if(!ctx.fullWorld) return true;
  if(glancing || animal.state==='lunge' || animal.state==='recover' || animal.state==='flinch') return false;
  if(animal.time<animal.steadyUntil && (alone || !heavy || animal.state!=='windup')) return false;
  if(alone && !heavy) return false;
  animal.steadyUntil=animal.time+(alone ? 5.4 : 2.4);
  return true;
}

// Where a blow should fall in some seconds. Somebody who backs off in a
// straight line is simply caught up with. Of a step to the side an animal
// only sees through a part, so changing course at the right moment works.
export function foresee(animal,player,seconds,across=.4) {
  const dx=player.x-animal.x,dz=player.z-animal.z,d=Math.hypot(dx,dz)||1,s=dx/d,c=dz/d;
  const vx=player.vx??0,vz=player.vz??0,away=vx*s+vz*c,side=(vx*c-vz*s)*across;
  const along=(away>0 ? away : away*.35)*seconds;
  const x=player.x+s*along+c*side*seconds,z=player.z+c*along-s*side*seconds;
  return {x,z,yaw:Math.atan2(x-animal.x,z-animal.z),gap:Math.hypot(x-animal.x,z-animal.z)};
}

// Walk there nose first instead of sliding home sideways. Says how far it is.
export function wander(animal,goal,pace,dt,move,rate=2.6) {
  const dx=goal.x-animal.x,dz=goal.z-animal.z,d=Math.hypot(dx,dz);
  if(d<.05) return d;
  const off=Math.atan2(dx,dz)-animal.yaw,turn=Math.atan2(Math.sin(off),Math.cos(off));
  animal.yaw+=Math.max(-rate*dt,Math.min(rate*dt,turn));
  const step=Math.min(d,pace*dt*Math.min(1,.25+d*.8)*Math.max(0,1-Math.abs(turn)/1.15));
  // Within a stride of the spot it may shift its weight sideways.
  const near=d<.45 ? 1-d/.45 : 0,way=animal.yaw+turn*near;
  move(animal.x+Math.sin(way)*Math.max(step,near*Math.min(d,.5*dt)),animal.z+Math.cos(way)*Math.max(step,near*Math.min(d,.5*dt)));
  return Math.hypot(goal.x-animal.x,goal.z-animal.z);
}
