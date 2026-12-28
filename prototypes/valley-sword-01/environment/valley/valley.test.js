import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Noise } from '../../../valley-01/util.js';
import { makeTerrain } from '../../../valley-01/terrain.js';
import { SPAWN } from '../../../valley-01/layout.js';
import { habitats, lowerTerrain } from '../terrain.js';
import { LAKE, PLACES, VIEWS } from './geography.js';
import { finish, GRADE, INNER } from './land.js';
import { circles, openValley } from './roam.js';
import { steepest } from './paths.js';
import { homePatch, MELT, meltCourse } from './relief.js';
import { footing } from './scree.js';
import { createWoodland } from './habitat.js';
import { createLandmarks } from './landmarks.js';
import { plantForest } from './forest.js';
import { createValley, reserveClearings } from './index.js';
import { paintDistricts, STROKES } from './brushes.js';
import { BRIDGE, CAVE, HOLLOW, caveShelter } from './gorge.js';
import { clearings, trailStart, worldSites } from '../../routes.js';
import { clearPath } from '../../trail.js';

const SEED=17653; // the one the game opens with
const build=(seed=SEED)=>{
  const noise=Noise(seed), old=lowerTerrain(makeTerrain(noise));
  return { old, ...finish(openValley(noise,old,{beds:{clearings},breaker:true})) };
};
const world=build(), { old, land, terrain, solids }=world, { hypot, abs, max }=Math;

// ---- stand-ins for what the first walk hands over: one tiny model of each kind, textures without pixels ----
const plain=()=>new THREE.MeshLambertMaterial(), materials=()=>({ bark:plain(), rock:plain(), canopy:plain(), solid:plain() });
function firstWalk() {
  const root=new THREE.Group();
  for (const name of ['canopy','forest-trunks','stone','hanging','fungus','moonbell','limb-ferns','grass','sorrel','fern','fern-far','shrub','silverwort','mushrooms','fallen-leaves']) {
    const g=new THREE.PlaneGeometry(1,1); g.setAttribute('aFx',new THREE.Float32BufferAttribute(new Float32Array(16),4));
    const m=new THREE.InstancedMesh(g,plain(),1); m.name=name; root.add(m);
  }
  return root;
}
function record(circles) { const laid=[], add=circles.add; circles.add=(x,z,r,tree)=>{ laid.push([x,z,r]); return add(x,z,r,tree); }; return laid; }
function furnish(name) {
  const value=v=>({ value:v }), tex={}, laid=record(solids);
  for (const k of ['wild','far','plants','water','rock']) tex[k]=new THREE.Texture({ width:8, height:8 });
  const shared={ uTime:value(0), uSunDir:value(new THREE.Vector3(-.51,.64,-.57)), uNoise:value(null),
    uFogCool:value(new THREE.Color()), uFogWarm:value(new THREE.Color()), uFogP:value(new THREE.Vector4(.0115,.02,0,.4)) };
  const valley=finish(createValley({ ways:world, clearings, dense:true, Q:{ name, fadeGrass:[11,18,5], fadeSmall:[8,14,4] }, seed:SEED, root:firstWalk(), tex, mats:materials(), shared, flora:{}, px:value(300) }));
  valley.group.visible=true;
  return { valley, laid, shared, tex };
}
let full; // the finished valley, built by the test that checks it can be

// Walk toward each point in turn with short steps, as the game does.
function walk(points, { step=.25, reach=.9 }={}) {
  let { x, z }=terrain.constrain(points[0].x,points[0].z), stuck=0;
  for (const goal of points.slice(1)) {
    for (let n=0; hypot(goal.x-x,goal.z-z)>reach; n++) {
      const d=hypot(goal.x-x,goal.z-z), p=terrain.constrain(x+(goal.x-x)/d*step,z+(goal.z-z)/d*step,x,z);
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z));
      stuck=hypot(p.x-x,p.z-z)<.02 ? stuck+1 : 0;
      if (stuck>12 || n>1200) return { x, z, goal, stuck:true };
      x=p.x; z=p.z;
    }
  }
  return { x, z, stuck:false };
}
function walkAll() {
  for (const line of land.trails) for (const pts of [line.pts,line.pts.slice().reverse()]) {
    const end=walk(pts);
    assert.ok(!end.stuck,`${line.id} stops at ${end.x.toFixed(1)}, ${end.z.toFixed(1)} on the way to ${end.goal?.x.toFixed(1)}, ${end.goal?.z.toFixed(1)}`);
  }
}
function viewsOpen() {
  for (const v of VIEWS) {
    const p=terrain.constrain(v.x,v.z), q=terrain.constrain(p.x,p.z);
    assert.ok(hypot(p.x-v.x,p.z-v.z)<.9,`${v.id} is moved by ${hypot(p.x-v.x,p.z-v.z).toFixed(2)} m`);
    assert.ok(hypot(q.x-p.x,q.z-p.z)<.035,v.id);
  }
}

test('the old walk keeps its exact ground and collision', ()=>{
  for (let i=0; i<4000; i++) {
    const x=-22+44*((i*.61803)%1), z=-62.5+80*((i*.41421)%1);
    assert.equal(terrain.height(x,z),old.height(x,z));
    assert.deepEqual(terrain.constrain(x,z),old.constrain(x,z));
  }
  for (const h of Object.values(habitats)) assert.equal(terrain.height(h.x,h.z),old.height(h.x,h.z));
});

test('one dab and a folded stroke paint the same centre without double counting a cut',()=>{
  const noise=Noise(SEED), dab={brush:'ravine',radius:36,points:[[-48,-420]]};
  const once=paintDistricts(noise,INNER,[dab]), folded=paintDistricts(noise,INNER,[{...dab,points:[[-48,-420],[0,-420],[-48,-420]]}]);
  assert.ok(once(-48,-420).lift<-20);
  assert.equal(once(-48,-420).lift,folded(-48,-420).lift);
  const frost=paintDistricts(noise,INNER,[...STROKES,{brush:'snow',radius:54,points:[[-48,-420],[0,-405]]}]);
  assert.equal(frost(-24,-412).snow,1);
  assert.equal(frost(-24,-412).brush,'snow');
  assert.equal(land.paint(-24,-412).snow,0);
  assert.deepEqual(frost(-390,-512),land.paint(-390,-512));
});

test('the soil under the rock shelves is continuous across every tile seam', ()=>{
  const lines=[[-8,-60,-9,-110],[-90,-40,90,-40],[-90,-84,90,-84],[-700,-600,700,-600],[0,-100,0,-1600],[-446,-828,-54,-1296],[300,-640,440,-668],[218,-1300,218,-1420]];
  for (const [ax,az,bx,bz] of lines) {
    const n=Math.ceil(hypot(bx-ax,bz-az)/.02); let last;
    for (let i=0; i<=n; i++) {
      const y=land.height(ax+(bx-ax)*i/n,az+(bz-az)*i/n);
      assert.ok(Number.isFinite(y));
      // The steepest thing on these lines is the cliff of the far fall, at about nine in one.
      if (i) assert.ok(abs(y-last)<.28,`step of ${(y-last).toFixed(2)} m near ${(ax+(bx-ax)*i/n).toFixed(1)}, ${(az+(bz-az)*i/n).toFixed(1)}`);
      last=y;
    }
  }
});

test('trails hold a walkable grade above the lake and connect', ()=>{
  let total=0;
  for (const line of land.trails) {
    total+=line.length;
    assert.ok(steepest(line)<GRADE+.16,`${line.id} climbs at ${steepest(line).toFixed(2)}`);
    for (const p of line.pts) assert.ok(p.y>LAKE+.2,line.id);
  }
  assert.ok(total>4500,`only ${total.toFixed(0)} m of trail`);
});

test('every trail can be walked from end to end and back on bare ground', walkAll);

test('the bypass passes the ledge at a distance and the way back works', ()=>{
  const side=land.trails.find(l=>l.id==='quiet-side'), g=habitats.ventback;
  for (const p of side.pts) assert.ok(hypot(p.x-g.x,p.z-g.z)>g.r+6);
  for (const line of land.trails) for (const p of line.pts) assert.ok(hypot(p.x-7.1,p.z+31.85)>3.8);
  assert.ok(!walk(side.pts).stuck);
});

test('viewpoints are open, distant resumes hold still and wild positions come back', ()=>{
  viewsOpen();
  for (let i=0; i<300; i++) {
    const x=-900+1800*((i*.7548)%1), z=-1700+1650*((i*.5698)%1);
    let p={ x, z };
    for (let k=0; k<60; k++) p=terrain.constrain(p.x,p.z);
    const q=terrain.constrain(p.x,p.z);
    assert.ok(hypot(p.x-q.x,p.z-q.z)<.05,`never settles from ${x.toFixed(0)}, ${z.toFixed(0)}`);
  }
  const s=terrain.constrain(SPAWN.x,SPAWN.z);
  assert.ok(hypot(s.x-SPAWN.x,s.z-SPAWN.z)<.01);
});

test('trails leave dry, level ground for things that land', ()=>{
  let dry=0, all=0;
  for (const line of land.trails) for (const p of line.pts) if (p.z<-90) { all++; if (terrain.pond(p.x,p.z)>1.12 && terrain.pathDist(p.x,p.z)<.7) dry++; }
  assert.ok(dry/all>.93,`${(100*dry/all).toFixed(1)}% dry`);
});

test('places stand where the map puts them', ()=>{
  assert.ok(abs(terrain.height(PLACES.nest.x,PLACES.nest.z)-PLACES.nest.y)<2);
  assert.ok(abs(terrain.height(PLACES.elder.x,PLACES.elder.z)-PLACES.elder.y)<1.5);
  assert.ok(terrain.height(64,-560)<LAKE-4 && terrain.pond(64,-560)<1);
  assert.ok(land.probe(PLACES.hollow.x,PLACES.hollow.z).snow>.9);
  assert.ok(land.probe(96,-1112).snow<.1 && land.probe(60,-412).snow===0);
  assert.ok(land.season(PLACES.amber.x,PLACES.amber.z,0).autumn>.9);
  assert.equal(land.season(100,-600,0).autumn,0);
});

test('the whole valley builds, and every trail and view stays open among its trees and landmarks', ()=>{
  full=furnish('low');
  assert.ok(full.laid.length>2000,`${full.laid.length} solids`);
  for (const [x,z,r] of full.laid) {
    assert.ok(Number.isFinite(x+z+r));
    // The old walk ends at z=19 behind the spawn. The far hillside beyond it has trees of its own.
    assert.ok(z<-63 || z>19 || abs(x)>=60,`a new solid stands in the old walk at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert.ok(hypot(x-7.1,z+31.85)>3.8+r);
  }
  walkAll();
  viewsOpen();
  // Into the hollow trunk, off the trail inside it, and out by the other door.
  const e=PLACES.elder;
  assert.ok(!walk([{ x:-17.7, z:-225 },{ x:e.x, z:e.z },{ x:e.x-3.2, z:e.z },{ x:e.x, z:e.z },{ x:-16.2, z:-244 }]).stuck);
});

test('the headwater stays in its surveyed channel and reaches the plunge pool',()=>{
  const {source,impact,pool}=MELT, {n2}=land.noise;
  for (let z=source+8; z<impact-5; z+=.71) {
    const {x}=meltCourse(z,n2), {y,level,wet,snow}=land.probe(x,z);
    assert.ok(wet<0 && level>y && snow===0,'water channel at '+z);
  }
  const {position,uv}=full.valley.group.getObjectByName('far-fall').geometry.attributes;
  let high=-Infinity, low=Infinity, wet=0, contacts=0;
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
    const gap=y-land.height(x,z);
    assert.ok(Number.isFinite(gap) && gap>-.01,'water below the bed at '+[x,z]);
    if (uv.getY(i)>0) { wet++; if (gap<1) contacts++; }
    high=max(high,y); low=Math.min(low,y);
  }
  assert.ok(high-low>65 && low<pool+.4);
  assert.ok(contacts>.36*wet,'the falling sheets have lost contact with the shelves');
});

test('mineral rims, eroded banks and basalt have complete, finite geometry',()=>{
  const {group}=full.valley;
  for (const name of ['rimstone','plunge-bank','ice-bank','sun-blades','basalt-columns']) {
    const mesh=group.getObjectByName(name), {attributes,index}=mesh.geometry;
    for (const [k,v] of Object.entries(attributes)) {
      assert.equal(v.count,attributes.position.count,name+' '+k);
      assert.ok(v.array.every(Number.isFinite),name+' '+k);
    }
    assert.ok(index.array.every(i=>i<attributes.position.count),name);
  }
});

test('a trunk carries the player above the water and its sides keep both feet on the wood',()=>{
  const {x,z,half,y,width}=BRIDGE;
  assert.ok(land.probe(x,z).y<y-18);
  const mesh=full.valley.group.getObjectByName('fallen-giant');
  mesh.updateWorldMatrix(true,true);
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  for (let dz=-half;dz<=half;dz+=.5) {
    ray.ray.origin.set(x,y+1,z+dz);
    const surface=ray.intersectObject(mesh)[0];
    assert.ok(surface && abs(surface.point.y-terrain.height(x,z+dz))<.1,'deck at '+dz);
    if (abs(dz)>10) continue;
    for (const sign of [-1,1]) {
      let p={x,z:z+dz};
      for (let k=0;k<12;k++) p=terrain.constrain(p.x+sign*.16,p.z,p.x,p.z);
      assert.ok(abs(p.x-x)<width && terrain.height(p.x,p.z)===y);
    }
  }
});

test('one buried shelf mesh supplies accurate foot heights in every climate',()=>{
  const {beds}=land, {group}=full.valley;
  const batch=group.getObjectByName('bedded-rock-near');
  const sunny=[], frozen=[], coast=[];
  let exposed=0, supported=0;
  beds.each(b=>{
    const soil=land.height(b.x,b.z);
    if (b.y-1.13*b.ry<soil) supported++;
    const top=beds.height(b.x,b.z);
    if (soil>=top) return;
    exposed++;
    (b.wet>.7 ? coast : b.snow>.8 ? frozen : sunny).push(b);
  });
  assert.equal(supported,beds.count,'no freestanding copy');
  assert.ok(exposed>300 && [sunny,frozen,coast].every(group=>group.length>10));
  const mesh=new THREE.Mesh(batch.geometry,batch.material);
  mesh.matrixAutoUpdate=false;
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  for (const climate of [sunny,frozen,coast]) for (let i=0;i<11;i++) {
    const b=climate[Math.floor((i+.5)*climate.length/11)];
    const x=b.x+.21*b.rx*Math.sin(i), z=b.z+.22*b.rz*Math.cos(i);
    ray.ray.origin.set(x,500,z);
    let high=land.height(x,z);
    beds.each(p=>{
      if (abs(x-p.x)>p.r || abs(z-p.z)>p.r) return;
      mesh.matrixWorld.copy(p.matrix);
      const hit=ray.intersectObject(mesh)[0];
      if (hit) high=max(high,hit.point.y);
    });
    assert.ok(abs(terrain.height(x,z)-high)<.002,'foot height at '+[x,z]);
  }
});

test('shelves leave the approach to every encounter open',()=>{
  for (const {id,x,z,start} of worldSites)
    assert.ok(clearPath(terrain,start.x,start.z,x,z),id);
  for (const line of land.trails) for (const {x,z} of line.pts) {
    assert.ok(land.beds.height(x,z)<=land.height(x,z),line.id);
  }
});

test('a walker can climb the river shelf from the trail and walk back down',()=>{
  const start=trailStart('shelves'), {x,z,yaw}=start;
  const target={x:x-19*Math.sin(yaw),z:z-19*Math.cos(yaw)};
  const top=walk([start,target],{step:.13,reach:.14});
  assert.ok(!top.stuck && terrain.height(top.x,top.z)>land.height(top.x,top.z)+.4);
  assert.ok(!walk([top,start],{step:.13,reach:.14}).stuck);
});

test('a steep shelf blocks a stride and an attack through its face',()=>{
  const {x,z,yaw}=trailStart('rime-shelves');
  const toward=d=>({x:x-d*Math.sin(yaw),z:z-d*Math.cos(yaw)});
  const from=toward(5), top=toward(9);
  assert.ok(terrain.height(top.x,top.z)-terrain.height(from.x,from.z)>2);
  const foot=terrain.constrain(top.x,top.z,from.x,from.z);
  assert.ok(hypot(foot.x-top.x,foot.z-top.z)>1);
  assert.ok(!clearPath(terrain,from.x,from.z,top.x,top.z));
});

test('both stump openings and the cave entrance can be walked, while walls hold',()=>{
  const {x,z}=CAVE;
  assert.equal(caveShelter(x,z+9),false);
  assert.equal(caveShelter(x,z),true);
  assert.ok(!walk([{x,z:z+12},{x,z:z-3},{x,z:z+12}]).stuck);
  assert.ok(walk([{x,z},{x:x+7,z}]).stuck);
  assert.ok(walk([{x,z},{x,z:z-8}]).stuck);
  assert.ok(!walk([{x:HOLLOW.x+8,z:HOLLOW.z},{x:HOLLOW.x-8,z:HOLLOW.z}]).stuck);
  assert.ok(walk([HOLLOW,{x:HOLLOW.x,z:HOLLOW.z+6}]).stuck);
});

test('a 22 metre snowfield surrounds each hunt, with room for an 18 metre pursuit',()=>{
  const beds=worldSites.filter(site=>site.kind==='snowkeel');
  assert.ok(beds.length>=3);
  for (const {x,z,id} of beds) for(let k=0;k<64;k++) for(let r=1;r<=22;r++) {
    const u=x+r*Math.cos(k*2.4),v=z+r*Math.sin(k*2.4),p=land.probe(u,v);
    assert.ok(p.snow>.7 && p.y>LAKE,id+' snow at '+[u,v]);
    if (r<=18) {
      const step=terrain.constrain(u,v);
      assert.ok(hypot(step.x-u,step.z-v)<.04,id+' blocked at '+[u,v]);
    }
  }
});

test('every level of detail stops a walker in the same places', ()=>{
  assert.ok(full,'needs the finished valley');
  for (const name of ['high','phone']) {
    const own=circles(); for (const { x,z,r } of land.breaker.closed()) own.add(x,z,r);
    const laid=record(own);
    const env={ parent:new THREE.Group(), land, solids:own, shared:full.shared, tex:full.tex, reserved:reserveClearings(clearings.concat(land.breaker.view)), woodland:createWoodland(land,true), dense:true, patch:homePatch(land.noise), noise:land.noise, Q:{ name }, seed:SEED, root:firstWalk(), mats:materials(), seasons:{}, bare:[] };
    finish(createLandmarks(env)); finish(plantForest(env));
    assert.equal(laid.length,full.laid.length,name);
    laid.forEach((c,i)=>assert.deepEqual(c,full.laid[i],name));
  }
});

test('the drawn ground carries the walker and leaves no hole to the horizon', t=>{
  assert.ok(full,'needs the finished valley');
  const { tiles, group }=full.valley, ray=new THREE.Raycaster(), from=new THREE.Vector3(), down=new THREE.Vector3(0,-1,0);
  for (const [x,z] of [[-19,-206],[96,-1096],[352,-634]]) {
    finish(tiles.prepare(x,z)); group.updateMatrixWorld(true);
    const shown=tiles.group.children.filter(m=>m.visible); let worst=0;
    const drawn=(X,Z)=>{ ray.set(from.set(X,900,Z),down); return ray.intersectObjects(shown,false)[0]?.point.y; };
    for (let i=0; i<50; i++) {
      const a=i*2.4, r=22*Math.sqrt((i+.5)/50), X=x+Math.cos(a)*r, Z=z+Math.sin(a)*r;
      const top=drawn(X,Z);
      const rock=land.beds.height(X,Z);
      worst=max(worst,abs(max(top,rock)-terrain.height(X,Z)));
      if (world.room(X,Z)>1) {
        const n=new THREE.Vector3(), bed=footing(land,X,Z,tiles.spacing,n);
        assert.ok(abs(top-bed)<.0001 && abs(n.length()-1)<1e-6,'scree bed at '+[X,Z]);
      }
    }
    assert.ok(worst<.25,`ground is off by ${worst.toFixed(2)} m near ${x}, ${z}`);
    for (let i=0; i<60; i++) {
      const a=i*2.4, r=60+1300*(i/60), X=x+Math.cos(a)*r, Z=z+Math.sin(a)*r;
      if (abs(X)<48 && Z>-80 && Z<46) continue; // the old grove brings its own
      assert.ok(Number.isFinite(drawn(X,Z)),`hole at ${X.toFixed(0)}, ${Z.toFixed(0)}`);
    }
    t.diagnostic(`${x}, ${z}: ${shown.length} tiles, off by at most ${(worst*100).toFixed(1)} cm nearby`);
  }
});

test('a tour of the views updates everything within its budget', t=>{
  assert.ok(full,'needs the finished valley');
  const { valley }=full, camera=new THREE.PerspectiveCamera(68,16/9,.06,4200), eye=new THREE.Vector3(), clip=new THREE.Matrix4(), frustum=new THREE.Frustum();
  let time=0;
  for (const v of [...VIEWS,VIEWS[0]]) {
    camera.position.set(v.x,terrain.height(v.x,v.z)+1.66,v.z); camera.rotation.set(0,v.yaw,0,'YXZ'); camera.updateMatrixWorld(); camera.getWorldPosition(eye);
    for (let k=0; k<3; k++) { time+=.016; valley.cover.tread(.016,eye); valley.update(time,.016,camera,eye); }
    valley.group.updateMatrixWorld(true);
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    let draws=0, triangles=0;
    valley.group.traverseVisible(o=>{
      if (!o.isMesh && !o.isPoints || o.count===0 || o.frustumCulled && !frustum.intersectsObject(o)) return;
      draws++; if (o.isMesh) triangles+=(o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count)/3*(o.isInstancedMesh ? o.count : 1);
    });
    // Plants are stand-ins here, so only ground, landmarks and water count in full.
    t.diagnostic(`${v.id}: ${draws} draws, ${(triangles/1000).toFixed(0)}k triangles before plants`);
    assert.ok(draws<260,`${v.id} takes ${draws} draws`);
  }
  valley.overcast(.6);
  valley.dispose();
});

test('the same seed makes the same valley and another seed still opens', ()=>{
  const again=build(), other=build(7);
  for (let i=0; i<400; i++) { const x=-600+3*i, z=-100-3.2*i; assert.equal(again.terrain.height(x,z),terrain.height(x,z)); assert.ok(Number.isFinite(other.terrain.height(x,z))); }
  for (const line of other.land.trails) assert.ok(steepest(line)<GRADE+.16,line.id);
});
