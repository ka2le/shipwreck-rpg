// Ferns, bushes and tall flowers past the reach of their models. Each is a small card at the very spot where
// cover.js grows the plant, in its size, tint and season, and it is complete before the first leaf of the model
// lets go. The cards stand in square plots that are raised ahead of the walker and cleared away behind.
import * as THREE from 'three';
import { createCards } from './cards.js';
import { seasonAt } from './habitat.js';

const { atan2, ceil, floor, hypot, max, min }=Math;
const SIDE=5; // cells of cover.js along the side of a plot
const REACH=38; // the reach of an ordinary model in metres. Others count in shares of it.
export const AFAR=new Set(['sedge','oat','horsetail','bracken','butterbur','shuttlecock','fern','silverwort','shrub','hazel','beech','spruce','bramble','foxglove','fireweed','cattail','heather','frostrose','swordfern','berrybush','snowjuniper','dogwood','whortleberry']);

// The numbers of a plant's foliage are found in its material, where three finds them too.
const PLAIN={ tintA:[1,1,1], tintB:[1,1,1], trans:[1,1,1,1], amb:1, under:.42 };
function traits(material) {
  if (!material.customProgramCacheKey().includes('leaf-')) return PLAIN;
  const { vertexShader, fragmentShader }=THREE.ShaderLib.lambert, shader={ uniforms:{}, vertexShader, fragmentShader };
  material.onBeforeCompile(shader,null);
  const { uTintA, uTintB, uTrans, uAmb, uUnder }=shader.uniforms;
  return { tintA:uTintA.value.toArray(), tintB:uTintB.value.toArray(), trans:uTrans.value.toArray(), amb:uAmb.value, under:uUnder.value };
}

// slots: the models of cover.js with { name, geometry, material, reach, evergreen }. grow(i,j) lists the plants of
// one cell for each of them, cell metres wide. Matrices, as they stand on the ground.
export function* createUnderwood({ parent, Q, shared, seasons, slots, grow, turned, cell }) {
  const high=Q.name==='high', phone=Q.name==='phone', edge=Q.extraHigh ? 210 : high ? 165 : phone ? 72 : 122, W=SIDE*cell;
  const taking=slots.map((s,k)=>({ ...s, k })).filter(s=>AFAR.has(s.name));
  const kinds=taking.map(s=>({ plant:true, leaves:s.geometry, map:s.material.map, traits:traits(s.material) }));
  const cards=yield* createCards({ parent, name:'valley-underwood', kinds, Q, shared, seasons, painted:true,
    show:[REACH*.55,REACH*.74], gone:[edge*.66,edge], pixels:Q.extraHigh ? [128,128] : high ? [96,96] : phone ? [48,48] : [64,64] });
  yield;
  const plots=new Map(), queue=[], season=[0,0,0,0], away=(p,x,z)=>hypot(max(p.i*W-x,0,x-(p.i+1)*W),max(p.j*W-z,0,z-(p.j+1)*W));
  let job=null, lastX=1e9, lastZ=1e9;

  function* raise(plot) {
    const rows=[];
    for (let a=0; a<SIDE; a++) for (let b=0; b<SIDE; b++) {
      for (const sets of [grow(plot.i*SIDE+a,plot.j*SIDE+b),turned(plot.i*SIDE+a,plot.j*SIDE+b)]) for (let n=0; n<taking.length; n++) {
        const list=sets[taking[n].k]; if (!list) continue;
        const { half, low, high:top }=cards.frames[n], tall=top-low, { reach, evergreen }=taking[n];
        for (let o=0; o<list.length; o+=16) {
          const x=list[o+12], z=list[o+14], s=hypot(list[o],list[o+1],list[o+2]), up=list[o+5];
          seasonAt(seasons,x,z,season);
          rows.push(2*half*s,atan2(-list[o+2],list[o]),min(1,max(.5,.36+.64*top*up)),season[0]*.8, list[o+4]*tall,up*tall,list[o+6]*tall,season[1]*(evergreen ? .16 : 1),
            1,reach/REACH,n,season[2], x,list[o+13]+low*up*(list[o+15]===1 ? 1 : Math.cos(list[o+15]-1)),z,list[o+15]);
        }
      }
      yield;
    }
    if (rows.length) plot.block=cards.put(rows);
  }
  function plan(x,z) {
    lastX=x; lastZ=z; queue.length=0;
    for (const [k,p] of plots) if (away(p,x,z)>edge+W*1.5) { if (p.block) cards.drop(p.block); plots.delete(k); if (job?.plot===p) job=null; }
    const r=edge+W*.6, n=ceil(r/W), ci=floor(x/W), cj=floor(z/W);
    for (let i=ci-n; i<=ci+n; i++) for (let j=cj-n; j<=cj+n; j++) {
      const k=i*4096+j, p={ i, j, k, block:null }; if (plots.has(k)) continue;
      p.d=away(p,x,z); if (p.d<r) queue.push(p);
    }
    queue.sort((a,b)=>b.d-a.d);
  }
  // One cell. False once everything stands.
  function step() {
    if (!job) { const plot=queue.pop(); if (!plot) return false; plots.set(plot.k,plot); job={ plot, run:raise(plot) }; }
    if (job.run.next().done) job=null;
    return true;
  }
  return {
    group:cards.group, edge,
    *prepare(x,z) { plan(x,z); let n=0; while (step()) if (++n%8===0) yield; cards.update(x,z); },
    update(x,z,until) {
      if (hypot(x-lastX,z-lastZ)>W*.25) plan(x,z);
      while (performance.now()<until && step());
      cards.update(x,z);
    },
    count:cards.count, waiting:()=>queue.length+(job ? 1 : 0),
    dispose() { cards.dispose(); plots.clear(); queue.length=0; job=null; },
  };
}
