// Where a walker can go. Steep faces and deep water share one distance field, so its edge pushes back evenly
// instead of catching. Trunks and stones sit in a grid of circles. The old walk keeps its own solver.
import { clamp, lerp } from '../../../valley-01/util.js';
import { BOULDERS } from '../../../valley-01/layout.js';
import { LAKE } from './geography.js';
import { INNER, surveyLand } from './land.js';
import { crossingRoom, slideRoom } from './gorge.js';
import { layBeds } from './beds.js';
import { walkBeds } from './walk-beds.js';
import { scramble } from './scramble.js';
import { createHolds } from './holds.js';

const { abs, floor, hypot, max, min, sqrt } = Math;
const BODY=.30, CELL=8;
export const CLEAR=.6, GATE=-72, CEILING=112;

// Circles listed by cell. Trees and stones may be added at any time during loading.
export function circles() {
  const cells=new Map(), key=(i,j)=>(i+512)*4096+j+2048;
  const all=[];
  let count=0;
  return {
    get count() { return count; },
    add(x,z,r,tree=false) {
      const c={ x, z, r, tree }, e=r+BODY+.3; count++; all.push(c);
      for (let i=floor((x-e)/CELL); i<=floor((x+e)/CELL); i++) for (let j=floor((z-e)/CELL); j<=floor((z+e)/CELL); j++) {
        const k=key(i,j), list=cells.get(k); if (list) list.push(c); else cells.set(k,[c]);
      }
      return c;
    },
    all,
    near:(x,z)=>cells.get(key(floor(x/CELL),floor(z/CELL))),
    hits(x,z,pad=0) {
      // A wide margin can reach past the listed cell.
      const n=pad>.5 ? 1 : 0, i=floor(x/CELL), j=floor(z/CELL);
      for (let a=-n; a<=n; a++) for (let b=-n; b<=n; b++) for (const c of cells.get(key(i+a,j+b)) || []) if ((x-c.x)**2+(z-c.z)**2<(c.r+pad)**2) return true;
      return false;
    },
  };
}

// Signed metres to the nearest edge: positive where walking is possible. Its own field `bounds` only knows the
// ends of the world, for somebody who comes down a face instead of keeping off it.
export function* chart(land) {
  const { x:x0, z:z0, step, nx, nz }=INNER, h=new Float32Array(nx*nz), open=new Uint8Array(nx*nz), within=new Uint8Array(nx*nz);
  for (let j=0,o=0; j<nz; j++) {
    for (let i=0; i<nx; i++,o++) {
      const x=x0+i*step, z=z0+j*step, p=land.probe(x,z), wet=max(LAKE,p.level)-p.y;
      h[o]=p.y; open[o]=p.trail<3.4 ? 2 : wet>1.05 || p.y>CEILING ? 0 : 1;
      within[o]=p.trail<3.4 || p.y<=CEILING ? 1 : 0;
    }
    if (j%40===39) yield;
  }
  for (let j=0,o=0; j<nz; j++) for (let i=0; i<nx; i++,o++) {
    const x=x0+i*step, z=z0+j*step;
    if (i<3 || j<3 || i>nx-4 || j>nz-4) { open[o]=within[o]=0; continue; }
    // The mountain that holds the grove stays closed. Its one opening is the neck below the overlook.
    if (z>GATE && (abs(x)<=60 || z>-56)) { open[o]=within[o]=x>-15.5 && x<6.9 && z<-61 ? 1 : 0; continue; }
    if (open[o]!==1) continue;
    const gx=max(abs(h[o+1]-h[o]),abs(h[o]-h[o-1])), gz=max(abs(h[o+nx]-h[o]),abs(h[o]-h[o-nx]));
    if (hypot(gx,gz)>1.02*step) open[o]=0;
  }
  yield;
  const distance=field(open), room=(x,z)=>land.paint ? slideRoom(x,z,crossingRoom(x,z,distance(x,z))) : distance(x,z);
  room.bounds=field(within);
  return room;
}

function field(open) {
  const { x:x0, z:z0, step, nx, nz }=INNER;
  const spread=wanted=>{
    const d=new Float32Array(nx*nz).fill(1e4), D=step*1.4142;
    for (let o=0; o<d.length; o++) if (!!open[o]===wanted) d[o]=0;
    for (let j=1,o; j<nz-1; j++) for (let i=1; i<nx-1; i++) { o=j*nx+i; d[o]=min(d[o],d[o-1]+step,d[o-nx]+step,d[o-nx-1]+D,d[o-nx+1]+D); }
    for (let j=nz-2,o; j>0; j--) for (let i=nx-2; i>0; i--) { o=j*nx+i; d[o]=min(d[o],d[o+1]+step,d[o+nx]+step,d[o+nx+1]+D,d[o+nx-1]+D); }
    return d;
  };
  const shut=spread(false), free=spread(true), edge=shut;
  for (let o=0; o<edge.length; o++) edge[o]=open[o] ? shut[o]-step/2 : step/2-min(free[o],400);
  return (x,z)=>{
    const u=clamp((x-x0)/step,0,nx-1.001), v=clamp((z-z0)/step,0,nz-1.001), i=floor(u), j=floor(v), s=u-i, t=v-j, o=j*nx+i;
    return lerp(lerp(edge[o],edge[o+1],s),lerp(edge[o+nx],edge[o+nx+1],s),t);
  };
}

// The lower grove's terrain with the rest of the valley joined on. Same calls, same units, no edges.
export function* openValley(noise, lower, options) {
  const land=yield* surveyLand(noise,lower,options), room=yield* chart(land), solids=circles();
  if (land.paint && options?.beds) {
    const {clearings}=options.beds;
    land.beds=yield* layBeds(land,land.dryBeds ? clearings.concat(...land.dryBeds.map(line=>line.pts)) : clearings);
  }
  land.holds=createHolds();
  // Nothing else grows, roams or lands on the wave that turned to earth. The walker's own feet pass (see scramble.js).
  if (land.breaker) for (const { x,z,r } of land.breaker.closed()) solids.add(x,z,r).pass=true;
  const push=solidsPush(solids), terrain={ ...lower, height:land.height, normal:land.normal, pathDist:land.pathDist, pond:land.pond,
    solid(x,z,r,tree) { lower.solid(x,z,r,tree); solids.add(x,z,r,tree); },
    blocked:(x,z,pad=0)=>lower.blocked(x,z,pad) || solids.hits(x,z,pad),
    constrain:walker(lower,room,solids,push) };
  // Animals keep to the walker's ground. Only somebody who may fall takes the loose one.
  const loose=scramble({ land, room, lower, push, CLEAR, GATE });
  return { land, room, solids, loose, terrain:land.beds ? walkBeds(terrain,land.beds) : terrain };
}

// Out of every trunk and stone nearby. Returns how deep the worst was, and where to go in out.
function solidsPush(solids) {
  const out={ x:0, z:0 };
  function push(x,z,skip) {
    let worst=0;
    const list=solids.near(x,z);
    if (list) for (let k=0; k<list.length; k++) {
      const c=list[k], dx=x-c.x, dz=z-c.z, r=c.r+BODY, d2=dx*dx+dz*dz;
      if (d2>=r*r || skip?.(c)) continue;
      const d=sqrt(d2); worst=max(worst,r-d);
      if (d<1e-4) x=c.x+r; else { x=c.x+r*dx/d; z=c.z+r*dz/d; }
    }
    out.x=x; out.z=z;
    return worst;
  }
  push.out=out;
  return push;
}

export function walker(lower, room, solids, push=solidsPush(solids)) {
  for (const [x,z,r] of BOULDERS) if (z<-15) solids.add(x,z,r*.82);
  const { out }=push;
  return function constrain(x,z,ox,oz) {
    if (z>=-63 && abs(x)<60 || z>-50) return lower.constrain(x,z,ox,oz);
    let worst=0;
    x=clamp(x,INNER.x+8,INNER.x+1272); z=max(z,INNER.z+8);
    for (let i=0; i<6; i++) {
      worst=0;
      if (z>GATE && abs(x)<60) {
        // Between the overlook and the slope below it the old side walls still stand.
        const w=lower.west(z), e=lower.east(z), over=x<w ? w-x : x-e;
        if (over>0) { if (z-GATE<over) z=GATE; else x=clamp(x,w,e); }
      } else {
        const s=room(x,z);
        if (s<CLEAR) {
          const gx=room(x+2,z)-room(x-2,z), gz=room(x,z+2)-room(x,z-2), l=hypot(gx,gz), m=min(CLEAR-s+.004,6);
          worst=CLEAR-s;
          if (l<1e-4) break;
          x+=gx/l*m; z+=gz/l*m;
        }
      }
      worst=max(worst,push(x,z)); x=out.x; z=out.z;
      if (worst<.0005) break;
    }
    if (worst>.03 && Number.isFinite(ox) && Number.isFinite(oz)) return { x:ox, z:oz };
    return { x, z };
  };
}
