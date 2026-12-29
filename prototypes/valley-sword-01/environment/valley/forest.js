// Every tree and boulder of the valley, set once from the land itself. Those around the walker are modelled.
// The rest are cards that wear a portrait of the same model (cards.js). Going away, the portrait fills in behind
// the model spray by spray and is complete before the first spray of the model lets go, so a tree is never
// missing a part and never changes its size, shape or light.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth } from '../../../valley-01/util.js';
import { DODGE_HEAD, PLACE, WOOD, kin, melt, rootless } from '../leaf.js';
import { SLOTS } from '../dodge.js';
import { plantView, STEP } from '../vegetation.js';
import { LAKE, VIEWS } from './geography.js';
import { swap } from './ground.js';
import { BROAD, CROWN, FIR, GRADE, createCards, grade } from './cards.js';
import { OUTER, seasonal } from './habitat.js';
import { regrowth } from './forest-pattern.js';
import { GIRTH, timber, dice } from './timber.js';
import { districtTrees } from './crowns.js';
import { createBoulders } from './boulders.js';
import { inStone } from './rock-garden.js';
import { BRIM, GLADES } from './keeps.js';
import { gateTrees } from '../../portals/places.js';

const { abs, floor, hypot, max, min }=Math;

// Model IDs stay independent of the detail setting, so a change of detail can
// simplify the tree without moving the trunk or changing its collision radius.
function species(brush,original,roll) {
  switch (brush) {
    case 'willow': return roll<.72 ? 5 : original;
    case 'amber': return roll<.74 ? 6 : original;
    case 'greenwood': return roll<.43 ? 6 : original;
    case 'fern': return roll<.18 ? 5 : roll<.38 ? 6 : original;
    case 'cedar': return roll<.71 ? 7 : original;
    case 'snow': return roll<.52 ? 7 : original;
    case 'glacier': return roll<.43 ? 4 : original;
    case 'heath': return roll<.42 ? 7 : original;
    default: return original;
  }
}

// Whether a place lies in one of many circles.
function nearby(circles, S=32) {
  const cells=new Map(), key=(i,j)=>i*4096+j;
  for (const c of circles) for (let i=floor((c.x-c.r)/S); i<=floor((c.x+c.r)/S); i++) for (let j=floor((c.z-c.r)/S); j<=floor((c.z+c.r)/S); j++) {
    const k=key(i,j); if (cells.has(k)) cells.get(k).push(c); else cells.set(k,[c]);
  }
  return (x,z)=>{
    const list=cells.get(key(floor(x/S),floor(z/S))); if (!list) return false;
    for (const c of list) if ((c.x-x)**2+(c.z-z)**2<c.r*c.r) return true;
    return false;
  };
}

// Set trees and stones by looking at the ground they would stand on. Returns plain typed lists.
export function* plantForest({ land, woodland, patch, solids, seed, reserved, tracks, bare=[], camps=[], dense=false },mountains) {
  if (dense) bare=[...bare,...GLADES,...(land.rising ? BRIM : [])];
  const PITCH=land.paint ? 6.35 : 8.2, { canopy }=woodland;
  const occupied=(x,z,r,foot=r)=>reserved?.(x,z,r) || tracks?.(x,z,foot) ||
    land.paint && bare.some(b=>abs(x-b.x)<r+b.r && (x-b.x)**2+(z-b.z)**2<(r+b.r)**2);
  const list=()=>({ x:[], y:[], z:[], s:[], a:[], kind:[], h:[], leanX:[], leanZ:[] }), wild=list(), stand=list(), rocks={ x:[], y:[], z:[], r:[], h:[], a:[], v:[] };
  const camp=nearby(camps);
  // Wind and cold keep the trees of the passes short. On slopes that nobody climbs they may stand taller.
  const stature=(x,z,y,least)=>lerp(lerp(1,least,smooth(34,82,y)),lerp(1,.62,smooth(60,190,y)),woodland.remote?.(x,z) ?? 0);
  const roll=dice(seed*7+3), steep=(x,z)=>hypot(land.plain(x+2,z)-land.plain(x-2,z),land.plain(x,z+2)-land.plain(x,z-2))/4;
  // The old grove brings its own trees. A second list stands in for them when it is too far away to draw.
  const settled=(x,z)=>abs(x)<80 && z>-66 && z<50 || x>-56 && x<56 && z>-92 && z<50 && patch(x,z)>-3.5;
  for (let j=floor(-1470/PITCH); j<floor(110/PITCH); j++) {
    for (let i=floor(-632/PITCH); i<floor(632/PITCH); i++) {
      const pick=roll(i,j,0);
      if (pick>.96) continue;
      const x=(i+.08+.84*roll(i,j,1))*PITCH, z=(j+.08+.84*roll(i,j,2))*PITCH;
      const trees=settled(x,z) ? stand : wild;
      const p=land.probe(x,z), y=p.y, up=y-LAKE, trail=p.trail-p.half, wet=p.wet, snow=p.snow;
      if (p.dryBed>0 || p.gravel>.18 || up<.8 || trail<(land.paint ? 1.65 : 2.3) || wet<(land.paint ? 1.25 : 2.2)) continue;
      const w=trees===stand ? .8 : woodland(x,z,y,!camp(x,z));
      if (pick>w*.94*(land.paint ? smooth(.9,3.8,trail) : smooth(1.6,5.5,trail))) continue;
      const edge=trees===wild && canopy ? canopy(x,z) : 1;
      if (!edge) continue;
      if (steep(x,z)>1.12 || trees===wild && solids.hits(x,z,1.4)) continue;
      const fall=land.season(x,z,snow).autumn, needles=clamp(.13+.74*smooth(7,52,up)+.42*snow+.34*land.noise.n2(x*.013+4,z*.013)-1.05*fall,0,1);
      const snag=y>44 && roll(i,j,3)<smooth(44,78,y)*.42;
      const base=snag ? 4 : roll(i,j,4)<needles ? 2+(roll(i,j,5)>.5?1:0) : roll(i,j,5)>.5?1:0;
      const kind=land.paint && trees===wild ? species(land.paint(x,z).brush,base,roll(i,j,9)) : base;
      const size=land.paint ? lerp(.62,1.27,roll(i,j,6)**.85) : lerp(.66,1.2,roll(i,j,6)**.8);
      const s=size*stature(x,z,y,.48)*(fall>.5 ? 1.06 : 1)*lerp(.57,1,edge);
      const rooted=land.paint && trees===wild, tilt=rooted ? .06 : 0;
      if (trees===wild && occupied(x,z,1.3,GIRTH[kind]*s)) continue;
      if (rooted && inStone(land,x,y,z,.42+GIRTH[kind]*s)) continue;
      trees.x.push(x); trees.y.push(rooted ? y-.09*s : y-.16-.25*steep(x,z)*s); trees.z.push(z); trees.s.push(s); trees.a.push(roll(i,j,7)*TAU); trees.kind.push(kind); trees.h.push(roll(i,j,8));
      trees.leanX.push(tilt*(2*roll(i,j,10)-1)); trees.leanZ.push(tilt*(2*roll(i,j,11)-1));
    }
    if (j%14===0) yield;
  }
  const step=land.paint ? 11 : 15, heavy=[];
  for (let j=floor(-1460/step); j<floor(-74/step); j++) for (let i=floor(-600/step); i<floor(600/step); i++) {
    const x=(i+roll(i,j,20))*step, z=(j+roll(i,j,21))*step;
    if (settled(x,z)) continue;
    const p=land.probe(x,z), y=p.y, stream=p.wet, up=y-LAKE, snow=p.snow;
    if (up<-.4 || y>150) continue;
    const s=steep(x,z), q=land.season(x,z,snow), odds=.10+.34*smooth(.32,.8,s)+.42*smooth(9,1,stream)*(stream>.4?1:0)+.22*smooth(20,70,y)+.3*q.hot-.3*q.mineral
      +(land.paint ? .13+.17*snow : 0);
    if (roll(i,j,22)>odds) continue;
    const n=1+floor(roll(i,j,23)**2*4);
    for (let k=0; k<n; k++) {
      const a=roll(i,j,24+k)*TAU, o=k*(1.1+roll(i,j,30+k)*1.5), X=x+Math.cos(a)*o, Z=z+Math.sin(a)*o, r=lerp(.34,2.3,roll(i,j,36+k)**2.6)*(k?.55:1)*(1+.5*smooth(.5,1,s));
      const g=land.probe(X,Z);
      if (g.dryBed>0 || g.gravel>.18 || g.trail-g.half<r+.75 || g.wet<r*.2 || solids.hits(X,Z,r+.3) || occupied(X,Z,r+.3) || VIEWS.some(v=>hypot(v.x-X,v.z-Z)<r+2.6)) continue;
      const h=r*lerp(.55,1.05,roll(i,j,42+k));
      if (inStone(land,X,g.y,Z,r*.69)) continue;
      rocks.x.push(X); rocks.y.push(g.y+.10*h); rocks.z.push(Z); rocks.r.push(r); rocks.h.push(h); rocks.a.push(roll(i,j,48+k)*TAU); rocks.v.push(roll(i,j,54+k));
      if (h>.42) heavy.push([X,Z,r*.86]);
    }
  }
  // Added only now, so that stones may lie against each other.
  for (const q of heavy) solids.add(...q);
  for (let i=0; i<wild.x.length; i++) solids.add(wild.x[i],wild.z[i],GIRTH[wild.kind[i]]*wild.s[i]);
  // The pairs that hide a way through, see portals/. own names the exact model and height of these.
  if (dense) {
    wild.own=new Map();
    for (const t of gateTrees()) {
      wild.own.set(wild.x.length,t);
      wild.x.push(t.x); wild.y.push(land.height(t.x,t.z)-.09*t.s); wild.z.push(t.z); wild.s.push(t.s); wild.a.push(t.a);
      wild.kind.push(t.kind); wild.h.push(.5); wild.leanX.push(0); wild.leanZ.push(0);
      solids.add(t.x,t.z,GIRTH[t.kind]*t.s);
    }
  }
  yield;
  const slopes=dense ? yield* plantSlopes(land,woodland,roll,list,mountains) : null;
  if (dense) yield* closeGaps();
  // A few of the high firs stand on closed ground inside the survey.
  if (mountains) for (let i=0; i<wild.y.length; i++)
    wild.y[i]=mountains(wild.x[i],wild.z[i],wild.y[i],land.base);
  return { trees:wild, stand, rocks, slopes };

  // Root the next generation on one side of a parent. Short arcs and a few
  // outliers leave passages between families even where the crowns touch.
  function* closeGaps() {
    const FINE=4.4, first=wild.x.length;
    if (canopy) for (let t=0; t<first; t++) {
      if (t%800===799) yield;
      const x=wild.x[t], z=wild.z[t];
      if (wild.kind[t]===4 || wild.own.has(t)) continue;
      // Use the parent's original planting cell, never its position in the
      // list. Removing one tree must not move any unrelated family.
      const i=floor(x/PITCH), j=floor(z/PITCH);
      if (roll(i,j,90)>=.67*regrowth(x,z)) continue;
      const turn=TAU*roll(i,j,91), count=2+floor(3*roll(i,j,92));
      for (let k=0; k<count; k++) {
        const salt=100+11*k, a=turn+k*.96+.36*roll(i,j,salt+1);
        const d=1.94+.28*wild.s[t]+1.82*roll(i,j,salt+2)**2;
        const u=x+d*Math.cos(a), v=z+d*Math.sin(a);
        if (regrowth(u,v)>0) young(i,j,u,v,salt,t);
      }
    }
    // Scattered seedlings still take root between the families, and on
    // slopes where few trees reach old age.
    for (let j=floor(-1470/FINE); j<floor(-60/FINE); j++) {
      for (let i=floor(-632/FINE); i<floor(632/FINE); i++) {
        const x=(i+.06+.88*roll(i,j,61))*FINE, z=(j+.06+.88*roll(i,j,62))*FINE;
        young(i,j,x,z,60);
      }
      if (j%14===0) yield;
    }
    wild.young=first;
  }

  function young(i,j,x,z,salt,parent=-1) {
    const pick=roll(i,j,salt);
    if (pick>.94 || settled(x,z)) return;
    const { y,trail,half,wet,snow,dryBed,gravel }=land.probe(x,z), verge=trail-half;
    if (dryBed>0 || gravel>.18 || y-LAKE<1 || verge<4.2 || wet<1.5) return;
    const open=.94*smooth(4.2,19,verge);
    if (pick>open || solids.hits(x,z,1.15) || camp(x,z)) return;
    const edge=canopy ? canopy(x,z) : 1;
    if (!edge) return;
    const bank=steep(x,z), w=woodland(x,z,y);
    // The isolated slope trees must respect the same glade as the wood.
    const lone=parent<0 ? .30*smooth(6,16,y-LAKE)*smooth(16,40,verge)*edge : 0;
    const grouped=parent<0 && canopy ? regrowth(x,z)*smooth(.32,.68,w) : 0;
    const chance=smooth(.10,.62,w)*(1-.48*grouped);
    if (bank>1.65 || pick>open*max(chance,lone)*smooth(1.75,1.2,bank)) return;

    const size=lerp(.44,.88,roll(i,j,salt+3)**1.25)*stature(x,z,y,.5)*lerp(.64,1,edge);
    const s=parent<0 ? size : min(size,.92*wild.s[parent]);
    const fall=land.season(x,z,snow).autumn, needles=clamp(.20+.74*smooth(7,52,y-LAKE)+.42*snow+.34*land.noise.n2(x*.013+4,z*.013)-1.05*fall,0,1);
    const base=roll(i,j,salt+4)<needles || bank>1.2 ? 2+(roll(i,j,salt+5)>.5?1:0) : roll(i,j,salt+5)>.5?1:0;
    const kind=bank>1.2 ? base : parent>=0 ? wild.kind[parent] : species(land.paint(x,z).brush,base,roll(i,j,salt+6));
    if (kind===4 || occupied(x,z,2.2,GIRTH[kind]*s) || inStone(land,x,y,z,.3+GIRTH[kind]*s)) return;
    wild.x.push(x); wild.y.push(y-(.09+.3*max(0,bank-1.1))*s); wild.z.push(z); wild.s.push(s); wild.a.push(roll(i,j,salt+7)*TAU); wild.kind.push(kind); wild.h.push(.35+.65*roll(i,j,salt+8));
    const dx=parent<0 ? 0 : x-wild.x[parent], dz=parent<0 ? 0 : z-wild.z[parent];
    wild.leanX.push(.08*(2*roll(i,j,salt+9)-1)+.022*dx); wild.leanZ.push(.08*(2*roll(i,j,salt+10)-1)+.022*dz);
    solids.add(x,z,GIRTH[kind]*s);
  }
}

// The slopes that close the valley in are out of reach, so their woods only exist as cards. They climb from the
// edge of the planted ground to the tree line and thin out on the way.
function* plantSlopes(land, woodland, roll, list, mountains) {
  const out={ ...list(), snow:[], autumn:[], wood:[], tone:[] }, P=9.2;
  for (let j=floor(-2350/P); j<floor(760/P); j++) {
    for (let i=floor(-1560/P); i<floor(1560/P); i++) {
      const pick=roll(i,j,80);
      if (pick>.95) continue;
      const x=(i+roll(i,j,81))*P, z=(j+roll(i,j,82))*P;
      if (x>OUTER.x0 && x<OUTER.x1 && z>OUTER.z0 && z<OUTER.z1) continue;
      const y=land.plain(x,z), w=y>270 ? 0 : woodland(x,z,y);
      if (pick>.95*w) continue;
      if (hypot(land.plain(x+3,z)-land.plain(x-3,z),land.plain(x,z+3)-land.plain(x,z-3))/6>1.25) continue;
      const p=land.probe(x,z), q=land.season(x,z,p.snow), s=lerp(.72,1.25,roll(i,j,83))*lerp(1,.62,smooth(60,190,y));
      // Keep slope cards on the same distant ground. A bare pass can
      // decline a tree without disturbing the survey or any other stand.
      const root=mountains ? mountains(x,z,p.y,land.base,true) : p.y;
      if (root===null) continue;
      const broad=q.autumn>.35 && roll(i,j,84)<.7 || y<-40 && roll(i,j,84)<.32;
      out.x.push(x); out.y.push(root-.5); out.z.push(z); out.s.push(s); out.a.push(roll(i,j,85)*TAU); out.kind.push(broad ? roll(i,j,86)>.5?1:0 : roll(i,j,86)<.4 ? 7 : 2+(roll(i,j,86)>.7?1:0)); out.h.push(roll(i,j,87));
      out.leanX.push(0); out.leanZ.push(0); out.snow.push(.85*clamp(p.snow,0,1)); out.autumn.push(q.autumn); out.wood.push(.8*w); out.tone.push(1);
    }
    if (j%20===0) yield;
  }
  return out;
}

export const BEND=/* glsl */`
vec2 dodgeAway(vec2 root){
  vec2 sum = vec2(0.);
  for (int i = 0; i < ${SLOTS}; i++) {
    if (i >= uDodgeN) break;
    vec2 d = root - uDodge[i].xy; float a = length(d);
    sum += d*(uDodge[i].z*(1. - smoothstep(.15, 1., a/(uDodge[i].w*2.7)))/max(a, .4));
  }
  return sum;
}
vec2 bendAway(vec2 root, float tall){ return (dodgeAway(root) + galeAt(root))*bendAt(tall); }`;
// A standing tree. In a storm, and when something is about to come down beside it, stem and crown bend from the root
// by the same curve. Its low sprays part for the walker, and what hangs right before the eyes lets go instead of filling the view.
export function standing(material, rooted=false) {
  const m=material.clone(), key=material.customProgramCacheKey(), leafy=key.includes('leaf-');
  m.customProgramCacheKey=()=>key+'-standing'+(rooted ? '-bank' : '');
  m.onBeforeCompile=(shader,renderer)=>{
    material.onBeforeCompile(shader,renderer);
    rootless(shader);
    if (rooted) {
      // Only the root plate follows the sampled slope. Above chest height the stem and
      // its boughs keep growing as one. Offset the bark grain along each trunk.
      shader.vertexShader='attribute vec2 aBank;\n'+shader.vertexShader;
      swap(shader,'vertexShader','vB = aBark; vUv0 = uv;',`
        vB = aBark;
        vB.w += (rnd - .5)*.8;
        vB.z += (rnd - .5)*.17;
        vUv0 = uv + vec2(fract(3.14*rnd), rnd);
        gw.y += dot(gw.xz-org.xz,aBank)*(1.-smoothstep(.17,1.3,position.y));`);
    }
    swap(shader,'vertexShader','void main() {',`${leafy ? 'uniform sampler2D uField; uniform vec4 uFieldR;' : ''} ${BEND}
void main() {`);
    swap(shader,'vertexShader',PLACE,`${leafy ? `
      { vec2 off = gw.xz - cameraPosition.xz;
        if (dot(off, off) < 12. && abs(gw.y - cameraPosition.y + .35) < 1.8) {
          vec4 fd = texture2D(uField, (gw.xz - uFieldR.xy)*uFieldR.zw); float give = min(aFx.x*1.5, .8);
          gw.xz += fd.xy*give; gw.y -= length(fd.xy)*give*.4;
        } }` : ''}
      gw.xz += bendAway(org.xz, max(gw.y - org.y, 0.));
      vWP = gw.xyz;`);
    if (!leafy) { shader.vertexShader=DODGE_HEAD+shader.vertexShader; return; } // leaves have it already
    swap(shader,'vertexShader','float fadeAt = distance(org.xz, cameraPosition.xz)',`float fadeAt = distance(org.xz, cameraPosition.xz)/${GRADE}`);
    swap(shader,'fragmentShader','#include <common>',`#include <common>\n${CROWN}`);
    swap(shader,'fragmentShader','#include <alphatest_fragment>','diffuseColor.a *= smoothstep(.16, .5, vViewPosition.z);\n#include <alphatest_fragment>');
    swap(shader,'fragmentShader',`mix(1., uUnder, ${WOOD}*uShadeK.y)`,'mix(1., crownSun(vFx.z, vSe.z), uShadeK.y)');
  };
  return m;
}

// Draw the upper limbs of a crown before the lower ones, for a light from above.
function topFirst(g) {
  const I=g.index.array, y=g.attributes.position, n=I.length/3, mean=new Float32Array(n);
  for (let t=0; t<n; t++) mean[t]=y.getY(I[t*3])+y.getY(I[t*3+1])+y.getY(I[t*3+2]);
  const order=[...mean.keys()].sort((a,b)=>mean[b]-mean[a]), was=I.slice();
  order.forEach((t,k)=>{ for (let j=0; j<3; j++) I[k*3+j]=was[t*3+j]; });
}

// A spray is little more than a third leaf, and its shadow far from the walker only a few pixels wide. Solid
// cards of the leaves' own area let as much light through and are drawn several times faster.
function solidCards(source) {
  const g=source.shade.clone(), { position:p, uv }=g.attributes, I=g.index.array, { data, width, height }=source.map.image, first=Int32Array.from({length:p.count},(_,i)=>i), parts=new Map();
  const root=i=>{ while (first[i]!==i) i=first[i]; return i; };
  for (let t=0; t<I.length; t+=3) for (const j of [1,2]) { const a=root(I[t]), b=root(I[t+j]); first[max(a,b)]=min(a,b); }
  for (let i=0; i<p.count; i++) { const k=root(i); if (parts.has(k)) parts.get(k).push(i); else parts.set(k,[i]); }
  const N=16, known=new Map();
  for (const at of parts.values()) {
    if (at.length!==4) continue; // stems are solid already
    const U=at.map(i=>uv.getX(i)*width), V=at.map(i=>uv.getY(i)*height), key=[...U,...V].map(floor).join();
    if (!known.has(key)) {
      let leaf=0;
      for (let k=0; k<N*N; k++) {
        const s=(k%N+.5)/N, t=(floor(k/N)+.5)/N, mix=c=>lerp(lerp(c[0],c[1],s),lerp(c[2],c[3],s),t);
        leaf+=data[(min(height-1,floor(mix(V)))*width+min(width-1,floor(mix(U))))*4+3]>102;
      }
      known.set(key,1.04*Math.sqrt(leaf)/N); // the map's own texels round thin leaves up a little
    }
    const size=known.get(key), mid=[0,1,2].map(c=>at.reduce((sum,i)=>sum+p.array[i*3+c],0)/4);
    for (const i of at) for (let c=0; c<3; c++) p.array[i*3+c]=lerp(mid[c],p.array[i*3+c],size);
  }
  return g;
}

const CELL=26, slot=(x,z)=>(floor(x/CELL)+512)*2048+floor(z/CELL)+1024;
export function index(list) {
  const cells=new Map();
  for (let i=0; i<list.x.length; i++) { const k=slot(list.x[i],list.z[i]); if (cells.has(k)) cells.get(k).push(i); else cells.set(k,[i]); }
  return (x,z,r,visit)=>{
    for (let a=floor((x-r)/CELL); a<=floor((x+r)/CELL); a++) for (let b=floor((z-r)/CELL); b<=floor((z+r)/CELL); b++) {
      const c=cells.get((a+512)*2048+b+1024);
      if (c) for (let k=0; k<c.length; k++) { const i=c[k]; if ((list.x[i]-x)**2+(list.z[i]-z)**2<r*r) visit(i); }
    }
  };
}

export function* createForest({ parent, plan, Q, seed, root, tex, mats, shared, seasons, land }) {
  const painted=!!land.paint, { trees, rocks }=plan, { stones, kinds }=timber({ Q, seed, root, tex, painted }), phone=Q.name==='phone', high=Q.name==='high'; yield;
  const borrowed=painted ? 0 : phone ? 1 : 2;
  if (painted) { kinds.push(...districtTrees({Q,seed,tex})); yield; }
  // Over the first half of the band the portrait fills in, over the second the model lets go.
  const reach=high ? 64 : phone ? 30 : 43, band=high ? 17 : phone ? 10 : 13, fade=new THREE.Vector3(reach-band*.5,reach,0); // metres for a tree of full size, see grade()
  const group=new THREE.Group(); group.name='valley-forest-3d'; parent.add(group);
  // Light has one model of each family, so its second kinds share the first.
  const light=[0,0,1,1,2,3,4,5];
  const model=k=>phone ? light[k] : k, count=trees.x.length;

  const bark=melt(standing(seasonal(mats.bark,seasons,{snow:.8}),painted),[reach-band*.25,reach,0],GRADE);
  const broad=standing(seasonal(kin(mats.canopy,{ ...BROAD, fade, whole:-1 }),seasons,{ snow:.85, sag:.3 }));
  const willow=tex.willow && standing(seasonal(kin(mats.canopy,{ ...BROAD, map:tex.willow, alphaTest:.4, fade, whole:-1 }),seasons,{ snow:.85, sag:.3 }));
  const needle=standing(seasonal(kin(mats.canopy,{ ...FIR, map:tex.needles || tex.wild, alphaTest:.4, wind:[.15,.6,.05,.005], dodge:[.4,1.7], gloss:.01, fade, whole:-1 }),seasons,{ sag:.5, autumn:painted ? .19 : 1 }));
  const slots=[], cap=high ? 300 : phone ? 90 : 190;
  const batch=(g,m,cast,n,name)=>{
    const b=new THREE.InstancedMesh(g,m,n); b.name=name; b.castShadow=cast; b.receiveShadow=true; b.frustumCulled=false; b.count=0; b.matrixAutoUpdate=false;
    b.instanceMatrix.setUsage(THREE.DynamicDrawUsage); b.renderOrder=0; group.add(b); return b;
  };
  for (const k of kinds) {
    const bank=painted && new THREE.InstancedBufferAttribute(new Float32Array(2*cap),2).setUsage(THREE.DynamicDrawUsage);
    if (bank) k.wood.setAttribute('aBank',bank);
    const leaf=willow && k.map===tex.willow ? willow : k.broad ? broad : needle;
    slots.push({ bank, wood:batch(k.wood,bark,false,cap,'valley-trunks'), leaves:k.leaves && batch(k.leaves,leaf,false,cap,'valley-crowns') });
  }
  // Shadows come from lighter copies, gathered from the ground that the shadow map covers. The models end
  // nearer than that, and a shadow that arrived with its model would give the seam away.
  const shadeCap=high ? 1000 : phone ? 420 : 800, shades=kinds.map(k=>{
    if (k.leaves) topFirst(k.shade);
    const veil=new THREE.MeshBasicMaterial({ map:k.map ?? null, alphaTest:k.map ? .4 : 0, side:THREE.DoubleSide, colorWrite:false, depthWrite:false });
    const b=batch(k.shade,veil,true,shadeCap,'valley-shade'); b.visible=false; return b;
  });
  const leafy=high ? 50 : phone ? 24 : 36, slab=new THREE.MeshBasicMaterial({ side:THREE.DoubleSide, colorWrite:false, depthWrite:false });
  const solid=kinds.map((k,i)=>{
    if (!painted || !k.map?.image?.data) return shades[i];
    const b=batch(solidCards(k),slab,true,shadeCap,'valley-shade'); b.visible=false; return b;
  }), casters=[...new Set([...shades,...solid])];
  const nearTree=index(trees), nearRock=index(rocks), view=plantView();
  // The plain valley keeps its few round stones around the walker.
  const rockCap=high ? 230 : phone ? 70 : 140, rockReach=high ? 92 : phone ? 44 : 64;
  const boulders=painted && createBoulders({ rocks, land, Q, seed, rock:mats.rock, seasons, parent:group, near:nearRock });
  const stone=!painted && melt(seasonal(mats.rock,seasons,{snow:.95}),[rockReach-9,rockReach,6]), piles=painted ? [] : stones.map(g=>batch(g,stone,true,rockCap,'valley-stones'));

  const M=new THREE.Matrix4(), E=M.elements;
  function matrix(x,y,z,a,sx,sy,sz) {
    const c=Math.cos(a), s=Math.sin(a);
    E[0]=c*sx; E[1]=0; E[2]=-s*sx; E[4]=0; E[5]=sy; E[6]=0; E[8]=s*sz; E[9]=0; E[10]=c*sz; E[12]=x; E[13]=y; E[14]=z;
    return E;
  }
  // The detailed mesh, shadow and distant portrait share the same lean and height.
  const heightScale=h=>painted ? lerp(.81,1.19,h) : lerp(.88,1.14,h);
  function treeMatrix(i) {
    const s=trees.s[i], h=s*heightScale(trees.h[i]), e=matrix(trees.x[i],trees.y[i],trees.z[i],trees.a[i],s,h,s);
    e[4]=trees.leanX[i]*h; e[6]=trees.leanZ[i]*h;
    return e;
  }
  // Four probes once per nearby tree, never for a hillside of distant cards.
  const banks=painted && new Float32Array(count*2).fill(NaN);
  function bankAt(i,slot) {
    const j=i*2;
    if (Number.isNaN(banks[j])) {
      const x=trees.x[i], z=trees.z[i], d=trees.s[i]*1.12;
      const dx=land.height(x+d,z)-land.height(x-d,z), dz=land.height(x,z+d)-land.height(x,z-d);
      const div=max(d*2,hypot(dx,dz)); // keep the flutes upright even at a cliff lip
      banks[j]=dx/div; banks[j+1]=dz/div;
    }
    slot.bank.setXY(slot.n,banks[j],banks[j+1]);
  }
  let lx=1e9, lz=1e9, replaced, changed=false;
  function gather(x,z,cull) {
    for (const s of slots) s.n=0;
    nearTree(x,z,reach*1.2+STEP,i=>{
      if (replaced?.has(i)) return;
      const k=model(trees.kind[i]), s=slots[k], far=reach*grade(trees.s[i])+STEP;
      if (s.n>=cap || (trees.x[i]-x)**2+(trees.z[i]-z)**2>far*far) return;
      // The light has its own complete copy. Only send the detailed model
      // if the view could include a limb, allowing for wind and travel.
      if (cull) {
        const {centre,radius}=bounds[k], scale=trees.s[i];
        if (!view.includes(trees.x[i],trees.y[i]+centre*scale,trees.z[i],radius*scale)) return;
      }
      const e=treeMatrix(i);
      if (s.bank) bankAt(i,s);
      s.wood.instanceMatrix.array.set(e,s.n*16); if (s.leaves) s.leaves.instanceMatrix.array.set(e,s.n*16); s.n++;
    });
    for (const s of slots) {
      if (s.bank && s.n) s.bank.needsUpdate=true;
      for (const b of [s.wood,s.leaves]) if (b) { b.count=s.n; b.visible=s.n>0; b.instanceMatrix.needsUpdate=true; }
    }
    if (boulders) return boulders.gather(x,z,cull ? view : null);
    for (const p of piles) p.count=0;
    nearRock(x,z,rockReach+3,i=>{
      const p=piles[floor(rocks.v[i]*3)%piles.length]; if (p.count>=rockCap) return;
      p.instanceMatrix.array.set(matrix(rocks.x[i],rocks.y[i],rocks.z[i],rocks.a[i],rocks.r[i],rocks.h[i],rocks.r[i]*lerp(.8,1.1,rocks.h[i]%1)),p.count*16); p.count++;
    });
    for (const p of piles) { p.visible=p.count>0; p.instanceMatrix.needsUpdate=true; }
  }
  // Every tree whose shadow can fall into the map: axes, middle and half size are the map's own (grove.js).
  // Those nearest to the sun go first, because whatever lies in their shade is then never drawn.
  const fallen=shades.map(()=>[]);
  function stage({ axes:[U,V], at, half }) {
    const sx=U.y*V.z-U.z*V.y, sy=U.z*V.x-U.x*V.z, sz=U.x*V.y-U.y*V.x, up=sy>0 ? 1 : -1;
    boulders && boulders.stage(lx,lz,(x,y,z,r)=>abs(x*U.x+y*U.y+z*U.z-at[0])<half[0]+r && abs(x*V.x+y*V.y+z*V.z-at[1])<half[1]+r);
    nearTree(lx,lz,104,i=>{
      if (replaced?.has(i)) return;
      const x=trees.x[i], y=trees.y[i], z=trees.z[i], s=trees.s[i], u=x*U.x+y*U.y+z*U.z-at[0], v=x*V.x+y*V.y+z*V.z-at[1];
      if (abs(u)>half[0]+5 || v>half[1]+4 || v+(4+19*s)*V.y<-half[1]) return;
      fallen[model(trees.kind[i])].push({ i, w:up*(x*sx+(y+9*s)*sy+z*sz), far:(x-lx)**2+(z-lz)**2>leafy*leafy });
    });
    for (const b of casters) b.count=0;
    fallen.forEach((list,k)=>{
      for (const { i, far } of list.sort((a,b)=>b.w-a.w)) {
        const b=(far ? solid : shades)[k];
        if (b.count<shadeCap) b.instanceMatrix.array.set(treeMatrix(i),b.count++*16);
      }
      list.length=0;
    });
    for (const b of casters) { b.visible=b.count>0; b.instanceMatrix.needsUpdate=true; }
  }

  // ---- cards ----
  for (const k of kinds) k.traits=k.broad ? BROAD : FIR;
  const cards=yield* createCards({ parent, kinds, Q, shared, seasons, painted, show:[reach-band,reach-band*.52], pixels:high ? [256,384] : phone ? [128,192] : [192,256] });
  const bounds=cards.frames.map(({half,high})=>({centre:high*.5,radius:hypot(half,half,high*.65)+1}));
  const size=(list,i)=>[list.s[i],list.s[i]*heightScale(list.h[i])];
  cards.sow(trees,model,size); yield;
  if (plan.slopes) { cards.sow(plan.slopes,model,size); yield; }
  const [stand]=cards.sow(plan.stand,model,size,[150,186]);
  if (stand) stand.visible=false;

  return {
    group, cards:cards.group, reach, stage, canopy:broad,
    // Let a study substitute close models and their shadows. The walk keeps
    // the same collisions, distant trees and ground cover in both views.
    eachModel(x,z,r,visit) {
      nearTree(x,z,r,i=>visit(i,trees.kind[i],new THREE.Matrix4().fromArray(treeMatrix(i))));
    },
    replaceModels(indices) { replaced=indices; changed=true; },
    // The ground cover shares the planting index, independent of which trunks are in view.
    eachTrunk(x,z,r,visit) {
      nearTree(x,z,r,i=>visit(trees.x[i],trees.z[i],GIRTH[trees.kind[i]]*trees.s[i],trees.kind[i]));
    },
    strike() { for (const b of casters) b.visible=false; if (boulders) boulders.strike(); },
    // Cards take the old grove's place while it is far away. Its models are put away once they are complete.
    standIn(distance) { if (stand) stand.visible=distance>149; },
    update(x,z,camera) {
      cards.update(x,z);
      if (camera ? !view.update(camera.position,camera,changed) : !changed && hypot(x-lx,z-lz)<1.5) return false;
      changed=false;
      lx=x; lz=z; gather(x,z,!!camera); return true;
    },
    day(v) { if (!shared.uSunC) cards.sunC.value.setRGB(7*v,5.95*v,4.48*v); }, // else the sun itself tells the cards
    counts:{ trees:count, young:count-(trees.young ?? count), slopes:plan.slopes?.x.length ?? 0, rocks:rocks.x.length },
    dispose() {
      for (const m of [bark,broad,needle]) m.dispose();
      cards.dispose();
      willow?.dispose();
      if (boulders) boulders.dispose(); else stone.dispose();
      for (const b of shades) b.material.dispose();
      slab.dispose(); for (const b of solid) if (!shades.includes(b)) b.geometry.dispose();
      for (const [i,k] of kinds.entries()) { k.leaves?.dispose(); k.shade.dispose(); if (i>=borrowed) k.wood.dispose(); }
    },
  };
}
