import { EYE } from '../footing.js';

const {abs,hypot,min,max,sin,PI}=Math;
export const STEP_TIME=.38;

// Finish one stride towards the heart of the ring. Keep its direction
// independent of the view, even on a backwards approach or a quick turn.
export function inwardStep(ctx,spot) {
  const {player:p,world,targets,obstacles}=ctx, ground=world.loose;
  const {x,y,z,walked=0,bob=0}=p, anchor={x,y,z,walked,bob};
  const d=hypot(spot.x-x,spot.z-z), length=min(.94,d);
  const u=(spot.x-x)/(d||1), v=(spot.z-z)/(d||1);
  const speed=max(0,min(1.9,((p.vx||0)*u+(p.vz||0)*v)*STEP_TIME/(length||1)));
  const floor=(a,b,h)=>ground ? ground.floor(a,b,h) : ctx.height(a,b);
  let feet=floor(x,z,y-EYE), distance=0, stopped=false;
  const lag=y-EYE-feet;
  // The site was clear when the storm began. Something may have
  // crossed the rim since. Shorten this step instead of pushing through.
  function clear(a,b,h) {
    if(abs(h-feet)>.14 || ctx.terrain.pond(a,b)<=.94 || world.land?.breaker?.within(a,b)>0) return false;
    const fit=ground ? ground.fit(a,b,h) : ctx.constrain(a,b);
    if(!fit || hypot(fit.x-a,fit.z-b)>.025 || ground && !ground.free(a,b,h)) return false;
    for(const group of [targets,obstacles]) for(const body of group) {
      if(body.hp<=0 || body.bodyRadius===0 || abs((body.y??h)-h)>4) continue;
      if(hypot(a-body.x,b-body.z)<(body.bodyRadius??.28)+.27) return false;
    }
    return true;
  }
  function advance(time) {
    const t=min(1,time/STEP_TIME), ease=t*t*(3-2*t);
    // Ease to rest, preserving the incoming part of a forward stride.
    const goal=length*(ease+speed*t*(1-t)**2);
    while(!stopped && distance<goal) {
      const next=min(distance+.04,goal), a=x+u*next,b=z+v*next,h=floor(a,b,feet);
      if(!clear(a,b,h)) { stopped=true; break; }
      anchor.x=a; anchor.z=b;
      feet=h;
      distance=next;
    }
    anchor.y=feet+EYE+lag*(1-ease);
    anchor.walked=walked+distance;
    anchor.bob=bob*(1-ease)+(ctx.reduced || t===1 ? 0 : .021*distance*sin(PI*t));
  }
  return {anchor,advance};
}
