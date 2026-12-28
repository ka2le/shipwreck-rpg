// The same valley for somebody who may step off an edge. A walker is kept away from every steep face. Here a
// face only stops the way up. The way down is open, and where rock or timber lies over the ground there is
// more than one floor, so every question comes with the height of the feet.
import { clamp } from '../../../valley-01/util.js';
import { LAKE } from './geography.js';
import { BRIDGE, browShore, inGorge, onBridge } from './gorge.js';
import { INNER } from './land.js';
import { ledge } from './ledge.js';

const { abs, hypot, max, min, sign }=Math;
export const STEP=.42; // as high as a foot is lifted
const SHOULDER=.25, AHEAD=.3, CLIMB=1.1, HEAD=1.75, EASE=.07, BODY=.3;
// The fallen trunk is wider and deeper than the strip that is walked.
const LOG={ side:2.35, deep:2.7, half:14.2 };

export function scramble({ land, room, lower, push, CLEAR, GATE }) {
  const { n2 }=land.noise, { bounds }=room, { out }=push, none=-Infinity;
  const grove=(x,z)=>z>=-63 && abs(x)<60 || z>-50, neck=(x,z)=>z>GATE && abs(x)<60;
  const shelf=(x,z)=>land.beds ? land.beds.height(x,z) : none;
  // Rock that is drawn over the ground, such as the walls of the gorge, says how high it is and where it ends.
  const crags=land.crags ??= [];
  // So do loose stones, columns, logs and roots.
  const holds=land.holds;

  // Their circles only hold somebody who cannot stride up. Once inside, the shape itself says how far.
  let px=0, pz=0, pf=0;
  const mounted=c=>{
    if (c.pass) return true;
    if (!c.hold) return false;
    const dx=c.x-px, dz=c.z-pz, d=hypot(dx,dz), r=c.r+BODY-.004;
    if (d<r) return true;
    // No more than a step up in half a metre.
    for (let e=BODY,y=pf,was=pf; e<BODY+.8 && e<d+SHOULDER; e+=SHOULDER) {
      const x=px+dx/d*e, z=pz+dz/d*e;
      if (holds.blocks(x,z,was)) return false;
      was=y; y=max(y,holds.under(x,z,y+STEP));
    }
    return true;
  };

  // The ground as it is drawn, with the shelves that stand out of its steep faces.
  function soil(x,z) {
    const patch=land.moving?.(x,z);
    if (patch) return patch.y;
    const p=land.probe(x,z), y=p.y;
    return land.paint ? y+ledge(x,z,p,room,n2,land.base) : y;
  }
  // The highest thing the feet can stand on without climbing. on tells what it is.
  let on='soil';
  function floor(x,z,feet) {
    const top=feet+STEP;
    let y=soil(x,z); on='soil';
    const s=shelf(x,z); if (s<=top && s>y) { y=s; on='rock'; }
    for (const c of crags) { const t=c.top(x,z); if (t<=top && t>y) { y=t; on='rock'; } }
    if (land.paint && onBridge(x,z) && BRIDGE.y<=top && BRIDGE.y>y) { y=BRIDGE.y; on='wood'; }
    const h=holds.under(x,z,top); if (h>y) { y=h; on='rock'; }
    return y;
  }
  const level=(x,z)=>grove(x,z) ? none : max(LAKE,(land.moving?.(x,z) ?? land.probe(x,z)).level);
  // Where a walker could be just as well, and where one is back on a trail.
  const beaten=(x,z)=>grove(x,z) || neck(x,z) || room(x,z)>CLEAR-.05;
  const near=(x,z)=>grove(x,z) || neck(x,z) || land.trail(x,z).d<3;

  // Which way the floor leans, as rise over run. An edge does not count as a slope.
  function lean(x,z,feet,to={ x:0,z:0 }) {
    const y=floor(x,z,feet);
    to.x=to.z=0;
    if (on==='wood') return to;
    const e=on==='soil' ? .3 : .22, stone=on==='rock';
    const h=(u,v)=>{
      if (!stone) return soil(u,v);
      const r=floor(u,v,feet+.3);
      return on==='rock' && abs(r-y)<.6 ? r : y;
    };
    to.x=(h(x+e,z)-h(x-e,z))/(2*e); to.z=(h(x,z+e)-h(x,z-e))/(2*e);
    on=stone ? 'rock' : 'soil';
    return to;
  }

  const swum=(x,z)=>land.paint && inGorge(x,z) || land.rising && browShore(x,z,n2)<1.4;
  // From the open ground: does the closed part ahead go up, or down into water that is too deep to wade? Only
  // the river in the gorge may be swum, and the pool it leaps into.
  function shut(x,z,feet) {
    const gx=room(x-2,z)-room(x+2,z), gz=room(x,z-2)-room(x,z+2), l=hypot(gx,gz);
    if (l<1e-4) return true;
    for (const d of [1.5,3,4.5,6]) {
      const u=x+gx/l*d, v=z+gz/l*d, p=land.probe(u,v), wet=max(LAKE,p.level);
      if (p.y-feet>.9*d || wet-p.y>1.05 && wet>feet-1.3 && !swum(u,v)) return true;
      if (p.y<feet-1.2) return false;
    }
    return false;
  }
  // The ends of the world, trunks and stones. Afoot, also the foot of every face.
  function keep(x,z,ox,oz,feet,afoot,bold) {
    px=ox; pz=oz; pf=feet;
    if (grove(x,z)) return lower.constrain(x,z,ox,oz,mounted);
    const wary=afoot && !bold && beaten(ox,oz);
    let worst=0;
    x=clamp(x,INNER.x+8,INNER.x+1272); z=max(z,INNER.z+8);
    for (let i=0; i<6; i++) {
      worst=0;
      if (neck(x,z)) {
        const w=lower.west(z), e=lower.east(z), over=x<w ? w-x : x-e;
        if (over>0) { if (z-GATE<over) z=GATE; else x=clamp(x,w,e); }
      } else {
        const edge=wary && room(x,z)<CLEAR && shut(x,z,feet) ? room : bounds, s=edge(x,z);
        if (s<CLEAR) {
          const gx=edge(x+2,z)-edge(x-2,z), gz=edge(x,z+2)-edge(x,z-2), l=hypot(gx,gz), m=min(CLEAR-s+.004,6);
          worst=CLEAR-s;
          if (l<1e-4) break;
          x+=gx/l*m; z+=gz/l*m;
        }
      }
      worst=max(worst,push(x,z,mounted)); x=out.x; z=out.z;
      if (worst<.0005) break;
    }
    return worst>.03 ? { x:ox,z:oz } : { x,z };
  }
  // Where a whole body fits next to this spot, null where it would be wedged between trunks.
  function fit(x,z,feet) {
    const p=keep(x,z,NaN,NaN,feet,false);
    if (p.x!==p.x) return null;
    const q=grove(x,z) ? keep(p.x,p.z,NaN,NaN,feet,false) : p;
    return hypot(q.x-p.x,q.z-p.z)>.03 ? null : p;
  }
  // Is the middle of the body in the open here?
  function open(x,z,feet) {
    const top=feet+STEP;
    return soil(x,z)<=top && shelf(x,z)<=top && crags.every(c=>c.gap(x,z,feet)>0);
  }
  const free=(x,z,feet)=>open(x,z,feet) && !holds.blocks(x,z,feet);
  // A stone that rises more steeply than a stair has to be climbed, also by somebody who is halfway up. Nothing
  // keeps in somebody who stands in one.
  const stone=(x,z,ox,oz,u,v,feet)=>(holds.blocks(x,z,feet) || holds.blocks(x+SHOULDER*u,z+SHOULDER*v,feet)
    || holds.under(ox,oz,feet+.1)>feet-.1 && holds.blocks(x+2*SHOULDER*u,z+2*SHOULDER*v,feet)) && !holds.blocks(ox,oz,feet);

  // One step on foot. An upstand stops a shoulder and a steep bank stops the climb, but no drop stops anybody.
  function passes(x,z,ox,oz,feet) {
    const dx=x-ox, dz=z-oz, l=hypot(dx,dz);
    if (l<1e-5) return true;
    const u=dx/l, v=dz/l;
    if (stone(x,z,ox,oz,u,v,feet)) return false;
    if (grove(x,z)) return true;
    if (!open(x,z,feet)) return false;
    const top=max(floor(x,z,feet),feet)+STEP;
    for (const side of [0,-1,1]) {
      const k=side ? .5 : 1, a=x+SHOULDER*(k*u-side*v), b=z+SHOULDER*(k*v+side*u);
      if (shelf(a,b)>top || crags.some(c=>c.top(a,b)>top && c.gap(a,b,feet)<=0)) return false;
    }
    return room(x,z)>=CLEAR || soil(x+u*AHEAD,z+v*AHEAD)<=feet+CLIMB*(l+AHEAD)+.05;
  }
  // bold leads right up to the foot of a face, for somebody who means to climb it.
  function walk(x,z,ox,oz,feet,bold=false) {
    const p=keep(x,z,ox,oz,feet,true,bold);
    if (passes(p.x,p.z,ox,oz,feet)) return p;
    const dx=p.x-ox, dz=p.z-oz, l=hypot(dx,dz), a=p.x+dx/l*AHEAD, b=p.z+dz/l*AHEAD;
    // Go along the bank, then try to either side.
    const gx=soil(a+.25,b)-soil(a-.25,b), gz=soil(a,b+.25)-soil(a,b-.25), g=gx*gx+gz*gz, up=g>1e-6 ? (dx*gx+dz*gz)/g : 0;
    const ways=[[.5*(dx-dz),.5*(dz+dx)],[.5*(dx+dz),.5*(dz-dx)]];
    if (up>0) ways.unshift([dx-up*gx,dz-up*gz]);
    for (const [u,v] of ways) {
      const q=keep(ox+u,oz+v,ox,oz,feet,true,bold);
      if ((q.x-ox)*dx+(q.z-oz)*dz>-1e-9 && passes(q.x,q.z,ox,oz,feet)) return q;
    }
    return { x:ox,z:oz };
  }

  // One step in the air or down a slope. Nothing is climbed, so whatever stands higher than a step is a wall.
  function fall(x,z,ox,oz,feet) {
    let p=keep(x,z,ox,oz,feet,false);
    // Clear of the trunk and of rock that was stood on a moment ago.
    const across=p.x-BRIDGE.x;
    if (land.paint && abs(p.z-BRIDGE.z)<LOG.half && abs(across)<LOG.side && feet<BRIDGE.y-.3 && feet+HEAD>BRIDGE.y-LOG.deep)
      p={ x:p.x+(sign(across) || 1)*min(EASE,LOG.side-abs(across)),z:p.z };
    for (const c of crags) p=c.ease(p.x,p.z,feet,EASE) ?? p;
    if (free(p.x,p.z,feet) || holds.blocks(ox,oz,feet) && open(p.x,p.z,feet)) return p;
    for (const [u,v] of [[p.x,oz],[ox,p.z]]) if ((u!==ox || v!==oz) && free(u,v,feet)) return { x:u,z:v };
    return { x:ox,z:oz };
  }

  return { breaker:land.breaker,soil,floor,level,lean,beaten,near,free,fit,walk,fall, get on() { return on; } };
}
