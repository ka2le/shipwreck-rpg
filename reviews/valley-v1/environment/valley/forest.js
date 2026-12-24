// Every tree and boulder of the valley, set once from the land itself. Those around the walker are modelled.
// The rest are cards, sorted into blocks so that whole hillsides can be skipped. A tree dissolves from one
// into the other through the same screen pattern, so it is never doubled and never missing.
import * as THREE from 'three';
import { TAU, clamp, lerp, smooth } from '../../../../prototypes/valley-01/util.js';
import { kin } from '../leaf.js';
import { LAKE, VIEWS } from './geography.js';
import { VALLEY_AIR, swap } from './ground.js';
import { LAND, TURN, seasonal } from './habitat.js';
import { GIRTH, timber, dice } from './timber.js';

const { abs, floor, hypot, max, min }=Math, PITCH=8.2, BLOCK=164;
const PATTERN='fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(.06711056,.00583715))))';

// Set trees and stones by looking at the ground they would stand on. Returns plain typed lists.
export function* plantForest({ land, woodland, patch, solids, seed }) {
  const list=()=>({ x:[], y:[], z:[], s:[], a:[], kind:[], h:[] }), wild=list(), stand=list(), rocks={ x:[], y:[], z:[], r:[], h:[], a:[], v:[] };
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
      if (up<.8 || trail<2.3 || wet<2.2) continue;
      const w=trees===stand ? .8 : woodland(x,z,y);
      if (pick>w*.94*smooth(1.6,5.5,trail)) continue;
      if (steep(x,z)>1.12 || trees===wild && solids.hits(x,z,1.4)) continue;
      const fall=land.season(x,z,snow).autumn, needles=clamp(.13+.74*smooth(7,52,up)+.42*snow+.34*land.noise.n2(x*.013+4,z*.013)-1.05*fall,0,1);
      const bare=y>44 && roll(i,j,3)<smooth(44,78,y)*.42;
      const kind=bare ? 4 : roll(i,j,4)<needles ? 2+(roll(i,j,5)>.5?1:0) : roll(i,j,5)>.5?1:0;
      const s=lerp(.66,1.2,roll(i,j,6)**.8)*lerp(1,.48,smooth(34,82,y))*(fall>.5 ? 1.06 : 1);
      trees.x.push(x); trees.y.push(y-.16-.25*steep(x,z)*s); trees.z.push(z); trees.s.push(s); trees.a.push(roll(i,j,7)*TAU); trees.kind.push(kind); trees.h.push(roll(i,j,8));
    }
    if (j%14===0) yield;
  }
  const step=15, heavy=[];
  for (let j=floor(-1460/step); j<floor(-74/step); j++) for (let i=floor(-600/step); i<floor(600/step); i++) {
    const x=(i+roll(i,j,20))*step, z=(j+roll(i,j,21))*step;
    if (settled(x,z)) continue;
    const p=land.probe(x,z), y=p.y, stream=p.wet, up=y-LAKE, snow=p.snow;
    if (up<-.4 || y>150) continue;
    const s=steep(x,z), q=land.season(x,z,snow), odds=.10+.34*smooth(.32,.8,s)+.42*smooth(9,1,stream)*(stream>.4?1:0)+.22*smooth(20,70,y)+.3*q.hot-.3*q.mineral;
    if (roll(i,j,22)>odds) continue;
    const n=1+floor(roll(i,j,23)**2*4);
    for (let k=0; k<n; k++) {
      const a=roll(i,j,24+k)*TAU, o=k*(1.1+roll(i,j,30+k)*1.5), X=x+Math.cos(a)*o, Z=z+Math.sin(a)*o, r=lerp(.34,2.3,roll(i,j,36+k)**2.6)*(k?.55:1)*(1+.5*smooth(.5,1,s));
      const g=land.probe(X,Z);
      if (g.trail-g.half<r+.75 || g.wet<r*.2 || solids.hits(X,Z,r+.3) || VIEWS.some(v=>hypot(v.x-X,v.z-Z)<r+2.6)) continue;
      const h=r*lerp(.55,1.05,roll(i,j,42+k));
      rocks.x.push(X); rocks.y.push(g.y+.10*h); rocks.z.push(Z); rocks.r.push(r); rocks.h.push(h); rocks.a.push(roll(i,j,48+k)*TAU); rocks.v.push(floor(roll(i,j,54+k)*3));
      if (h>.42) heavy.push([X,Z,r*.86]);
    }
  }
  // Added only now, so that stones may lie against each other.
  for (const q of heavy) solids.add(...q);
  for (let i=0; i<wild.x.length; i++) solids.add(wild.x[i],wild.z[i],GIRTH[wild.kind[i]]*wild.s[i]);
  yield;
  return { trees:wild, stand, rocks };
}

// Leave out the share of an object's pixels that its other model draws at this distance.
export function dissolve(material, uSwap) {
  const m=material.clone(), key=material.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-dissolve';
  m.onBeforeCompile=(shader,renderer)=>{
    material.onBeforeCompile(shader,renderer);
    shader.uniforms.uSwap=uSwap;
    shader.vertexShader='varying float vNear; uniform vec2 uSwap;\n'+shader.vertexShader;
    swap(shader,'vertexShader','vWP = gw.xyz;','vWP = gw.xyz; vNear = smoothstep(uSwap.x, uSwap.y, distance(org.xz, cameraPosition.xz));');
    shader.fragmentShader='varying float vNear;\n'+shader.fragmentShader;
    swap(shader,'fragmentShader','#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      if (vNear > .001 && vNear >= ${PATTERN}) discard;`);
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

export function createForest({ parent, plan, Q, seed, root, tex, mats, shared, seasons }) {
  const { trees, rocks }=plan, { stones, kinds }=timber({ Q, seed, root, tex }), phone=Q.name==='phone', high=Q.name==='high';
  const reach=high ? 64 : phone ? 30 : 43, band=high ? 13 : 9, uSwap={ value:new THREE.Vector2(reach-band,reach) };
  const group=new THREE.Group(); group.name='valley-forest-3d'; parent.add(group);
  // Light has one model of each family, so its second kinds share the first.
  const model=k=>phone ? [0,0,1,1,2][k] : k, count=trees.x.length;

  const bark=dissolve(seasonal(mats.bark,seasons,{snow:.8}),uSwap);
  const broad=dissolve(seasonal(mats.canopy,seasons,{snow:.85}),uSwap);
  const needle=dissolve(seasonal(kin(mats.canopy,{ map:tex.wild, alphaTest:.4, wind:[.05,.62,.03,.004], tintA:[.50,.66,.68], tintB:[.92,.96,.74], trans:[.95,1,.5,1.2], amb:1.2, gloss:.01 }),seasons),uSwap);
  const slots=[], cap=high ? 190 : phone ? 60 : 110;
  const batch=(g,m,cast,n,name)=>{
    const b=new THREE.InstancedMesh(g,m,n); b.name=name; b.castShadow=cast; b.receiveShadow=true; b.frustumCulled=false; b.count=0; b.matrixAutoUpdate=false;
    b.instanceMatrix.setUsage(THREE.DynamicDrawUsage); b.renderOrder=0; group.add(b); return b;
  };
  for (const k of kinds) slots.push({ wood:batch(k.wood,bark,true,cap,'valley-trunks'), leaves:k.leaves && batch(k.leaves,k.broad?broad:needle,true,cap,'valley-crowns') });
  const rockCap=high ? 230 : phone ? 70 : 140, rockReach=high ? 92 : phone ? 44 : 64, uRock={ value:new THREE.Vector2(rockReach-12,rockReach) };
  const stone=dissolve(seasonal(mats.rock,seasons,{snow:.95}),uRock), piles=stones.map(g=>batch(g,stone,true,rockCap,'valley-stones'));

  const M=new THREE.Matrix4(), E=M.elements;
  function matrix(x,y,z,a,sx,sy,sz) {
    const c=Math.cos(a), s=Math.sin(a);
    E[0]=c*sx; E[1]=0; E[2]=-s*sx; E[4]=0; E[5]=sy; E[6]=0; E[8]=s*sz; E[9]=0; E[10]=c*sz; E[12]=x; E[13]=y; E[14]=z;
    return E;
  }
  const nearTree=index(trees), nearRock=index(rocks);
  let lx=1e9, lz=1e9;
  function gather(x,z) {
    for (const s of slots) s.n=0;
    nearTree(x,z,reach+3,i=>{
      const s=slots[model(trees.kind[i])]; if (s.n>=cap) return;
      const e=matrix(trees.x[i],trees.y[i],trees.z[i],trees.a[i],trees.s[i],trees.s[i]*lerp(.88,1.14,trees.h[i]),trees.s[i]);
      s.wood.instanceMatrix.array.set(e,s.n*16); if (s.leaves) s.leaves.instanceMatrix.array.set(e,s.n*16); s.n++;
    });
    for (const s of slots) for (const b of [s.wood,s.leaves]) if (b) { b.count=s.n; b.visible=s.n>0; b.instanceMatrix.needsUpdate=true; }
    for (const p of piles) p.count=0;
    nearRock(x,z,rockReach+3,i=>{
      const p=piles[rocks.v[i]%piles.length]; if (p.count>=rockCap) return;
      p.instanceMatrix.array.set(matrix(rocks.x[i],rocks.y[i],rocks.z[i],rocks.a[i],rocks.r[i],rocks.h[i],rocks.r[i]*lerp(.8,1.1,rocks.h[i]%1)),p.count*16); p.count++;
    });
    for (const p of piles) { p.visible=p.count>0; p.instanceMatrix.needsUpdate=true; }
  }

  // ---- cards ----
  const quad=new THREE.BufferGeometry();
  quad.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,1,0,.5,1,0],3)); quad.setIndex([0,1,2,1,3,2]);
  const pick=(...k)=>Object.fromEntries(k.map(n=>[n,shared[n]]));
  const card=new THREE.ShaderMaterial({
    name:'valley-cards', side:THREE.DoubleSide,
    uniforms:{ ...pick('uSunDir','uFogCool','uFogWarm','uFogP'), ...seasons, uSwap, uMap:{value:tex.far}, uSize:{value:new THREE.Vector2(tex.far.image.width,tex.far.image.height)}, uDay:{value:1} },
    vertexShader:/* glsl */`
      varying vec2 vU; varying vec3 vP; varying vec4 vR; varying vec3 vSe; uniform vec2 uSwap; ${LAND}
      void main(){
        vec3 o = instanceMatrix[3].xyz; float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz), cell = floor(length(instanceMatrix[2].xyz) - .5);
        float rnd = fract(sin(dot(o.xz, vec2(12.9898,78.233)))*43758.5453);
        vec3 f = normalize(cameraPosition - o - vec3(0., .5*sy, 0.) + vec3(1e-4, 0., 1e-4)), side = normalize(cross(vec3(0.,1.,0.), f));
        // Seen from above a card leans back, enough to keep its crown.
        vec3 up = normalize(mix(vec3(0.,1.,0.), cross(f, side), .5));
        vec3 p = o + side*position.x*sx + up*position.y*sy;
        vU = vec2((mod(cell, 4.) + .5 + position.x*(rnd > .5 ? .992 : -.992))/4., (floor(cell/4.) + 1. - (.004 + .992*position.y))/2.);
        vP = p; vSe = texture2D(uLand, (o.xz - uLandR.xy)*uLandR.zw).rgb;
        vR = vec4(rnd, position.y, smoothstep(uSwap.x, uSwap.y, distance(o.xz, cameraPosition.xz)), position.x);
        gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
        if (vR.z <= 0.) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader:/* glsl */`
      uniform sampler2D uMap; uniform vec2 uSize; uniform float uDay; varying vec2 vU; varying vec3 vP; varying vec4 vR; varying vec3 vSe; ${VALLEY_AIR} ${TURN}
      void main(){
        vec4 t = texture2D(uMap, vU); vec2 a = dFdx(vU*uSize), b = dFdy(vU*uSize);
        if (vR.z < .999 && vR.z < ${PATTERN}) discard;
        t.a *= 1. + max(0., .5*log2(max(dot(a,a), dot(b,b)) + 1e-6))*.22; if (t.a < .45) discard;
        vec3 c = t.rgb*mix(vec3(.72,.86,.88), vec3(1.25,1.12,.84), vR.x)*mix(.5, 1.35, vR.y);
        c = turned(c*1.12, fract(vR.x*1.9 + dot(t.rgb, vec3(1.3))), vSe.y);
        float l = dot(t.rgb, vec3(.33));
        c = mix(c, vec3(.74,.81,.91)*(.62 + 1.7*l), vSe.x*smoothstep(.02, .10, l + .055*(vR.y - .35) + .035*vR.w)*.72);
        gl_FragColor = vec4(valleyAir(c*uDay, vP), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const cards=new THREE.Group(); cards.name='valley-cards'; parent.add(cards);
  let stand;
  for (const trees of [plan.trees,plan.stand]) {
    const blocks=new Map(), away=trees===plan.stand;
    for (let i=0; i<trees.x.length; i++) { const k=away ? 0 : floor(trees.x[i]/BLOCK)*4096+floor(trees.z[i]/BLOCK); if (!blocks.has(k)) blocks.set(k,[]); blocks.get(k).push(i); }
    for (const list of blocks.values()) {
      const b=new THREE.InstancedMesh(quad,card,list.length);
      if (away) { stand=b; b.visible=false; }
      list.forEach((i,n)=>{
        const k=kinds[model(trees.kind[i])], h=k.height*trees.s[i]*lerp(.88,1.14,trees.h[i]), broadleaf=trees.kind[i]<2, bare=trees.kind[i]===4;
        const cell=broadleaf ? [3,4,7][floor(trees.h[i]*2.999)] : [0,1,2,6][floor(trees.h[i]*3.999)], w=h*(bare ? .34 : broadleaf ? .84 : .62)*lerp(.92,1.1,trees.h[i]);
        E.fill(0); E[0]=w; E[5]=h; E[10]=cell+1; E[12]=trees.x[i]; E[13]=trees.y[i]-.2; E[14]=trees.z[i]; E[15]=1; b.setMatrixAt(n,M);
      });
      E.fill(0); E[0]=E[5]=E[10]=E[15]=1;
      b.name='valley-card-block'; b.renderOrder=3; b.matrixAutoUpdate=false; b.computeBoundingSphere(); cards.add(b);
    }
  }

  return {
    group, cards, reach,
    // Cards take the old grove's place once its models are put away.
    standIn(on) { if (stand) stand.visible=on; },
    update(x,z) { if (hypot(x-lx,z-lz)<1.6) return false; lx=x; lz=z; gather(x,z); return true; },
    day(v) { card.uniforms.uDay.value=v; },
    counts:{ trees:count, rocks:rocks.x.length },
    dispose() { for (const m of [bark,broad,needle,stone,card]) m.dispose(); for (const k of kinds) { k.leaves?.dispose(); if (!k.broad) k.wood.dispose(); } quad.dispose(); },
  };
}
