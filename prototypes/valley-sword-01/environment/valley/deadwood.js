// Shared bark, splintered wood and local plant colonies for the gorge landmarks.
import * as THREE from 'three';
import { TAU, lerp, sweep } from '../../../valley-01/util.js';
import { swap } from './ground.js';
import { copies, weathered } from './relics.js';

const V=THREE.Vector3, { abs, cos, sin, exp, max, round }=Math;
const tier=(Q,high,low,phone)=>Q.name==='high' ? high : Q.name==='phone' ? phone : low;

// ---- skins ----
const made=new WeakMap();
// One relative of a material for every model that asks for it.
function once(base, name, make) {
  if (!made.has(base)) made.set(base,{});
  return made.get(base)[name] ??= make(base);
}

// Plants find their distance, their gust and what brushes past them by the place of their root. The rest of the
// valley writes that place into the instance itself. Here the group carries it, so the root has to follow.
function placed(base) {
  const m=base.clone(), key=base.customProgramCacheKey()+'-placed';
  m.customProgramCacheKey=()=>key;
  m.onBeforeCompile=(shader,renderer)=>{
    base.onBeforeCompile(shader,renderer);
    swap(shader,'vertexShader','gw = modelMatrix * gw;','org = (modelMatrix*vec4(org, 1.)).xyz; gw = modelMatrix * gw;');
  };
  return m;
}

const oldTimber=mats=>once(mats.bark,'timber',b=>weathered(b,{ dark:[.034,.027,.020], light:[.335,.275,.195], moss:.85 }));

// ---- what grows on them ----
// lists: name of something the first walk grew -> matrices in the group's own space.
function furnish({ root }, group, lists) {
  const small=Object.entries(lists).map(([name,list])=>copies(root,group,name,list)).filter(Boolean);
  for (const m of small) m.material=once(m.material,'placed',placed);
  return small;
}
// The same two facts a landmark's site keeps: how far it is worth drawing, and how far its smallest parts are.
function settle(group, reach, small) {
  group.userData.site={ reach, near:[[small,64]] };
  return group;
}

// ---- wood ---- aBark: grain split, light, moss, tint
// Two directions across a line. Turning from the first to the second keeps a ring facing outward.
function frame(dir) {
  const n=abs(dir.y)>.9 ? new V(1,0,0) : new V(0,1,0); n.addScaledVector(dir,-n.dot(dir)).normalize();
  return [n,dir.clone().cross(n)];
}

function limb(geo, pts, r0, r1, seg, { moss=.35, tint=.4, flare=0 }={}) {
  const turns=max(1,round(r0*5.5));
  sweep(geo,pts,(t,a)=>lerp(r0,r1,t)*(1+flare*exp(-t*9))*(1+.08*sin(a*3+t*8+r0*40)+.05*sin(t*23+a)),seg,
    (t,u,l)=>[u*turns,l/2.3],(t,a)=>[[.2,.66+.30*cos(a),moss*(.55+.45*cos(a)),tint]]);
}

// One torn fibre, thinning to nothing. wide and thick are half of what they measure at its foot. bow bends it
// toward its face, which is across x its own direction.
const TAPER=[[0,1],[.45,.82],[.8,.42],[1,.03]], CORNERS=[[0,1],[1,0],[0,-1],[-1,0]];
function sliver(geo, foot, tip, across, wide, thick, { light=.86, moss=0, bow=0 }={}) {
  const dir=tip.clone().sub(foot), len=dir.length(), P=[], p=new V(), tone=abs(foot.x*7.3+foot.y*5.7+foot.z*3.1)%1; dir.normalize();
  const side=across.clone().addScaledVector(dir,-across.dot(dir)).normalize(), face=side.clone().cross(dir);
  for (const [t,w] of TAPER) for (const [u,v] of CORNERS) {
    p.copy(foot).addScaledVector(dir,len*t).addScaledVector(side,u*w*wide).addScaledVector(face,v*w*thick+bow*t*t); P.push(p.x,p.y,p.z);
  }
  geo.surface(TAPER.length,4,P,true,(i,j)=>[tone*5+j*.11,tone*3+TAPER[i][0]*len/1.6],i=>[[1,light*lerp(.62,1,TAPER[i][0]),moss,.25+.6*tone]]);
}

// Where a limb snapped: a dished core and a ruff of fibres around it.
function snapped(geo, R, at, dir, r, count, long) {
  const [n,b]=frame(dir), dish=[[1,-.10],[.94,.03],[.55,-.24],[.03,-.45]], cols=max(6,count), P=[], out=new V();
  const round=a=>out.copy(n).multiplyScalar(cos(a)).addScaledVector(b,sin(a));
  for (const [q,d] of dish) for (let j=0; j<cols; j++) { round(j/cols*TAU); P.push(at.x+(out.x*q+dir.x*d)*r,at.y+(out.y*q+dir.y*d)*r,at.z+(out.z*q+dir.z*d)*r); }
  geo.surface(dish.length,cols,P,true,(i,j)=>[j/cols*2,dish[i][0]*r*.6],i=>[[1,[.85,.9,.5,.26][i],-.2,.5]]);
  for (let k=0; k<count; k++) {
    round((k+R.range(-.3,.3))/count*TAU);
    const foot=at.clone().addScaledVector(out,r*R.range(.62,.9)).addScaledVector(dir,-r*.45), tip=foot.clone().addScaledVector(dir,r*.45+long*R.range(.25,1)).addScaledVector(out,r*R.range(-.12,.22));
    sliver(geo,foot,tip,dir.clone().cross(out),r*R.range(.20,.40),r*R.range(.06,.12));
  }
}

export { once, tier, oldTimber, furnish, settle, limb, sliver, snapped };
