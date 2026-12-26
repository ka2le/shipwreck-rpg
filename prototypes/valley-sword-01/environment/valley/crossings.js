// Three things a walker goes over, under and through: a giant that fell across a ravine, a pile of boulders with
// a dry room beneath it, and the stump of a tree that broke off at three times a house door. Each is modelled
// about its own origin with the ground at y = 0. Nothing here knows where it stands or adds a solid.
import * as THREE from 'three';
import { TAU, Rand, Geo, clamp, lerp, place, smooth, sweep, wrapPi } from '../../../valley-01/util.js';
import { block, outcrop, smax, strata } from '../bedrock.js';
import { swap } from './ground.js';
import { copies, crag, still, weathered } from './relics.js';
import { dice } from './timber.js';

const V=THREE.Vector3, UP=new V(0,1,0), { abs, asin, atan2, cos, sin, exp, floor, hypot, max, min, round, sqrt, PI }=Math;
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

// The landmarks' stone with the numbers of a bedrock mesh. aRock: light, damp, tone, unused. No snow lies and
// no moss grows where the sky cannot reach.
function sheltered(stone) {
  const m=stone.clone(), key=stone.customProgramCacheKey()+'-sheltered';
  m.customProgramCacheKey=()=>key;
  m.onBeforeCompile=(shader,renderer)=>{
    stone.onBeforeCompile(shader,renderer);
    shader.vertexShader='attribute vec4 aRock; varying vec4 vRock;\n'+shader.vertexShader;
    shader.fragmentShader='varying vec4 vRock;\n'+shader.fragmentShader;
    swap(shader,'vertexShader','#include <begin_vertex>','#include <begin_vertex>\n vRock = aRock;');
    swap(shader,'fragmentShader','diffuseColor.rgb = mix(mix(cR, cH, heat), cM, mw);',`
      float seep = texture2D(uNoise, vec2(dot(vWP.xz, vec2(.43,.31)), vWP.y*.045)).g;
      float damp = clamp(vRock.y*(1. + (seep - .5)*2.4), 0., 1.);
      vec3 cS = mix(cR, cH, heat)*vRock.z;
      cS = mix(cS, cS*vec3(.42,.45,.43), damp);
      mw *= smoothstep(.16, .58, vRock.x);
      diffuseColor.rgb = mix(cS, cM, mw);`);
    swap(shader,'fragmentShader','float lie = smoothstep(.34, .72, land.r)','float lie = smoothstep(.40, .76, vRock.x)*smoothstep(.34, .72, land.r)');
    swap(shader,'fragmentShader','#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.indirectDiffuse *= .24 + .76*vRock.x;
      reflectedLight.indirectDiffuse += vec3(.008,.013,.017)*(1. - vRock.x);
      reflectedLight.directDiffuse *= mix(mix(1., vRock.x, .5), vRock.x*vRock.x, smoothstep(24., 52., vViewPosition.z));
      { float graze = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 5.);
        reflectedLight.indirectDiffuse += vec3(.15,.19,.20)*graze*damp*vRock.x*(1. - mw); }`);
  };
  return m;
}

const oldTimber=mats=>once(mats.bark,'timber',b=>weathered(b,{ dark:[.034,.027,.020], light:[.335,.275,.195], moss:.85 }));
const heartwood=mats=>once(mats.bark,'heart',b=>weathered(b,{ dark:[.028,.019,.012], light:[.300,.205,.122], moss:.6 }));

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

// ======== the bridge ========
// Lightning split the giant before the wind took it. The upper face came away along the grain and left a floor.
// Only below that floor and outside it is there anything to touch: bark, torn lips, limbs and the root plate.
const LONG=13.1, FLOOR=1.2, AXIS=-.62; // half the length, half the width of the split face, height of the trunk's middle

export function fallenTree(env) {
  const { noise:{ n3 }, Q, seed, mats }=env, R=Rand(seed*103+17), die=dice(seed*103+19), group=new THREE.Group(); group.name='fallen-giant';
  const bark=new Geo({aBark:4}), wood=new Geo({aBark:4}), rows=tier(Q,168,112,64), cols=tier(Q,42,28,16), seg=tier(Q,11,7,5);
  const along=Array.from({ length:rows },(_,i)=>lerp(LONG,-LONG,i/(rows-1)));

  // How high the bark still stands beside the floor. It was torn against the grain, tooth by tooth, and holds
  // up best where the roots begin.
  const lip=(z,side)=>{
    const s=z*2.1+side*7.3, k=floor(s), tear=.34*die(k,side,1)**3*(1-s+k)+.07*max(0,n3(z*.7,side*3,1.5));
    const wall=.62*smooth(10.4,12.3,z)*(.8+.3*die(floor(z*3),side,2));
    return -.045+(tear+wall)*smooth(LONG,LONG-.7,abs(z));
  };
  const fins=[[.10,.50],[-.62,.80],[-1.22,.55],[-1.95,.60],[-2.50,.80],[-3.24,.50]];
  const outer=(a,z)=>{ // a = 0 is +x and a quarter turn is up
    const c=cos(a), s=sin(a), foot=smooth(9.2,13.4,z)**2; let fin=0; for (const [q,k] of fins) fin=max(fin,k*exp(-((wrapPi(a-q)/.24)**2)));
    const r=lerp(1.355,1.425,smooth(-13,10,z))*(1+.040*n3(c*1.7+5,z*.21,s*1.7))+.030*sin(a*8+.7*sin(z*.31)+2*n3(c,z*.15,s))+.028*n3(c*4.4,z*1.1,s*4.4)+foot*(.16+fin);
    return s>0 ? smax(r,1.26/max(.2,abs(c)),.06) : r; // the lips stand clear of the floor
  };
  // u runs from the right lip round below to the left one.
  const skin=(z,u)=>{ const top=side=>atan2(lip(z,side)-AXIS,1.28), a=lerp(top(1),-PI-top(-1),u), r=outer(a,z); return { a, x:cos(a)*r, y:AXIS+sin(a)*r }; };
  const flank=(a,z,side,lift=0)=>{ const r=outer(side>0 ? a : PI-a,z)+lift; return new V(side*cos(a)*r,AXIS+sin(a)*r,z); };

  { // ---- bark ----
    const P=[], A=[]; for (const z of along) for (let j=0; j<cols; j++) { const p=skin(z,j/(cols-1)); P.push(p.x,p.y,z); A.push(p.a); }
    bark.surface(rows,cols,P,false,(i,j)=>[j/(cols-1)*5.5,(LONG-along[i])/2.3],(i,j)=>{
      const s=sin(A[i*cols+j]); return [[.45*smooth(9,13,along[i]),.40+.56*smooth(-1,.35,s),lerp(-.06,.40,smooth(-.7,.45,s)),.42]];
    });
  }

  // ---- floor ----
  // Lanes of fibre, each let go at its own length. The highest of them is y = 0 and nothing rises above it.
  const lane=(x,z)=>(x+.05*n3(4,z*.4,x*.8))/.15+40;
  const deck=(x,z)=>{
    const u=lane(x,z), k=floor(u), f=u-k, v=z/2.3+die(k,3)*7, j=floor(v);
    return -(.004+.042*die(k,j,4)*smooth(1,.7,v-j)+.018*smooth(.2,0,min(f,1-f))+.030*smooth(1.04,FLOOR,abs(x)));
  };
  { const n=tier(Q,34,22,12), lines=[along[0],...along,along[rows-1]], last=lines.length-1, P=[], at=j=>lerp(-FLOOR,FLOOR,j/(n-1));
    lines.forEach((z,i)=>{ for (let j=0; j<n; j++) P.push(at(j),i===0 || i===last ? -.35 : deck(at(j),z),z); }); // folded down at both ends
    wood.surface(lines.length,n,P,false,(i,j)=>[at(j)*1.15+.5,lines[i]/3.4],(i,j)=>{
      const x=at(j), z=lines[i]; // feet keep the middle bare
      return [[1,1+deck(x,z)*6,lerp(-.44,.24,smooth(.40,1.12,abs(x)+.28*n3(x*1.3,z*.5,8))),.2+.6*die(floor(lane(x,z)),9)]];
    });
  }
  for (const side of [1,-1]) { // the inner face of each lip
    const up=[0,.5,1], P=[]; if (side<0) up.reverse();
    for (const z of along) { const top=skin(z,side>0 ? 0 : 1); for (const t of up) P.push(lerp(side*FLOOR,top.x,.3*t+.7*t*t),lerp(-.15,top.y,t),z); }
    wood.surface(rows,3,P,false,(i,j)=>[up[j]*.22+side,along[i]/3.4],(i,j)=>[[1,lerp(.5,1,up[j]),lerp(.22,.05,up[j]),.45]]);
  }
  for (const end of [1,-1]) { // rot has gone in at both ends
    const dish=[[1,0],[.86,.10],[.60,.70],[.34,1.15],[.03,1.30]], P=[];
    for (const [q,deep] of dish) for (let j=0; j<cols; j++) { const p=skin(end*LONG,(end>0 ? cols-1-j : j)/(cols-1)); P.push(p.x*q,min(-.09,AXIS+(p.y-AXIS)*q),end*(LONG-deep)); }
    wood.surface(dish.length,cols,P,true,(i,j)=>[j/cols*5,dish[i][0]*.8+dish[i][1]*.5],i=>[[1,[.8,.7,.34,.15,.1][i],-.1,.4]]);
  }

  // ---- torn fibre ----
  const upright=new V(), flat=new V(1,0,0);
  for (let i=0; i<tier(Q,170,95,34); i++) { // along the lips
    const side=R.sign(), z=R.range(-12.6,12.3), y=lip(z,side), x=side*R.range(1.27,1.36);
    sliver(wood,new V(x,y-.12,z),new V(x+side*R.range(0,.16),y+.03+.34*R()**2,z+R.sign()*R.range(.18,.75)),upright.set(side*.3,1,0),R.range(.022,.060),R.range(.008,.018),{ moss:.1 });
  }
  for (let i=0; i<tier(Q,90,40,0); i++) { // lifted in the floor, still flush with it
    const x=R.range(-1.05,1.05), z=R.range(-12.4,12.4);
    sliver(wood,new V(x,-.045,z),new V(x+R.range(-.04,.04),-.007,z+R.sign()*R.range(.2,.7)),flat,R.range(.012,.034),.006,{ light:.95, moss:-.4 });
  }
  for (let i=0; i<tier(Q,28,17,8); i++) { // where the crown broke away
    const { a, x, y }=skin(-12.6,R()), q=R.range(.94,1.02);
    sliver(wood,new V(x*.96,AXIS+(y-AXIS)*.96,-12.45),new V(x*q,AXIS+(y-AXIS)*q,-R.range(13.2,13.9)),new V(-sin(a),cos(a),0),R.range(.05,.13),R.range(.02,.045));
  }

  // ---- roots ----
  const strands=[], ferns=[], shelves=[], cushions=[];
  const mossy=(p,r)=>cushions.push(place(p.x,p.y+r*.9,p.z,R()*TAU,R.range(1,2),UP,1));
  // Whatever comes up level with the floor stays outside its edge.
  function arm(points, r0, r1, n=tier(Q,12,8,6)) {
    const line=new THREE.CatmullRomCurve3(points).getPoints(n);
    line.forEach((p,i)=>{ const r=lerp(r0,r1,i/n); if (p.y+r>-.06) p.x=(p.x<0 ? -1 : 1)*max(abs(p.x),1.36+r*1.1); });
    limb(bark,line,r0,r1,seg,{ moss:.38, flare:.25 }); return line;
  }
  function fork(line, r, out, count) {
    for (let k=0; k<count; k++) {
      const i=min(line.length-2,floor(line.length*R.range(.40,.85))), p=line[i], d=line[i+1].clone().sub(p).normalize().addScaledVector(out,R.range(.2,.7)).add(new V(R.gauss()*.6,R.gauss()*.6,R.gauss()*.4)).normalize(), L=R.range(.5,1.2);
      arm([p.clone(),p.clone().addScaledVector(d,L*.5),p.clone().addScaledVector(d,L).add(new V(0,-.22*L,R.gauss()*.2))],r*.38,.012,tier(Q,6,4,3));
    }
  }
  const forks=tier(Q,3,2,1);
  for (const side of [1,-1]) { // two arms a side frame the way on, one lifted and one laid along the bank
    const j=()=>R.range(-.16,.16), out=new V(side,.2,0), v=(x,y,z)=>new V(side*(x+j()),y+j(),z+j()*.5);
    const horn=arm([v(1.55,-.40,11.4),v(2.0,.15,12.3),v(2.6,1.05,12.9),v(3.0,2.0,12.95),v(2.75,2.8,12.6)],.36,.05); fork(horn,.36,out,forks+1);
    const low=arm([v(1.45,-.75,11.5),v(2.3,-.55,12.4),v(3.2,-.05,12.9),v(3.9,.15,12.7),v(4.4,-.60,12.3)],.33,.05); fork(low,.33,out,forks);
    for (const p of [low[2],low[4],horn[2]]) { ferns.push(place(p.x+side*.1,p.y+.18,p.z,R()*TAU,R.range(.9,1.4),new V(side,1,0).normalize(),.5)); mossy(p,.3); }
  }
  for (const a of [-.72,-1.22,-1.80,-2.38]) {
    const L=.5+1.4*abs(cos(a)), out=new V(cos(a),sin(a),0), bend=R.range(-.22,.22);
    const line=arm([[1.0,11.5,0],[1.5,12.4,.3],[1.5+L*.5,12.95,.7],[1.5+L,12.6,1]].map(([q,z,t])=>new V(cos(a+bend*t)*q,max(-2.65,AXIS+sin(a+bend*t)*q),z)),.36,.05); fork(line,.36,out,forks);
  }

  // ---- limbs that broke in the fall ---- z, side, height, length, rise, radius
  for (const [z,side,y,len,rise,r] of [[7.4,1,-.72,2.5,1.82,.25],[3.1,-1,-.95,3.4,-.25,.29],[-1.9,1,-.62,1.5,.95,.23],[-5.6,-1,-.72,3.0,2.15,.26],[-9.2,1,-.98,3.7,.15,.29],[-11.1,-1,-.80,1.6,1.2,.19]]) {
    const n=tier(Q,10,7,5), line=[]; for (let i=0; i<=n; i++) { const t=i/n; line.push(new V(side*(.85+len*t),y+rise*smooth(0,1,t)+.10*sin(t*6+z)*t,z-len*(.40*t+.14*t*t))); }
    limb(bark,line,r,r*.6,seg,{ moss:.55, flare:.5 });
    snapped(wood,R,line[n],line[n].clone().sub(line[n-1]).normalize(),r*.6,tier(Q,10,7,5),.55);
    for (let k=0; k<(len>2 ? forks : 1); k++) {
      const p=line[max(1,round(n*R.range(.45,.85)))], L=R.range(.6,1.35), s=k&1 ? 1 : -1, twig=[0,.5,1].map(t=>new V(p.x+side*L*.55*t,p.y+L*(.5*t-.42*t*t)*s,p.z+s*L*.75*t)); limb(bark,twig,r*.34,.014,max(4,seg-3),{ moss:.3 });
    }
    for (let k=0; k<tier(Q,5,3,1); k++) { const p=line[1+floor(R()*(n-1))]; if (abs(p.x)<1.7) continue; strands.push(place(p.x,p.y-r*.35,p.z,R()*TAU,R.range(.9,1.6),null,0,min(R.range(.5,1.7),p.y+2.8))); mossy(p,r*.75); }
  }

  // ---- what has moved in ----
  for (let i=0; i<tier(Q,34,18,6); i++) strands.push((p=>place(p.x,p.y,p.z,R()*TAU,R.range(.8,1.5),null,0,R.range(.4,1.5)))(flank(R.range(-.40,-.08),R.range(-10.5,10.5),R.sign(),-.03)));
  for (let i=0; i<tier(Q,46,24,8); i++) { const side=R.sign(), a=R.range(-.12,.22), p=flank(a,R.range(-12,11),side,-.04); ferns.push(place(p.x,p.y,p.z,R()*TAU,R.range(.65,1.05),new V(side*cos(a),.45+sin(a),0).normalize(),.8)); }
  for (let i=0; i<tier(Q,130,56,12); i++) { const side=R.sign(), a=R.range(0,.44), p=flank(a,R.range(-12.4,12),side,-.01); if (p.y<lip(p.z,side)-.02) cushions.push(place(p.x,p.y,p.z,R()*TAU,R.range(1,2.1),new V(side*cos(a),sin(a),0),1)); }
  for (let i=0; i<tier(Q,11,7,3); i++) { // shelves climb the flanks in short flights
    const side=R.sign(), z=R.range(-11,10), a=R.range(-.15,.05);
    for (let k=0; k<3+floor(R()*3); k++) { const p=flank(a-k*.13,z+R.gauss()*.22,side,-.03); shelves.push(place(p.x,p.y,p.z,side*PI/2+R.range(-.25,.25),R.range(.09,.27))); }
  }

  still(group,bark.build(),mats.bark,'giant-bark'); still(group,wood.build(),oldTimber(mats),'giant-floor');
  return settle(group,900,furnish(env,group,{ hanging:strands, 'limb-ferns':ferns, fungus:shelves, 'moss-cushions':cushions }));
}

// ======== the shelter ========
// Boulders came down on boulders and left a room. All of it is one solid with shared bedding, drawn as one
// skin like the rock at the spring, so faces meet and every joint has a floor to its shadow.
const LO=[-6.9,-1.4,-7.8], HI=[6.9,8.2,7.9];
// The room itself, negative inside: at least 6.4 m wide and 3.3 m high, higher along the middle, open toward +z.
const room=(x,y,z)=>max(abs(x)-3.24,y-3.30-.42*max(0,1-(x/3.3)**2),-4.86-z);

// x, z, half-widths, foot, top, turn
const WALLS=[
  [4.62,4.75,1.36,1.80,-1.9,3.9,.08],[4.66,1.45,1.34,1.95,-1.9,4.4,-.05],[4.60,-2.15,1.38,1.95,-1.9,3.9,.06],
  [-4.64,4.45,1.36,1.90,-1.9,4.3,-.09],[-4.58,.85,1.40,2.05,-1.9,3.8,.05],[-4.66,-2.75,1.34,1.90,-1.9,4.5,-.06],
  [3.45,-5.90,2.25,1.12,-1.9,4.2,.08],[-.55,-6.02,2.30,1.08,-1.9,4.7,-.04],[-4.10,-5.80,1.75,1.15,-1.9,4.1,.10],
];
// The same, then pitch (the end toward +z down) and roll.
const ROOF=[
  [.20,4.20,5.30,2.80,3.72,5.45,.05,-.075,-.050],[-.25,-.25,5.10,2.60,3.70,5.65,-.06,.030,.045],[.25,-4.45,4.95,2.55,3.68,5.30,.04,.040,-.030],
  [-1.70,1.85,2.45,2.00,4.95,7.05,.50,-.060,.130],[2.35,-1.75,2.10,1.80,4.95,6.95,-.40,.080,-.110],[-2.60,-3.95,1.75,1.50,4.80,6.45,.90,.100,.050],
  [3.10,3.30,1.40,1.20,4.75,6.15,.25,-.100,-.140],[.75,5.05,1.15,.85,4.95,5.90,-.30,-.120,.060],
  [5.02,3.70,.72,1.25,-1.9,6.55,.10,0,.085], // a tall slab that slid down and leans against the rest
];
const RUBBLE=[[5.05,6.35,.90,.72,-1.2,1.30,.7],[-5.05,6.30,.80,.70,-1.2,.95,-.5],[-4.35,6.75,.48,.42,-1.2,.42,.3],[5.45,.10,.55,.70,-1.2,1.0,.2],[-5.50,-1.05,.50,.75,-1.2,.85,.9]];

// A plain core behind the joints. Without it the daylight would find a way in.
function core(lo, hi) {
  const c=lo.map((v,i)=>(v+hi[i])/2), [a,b,d]=hi.map((v,i)=>(v-lo[i])/2);
  return { x:c[0], y:c[1], z:c[2], planes:[1,0,0,a,-1,0,0,a,0,1,0,b,0,-1,0,b,0,0,1,d,0,0,-1,d], wear:.12, grain:.5, rad:hypot(a,b,d)+.1 };
}
// Tilt a block about its middle.
function tip(b, pitch, roll) {
  const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,0,roll)), n=new V();
  for (let i=0; i<b.planes.length; i+=4) n.fromArray(b.planes,i).applyQuaternion(q).toArray(b.planes,i);
  return b;
}

const RAYS=[UP.clone()];
for (let k=0; k<8; k++) RAYS.push(new V(cos(k/8*TAU),.10,sin(k/8*TAU)).normalize());
for (let k=0; k<4; k++) RAYS.push(new V(cos((k+.5)/4*TAU),.9,sin((k+.5)/4*TAU)).normalize());
// The share of the sky that a point on the rock can see, 0 to 1.
function skylight(probe, p, n) {
  let got=0, all=0;
  for (const d of RAYS) {
    const w=max(0,n.dot(d))+.12; let open=1;
    for (let k=0, t=.3; k<14 && open>.03; k++) {
      const x=p.x+n.x*.12+d.x*t, y=p.y+n.y*.12+d.y*t, z=p.z+n.z*.12+d.z*t;
      if (x<LO[0] || x>HI[0] || y>HI[1] || z<LO[2] || z>HI[2]) break;
      const s=probe(x,y,z); open=min(open,max(0,s)*3.2/t); t+=max(.28,s*.8);
    }
    got+=w*open; all+=w;
  }
  return got/all;
}

// A root that feels its way outward and down and never leaves the stone.
function cling(probe, R, start, away, length, r, step) {
  const p=start.clone(), n=new V(), d=new V(), pts=[], e=.12;
  for (let s=0; s<length; s+=step) {
    n.set(probe(p.x+e,p.y,p.z)-probe(p.x-e,p.y,p.z),probe(p.x,p.y+e,p.z)-probe(p.x,p.y-e,p.z),probe(p.x,p.y,p.z+e)-probe(p.x,p.y,p.z-e)).normalize();
    p.addScaledVector(n,clamp(r*.45*(1-s/length)-probe(p.x,p.y,p.z),-.3,.3));
    if (p.y<-.4 || room(p.x,p.y,p.z)<r+.05) break;
    pts.push(p.clone());
    d.copy(away).multiplyScalar(.3+1.3*smooth(.4,.9,n.y)); d.x+=R.gauss()*.4; d.z+=R.gauss()*.4; d.y-=1;
    d.addScaledVector(n,-d.dot(n)); if (d.lengthSq()<.01) break;
    p.addScaledVector(d.normalize(),step);
  }
  return pts;
}

// Up to count of the spots, no two of them closer than gap.
function spread(R, spots, count, gap) {
  const taken=[]; for (let i=0; i<count*6 && taken.length<count && spots.length; i++) { const s=R.pick(spots); if (!taken.some(q=>q.p.distanceToSquared(s.p)<gap*gap)) taken.push(s); }
  return taken;
}

export function cave(env) {
  const { noise, Q, seed, mats, seasons }=env, B=Rand(seed*107+23), R=Rand(seed*107+27), group=new THREE.Group(); group.name='boulder-shelter';
  const bed=strata(seed*107+29,noise,{ strike:.16, dip:[.07,-.05], beds:[.7,1.5] });
  const stone=([x,z,rx,rz,foot,top,yaw,pitch=0,roll=0],o)=>tip(block(B,{ x, z, rx, rz, foot, top, yaw, ...o }),pitch,roll);
  const blocks=[ // the same stones at every detail
    ...WALLS.map(s=>stone(s,{ lean:.18, wear:.20, cut:5 })), ...ROOF.map(s=>stone(s,{ lean:.22, wear:.24, cut:8 })), ...RUBBLE.map(s=>stone(s,{ lean:.14, wear:.28, cut:8, grain:.5 })),
    core([3.9,-1.9,-6.0],[5.1,4.2,5.3]), core([-5.1,-1.9,-6.0],[-3.9,4.2,5.3]), core([-4.4,-1.9,-6.6],[4.4,4.3,-5.4]), core([-4.7,3.7,-6.3],[4.7,5.0,5.4]),
  ];
  // Whatever would stand in the room has broken off along the same beds. That only ever makes it larger.
  const carve=(d,x,y,z)=>{
    const c=room(x,y,z); if (c>1.3) return d;
    return smax(d,(c>-.7 ? clamp(.15+bed.recess(x,y,z),0,.34) : 0)-c,.12);
  };
  const damp=(x,y,z)=>[room(x,y,z)<.8 ? .22+.55*smooth(3,-4.5,z) : .06,0];
  const rock=outcrop({ blocks, rock:bed, carve, lo:LO, hi:HI, cell:tier(Q,.17,.225,.34), ground:()=>-1.1, water:damp }), { probe }=rock;

  { // The mesh knows its own joints. Add how far each point lies from the sky, and the dusk near the soil.
    const { position:P, normal:N, aRock:K }=rock.geometry.attributes, p=new V(), n=new V();
    for (let i=0; i<P.count; i++) { p.fromBufferAttribute(P,i); n.fromBufferAttribute(N,i); K.setX(i,K.getX(i)*lerp(.06,1,skylight(probe,p,n)**1.15)*lerp(.6,1,smooth(-.1,.6,p.y))); }
  }
  still(group,rock.geometry,once(mats.rock,'shelter',b=>sheltered(crag(b,seasons))),'shelter-stone');

  // ---- a dead tree that held on to the topmost stone, and the roots that still do ----
  const bark=new Geo({aBark:4}), wood=new Geo({aBark:4}), seg=tier(Q,10,7,5), strands=[], ferns=[], cushions=[], shelves=[], x0=-1.45, z0=1.70, y0=rock.land(x0,z0);
  if (Number.isFinite(y0)) {
    const n=tier(Q,10,7,5), stem=[]; for (let i=0; i<=n; i++) { const t=i/n; stem.push(new V(x0-.55*t*t+.06*sin(t*7),y0-.35+2.9*t,z0+.30*t+.05*cos(t*6))); }
    limb(bark,stem,.36,.24,seg,{ moss:.4, flare:.9 }); snapped(wood,R,stem[n],stem[n].clone().sub(stem[n-1]).normalize(),.24,tier(Q,12,8,5),.75);
    for (const [k,a,L] of [[.55,.4,1.3],[.72,2.7,.95],[.85,4.6,.6]]) {
      const p=stem[round(k*n)], end=[0,.35,.7,1].map(t=>new V(p.x+cos(a)*L*t,p.y+L*(.5*t-.28*t*t),p.z+sin(a)*L*t)); limb(bark,end,.085,.035,max(4,seg-4),{ moss:.3 });
      snapped(wood,R,end[3],end[3].clone().sub(end[2]).normalize(),.035,4,.16); strands.push(place(end[2].x,end[2].y-.02,end[2].z,R()*TAU,.9,null,0,R.range(.5,.9)));
    }
    const step=tier(Q,.15,.20,.30), roots=tier(Q,10,8,5);
    for (let k=0; k<roots; k++) {
      const a=k/roots*TAU+R.range(-.22,.22), away=new V(cos(a),0,sin(a)), r=R.range(.12,.21), x=x0+away.x*.22, z=z0+away.z*.22, y=rock.land(x,z); if (!Number.isFinite(y)) continue;
      const line=cling(probe,R,new V(x,y,z),away,R.range(4.5,7.5),r,step); if (line.length<5) continue;
      limb(bark,line,r,.014,seg-2,{ moss:.5 });
      for (let i=3; i<line.length-2; i+=4) if (R()<.6) cushions.push(place(line[i].x,line[i].y+r*.35,line[i].z,R()*TAU,R.range(.8,1.5)));
    }
    for (let k=0; k<tier(Q,7,5,2); k++) { const p=stem[2+floor(k/2)%max(1,n-3)], a=R.range(.2,1.6); shelves.push(place(p.x+sin(a)*.29,p.y+R.range(-.1,.1),p.z+cos(a)*.29,a,R.range(.07,.17))); }
    still(group,bark.build(),mats.bark,'shelter-roots'); still(group,wood.build(),oldTimber(mats),'shelter-snag');
  }

  // ---- what has moved in ---- soil lies on the shelves, and only the lit ones are green
  const lit=(list,least)=>list.filter(s=>s.p.y>.25 && room(s.p.x,s.p.y,s.p.z)>.12 && skylight(probe,s.p,s.n)>least), shelvesOut=lit(rock.ledges,.45);
  for (const { p, n } of spread(R,shelvesOut,tier(Q,64,30,8),.35)) for (let j=0; j<3; j++) cushions.push(place(p.x+R.gauss()*.06,p.y-.014,p.z+R.gauss()*.06,R()*TAU,R.range(1.1,2.4),n,1));
  for (const { p, n } of spread(R,shelvesOut,tier(Q,38,20,7),.7)) ferns.push(place(p.x,p.y-.03,p.z,R()*TAU,R.range(.9,1.9),n,.35));
  for (const { p, n } of spread(R,lit(rock.joints,.32),tier(Q,30,14,4),.5)) ferns.push(place(p.x,p.y-.02,p.z,R()*TAU,R.range(.6,1.1),n,.6));
  // A fringe over the way in, always over head height, and longer ones down the outer walls.
  const brows=lit(rock.brows,.30), hang=({ p })=>{ const l=min(R.range(.5,1.9),abs(p.x)<3.6 && p.z>-5 ? p.y-3.12 : p.y-.15); if (l>.25) strands.push(place(p.x,p.y+.03,p.z,R()*TAU,R.range(.9,1.6),null,0,l)); };
  spread(R,brows.filter(s=>s.p.z>4.4 && s.p.y>3.4),tier(Q,24,13,5),.32).forEach(hang); spread(R,brows,tier(Q,26,13,4),.55).forEach(hang);
  return settle(group,900,furnish(env,group,{ hanging:strands, 'limb-ferns':ferns, 'moss-cushions':cushions, fungus:shelves }));
}

// ======== the stump ========
// What stands is one wall in two halves that part for a way through and close again above it. Bark, heartwood,
// the two jambs and the broken crest share their edges point for point, so there is no gap to look into.
const APEX=4.25, DOOR=1.74, SOLE=-1.1; // top of both arches, half their width at the ground, how deep the wall goes

// Two halves meet above an arch. Give both sides of the seam the same normal.
function knit(geo, a, b, cols, from, rows) {
  const n=geo.n, share=(p,q)=>{ p*=3; q*=3; const x=n[p]+n[q], y=n[p+1]+n[q+1], z=n[p+2]+n[q+2], l=hypot(x,y,z)||1; n[p]=n[q]=x/l; n[p+1]=n[q+1]=y/l; n[p+2]=n[q+2]=z/l; };
  for (let i=from; i<rows; i++) { share(a+i*cols,b+i*cols+cols-1); share(a+i*cols+cols-1,b+i*cols); }
}

export function hollow(env) {
  const { noise:{ n3 }, Q, seed, mats }=env, R=Rand(seed*109+31), die=dice(seed*109+37), group=new THREE.Group(); group.name='hollow-stump';
  const bark=new Geo({aBark:4}), wood=new Geo({aBark:4}), lower=tier(Q,27,18,11), rows=lower+tier(Q,27,18,11), cols=tier(Q,84,54,30), seg=tier(Q,11,7,5);
  const FINS=[-.66,-.08,.56,PI-.62,PI+.06,PI+.70], BURLS=[[.55,3.1,.50,.26],[2.75,1.5,.42,.22],[3.50,4.7,.60,.30],[-.50,5.8,.45,.22]]; // angle, height, size, swell

  // The ways through look along z. x = cos, z = sin.
  const arch=h=>sqrt(1-clamp(h/APEX,0,1)**4.5), gape=(h,jamb)=>(DOOR+.05+.05*sin(h*2.3+jamb*1.9))*arch(h);
  const callus=(a,h)=>{ const x=abs(cos(a))*3.4, d=h<APEX ? max(0,x-DOOR*arch(h)) : hypot(x,h-APEX); return exp(-((d/.34)**2)); };
  const outer=(a,h)=>{
    const c=cos(a), s=sin(a), up=max(0,h); let fin=0, burl=0;
    for (const q of FINS) fin=max(fin,exp(-((wrapPi(a-q-.05*h)/.20)**2)));
    for (const [q,y,w,p] of BURLS) { const d=hypot(wrapPi(a-q)*3.4,h-y)/w; if (d<2.4) burl+=p*exp(-d*d); }
    return 3.42-.018*up+.11*n3(c*1.8+3,h*.24,s*1.8)+.055*sin(a*13+h*.16+2*n3(c*2,h*.2,s*2))+.05*n3(c*6,h*1.1,s*6)
      +exp(-up/1.25)*(.10+.85*fin)+.16*fin*exp(-up/4.5)+burl+.18*callus(a,h);
  };
  const inner=(a,h)=>{ const c=cos(a), s=sin(a); return 2.5+.025*max(0,h-4)+.075*sin(a*11+h*.35)+.10*n3(c*2.2,h*.3+9,s*2.2); };
  // It broke over slowly. One side kept its long fibres, the other tore off short, and two splits run down.
  const LANES=34, crest=a=>{
    const t=((a%TAU)+TAU)%TAU, u=t/TAU*LANES, k=floor(u); let h=5.9+2.7*(.5+.5*cos(t-.35))**1.5+.5*n3(cos(t)*1.7,3,sin(t)*1.7)+.95*die(k,5)*(1-u+k);
    for (const [q,w,d] of [[2.50,.10,2.2],[-.92,.07,2.1],[4.02,.15,1.5]]) h-=d*exp(-((wrapPi(t-q)/w)**2));
    return clamp(h,5.2,9.7);
  };
  const crestIn=a=>crest(a)-.24-.16*(1+n3(cos(a)*5,2,sin(a)*5));
  const at=(a,h,r)=>new V(cos(a)*r,h,sin(a)*r);

  // ---- both faces of the wall ----
  // Rows are level up to the arch and fan out to the crest above it. Each half turns about 0 or about PI.
  function face(geo, radius, top, within, uv, ex) {
    const halves=[0,1].map(k=>{
      const mid=k*PI, P=[], A=[];
      for (let i=0; i<rows; i++) {
        const h0=SOLE+(APEX-SOLE)*(1-(1-min(1,i/lower))**1.3), ends=[1,-1].map(s=>{
          let e=0; if (i<lower) for (let q=0; q<4; q++) e=asin(min(.95,gape(h0,k*2+(s>0 ? 0 : 1))/radius(mid+s*(PI/2-e),h0)));
          return mid+s*(PI/2-e);
        });
        if (within) ends.reverse();
        for (let j=0; j<cols; j++) { const a=lerp(...ends,j/(cols-1)), h=i<=lower ? h0 : lerp(APEX,top(a),(i-lower)/(rows-1-lower)), r=radius(a,h); P.push(cos(a)*r,h,sin(a)*r); A.push(a); }
      }
      const base=geo.count, of=(i,j)=>[A[i*cols+j],P[(i*cols+j)*3+1]];
      geo.surface(rows,cols,P,false,(i,j)=>uv(...of(i,j)),(i,j)=>[ex(...of(i,j))]);
      return { base, A, point:(i,j)=>new V().fromArray(P,(i*cols+j)*3) };
    });
    knit(geo,halves[0].base,halves[1].base,cols,lower,rows);
    return halves;
  }
  const shell=face(bark,outer,crest,false,(a,h)=>[a/TAU*17,h/2.3],(a,h)=>[.15+.45*smooth(2.4,0,h),lerp(.46,1,smooth(-.1,1.9,h)),.42*smooth(6.5,0,h)+.12*cos(a-2.4)+.04,.42]);
  const heart=face(wood,inner,crestIn,true,(a,h)=>[a/TAU*13,h/2.6],(a,h)=>{ // light comes down from the top and in at both ways
    const door=h<APEX ? exp(-max(0,abs(cos(a))*2.5-DOOR*arch(h))/.7) : 0;
    return [.60,min(1,lerp(.30,.96,smooth(2.2,8,h))*(.88+.12*sin(a*11))+.34*door),.30*smooth(2.4,-.2,h)+.18*door-.12,.45];
  });

  // ---- jambs ---- up one side, over and down the other; the wound has closed a little
  // Which end of which half stands at the right and at the left of each way.
  for (const [front,right,left] of [[true,[0,1],[1,-1]],[false,[0,-1],[1,1]]]) {
    const path=[]; for (let i=0; i<=lower; i++) path.push([...right,i]); for (let i=lower-1; i>=0; i--) path.push([...left,i]);
    const O=path.map(([k,s,i])=>shell[k].point(i,s>0 ? 0 : cols-1)), I=path.map(([k,s,i])=>heart[k].point(i,s>0 ? cols-1 : 0)), n=tier(Q,7,5,4), last=path.length-1, P=[], run=[0];
    const depth=d=>front ? 1-d/(n-1) : d/(n-1);
    O.forEach((p,q)=>{
      const a=O[max(0,q-1)], b=O[min(last,q+1)], l=hypot(b.x-a.x,b.y-a.y)||1; if (q) run.push(run[q-1]+p.distanceTo(a));
      for (let d=0; d<n; d++) { const t=depth(d), c=p.clone().lerp(I[q],t), swell=sin(PI*t)*(.045+.03*n3(run[q]*1.4,t*3,front ? 2 : 7)); P.push(c.x-(b.y-a.y)/l*swell,c.y+(b.x-a.x)/l*swell,c.z); }
    });
    wood.surface(path.length,n,P,false,(i,j)=>[depth(j)*1.05,run[i]/2.6],(i,j)=>[[.75,lerp(.96,.58,depth(j))*lerp(.6,1,smooth(-.1,.8,O[i].y)),lerp(.30,-.05,depth(j))+.16*smooth(1.2,0,O[i].y),.5]]);
  }

  // ---- the broken crest ----
  { const deep=[0,.32,.68,1], bases=[0,1].map(k=>{
      const P=[], A=shell[k].A, last=(rows-1)*cols;
      for (const t of deep) for (let j=0; j<cols; j++) { const a=A[last+j], p=shell[k].point(rows-1,j).lerp(heart[k].point(rows-1,cols-1-j),t); P.push(p.x,p.y+sin(PI*t)*(.06+.30*n3(cos(a)*9,t*4,sin(a)*9)),p.z); }
      const base=wood.count; wood.surface(4,cols,P,false,(i,j)=>[A[last+j]/TAU*20,deep[i]*.5],i=>[[1,[.95,1,.9,.8][i],.06,.6]]); return base;
    });
    knit(wood,bases[0],bases[1],cols,0,4);
  }

  // ---- torn fibre ----
  const tangent=a=>new V(-sin(a),0,cos(a));
  for (let i=0; i<tier(Q,110,60,24); i++) { // along the crest
    const a=R()*TAU, h=crest(a), r=lerp(inner(a,h),outer(a,h),R.range(.22,.85));
    sliver(wood,at(a,h-.55,r),at(a+R.range(-.05,.05),min(10.1,h+.12+1.3*R()**2.4),r+R.range(-.10,.20)),tangent(a),R.range(.035,.13),R.range(.015,.045));
  }
  const wall=()=>(R()<.5 ? 0 : PI)+R.range(-.58,.58); // clear of both ways
  for (let i=0; i<tier(Q,56,28,8); i++) { // lifting off the inner wall, where a hand would find them
    const a=wall(), h=R.range(.2,4.6), L=R.range(.4,1.5); sliver(wood,at(a,h,inner(a,h)+.03),at(a+R.range(-.03,.03),h+L,inner(a,h+L)-R.range(.03,.12)),tangent(a),R.range(.020,.065),.012,{ light:lerp(.5,.8,h/5), moss:-.1 });
  }
  for (let i=0; i<tier(Q,26,15,6); i++) { // strips of bark that let go at the lower end
    const a=wall()*1, h=R.range(2.4,5.0), L=R.range(.7,1.9), r=outer(a,h); sliver(bark,at(a,h,r-.02),at(a,h-L,outer(a,h-L)+R.range(.02,.10)),tangent(a),R.range(.07,.17),.020,{ light:.9, moss:.12, bow:.08 });
  }
  for (const z of [1,-1]) for (let i=0; i<tier(Q,9,6,3); i++) { // a few still hang in each arch, over head height
    const x=R.range(-.75,.75), a=z*(PI/2-asin(x/3.2)), y=APEX*(1-abs(x/DOOR)**2)**.222; if (y>3.55) sliver(wood,at(a,y+.12,3.0+R.range(-.35,.35)),at(a,max(3.14,y-R.range(.15,.7)),3.0+R.range(-.35,.35)),tangent(a),R.range(.02,.05),.012,{ light:.7 });
  }

  // ---- roots, and limbs that went before the crown did ----
  const strands=[], ferns=[], shelves=[], cushions=[];
  for (const q of FINS) {
    const n=tier(Q,10,7,5), L=R.range(1.7,2.4), w=R.range(.34,.48), ph=R()*TAU, line=[];
    for (let i=0; i<=n; i++) { const t=i/n; line.push(at(q+.16*sin(t*4+ph)*t,lerp(.55,-.80,t**.85)+.10*sin(t*8+ph)*t*(1-t),3.15+L*t)); }
    limb(bark,line,w,.10,seg,{ moss:.6 });
    const p=line[round(n*.45)], b=q+R.sign()*R.range(.5,.8), kid=[0,.35,.7,1].map(t=>new V(p.x+cos(b)*1.3*t,p.y-.62*t-.1*t*t,p.z+sin(b)*1.3*t)); limb(bark,kid,w*.5,.04,max(4,seg-3),{ moss:.5 });
    for (let k=0; k<tier(Q,5,3,1); k++) { const i=1+floor(R()*(n*.45)), e=line[i], r=lerp(w,.10,i/n); ferns.push(place(e.x+R.gauss()*.08,e.y+r*.82,e.z+R.gauss()*.08,R()*TAU,R.range(.8,1.7))); cushions.push(place(e.x,e.y+r*.95,e.z,R()*TAU,R.range(1.3,2.4),UP,1)); }
  }
  for (const [a,h,L,r] of [[-.35,6.2,1.5,.30],[2.95,4.6,1.1,.24],[.90,6.9,.8,.18]]) {
    const n=tier(Q,7,5,4), line=[]; for (let i=0; i<=n; i++) { const t=i/n; line.push(at(a+.10*t*t,h+L*(.42*t-.12*t*t),2.95+(L+.45)*t)); }
    limb(bark,line,r,r*.68,seg,{ moss:.45, flare:.6 }); snapped(wood,R,line[n],line[n].clone().sub(line[n-1]).normalize(),r*.68,tier(Q,10,7,5),.5);
    strands.push(place(line[n-1].x,line[n-1].y-r*.5,line[n-1].z,R()*TAU,1.3,null,0,R.range(.9,1.9)));
  }

  // ---- what has moved in ----
  for (let i=0; i<tier(Q,30,16,6); i++) { // over both ways, never lower than a raised arm
    const a=(i&1 ? 1 : -1)*PI/2+R.range(-.42,.42), h=R.range(4.45,5.1), l=min(R.range(.4,1.6),h-3.15), p=at(a,h,outer(a,h)-.02); strands.push(place(p.x,p.y,p.z,R()*TAU,R.range(.9,1.5),null,0,l));
  }
  for (let i=0; i<tier(Q,20,10,4); i++) { const a=R()*TAU, h=R.range(4.5,crestIn(a)-.3), p=at(a,h,inner(a,h)-.05); if (h>4.3) strands.push(place(p.x,p.y,p.z,R()*TAU,R.range(.9,1.7),null,0,min(R.range(.7,2.6),h-3.15))); }
  for (let i=0; i<tier(Q,12,7,3); i++) { // flights of fungus at hand and eye height, inside and out
    const within=i%3>0, a=wall(), h=R.range(.5,1.9);
    for (let k=0; k<3+floor(R()*3); k++) { const b=a+R.range(-.07,.07), y=h+k*R.range(.18,.30), p=at(b,y,within ? inner(b,y)+.03 : outer(b,y)-.05), s=within ? -1 : 1; shelves.push(place(p.x,p.y,p.z,atan2(cos(b)*s,sin(b)*s)+R.range(-.2,.2),R.range(.10,.32))); }
  }
  for (let i=0; i<tier(Q,70,32,8); i++) { // moss thickens on the fins
    const a=R.pick(FINS)+R.gauss()*.12, h=R.range(.15,1.5), p=at(a,h,outer(a,h)-.01), n=at(a+.02,h,outer(a+.02,h)).sub(at(a-.02,h,outer(a-.02,h))).cross(at(a,h-.05,outer(a,h-.05)).sub(at(a,h+.05,outer(a,h+.05)))).normalize();
    if (n.dot(at(a,0,1))<0) n.negate(); cushions.push(place(p.x,p.y,p.z,R()*TAU,R.range(1,2.2),n,1));
  }

  still(group,bark.build(),mats.bark,'stump-bark'); still(group,wood.build(),heartwood(mats),'stump-heartwood');
  return settle(group,1100,furnish(env,group,{ hanging:strands, 'limb-ferns':ferns, fungus:shelves, 'moss-cushions':cushions }));
}
