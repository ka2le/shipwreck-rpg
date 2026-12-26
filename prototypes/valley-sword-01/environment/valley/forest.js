// Every tree and boulder of the valley, set once from the land itself. Those around the walker are modelled.
// The rest are cards that wear a portrait of the same model, sorted into blocks so that whole hillsides can be
// skipped. Going away, the portrait fills in behind the model spray by spray and is complete before the first
// spray of the model lets go, so a tree is never missing a part and never changes its size, shape or light.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth } from '../../../valley-01/util.js';
import { DODGE_HEAD, WOOD, kin, melt } from '../leaf.js';
import { SLOTS } from '../dodge.js';
import { plantView, STEP } from '../vegetation.js';
import { LAKE, VIEWS } from './geography.js';
import { VALLEY_AIR, swap } from './ground.js';
import { LAND, SNOW, TURN, seasonal } from './habitat.js';
import { portraits } from './plates.js';
import { GIRTH, timber, dice } from './timber.js';
import { districtTrees } from './crowns.js';
import { createBoulders } from './boulders.js';
import { inStone } from './rock-garden.js';

const { abs, floor, hypot, max, min }=Math, BLOCK=164;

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

// Set trees and stones by looking at the ground they would stand on. Returns plain typed lists.
export function* plantForest({ land, woodland, patch, solids, seed, reserved, bare=[] }) {
  const PITCH=land.paint ? 6.35 : 8.2;
  const occupied=(x,z,r)=>reserved?.(x,z,r) || land.paint && bare.some(b=>abs(x-b.x)<r+b.r && (x-b.x)**2+(z-b.z)**2<(r+b.r)**2);
  const list=()=>({ x:[], y:[], z:[], s:[], a:[], kind:[], h:[], leanX:[], leanZ:[] }), wild=list(), stand=list(), rocks={ x:[], y:[], z:[], r:[], h:[], a:[], v:[] };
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
      if (up<.8 || trail<(land.paint ? 1.65 : 2.3) || wet<(land.paint ? 1.25 : 2.2)) continue;
      const w=trees===stand ? .8 : woodland(x,z,y);
      if (pick>w*.94*(land.paint ? smooth(.9,3.8,trail) : smooth(1.6,5.5,trail))) continue;
      if (steep(x,z)>1.12 || trees===wild && (solids.hits(x,z,1.4) || occupied(x,z,1.3))) continue;
      const fall=land.season(x,z,snow).autumn, needles=clamp(.13+.74*smooth(7,52,up)+.42*snow+.34*land.noise.n2(x*.013+4,z*.013)-1.05*fall,0,1);
      const snag=y>44 && roll(i,j,3)<smooth(44,78,y)*.42;
      const base=snag ? 4 : roll(i,j,4)<needles ? 2+(roll(i,j,5)>.5?1:0) : roll(i,j,5)>.5?1:0;
      const kind=land.paint && trees===wild ? species(land.paint(x,z).brush,base,roll(i,j,9)) : base;
      const size=land.paint ? lerp(.62,1.27,roll(i,j,6)**.85) : lerp(.66,1.2,roll(i,j,6)**.8);
      const s=size*lerp(1,.48,smooth(34,82,y))*(fall>.5 ? 1.06 : 1);
      const rooted=land.paint && trees===wild, tilt=rooted ? .06 : 0;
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
      if (g.trail-g.half<r+.75 || g.wet<r*.2 || solids.hits(X,Z,r+.3) || occupied(X,Z,r+.3) || VIEWS.some(v=>hypot(v.x-X,v.z-Z)<r+2.6)) continue;
      const h=r*lerp(.55,1.05,roll(i,j,42+k));
      if (inStone(land,X,g.y,Z,r*.69)) continue;
      rocks.x.push(X); rocks.y.push(g.y+.10*h); rocks.z.push(Z); rocks.r.push(r); rocks.h.push(h); rocks.a.push(roll(i,j,48+k)*TAU); rocks.v.push(roll(i,j,54+k));
      if (h>.42) heavy.push([X,Z,r*.86]);
    }
  }
  // Added only now, so that stones may lie against each other.
  for (const q of heavy) solids.add(...q);
  for (let i=0; i<wild.x.length; i++) solids.add(wild.x[i],wild.z[i],GIRTH[wild.kind[i]]*wild.s[i]);
  yield;
  return { trees:wild, stand, rocks };
}

// Leaves shade each other. Past the shadow map this is how much sun a spray gets by its depth in the crown and
// by the wood around it. Models and portraits both use it, so they agree where one takes over from the other.
const CROWN=/* glsl */`float crownSun(float open, float wood){ return mix(.32, .95, smoothstep(.15, 1., open))*mix(1., .80, wood); }`;
// The two kinds of foliage, in the numbers that both of them share.
const BROAD={ tintA:[.78,.86,.80], tintB:[1.2,1.1,.88], trans:[1.5,1.32,.5,2.7], amb:1.48 }, FIR={ tintA:[.60,.78,.78], tintB:[1.0,1.03,.78], trans:[.95,1,.5,1.3], amb:1.3 };

const BEND=/* glsl */`
vec2 bendAway(vec2 root, float tall){
  vec2 sum = vec2(0.);
  for (int i = 0; i < ${SLOTS}; i++) {
    if (i >= uDodgeN) break;
    vec2 d = root - uDodge[i].xy; float a = length(d);
    sum += d*(uDodge[i].z*(1. - smoothstep(.15, 1., a/(uDodge[i].w*2.7)))/max(a, .4));
  }
  return sum*(.07*tall*tall/(tall + 5.));
}`;
// A standing tree. When something is about to come down beside it, stem and crown bend from the root by the same
// curve. Its low sprays part for the walker, and what hangs right before the eyes lets go instead of filling the view.
export function standing(material, rooted=false) {
  const m=material.clone(), key=material.customProgramCacheKey(), leafy=key.includes('leaf-');
  m.customProgramCacheKey=()=>key+'-standing'+(rooted ? '-bank' : '');
  m.onBeforeCompile=(shader,renderer)=>{
    material.onBeforeCompile(shader,renderer);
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
    swap(shader,'vertexShader','#include <common>',`#include <common>
      ${leafy ? 'uniform sampler2D uField; uniform vec4 uFieldR;' : ''} ${BEND}`);
    swap(shader,'vertexShader','vWP = gw.xyz;',`${leafy ? `
      { vec2 off = gw.xz - cameraPosition.xz;
        if (dot(off, off) < 12. && abs(gw.y - cameraPosition.y + .35) < 1.8) {
          vec4 fd = texture2D(uField, (gw.xz - uFieldR.xy)*uFieldR.zw); float give = min(aFx.x*1.5, .8);
          gw.xz += fd.xy*give; gw.y -= length(fd.xy)*give*.4;
        } }` : ''}
      gw.xz += bendAway(org.xz, max(gw.y - org.y, 0.));
      vWP = gw.xyz;`);
    if (!leafy) { shader.vertexShader=DODGE_HEAD+shader.vertexShader; return; } // leaves have it already
    swap(shader,'fragmentShader','#include <common>',`#include <common>\n${CROWN}`);
    swap(shader,'fragmentShader','#include <alphatest_fragment>','diffuseColor.a *= smoothstep(.16, .5, vViewPosition.z);\n#include <alphatest_fragment>');
    swap(shader,'fragmentShader',`mix(1., uUnder, ${WOOD}*uShadeK.y)`,'mix(1., crownSun(vFx.z, vSe.z), uShadeK.y)');
  };
  return m;
}

const CELL=26, slot=(x,z)=>(floor(x/CELL)+512)*2048+floor(z/CELL)+1024;
function index(list) {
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
  const reach=high ? 64 : phone ? 30 : 43, band=high ? 17 : phone ? 10 : 13, fade=new THREE.Vector3(reach-band*.5,reach,0), uShow={ value:new THREE.Vector2(reach-band,reach-band*.52) };
  const group=new THREE.Group(); group.name='valley-forest-3d'; parent.add(group);
  // Light has one model of each family, so its second kinds share the first.
  const light=[0,0,1,1,2,3,4,5];
  const model=k=>phone ? light[k] : k, count=trees.x.length;

  const bark=melt(standing(seasonal(mats.bark,seasons,{snow:.8}),painted),[reach-band*.25,reach,0]);
  const broad=standing(seasonal(kin(mats.canopy,{ ...BROAD, fade, whole:-1 }),seasons,{ snow:.85, sag:.3 }));
  const willow=tex.willow && standing(seasonal(kin(mats.canopy,{ ...BROAD, map:tex.willow, alphaTest:.4, fade, whole:-1 }),seasons,{ snow:.85, sag:.3 }));
  const needle=standing(seasonal(kin(mats.canopy,{ ...FIR, map:tex.needles || tex.wild, alphaTest:.4, wind:[.15,.6,.05,.005], dodge:[.4,1.7], gloss:.01, fade, whole:-1 }),seasons,{ sag:.5, autumn:painted ? .19 : 1 }));
  const slots=[], cap=high ? 190 : phone ? 60 : 110;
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
  const shadeCap=high ? 340 : phone ? 150 : 250, shades=kinds.map(k=>{
    const veil=new THREE.MeshBasicMaterial({ map:k.map ?? null, alphaTest:k.map ? .4 : 0, side:THREE.DoubleSide, colorWrite:false, depthWrite:false });
    const b=batch(k.shade,veil,true,shadeCap,'valley-shade'); b.visible=false; return b;
  });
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
  let lx=1e9, lz=1e9;
  function gather(x,z,cull) {
    for (const s of slots) s.n=0;
    nearTree(x,z,reach+STEP,i=>{
      const k=model(trees.kind[i]), s=slots[k];
      if (s.n>=cap) return;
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
  function stage({ axes:[U,V], at, half }) {
    for (const b of shades) b.count=0;
    boulders && boulders.stage(lx,lz,(x,y,z,r)=>abs(x*U.x+y*U.y+z*U.z-at[0])<half[0]+r && abs(x*V.x+y*V.y+z*V.z-at[1])<half[1]+r);
    nearTree(lx,lz,104,i=>{
      const x=trees.x[i], y=trees.y[i], z=trees.z[i], s=trees.s[i], u=x*U.x+y*U.y+z*U.z-at[0], v=x*V.x+y*V.y+z*V.z-at[1], b=shades[model(trees.kind[i])];
      if (b.count>=shadeCap || abs(u)>half[0]+5 || v>half[1]+4 || v+(4+19*s)*V.y<-half[1]) return;
      b.instanceMatrix.array.set(treeMatrix(i),b.count*16); b.count++;
    });
    for (const b of shades) { b.visible=b.count>0; b.instanceMatrix.needsUpdate=true; }
  }

  // ---- cards ----
  const quad=new THREE.BufferGeometry();
  quad.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,1,0,.5,1,0],3)); quad.setIndex([0,1,2,1,3,2]);
  const { frames, colour, relief }=yield* portraits(kinds,high ? [256,384] : phone ? [128,192] : [192,256]);
  const bounds=frames.map(({half,high})=>({centre:high*.5,radius:hypot(half,half,high*.65)+1}));
  const pick=(...k)=>Object.fromEntries(k.map(n=>[n,shared[n]])), vec=v=>({ value:v.length>3 ? new THREE.Vector4(...v) : new THREE.Vector3(...v) });
  const uSunC=shared.uSunC ?? { value:new THREE.Color(7,5.95,4.48) }, looks={ uTintA:vec(FIR.tintA), uTintB:vec(FIR.tintB), uTransA:vec(FIR.trans), uTintC:vec(BROAD.tintA), uTintD:vec(BROAD.tintB), uTransC:vec(BROAD.trans), uAmbs:{ value:new THREE.Vector2(FIR.amb,BROAD.amb) } };
  const plate=show=>new THREE.ShaderMaterial({
    name:'valley-cards', side:THREE.DoubleSide,
    uniforms:{ ...pick('uSunDir','uFogCool','uFogWarm','uFogP'), ...seasons, ...looks, uShow:show, uSunC, uPlate:{value:colour}, uRelief:{value:relief}, uKinds:{value:kinds.length} },
    // An instance keeps width, turn, height and kind where a matrix has its axes.
    vertexShader:/* glsl */`
      varying vec3 vA, vB, vP, vSe, vSide, vTo; varying vec4 vR; varying float vFront; uniform vec2 uShow; uniform float uKinds; ${LAND}
      void main(){
        vec3 o = instanceMatrix[3].xyz; float sx = instanceMatrix[0].x, turn = instanceMatrix[0].y, sy = instanceMatrix[1].y, kind = floor(instanceMatrix[2].z - .5);
        float rnd = fract(sin(dot(o.xz, vec2(12.9898,78.233)))*43758.5453), far = distance(o.xz, cameraPosition.xz);
        vec3 f = normalize(cameraPosition - o - vec3(0., .5*sy, 0.) + vec3(1e-4, 0., 1e-4)), side = normalize(cross(vec3(0.,1.,0.), f));
        // Seen from above a card leans back, enough to keep its crown.
        vec3 up = normalize(mix(vec3(0.,1.,0.), cross(f, side), .5));
        vec3 p = o + side*position.x*sx + up*position.y*sy;
        p.xz += instanceMatrix[1].xz*position.y;
        // The portrait that was taken from nearest to here, turned over if from behind. Between two, both.
        vec2 to = normalize(f.xz); float c = cos(turn), s = sin(turn), mx = to.x*c - to.y*s, mz = to.x*s + to.y*c;
        float fa = mz < 0. ? -1. : 1., fb = mx < 0. ? -1. : 1., row = .004 + .992*position.y;
        vA = vec3((kind + .5 + position.x*fa*.99)/uKinds, row*.5, fa); vB = vec3((kind + .5 + position.x*fb*.99)/uKinds, row*.5 + .5, fb);
        vFront = smoothstep(-.14, .14, abs(mz) - abs(mx)); vSide = side; vTo = vec3(to.x, 0., to.y);
        vP = p; vSe = texture2D(uLand, (o.xz - uLandR.xy)*uLandR.zw).rgb;
        vR = vec4(rnd, smoothstep(uShow.x, uShow.y, far), instanceMatrix[0].z, far);
        gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
        if (vR.y <= 0.) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    // The light of three's Lambert model and of the leaves (valley-01/materials.js), term by term.
    fragmentShader:/* glsl */`
      uniform sampler2D uPlate, uRelief; uniform vec3 uSunC, uTintA, uTintB, uTintC, uTintD; uniform vec4 uTransA, uTransC; uniform vec2 uAmbs;
      varying vec3 vA, vB, vP, vSe, vSide, vTo; varying vec4 vR; varying float vFront; ${VALLEY_AIR} ${TURN} ${SNOW} ${CROWN}
      void main(){
        vec2 gx = dFdx(vA.xy), gy = dFdy(vA.xy); float fine = 1. - smoothstep(240., 360., vR.w);
        vec4 t = vec4(0.), plain = vec4(.5, .74, .80, .5), q = plain;
        if (vFront > 0.) {
          t = textureGrad(uPlate, vA.xy, gx, gy); t.a *= min(1., 2.*vFront);
          if (fine > 0.) { q = textureGrad(uRelief, vA.xy, gx, gy); q.x = .5 + (q.x - .5)*vA.z; q = mix(plain, q, fine); }
        }
        if (vFront < 1.) {
          vec4 b = textureGrad(uPlate, vB.xy, gx, gy), r = plain; b.a *= min(1., 2. - 2.*vFront);
          if (fine > 0.) { r = textureGrad(uRelief, vB.xy, gx, gy); r.x = .5 + (r.x - .5)*vB.z; r = mix(plain, r, fine); }
          float k = b.a/max(t.a + b.a, 1e-4); t = vec4(mix(t.rgb, b.rgb, k), max(t.a, b.a)); q = mix(q, r, k);
        }
        if (vR.y < 1.) t.a = min(t.a, 1.)*mix(.3, 1., clamp((vR.y*1.14 - q.a)/.14, 0., 1.));
        if (t.a < .4) discard;
        vec2 n = q.xy*2. - 1.; vec3 N = normalize(vSide*n.x + vec3(0., n.y, 0.) + vTo*sqrt(max(.02, 1. - dot(n, n))));
        // The brown timber in a portrait never turns gold or transmits light like a leaf.
        float wood = smoothstep(.001, .012, t.r - t.g);
        float own = mix(vR.x, q.a, .4), open = q.b;
        vec3 c = t.rgb*mix(mix(mix(uTintA, uTintB, own), mix(uTintC, uTintD, own), vR.z), vec3(.82), wood)*mix(.62, 1., open);
        float tone = dot(c, vec3(.30,.55,.15));
        c = turned(c, fract(own*.45 + vR.x*1.7), vSe.y*(1. - wood)*${painted ? 'mix(.19,1.,vR.z)' : '1.'});
        c = snowOn(c, tone, snowLies(vSe.x*mix(1., .85, vR.z)*(.72 + .5*fract(vR.x*7.3)), own, N.y, tone, open));
        vec3 V = normalize(cameraPosition - vP); vec4 tr = mix(uTransA, uTransC, vR.z)*(1. - wood);
        float NL = dot(N, uSunDir), VL = max(dot(-V, uSunDir), 0.);
        vec3 lit = uSunC*crownSun(open, vSe.z)*(max(NL, 0.) + tr.rgb*tr.a*(.10 + .22*max(-NL, 0.) + .80*VL*VL*VL));
        lit += mix(vec3(.23,.245,.13), vec3(.6,.75,.9), .5 + .5*dot(N, vec3(.2104,.8417,.5050)))*2.9*mix(uAmbs.x, uAmbs.y, vR.z)*mix(.32, 1., open);
        gl_FragColor = vec4(valleyAir(c*lit*.3183099, vP), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const card=plate(uShow), grove=plate({ value:new THREE.Vector2(150,186) });
  const cards=new THREE.Group(); cards.name='valley-cards'; parent.add(cards);
  let stand;
  for (const trees of [plan.trees,plan.stand]) {
    const blocks=new Map(), away=trees===plan.stand;
    for (let i=0; i<trees.x.length; i++) { const k=away ? 0 : floor(trees.x[i]/BLOCK)*4096+floor(trees.z[i]/BLOCK); if (!blocks.has(k)) blocks.set(k,[]); blocks.get(k).push(i); }
    for (const list of blocks.values()) {
      const b=new THREE.InstancedMesh(quad,away ? grove : card,list.length);
      if (away) { stand=b; b.visible=false; }
      list.forEach((i,n)=>{
        const k=model(trees.kind[i]), { half, low, high:top }=frames[k], s=trees.s[i], tall=s*heightScale(trees.h[i]);
        E.fill(0); E[0]=2*half*s; E[1]=trees.a[i]; E[2]=kinds[k].broad ? 1 : 0; E[5]=(top-low)*tall; E[10]=k+1;
        E[4]=trees.leanX[i]*E[5]; E[6]=trees.leanZ[i]*E[5];
        E[12]=trees.x[i]; E[13]=trees.y[i]+low*tall; E[14]=trees.z[i]; E[15]=1; b.setMatrixAt(n,M);
      });
      E.fill(0); E[0]=E[5]=E[10]=E[15]=1;
      b.name='valley-card-block'; b.renderOrder=3; b.matrixAutoUpdate=false; b.computeBoundingSphere(); cards.add(b);
    }
  }

  return {
    group, cards, reach, stage,
    // The ground cover shares the planting index, independent of which trunks are in view.
    eachTrunk(x,z,r,visit) {
      nearTree(x,z,r,i=>visit(trees.x[i],trees.z[i],GIRTH[trees.kind[i]]*trees.s[i],trees.kind[i]));
    },
    strike() { for (const b of shades) b.visible=false; if (boulders) boulders.strike(); },
    // Cards take the old grove's place while it is far away. Its models are put away once they are complete.
    standIn(distance) { if (stand) stand.visible=distance>149; },
    update(x,z,camera) {
      if (camera ? !view.update(camera.position,camera) : hypot(x-lx,z-lz)<1.5) return false;
      lx=x; lz=z; gather(x,z,!!camera); return true;
    },
    day(v) { if (!shared.uSunC) uSunC.value.setRGB(7*v,5.95*v,4.48*v); }, // else the sun itself tells the cards
    counts:{ trees:count, rocks:rocks.x.length },
    dispose() {
      for (const m of [bark,broad,needle,card,grove,colour,relief,quad]) m.dispose();
      willow?.dispose();
      if (boulders) boulders.dispose(); else stone.dispose();
      for (const b of shades) b.material.dispose();
      for (const [i,k] of kinds.entries()) { k.leaves?.dispose(); k.shade.dispose(); if (i>=borrowed) k.wood.dispose(); }
    },
  };
}
