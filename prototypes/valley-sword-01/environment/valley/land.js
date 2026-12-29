// One height field for the whole valley. Drawing, planting, walking, water and landings all read it. Inside
// the old walk it returns the old field untouched, so every authored spot there keeps its exact ground.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../valley-01/util.js';
import { LAKE, PLACES, PADS, SNOWFIELDS, WARM, CRUST, BASINS, TARNS, STREAMS, TRAILS } from './geography.js';
import { basinDistance, createRelief, MELT, meltCourse, survey, smin } from './relief.js';
import { network, layStreams, layTrails, markBends } from './paths.js';
import { bankProfile, layDryBeds } from './meanders.js';
import { reserveClearings } from './clearings.js';
import { paintDistricts } from './brushes.js';
import { BRIDGE, BROW, EXCURSIONS, FALLS, SHELVES, browShore, gorge, onBridge } from './gorge.js';
import { GLADES, KEEPS, thawed } from './keeps.js';
import { layBreaker } from '../breaker/earth.js';

const { abs, hypot, max, min } = Math;
export const INNER = { x:-640, z:-1480, step:4, nx:321, nz:401 };
const OUTER = { x:-2576, z:-2576, step:16, nx:323, nz:263 };
export const GRADE = .37;

// The old field rules here. Its last eight metres hand over on the slope below the overlook.
export const homeWeight = (x,z) => z<-92 || z>92 || x>78 || x<-78 ? 0 : smooth(-92,-69,z)*smooth(78,44,abs(x))*smooth(92,50,z);

// rising turns the great fall in the gorge upside down, see rising.js.
export function* surveyLand(noise, home, {strokes,beds,rising=false,breaker,fullWorld=false,camps=[]}={}) {
  const paint=strokes===null ? null : paintDistricts(noise,INNER,strokes);
  const shelves=paint ? PADS.concat(SHELVES) : PADS;
  const wave=paint && breaker ? layBreaker(noise) : null; // see breaker/earth.js
  const { n2 }=noise, relief=createRelief(noise,paint,shelves);
  const inner=yield* survey(INNER,relief.shaped), outer=yield* survey(OUTER,relief.shaped);

  function base(x,z) {
    const w=clamp(min(x-INNER.x-12,INNER.x+1268-x,z-INNER.z-12,INNER.z+1588-z)/64,0,1);
    return w===1 ? inner.at(x,z) : w===0 ? outer.at(x,z) : lerp(outer.at(x,z),inner.at(x,z),w*w*(3-2*w));
  }
  function plain(x,z) {
    const h=homeWeight(x,z);
    return h===1 ? home.height(x,z) : h>0 ? lerp(base(x,z),home.height(x,z),h) : base(x,z);
  }

  // Streams first. They open broad side valleys in the lattice before anything is levelled for a path.
  const streams=layStreams(STREAMS,plain,{ river:TARNS[0].y });
  const wide=network(streams,72);
  for (let j=0,o=0; j<INNER.nz; j++) {
    const z=INNER.z+j*4;
    if (z<-60 && z>-1440) for (let i=0; i<INNER.nx; i++) {
      const x=INNER.x+i*4, s=wide(x,z);
      if (s.d>71) continue;
      const out=max(0,s.d-s.w), k=j*INNER.nx+i, y=inner.data[k], open=smooth(-90,-116,z)*smooth(71,48,s.d);
      const floor=s.y+.55+.36*out+.0022*out*out;
      inner.data[k]=lerp(y,max(smin(y,floor,4),s.y+.3-.5*max(0,out-3)),open);
    }
    if (j%60===59) yield;
  }
  const banks=fullWorld && paint && reserveClearings([...(beds?.clearings ?? []),...camps,...GLADES,...KEEPS,...(wave?.view ?? [])]);
  if (banks) base.cliffMargin=banks.margin;
  if (banks) streams.forEach(markBends);
  const stream=network(streams,17);

  const pads=new Map(shelves.map(([x,z,,y])=>[x+':'+z,y]));
  const lines=layTrails(paint ? TRAILS.concat(EXCURSIONS) : TRAILS,plain,{ grade:GRADE, lowest:LAKE+.3,
    fixed:(x,z)=>z>-70 ? home.height(x,z) : pads.get(x+':'+z) });
  const trail=network(lines,12);
  const dry=banks && layDryBeds(n2,plain,stream,trail,banks);
  yield;

  // Winter lies by height, except for a few drifts that never leave and the warm stone that never lets it stay.
  function snowfall(x,z,y) {
    let s=y>-14 ? smooth(-.35,.5,(y-24)/26+.55*n2(x*.0105,z*.0105+3)+.2*n2(x*.043,z*.043)) : 0;
    if (paint) {
      const p=paint(x,z);
      s=max(p.snow,s*(1-p.hot));
    }
    for (const [cx,cz,r] of SNOWFIELDS) {
      const dx=x-cx, dz=z-cz, far=r+24;
      if (dx*dx+dz*dz<far*far) s=max(s,smooth(r+4,r-6,hypot(dx,dz)+9*n2(x*.031+1,z*.031)+3.4*n2(x*.11,z*.11)));
    }
    if (s>0) for (const [cx,cz,r] of WARM) {
      const dx=x-cx, dz=z-cz, far=r+16;
      if (dx*dx+dz*dz<far*far) s*=smooth(r-7,r+3,hypot(dx,dz)+3.6*n2(x*.07+8,z*.07));
    }
    return s;
  }

  // Everything known about one spot. The result is shared, so read it before asking again.
  const P={ y:0, home:0, snow:0, trail:99, half:0, id:'', wet:99, level:-1e3, pool:9, gravel:0, dryBed:0 };
  function probe(x,z) {
    const h=homeWeight(x,z);
    P.home=h; P.snow=0; P.level=-1e3; P.wet=99; P.pool=9; P.gravel=P.dryBed=0;
    const t=trail(x,z); P.trail=t.d; P.half=t.w; P.id=t.id;
    if (h===1) { P.y=home.height(x,z); return P; }
    let y=base(x,z);
    const calm=y<LAKE+2.5 ? lerp(.3,1,smooth(-.3,2.3,y-LAKE)) : 1;
    y+=calm*(.42*n2(x*.11+4,z*.11)+.15*n2(x*.34,z*.34)+.035*n2(x*1.25,z*1.25));
    if (h>0) y=lerp(y,home.height(x,z),h);
    const snow=P.snow=snowfall(x,z,y)*(1-h);
    y+=.5*snow;
    for (const p of tarns) if (abs(x-p.x)<p.rx*1.7 && abs(z-p.z)<p.rz*1.7) y=basin(x,z,y,p);

    if (t.d<12 && z<-69) {
      // Feather the shoulder into the buried toes of the shelves.
      const d=max(0,t.d-t.w), tread=t.y+.12*snow+.028*n2(x*1.2,z*1.2)-.06*smooth(t.w,0,t.d), cut=clamp(abs(tread-y)*1.5,beds ? 3.6 : 1.5,10.4);
      y=lerp(y,tread,smooth(cut,.2,d)*smooth(-69,-75,z));
    }
    const s=stream(x,z);
    if (s.d<s.w*1.17+5 && s.w>0) {
      // The banks sink away where the stream leaves a pool or reaches the lake.
      const w=s.w*(1+.15*n2(x*.21,z*.21+7)), o=s.d-w, mouth=12*max(smooth(.6,.05,s.y-LAKE),smooth(1.35,1.02,P.pool));
      const bed=o<0 ? s.y-(.26+.05*s.w)*(1-(s.d/w)**2) : s.y+.2*o+.2*smooth(0,1.3,o)+.32*o*o;
      const levee=(o<0 ? s.y+1.4*o : s.y+.26*min(o,1.5)-.55*max(0,o-1.7))-mouth;
      const ford=t.d<t.w+1 ? smooth(t.w+.9,t.w-.1,t.d) : 0;
      y=max(min(y,bed),levee);
      if (s.bend && !mouth) y=bankProfile(P,y,s,o,banks.margin(x,z));
      if (ford>0) y=lerp(y,max(y,s.y-.14),ford);
      P.level=s.y; P.wet=o;
    }
    if (x>276 && x<450 && z>-694 && z<-626) y=terraces(x,z,y);
    if (paint && z>MELT.source && z<MELT.impact && abs(x-MELT.x)<14) {
      const course=meltCourse(z,n2), bank=abs(x-course.x)-course.width;
      const thaw=smooth(MELT.source,MELT.source+7,z)*smooth(MELT.impact,MELT.impact-4,z);
      if (bank<3 && thaw>0) {
        const depth=.56*thaw*smooth(1.4,-2,bank);
        y-=depth;
        P.wet=min(P.wet,bank);
        P.snow*=1-thaw*smooth(2,0,bank);
        if (bank<1) P.level=max(P.level,y+depth);
      }
    }
    const garden=paint ? thawed(x,z,n2,beds?.garden) : 0;
    if (garden>0) { y-=.42*P.snow*garden; P.snow*=1-garden; }
    P.y=paint ? gorge(x,z,y,n2,rising) : y;
    if (wave) P.y-=wave.sunk(x,z);
    if (paint && x>FALLS.x-4 && x<-43 && abs(z-FALLS.z)<11 && P.y<FALLS.pool+.25) {
      P.level=FALLS.pool;
      P.wet=P.y-FALLS.pool;
    }
    if (rising && abs(x-BROW.x)<10 && abs(z-BROW.z)<11) {
      const q=browShore(x,z,n2);
      if (q<1.04) { P.level=BROW.level; P.wet=(q-1)*BROW.rx; }
    }
    if (dry) dry.carve(x,z,P);
    beds?.shapeGround?.(x,z,P,noise);
    return P;
  }
  // A level pool, its rim, and a short apron that returns to the slope.
  function basin(x,z,y,p) {
    const q=paint && p.id!=='plunge' ? basinDistance(x,z,p,n2) :
      hypot((x-p.x)/p.rx,(z-p.z)/p.rz)+.075*n2(x*.16+p.x,z*.16)+.03*n2(x*.5,z*.5);
    if (q>=1.55) return y;
    P.pool=q;
    if (q<1.05) { P.level=p.y; P.wet=(q-1)*p.rx; }
    return q<1 ? p.y-p.depth*(1-q*q) : lerp(y,p.y+p.rim*smooth(1,1.1,q),smooth(1.55,1.12,q));
  }
  function terraces(x,z,y) { for (let i=pools.length-1; i>=0; i--) y=basin(x,z,y,pools[i]); return y; }
  const tarns=TARNS.map(t=>({ rim:t.id==='ice' ? .25 : .5, ...t }));
  let above=1e3;
  // Stored from the topmost down and laid from the lowest up, so each wall stands over the next pool.
  const pools=BASINS.map(([x,z,rx,rz])=>{
    const y=above=min(above-.7,max(plain(x,z)+.15,LAKE+.8));
    return { x, z, rx, rz, y, depth:.42+rx*.045, rim:.1 };
  });

  // Cached tiles are surveyed at rest. Paws, feet and the waterline can
  // follow a moving patch of soil without baking a breath into a tile.
  const surface=(x,z)=>land.moving?.(x,z) ?? probe(x,z);
  const height=(x,z)=>paint && onBridge(x,z) ? BRIDGE.y : homeWeight(x,z)===1 ? home.height(x,z) : surface(x,z).y;
  const normal=(x,z,out=new THREE.Vector3(),e=.17)=>
    out.set(height(x-e,z)-height(x+e,z),2*e,height(x,z-e)-height(x,z+e)).normalize();
  const pathDist=(x,z)=>{ const a=z>-82 ? home.pathDist(x,z) : 20, b=trail(x,z).d; return min(a,b,20); };
  // Shared scale with the grove's pool: 1 at the waterline and drier above it.
  const pond=(x,z)=>{
    if (paint && onBridge(x,z)) return 9;
    const a=z>-120 && z<30 && abs(x)<90 ? home.pond(x,z) : 99, p=surface(x,z);
    return min(a,1+.9*(p.y-LAKE),p.level>-900 ? 1+.9*(p.y-p.level) : 99);
  };

  // What grows here follows from these four. They change over a few metres, not at a line.
  const S={ snow:0, autumn:0, mineral:0, hot:0 }, C=CRUST, cx=C.bx-C.ax, cz=C.bz-C.az, inv=1/(cx*cx+cz*cz);
  function season(x,z,snow) {
    S.snow=snow; S.autumn=S.mineral=S.hot=0;
    const a=PLACES.amber, d=hypot(x-a.x,z-a.z);
    if (d<a.r+34) S.autumn=smooth(a.r+9,a.r-13,d+16*n2(x*.0125,z*.0125+5)+6*n2(x*.045,z*.045)+2.2*n2(x*.17,z*.17))*(1-snow);
    if (paint) {
      const p=paint(x,z);
      S.autumn=S.autumn*(1-p.cover)+p.autumn*(1-snow);
      S.hot=p.hot;
    }
    if (x>C.ax-70 && x<C.bx+70 && z<C.az+70 && z>C.bz-70) {
      const t=clamp(((x-C.ax)*cx+(z-C.az)*cz)*inv,0,1);
      S.mineral=smooth(C.r-7,C.r-25,hypot(x-C.ax-t*cx,z-C.az-t*cz)+7*n2(x*.05,z*.05)+2.5*n2(x*.17+3,z*.17));
    }
    for (const [wx,wz,r] of WARM) S.hot=max(S.hot,smooth(r+3,r-13,hypot(x-wx,z-wz)+3*n2(x*.09,z*.09)));
    return S;
  }
  wave?.settle((x,z)=>probe(x,z).y+wave.sunk(x,z));
  const land={ LAKE, garden:beds?.garden, breaker:wave, height, normal, pathDist, pond, probe, plain, base, season, trail, stream, streams, trails:lines, pools, tarns, home, noise, paint, rising:!!paint && rising, lakeQ:relief.lakeQ };
  if (dry) land.dryBeds=dry.lines;
  return land;
}

// For tests and tools that can wait.
export function finish(work) { let s=work.next(); while (!s.done) s=work.next(); return s.value; }
