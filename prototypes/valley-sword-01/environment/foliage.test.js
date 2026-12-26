import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Geo, Rand, place } from '../../valley-01/util.js';
import { createMaterials, createShared } from '../../valley-01/materials.js';
import { solidMips } from './atlas.js';
import { bedrockMaterial } from './bedrock.js';
import { createDodge, SLOTS } from './dodge.js';
import { FIR_DETAIL } from './fir.js';
import { fitSun, shadowTravel } from './grove.js';
import { nursery, prune } from './growth.js';
import { breeze, kin, melt, surroundings } from './leaf.js';
import { woodFloor } from './soil.js';
import { standing } from './valley/forest.js';
import { floorMaterial } from './valley/ground.js';
import { seasonal } from './valley/habitat.js';
import { createCover } from './valley/cover.js';
import { finish } from './valley/land.js';
import { portraits } from './valley/plates.js';
import { crag, weathered } from './valley/relics.js';
import { fir, GIRTH, timber } from './valley/timber.js';
import { districtTrees } from './valley/crowns.js';

const { abs, max, min, hypot }=Math, STEP=1/60;

// ---- shaders ----
const sheets=Object.fromEntries(['noise','litter','litterN','moss','earth','bark','rock','sprays','plants','leaves','water']
  .map(name=>[name,new THREE.DataTexture(new Uint8Array([120,140,90,255]),1,1)]));
function palette() {
  const shared={ ...createShared(sheets), uStorm:{ value:new THREE.Vector3() }, ...surroundings() };
  return { shared, mats:breeze(createMaterials(sheets,shared,{ name:'low', close:true, a2c:false, fadeSmall:[8,14,4], fadeGrass:[11,18,5], fadeMoss:[6,10,3] },false)) };
}
// Lays a material's hooks over three's own Lambert shader, as the renderer does before it compiles.
function assemble(material, id='') {
  const { uniforms, vertexShader, fragmentShader }=THREE.ShaderLib.lambert, shader={ uniforms:{ ...uniforms }, vertexShader, fragmentShader }, said=[], warn=console.warn;
  console.warn=(...words)=>said.push(words.join(' '));
  try { material.onBeforeCompile(shader); } finally { console.warn=warn; }
  assert.deepEqual(said,[],`${id}: a hook has nothing to hold on to`);
  return shader;
}
// The valley's own switches are settled here. three's chunks stay closed.
const settled=src=>src.replace(/\/\/[^\n]*/g,'').replace(/#ifdef (GROVE_\w+)([\s\S]*?)#endif/g,(_,name,body)=>src.includes(`#define ${name}\n`) ? body : '');
const declared=src=>[...settled(src).matchAll(/\b(uniform|varying|attribute)\s+(?:(?:lowp|mediump|highp)\s+)?(\w+)\s+([^;]+);/g)]
  .flatMap(([,kind,type,list])=>list.split(',').map(name=>({ kind, type, name:name.trim().replace(/\[.*$/,'') })));

test('every material still composes into one sound shader, and none of them scales a plant', ()=>{
  const { shared, mats }=palette(), seasons={ uLand:{ value:null }, uLandR:{ value:new THREE.Vector4() } }, coat={ dark:[0,0,0], light:[1,1,1] };
  const all={
    ...Object.fromEntries(Object.entries(mats).filter(([,m])=>m.isMaterial)),
    bough:mats.makeBough({ uBough:{ value:[] }, uBoughP:{ value:[] } }), frond:kin(mats.fern,{ fade:[1,2,3], near:[0,1] }), bush:seasonal(kin(mats.shrub,{ fade:[1,2,3] }),seasons,{ snow:.8 }),
    crown:standing(seasonal(kin(mats.canopy,{ map:sheets.leaves, whole:-1 }),seasons,{ sag:.5 })), trunk:melt(standing(seasonal(mats.bark,seasons)),[1,2,0]),
    hillside:melt(standing(seasonal(mats.bark,seasons),true),[1,2,0]),
    boulder:melt(seasonal(mats.rock,seasons),[1,2,0]), relic:weathered(mats.bark,coat), stones:crag(mats.rock,seasons), cliff:bedrockMaterial(mats.rock), woodFloor:woodFloor(mats.ground,sheets,-7,true),
    nearFloor:floorMaterial({ tex:sheets, shared },{ far:false, fine:true, morph:[1,2] }), farFloor:floorMaterial({ tex:sheets, shared },{ far:true, fine:false, morph:[1,2] }),
  };
  for (const [id,material] of Object.entries(all)) {
    const shader=assemble(material,id), handed=new Map();
    for (const stage of ['vertexShader','fragmentShader']) {
      const src=settled(shader[stage]), names=declared(shader[stage]), seen=new Set();
      for (const [a,b] of ['{}','()']) assert.equal(src.split(a).length,src.split(b).length,`${id}: ${a} and ${b} do not match in the ${stage}`);
      for (const { kind, type, name } of names) {
        assert.ok(!seen.has(name),`${id}: ${name} is declared twice in the ${stage}`); seen.add(name);
        if (kind==='uniform') assert.ok(name in shader.uniforms,`${id}: nobody sets ${name}`);
        if (kind==='varying' && stage==='vertexShader') handed.set(name,type);
        if (kind==='varying' && stage==='fragmentShader') assert.equal(handed.get(name),type,`${id}: ${name} is not handed on`);
      }
    }
    assert.doesNotMatch(settled(shader.vertexShader),/\bkeep\b/,`${id} still changes its size`);
  }
});

test('a relative has its own distance and leaves its family alone', ()=>{
  const { mats }=palette(), shared=new THREE.Vector3(5,9,1), own=assemble(kin(mats.leaf,{ fade:shared })).uniforms, base=assemble(mats.leaf).uniforms;
  assert.equal(own.uFade.value,shared); assert.ok(base.uFade.value.x>1e4); assert.equal(own.uTime,base.uTime);
});

// Flat, unobstructed grassland. Count terrain probes to distinguish a
// change of draw list from the much more expensive job of planting a cell.
function meadow(t,flight=false) {
  t.mock.method(performance,'now',()=>0); // settle the queue in a single update
  const {mats}=palette(), root=new THREE.Group(), grass=new THREE.InstancedMesh(new THREE.PlaneGeometry(),mats.grass,1);
  grass.name='grass'; root.add(grass);
  const camera=new THREE.PerspectiveCamera(68,16/9,.06,4200);
  camera.position.set(0,1.6,-300);
  const probes=[], ground={y:0,level:-100,trail:10,half:1,wet:12,snow:0};
  const land={noise:{n2:()=>0},season:()=>({autumn:0,hot:0,mineral:0}),probe(x,z) {
    if (x%8===4 && z%8===-4) probes.push([x,z]);
    return ground;
  }};
  const Q={name:'phone',fadeGrass:[11,18,5],fadeSmall:[8,14,4]};
  const cover=finish(createCover({root,parent:new THREE.Group(),land,woodland:()=>0,solids:{hits:()=>false},
    bare:[],Q,seed:17653,seasons:{},flora:{}},flight ? camera.position : undefined));
  t.after(()=>cover.dispose());
  const turf=cover.group.getObjectByName('valley-short-grass');
  const draw=(yaw,ahead)=>{
    camera.rotation.set(-.15,yaw,0,'YXZ');
    camera.updateMatrixWorld();
    cover.update(camera.position,camera,ahead);
    return turf.instanceMatrix.array.slice(0,turf.count*16);
  };
  return {camera,draw,probes,turf};
}

test('a sudden turn shows the far grass on the first frame without replanting', t=>{
  const {camera,draw,probes,turf}=meadow(t);
  const front=draw(0), version=turf.instanceMatrix.version;
  const shader=assemble(turf.material);
  assert.match(shader.fragmentShader,/> vKeep\) discard/);
  assert.ok(shader.uniforms.uFade.value.y>30);
  draw(0);
  assert.equal(turf.instanceMatrix.version,version,'resting camera uploads nothing');
  probes.length=0;
  const back=draw(Math.PI);
  assert.ok(back.some((z,i)=>i%16===14 && z>camera.position.z+30));
  assert.ok(front.some((z,i)=>i%16===14 && z<camera.position.z-30));
  assert.deepEqual(draw(0),front);
  assert.equal(probes.length,0);
  camera.position.x=250; draw(0);
  camera.position.x=0; probes.length=0;
  assert.deepEqual(draw(0),front,'evicted cells grow in exactly the same places');
  assert.ok(probes.length>0,'old walking ground was released');
});

test('flight plants beyond the bend and keeps a fixed patch for the next launch', t=>{
  const {camera,draw,probes}=meadow(t,true);
  probes.length=0;
  const launch=draw(0,{x:24,z:-300});
  assert.ok(probes.some(([x])=>x>72),'the queued patch follows the route even if the camera is looking elsewhere');
  probes.length=0;
  draw(0,{x:0,z:-324});
  assert.ok(probes.some(([,z])=>z<-372),'a change of course replaces the old lead');
  camera.position.z=-540; draw(0);
  probes.length=0;
  camera.position.z=-300;
  assert.deepEqual(draw(0),launch);
  assert.equal(probes.length,0,'launch is ready before the first frame');
});

// ---- falling debris ----
const frozen=list=>Object.freeze(list.map(p=>Object.freeze(p)));
function storm(dodge, falls, seconds, { order=l=>l, each=()=>{} }={}) {
  for (let t=0; t<seconds; t+=STEP) {
    dodge.predict(frozen(order(falls.map(p=>({ ...p, eta:p.eta-t })).filter(p=>p.eta>0)))); dodge.update(STEP); each(t);
  }
}
const felt=({ uDodge, uDodgeN })=>uDodge.value.slice(0,uDodgeN.value).map(v=>v.toArray()).sort((a,b)=>a[0]-b[0]);
const FALLS=[{ x:3, z:-40, eta:2.4, radius:.6 },{ x:9, z:-44, eta:1.9, radius:.2 },{ x:3.9, z:-43, eta:2.2, radius:.4 }];

test('growth leans away from a landing, never jumps and comes to rest', ()=>{
  const u=surroundings(), last=new Map(), most=new Map();
  storm(createDodge(u),FALLS,6,{ each(t) {
    if (t<.5) assert.equal(u.uDodgeN.value,0,'nothing is near enough yet');
    const now=new Map(felt(u).map(([x,,aside])=>[x,aside]));
    for (const { x } of FALLS) {
      const aside=now.get(x) ?? 0; assert.ok(abs(aside-(last.get(x) ?? 0))<.1,`a jump at ${t.toFixed(2)} s`);
      last.set(x,aside); most.set(x,max(aside,most.get(x) ?? 0));
    }
  } });
  for (const { x } of FALLS) assert.ok(most.get(x)>.85 && most.get(x)<1.4,`${most.get(x)}`);
  assert.equal(u.uDodgeN.value,0);
});

test('the order of the predictions does not matter', ()=>{
  const u=surroundings(), v=surroundings(); let turn=0;
  storm(createDodge(u),FALLS,1.7); storm(createDodge(v),FALLS,1.7,{ order:l=>(turn^=1) ? l.reverse() : l });
  assert.equal(felt(u).length,3); assert.deepEqual(felt(v),felt(u));
});

test('silence, nonsense and a crowd do no harm', ()=>{
  const u=surroundings(), dodge=createDodge(u);
  dodge.predict([null,{ x:NaN, z:0, eta:1, radius:1 },{ x:1, z:1 }]); dodge.predict(undefined); dodge.predict([]); dodge.update(STEP);
  assert.equal(u.uDodgeN.value,0);
  dodge.predict([{ x:0, z:0, eta:.6, radius:NaN }]); // and never a word again
  let peak=0; const shoot={ p:{ x:1, z:0 }, x:0, z:0, vx:0, vz:0, len:1 };
  for (let t=0; t<7; t+=STEP) { dodge.update(STEP); if (t<.6) dodge.shove([shoot],STEP); peak=max(peak,felt(u)[0]?.[2] ?? 0); }
  assert.ok(peak>.6); assert.ok(shoot.vx>.5 && shoot.vz===0,'a hanging shoot swings away'); assert.equal(u.uDodgeN.value,0);
  dodge.predict(Array.from({ length:30 },(_,i)=>({ x:i*3, z:0, eta:.1, radius:.5 }))); for (let i=0; i<24; i++) dodge.update(STEP);
  assert.equal(u.uDodgeN.value,SLOTS);
  for (const [,,aside,reach] of felt(u)) assert.ok(Number.isFinite(aside) && reach>=1.5 && reach<=2.6);
});

// ---- shade and distance ----
test('the shadow map stays ahead of the walk, rests with it and is seldom drawn', t=>{
  const sun=new THREE.DirectionalLight(); sun.shadow.mapSize.set(2048,2048); fitSun(sun);
  const renderer={ shadowMap:{ needsUpdate:false } }, u=surroundings(), travel=shadowTravel(sun,renderer,u), eye=new THREE.Vector3(0,1.6,15.6);
  let drawn=0, metres=0;
  const look=()=>{ travel.update(eye,STEP); if (renderer.shadowMap.needsUpdate) { renderer.shadowMap.needsUpdate=false; drawn++; } };
  const covered=()=>[u.uShadeU.value,u.uShadeV.value].forEach((v,i)=>{
    const r=1/hypot(v.x,v.y,v.z); assert.ok(abs(-v.w*r-travel.map.at[i])+r<=travel.map.half[i]+.05,`the rim of the map shows at ${eye.x.toFixed(1)}, ${eye.z.toFixed(1)}`);
  });
  const walk=(x,z)=>{
    const d=hypot(x-eye.x,z-eye.z), n=Math.ceil(d/(3.2*STEP)), dx=(x-eye.x)/n, dz=(z-eye.z)/n; metres+=d;
    for (let i=0; i<n; i++) { eye.x+=dx; eye.z+=dz; look(); if (eye.z<-3) covered(); }
  };
  look(); const opening=[...travel.map.at];
  walk(0,5); assert.deepEqual(travel.map.at,opening); assert.equal(u.uShadeK.value.y,0,'the opening keeps its light');
  for (const [x,z] of [[3,-30],[-9,-68],[-20,-215],[40,-330],[-20,-215],[-9,-68],[3,-30],[0,12]]) walk(x,z);
  assert.deepEqual(travel.map.at,opening,'the way back ends under the first map');
  t.diagnostic(`${drawn} maps in ${metres.toFixed(0)} m`); assert.ok(drawn<metres/7,`${drawn} maps in ${metres.toFixed(0)} m`);
  for (const [x,y,z] of [[432,30,-1040],[-20,5,-215]]) { eye.set(x,y,z); look(); covered(); }
  const before=drawn; for (let i=0; i<300; i++) look(); assert.equal(drawn,before,'nothing moves, nothing is drawn');
});

test('ferns and shrubs stay whole while their models change over', ()=>{
  const source=new THREE.Group(), root=new THREE.Group();
  for (const name of ['stone','fern-close','fern','fern-far','shrub-close','shrub']) { const m=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshLambertMaterial(),1); m.name=name; source.add(m); }
  const Q={ name:'low', fadeMoss:[6,10,3], fadeGrass:[11,18,5], fadeSmall:[8,14,4] }, stock=nursery({ root, terrain:{}, flex:{}, seed:1, Q },source);
  stock.put('ferns',place(0,0,0,0,1)); stock.put('shrubs',place(0,0,0,0,1)); stock.finish();
  const parts=root.children.map(mesh=>{ const s={ uniforms:{} }; mesh.material.onBeforeCompile(s); return { mesh, fade:s.uniforms.uFade.value, near:s.uniforms.uNear?.value ?? new THREE.Vector2(-2,-1) }; });
  assert.equal(parts.length,5);
  const cull=prune(root.children,Q), eye=new THREE.Vector3(), rise=THREE.MathUtils.smoothstep;
  for (const back of [false,true]) for (let k=0; k<=450; k++) {
    eye.x=(back ? 450-k : k)*.1; cull(eye);
    for (const kind of ['ferns','shrubs']) for (const own of [0,.5,1]) { // the same sum as in leaf.js
      let whole=0;
      for (const { mesh, fade, near } of parts) if (mesh.name.startsWith(kind)) {
        const d=eye.x+own*fade.z, stays=(1-rise(d,fade.x,fade.y))*rise(d,near.x,near.y), drawn=mesh.visible && mesh.count>0;
        assert.ok(drawn || stays<.02,`${mesh.name} is put away in plain view at ${eye.x.toFixed(1)} m`);
        if (drawn) whole=max(whole,stays);
      }
      if (eye.x<24) assert.ok(whole>.9999,`${kind} are thin at ${eye.x.toFixed(1)} m`);
    }
  }
});

// ---- trees ----
test('every painted species has buried roots and a supported crown at each detail setting', ()=>{
  for (const name of ['phone','low','high']) {
    const options={Q:{name},tex:sheets,seed:17653,painted:true};
    const kinds=[...timber(options).kinds,...districtTrees(options)];
    const ids=name==='phone' ? [0,2,4,5,6,7] : [0,1,2,3,4,5,6,7];
    assert.equal(kinds.length,ids.length);
    kinds.forEach(({wood,leaves,shade},k)=>{
      const id=ids[k], note=name+' tree '+id;
      for (const g of [wood,leaves,shade]) if (g) {
        for (const {array} of Object.values(g.attributes)) assert.ok(array.every(Number.isFinite),note);
      }
      const p=wood.attributes.position;
      let out=0,top=0;
      for (let i=0;i<p.count;i++) {
        top=max(top,p.getY(i));
        if (p.getY(i)<-.15 && hypot(p.getX(i),p.getZ(i))>GIRTH[id]+.5) out++;
      }
      assert.ok(out>5,note+' ends at the stem');
      if (id===4) return assert.equal(leaves,null);
      leaves.computeBoundingBox();
      assert.ok(abs(leaves.boundingBox.max.y-top)<3,note+' has an exposed stem or a floating crown');
    });
  }
});

test('firs taper in layers of small sprays', ()=>{
  for (const [name,detail] of Object.entries(FIR_DETAIL)) {
    const H=15, { wood, leaves, shade }=fir(Rand(5),H,{ tiers:15, arms:5.2, seg:6, detail }), p=leaves.attributes.position, I=leaves.index.array, wide=[0,0,0], a=new THREE.Vector3(), b=new THREE.Vector3();
    let top=0, low=1, longest=0;
    for (const g of [wood,leaves,shade]) for (const { array } of Object.values(g.attributes)) assert.ok(array.every(Number.isFinite),name);
    assert.ok(leaves.attributes.aFx.array.every(v=>v>=0 && v<=1.001),name);
    for (let i=0; i<p.count; i++) {
      const y=p.getY(i)/H, band=y<.15 ? -1 : y<.45 ? 0 : y<.75 ? 1 : 2; top=max(top,y); low=min(low,y);
      if (band>=0) wide[band]=max(wide[band],hypot(p.getX(i),p.getZ(i)));
    }
    for (let k=0; k<I.length; k+=3) for (const [i,j] of [[0,1],[1,2],[2,0]]) longest=max(longest,a.fromBufferAttribute(p,I[k+i]).distanceTo(b.fromBufferAttribute(p,I[k+j])));
    assert.ok(top>.96 && top<1.1 && low>-.1,`${name}: from ${low.toFixed(2)} to ${top.toFixed(2)}`);
    assert.ok(wide[0]>wide[1] && wide[1]>wide[2] && wide[0]<H*.36,`${name}: ${wide.map(v=>v.toFixed(1))}`);
    assert.ok(longest<2.8,`${name}: a piece of ${longest.toFixed(1)} m`); // the bare foot of a limb is the longest
  }
});

test('leaves keep their share of a sheet in every smaller copy', ()=>{
  const R=Rand(9), n=128, data=new Uint8Array(n*n*4); let want=-1;
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) data[(y*n+x)*4+3]=x>=n/2 ? 255 : R()**3*255; // thin on the left, solid on the right
  for (const { data:d, width, height } of solidMips(data,n,n,[[0,0,.5,1],[.5,0,.5,1]],102)) {
    if (width<16) break;
    let leaf=0; const half=width/2;
    for (let y=0; y<height; y++) for (let x=0; x<width; x++) { const v=d[(y*width+x)*4+3]; if (x<half) leaf+=v>=102; else assert.equal(v,255,'what is solid stays solid'); }
    const share=leaf/(half*height); if (want<0) want=share;
    assert.ok(want>.2 && abs(share-want)<.08,`${share.toFixed(2)} instead of ${want.toFixed(2)} at ${width} px`);
  }
});

test('a portrait shows a tree the right way round from every side', ()=>{
  const g=new Geo(), board=(n,...corners)=>{ const i=g.count; for (const p of corners) g.v(...p,...n,0,0); g.tri(i,i+1,i+2); g.tri(i,i+2,i+3); };
  board([0,0,1],[-.2,0,0],[.2,0,0],[.2,4,0],[-.2,4,0]); board([1,0,0],[0,0,-.2],[0,0,.2],[0,4,.2],[0,4,-.2]); // a stem
  board([0,0,1],[.2,.8,0],[1.8,.8,0],[1.8,1.2,0],[.2,1.2,0]); board([1,0,0],[0,2.8,-1.8],[0,2.8,-.2],[0,3.2,-.2],[0,3.2,-1.8]); // a low limb to +x, a high one to -z
  const map=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1), { frames:[{ half, low, high }], colour }=finish(portraits([{ wood:g.build(), leaves:null, map }],[64,96])), { data, width, height }=colour.mipmaps[0];
  assert.deepEqual([width,height],[64,384]);
  const there=(view,x,y)=>data[((view*96+Math.floor((y-low)/(high-low)*96))*width+Math.floor((x+half)/(2*half)*64))*4+3]>0;
  assert.deepEqual([there(0,0,2),there(0,1,1),there(0,-1,1),there(0,1,3),there(0,-1,3)],[true,true,false,false,false]); // from +z
  assert.deepEqual([there(2,0,2),there(2,1,3),there(2,-1,3),there(2,1,1),there(2,-1,1)],[true,true,false,false,false]); // from +x
  assert.deepEqual([there(1,0,2),there(1,.7,1),there(1,-.7,1),there(1,.7,3),there(1,-.7,3)],[true,true,false,true,false]); // from between the two both limbs point right
  assert.deepEqual([there(3,0,2),there(3,.7,1),there(3,-.7,1),there(3,.7,3),there(3,-.7,3)],[true,false,true,true,false]); // an eighth of a turn past +x the low one points left
});
