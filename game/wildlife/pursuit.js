// Keep the last few seconds of actual footsteps, including the path around
// a boulder. Never give a hunter a straight route through cover or let it
// follow a teleport. Waiting behind cover lets the trail go cold.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function tracks({player,clearPath}) {
  const steps=[];
  let time=0;
  return {
    update(dt,swinging) {
      time+=dt;
      while(steps.length && steps[0].expires<time) steps.shift();
      const last=steps.at(-1),d=last?distance(player,last):0;
      if(d>3) steps.length=0;
      if(!last || d>.48) steps.push({x:player.x,z:player.z,expires:time+2.35});
      this.noise=swinging ? 4.5 : Math.min(3.2,Math.hypot(player.vx,player.vz)*.64);
    },
    visibleFrom(animal) {
      for(let i=steps.length-1;i>=0;i--) {
        const p=steps[i];
        if(distance(animal,p)>.42 && clearPath(animal.x,animal.z,p.x,p.z)) return p;
      }
    },
    reset() {steps.length=0;this.noise=0;}
  };
}

// A predator can investigate the last visible bend in a chase. Only
// moving or fighting expands the radius of a new encounter.
export function canPursue(ctx, animal, home, sight, limit, alerted) {
  const {player}=ctx;
  animal.trail=null;
  const range=alerted ? limit : sight+(ctx.tracks?.noise??0);
  if(!ctx.fullWorld || !ctx.hostile() || distance(home,player)>=limit || distance(animal,player)>=range) return false;
  if(ctx.clearPath(animal.x,animal.z,player.x,player.z)) return true;
  if(alerted && !['windup','lunge'].includes(animal.state))
    animal.trail=ctx.tracks?.visibleFrom(animal);
  return !!animal.trail;
}

// The animal runs behind its brow and shoulders. A clean heavy can break
// the warning before lock. Afterwards, get beside it or wait for the miss.
export function guard(animal,lock) {
  return (dx,dz,heavy)=>{
    if(heavy && animal.state!=='lunge' && (animal.state!=='windup' || animal.age<lock)) return false;
    return dx*Math.sin(animal.yaw)+dz*Math.cos(animal.yaw)<-.56;
  };
}

// A clean cut buys a short opening. Further light wounds still deal damage
// but cannot keep restarting the recoil.
export function stagger(ctx,animal,heavy,glancing) {
  if(!ctx.fullWorld) return true;
  if(glancing || animal.state==='lunge' || animal.state==='recover' || animal.state==='flinch') return false;
  if(animal.time<animal.steadyUntil && !(heavy && animal.state==='windup')) return false;
  animal.steadyUntil=animal.time+2.05;
  return true;
}
