// The way of the river where it climbs the cliff, as plain numbers: whoever is carried up, what drifts along and
// what is drawn all follow this one line. The pool lets go of it slowly, the pull grows all the way up, and past
// the brink ordinary weight takes over: a high arc, and down into the pool behind the ledge.
import { BRIDGE, BROW, FALLS } from './gorge.js';

const { exp, hypot, max, min, sqrt }=Math;
const ease=(a,b,x)=>{ const t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t); };

export const HEIGHT=FALLS.top-FALLS.pool, V0=3, VY=16.6, G=13;   // metres and seconds
export const RISE=2*HEIGHT/(V0+VY), PULL=(VY-V0)/RISE;           // how long it climbs, and how the pull grows
export const ARC=(VY+sqrt(VY*VY+2*G*(FALLS.top-BROW.level)))/G, WHOLE=RISE+ARC;
export const TOUCH={ x:BROW.x+1.7,y:BROW.level,z:BROW.z };             // where it comes down
const OUT=4.2;
export const VX=(FALLS.x+OUT-TOUCH.x)/(ARC+HEIGHT/(8*VY)), CURL=VX*HEIGHT/(8*VY);
export const FOOT={ x:FALLS.x+OUT+7,z:FALLS.z };                 // where it leaves the river
const RIM=FALLS.x+OUT-CURL;

// The middle of the stream t seconds after it has left the pool: x and y, how fast it goes there, and u, which
// runs from 0 in the pool through 1 at the brink to 2 where it lands.
export function course(t,to={}) {
  if (t<RISE) {
    const h=V0*t+.5*PULL*t*t, v=V0+PULL*t, u=h/HEIGHT, k=1-u, e=u**7;
    to.x=FALLS.x+OUT-CURL*e*u+7*k*k; to.y=FALLS.pool+h; to.vy=v; to.vx=(-8*CURL*e-14*k)*v/HEIGHT; to.u=u;
  } else {
    const s=t-RISE;
    to.x=RIM-VX*s; to.y=FALLS.top+VY*s-.5*G*s*s; to.vx=-VX; to.vy=VY-G*s; to.u=1+s/ARC;
  }
  return to;
}
// Where in time somebody at this height is on the way up.
export const moment=y=>{ const h=max(0,min(HEIGHT,y-FALLS.pool)); return (sqrt(V0*V0+2*PULL*h)-V0)/PULL; };

// A stem of water with a wide foot, drawn out flat on its way up. Half its depth, half its width.
export function girth(u,h) {
  const foot=exp(-max(0,h)/.95);
  return { deep:1.75-1.05*ease(.05,.85,u)+3.6*foot, wide:2.35+3.45*ease(.05,1,u)+.8*ease(1,2,u)+3.9*foot };
}

// The same for the graphics card.
const f=v=>{ const s=v.toFixed(5); return v<0 ? '('+s+')' : s; };
export const WAY=/* glsl */`
  const float RISE=${f(RISE)}, ARC=${f(ARC)}, WHOLE=${f(WHOLE)}, LEVEL=${f(BROW.level)};
  const vec3 POOL=vec3(${f(FALLS.x)},${f(FALLS.pool)},${f(FALLS.z)}), LAND=vec3(${f(TOUCH.x)},${f(BROW.level)},${f(TOUCH.z)});
  vec3 way(float t) {
    if(t<RISE) {
      float h=${f(V0)}*t+${f(PULL/2)}*t*t, u=h/${f(HEIGHT)}, k=1.-u, e=u*u; e*=e;
      return POOL+vec3(${f(OUT)}-${f(CURL)}*e*e+7.*k*k,h,0.);
    }
    t-=RISE;
    return POOL+vec3(${f(RIM-FALLS.x)}-${f(VX)}*t,${f(HEIGHT)}+${f(VY)}*t-${f(G/2)}*t*t,0.);
  }
  // Half the depth and half the width of the stream.
  vec2 girth(float t) {
    float h=way(min(t,RISE)).y-POOL.y, u=h/${f(HEIGHT)}, foot=exp(-max(0.,h)/.95);
    return vec2(1.75-1.05*smoothstep(.05,.85,u)+3.6*foot,2.35+3.45*smoothstep(.05,1.,u)+.8*smoothstep(RISE,WHOLE,t)+3.9*foot);
  }`;

// The air goes up beside the column. A weaker draft just above the water
// cushions the plunge from the log, on the upstream side only.
export function updraft(x,y,z) {
  const X=FALLS.x, d=Math.abs(z-FALLS.z);
  if (x<X-5 || x>BRIDGE.x || d>19 || y>FALLS.top+12) return 0;
  const lower=.54*ease(BRIDGE.x,BRIDGE.x-2,x)*ease(BRIDGE.y-3,FALLS.pool+5,y);
  return ease(X-5,X-1,x)*max(lower,ease(X+52,X+29,x))*ease(19,9,d)*ease(FALLS.top+12,FALLS.top+6,y);
}
// In the last few metres below the log the draft also bends towards
// open water, between the first two boulders. It dies away upstream.
export function drawIn(x,y,z) {
  const d=BRIDGE.x-x;
  if(d<0 || d>18 || y>BRIDGE.y || Math.abs(z-BRIDGE.z)>BRIDGE.half) return 0;
  return ease(0,2,d)*ease(18,12,d)*ease(BRIDGE.y,BRIDGE.y-4,y);
}
// How the river pulls a swimmer. Nothing where the cleft leads out, a drift beside the bridge, and soon more
// than anybody can swim against. The pool on the brink only turns slowly.
export function drift(x,z,y,to={ x:0,z:0 }) {
  to.x=to.z=0;
  if (y>FALLS.pool+3 || x>FALLS.x+56 || x<FALLS.x-2) return to;
  const dx=FOOT.x-x, dz=FOOT.z-z, r=hypot(dx,dz) || 1, near=ease(20,5,r);
  // A step off the log is enough to start drifting. The eddy leaves
  // enough room to swim back until the first bend in the channel.
  const tug=ease(BRIDGE.x,BRIDGE.x-2,x), v=tug*(1.15+1.45*ease(46,34,x-FALLS.x)+1.9*near);
  to.x=dx/r*v;
  // Draw swimmers into the open lane between the shoals.
  to.z=dz/r*v+min(1.25,max(-1.25,dz*.82))*tug*(1-near);
  return to;
}
