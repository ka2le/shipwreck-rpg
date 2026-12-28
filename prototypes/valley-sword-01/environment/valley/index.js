// The valley beyond the overlook. Everything here stays out of the opening view. It appears with the lower
// wood, streams around the walker, and hands the shared air and light over on the way down.
import * as THREE from 'three';
import { lerp, smooth } from '../../../valley-01/util.js';
import { SPAWN } from '../../../valley-01/layout.js';
import { createTiles } from './tiles.js';
import { createScree } from './scree.js';
import { drawBeds } from './beds.js';
import { createWoodland, paintLand } from './habitat.js';
import { plantForest, createForest } from './forest.js';
import { createCover } from './cover.js';
import { createWaters } from './waters.js';
import { createLandmarks } from './landmarks.js';
import { createAir } from './air.js';
import { KEEPS, LAWNS } from './keeps.js';

// Moist grove air inside, clear mountain air outside: density, falloff with height, base, near dimming.
const CLEAR=[.0011,.0075,-70,.4], COOL=[.47,.58,.66];
// Air for the world on foot, whose far woods and slopes are worth seeing.
const CLEARER=.00066;

// Keep the encounter, its entrance and the line between them free of new trunks,
// tall ice and boulders. Smaller plants can still grow around the entrance.
export function reserveClearings(clearings) {
  const places=[];
  for (const {x,z,r,start,kind} of clearings) {
    places.push({x,z,r:kind==='snowkeel' ? Math.max(r,19) : r});
    if (!start) continue;
    const n=Math.max(1,Math.ceil(Math.hypot(start.x-x,start.z-z)/2));
    for (let i=1;i<=n;i++) places.push({x:lerp(x,start.x,i/n),z:lerp(z,start.z,i/n),r:1.75});
  }
  // Asked tens of thousands of times, so look only at what is registered nearby.
  const S=32, M=5, cells=new Map(), key=(i,j)=>i*4096+j, { floor }=Math;
  for (const p of places) for (let i=floor((p.x-p.r-M)/S);i<=floor((p.x+p.r+M)/S);i++) for (let j=floor((p.z-p.r-M)/S);j<=floor((p.z+p.r+M)/S);j++) {
    const k=key(i,j); if (cells.has(k)) cells.get(k).push(p); else cells.set(k,[p]);
  }
  return (x,z,r)=>{
    const list=r>M ? places : cells.get(key(floor(x/S),floor(z/S)));
    return !!list && list.some(p=>(x-p.x)**2+(z-p.z)**2<(r+p.r)**2);
  };
}

export function* createValley({ ways, Q, seed, root, tex, mats, shared, flora, px, clearings=[], camps=[], dense=false, flightStart, art, plant=createForest, mountains }) {
  const { land, solids }=ways, group=new THREE.Group(); group.name='wide-valley'; group.visible=false;
  // bare lists circles under a roof of some kind: nothing is sown there and less of the sky gets in.
  // dense closes the woods, lets them climb and plants more beside the trails. Studies in one clearing do without.
  const woodland=createWoodland(land,dense), env={ parent:group, land, solids, woodland, room:ways.room, Q, seed, root, tex, mats, shared, flora, px, noise:land.noise, bare:[], camps, dense, art };
  if (land.paint) env.reserved=reserveClearings(land.breaker ? clearings.concat(land.breaker.view) : clearings);
  env.seasons=yield* paintLand(land,woodland);
  // The same small map tells every leaf and stone how much shade to expect beyond the shadow map.
  if (shared.uWoods) { shared.uWoods.value=env.seasons.uLand.value; shared.uWoodsR.value.copy(env.seasons.uLandR.value); }
  const tiles=createTiles({ ...env, thaws:!!flightStart, mountains }); env.patch=tiles.patch; yield;
  const beds=land.beds && drawBeds(env); yield;
  // Landmarks settle first. Trees and plants then keep clear of them.
  const marks=yield* createLandmarks(env); yield;
  const plan=yield* plantForest(env,mountains), forest=yield* plant({ ...env, plan, clearings }); yield;
  if (land.paint) env.eachTrunk=forest.eachTrunk;
  // Keep the grazing grounds and snow beds clear of knee-high plants.
  env.bare.push(...clearings);
  if (dense) env.bare.push(...KEEPS);
  if (dense) env.grazed=clearings.filter(c=>c.kind).concat(camps.filter(c=>c.big),LAWNS);
  const cover=yield* createCover(env,flightStart), waters=yield* createWaters(env), weather=createAir(env); yield;
  const scree=land.paint && createScree(env,tiles.spacing);
  const start=flightStart || SPAWN;
  yield* tiles.prepare(start.x,start.z);
  forest.update(flightStart?.x ?? 0,flightStart?.z ?? -40);

  const base=shared.uFogP.value.clone(), cool=shared.uFogCool.value.clone();
  const state={ away:false,behind:false }, thin=dense ? CLEARER : CLEAR[0], out=dense ? -67 : -77; // the mist is behind the walker at the first overlook
  // Only selection for the eye changes across a gate. No second simulation or second stream of terrain.
  function focus(time,dt,camera,eye,ahead,through=false) {
    forest.update(eye.x,eye.z,land.paint ? camera : null,ahead?.gate,through);
    if (beds) beds.update(eye,camera);
    if (through) cover.through(camera);
    else {
      if (scree) scree.update(eye.x,eye.z);
      cover.update(eye,camera,ahead,state.behind);
    }
    waters.update(time,dt,eye);
    marks.update(time,dt,eye);
    weather.update(time,dt,eye);
  }
  return {
    group, land, tiles, forest, cover, state,
    get mist() { return base.x; }, set mist(v) { base.x=v; },
    // Rebuilds only what the eye could notice. Returns how loudly plants brush past.
    update(time, dt, camera, eye, ahead) {
      const k=smooth(-40,out,eye.z), P=shared.uFogP.value;
      P.set(k>0 ? lerp(base.x,thin*base.x/.0115,k) : base.x,lerp(base.y,CLEAR[1],k),lerp(base.z,CLEAR[2],k),lerp(base.w,CLEAR[3],k));
      shared.uFogCool.value.setRGB(lerp(cool.r,COOL[0],k),lerp(cool.g,COOL[1],k),lerp(cool.b,COOL[2],k));
      if (!group.visible) {
        if(art)forest.update(eye.x,eye.z,camera); // the opening wood shares the model cache
        tiles.update(eye.x,eye.z,{ hidden:true }); return;
      }
      tiles.update(eye.x,eye.z,{ hidden:state.behind, gate:ahead?.gate });
      if (ahead?.renderGate) {
        focus(time,0,ahead.camera,ahead.camera.position,null,true);
        ahead.renderGate();
      }
      focus(time,dt,camera,eye,ahead);
      // Past 186 m the cards that stand in for the old grove are complete. Its models are put away behind the
      // walker's back if possible, and are back before the first card lets go.
      const d=Math.hypot(eye.x,eye.z+30), e=camera.matrixWorld.elements, facing=(e[8]*eye.x+e[10]*(eye.z+30))/(d||1)>.2;
      state.away=state.away ? d>188 : d>240 || d>191 && !facing;
      forest.standIn(d);
    },
    unsettled:()=>[tiles.stats.waiting,cover.waiting(),forest.report?.().pending],
    settled() { return !tiles.stats.waiting && !cover.waiting() && !forest.report?.().pending; },
    // Around the drawing of the shadow map: what throws a shadow without being seen, and off again.
    stage(map) { if (group.visible || art) forest.stage(map); if (art && group.visible) cover.stage(); },
    strike() { forest.strike(); if (art) cover.strike(); },
    overcast(density) { for (const part of [forest,waters,weather]) part.day(1-.42*density); },
    // Compile and upload during loading, not on the step that brings the valley into view. The drawing goes to
    // a few unseen pixels in one plain material. also lists what else appears on that step.
    warm(renderer, scene, also=[]) {
      const camera=new THREE.PerspectiveCamera(68,1.8,.06,4200), was=[], set=(o,k,v)=>{ if (o[k]!==v) { was.push([o,k,o[k]]); o[k]=v; } };
      const plain=new THREE.MeshBasicMaterial({ colorWrite:false }), target=new THREE.WebGLRenderTarget(4,4), before=renderer.getRenderTarget();
      camera.position.set(0,1.6,6.9); camera.updateMatrixWorld();
      for (const part of [group,...also]) set(part,'visible',true);
      // Every kind of shadow is thrown once as well, wherever its owner stands.
      group.traverse(o=>{ if (o.castShadow) { set(o,'frustumCulled',false); for (let p=o; p!==group; p=p.parent) set(p,'visible',true); } });
      const animals=specks(); scene.add(animals);
      try {
        renderer.compile(group,camera,scene);
        scene.overrideMaterial=plain; renderer.setRenderTarget(target); renderer.render(scene,camera);
      } finally {
        scene.overrideMaterial=null; renderer.setRenderTarget(before);
        for (const [o,k,v] of was.reverse()) o[k]=v;
        target.dispose(); plain.dispose();
        animals.removeFromParent(); animals.children.forEach(o=>{ o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); });
      }
    },
    dispose() {
      tiles.dispose(); forest.dispose(); cover.dispose(); waters.dispose(); marks.dispose(); weather.dispose();
      if (beds) beds.dispose();
      env.seasons.uLand.value.dispose();
    },
  };
}

// The animals come later, but the shadow of the first one would need a new shader. One speck for each kind of
// shadow they throw: cut out by a picture or not, from one side of the skin or both, with bones or without.
// They take turns with their bones, because that is what makes three look for another shader.
function specks() {
  const root=new THREE.Group(), skeleton=new THREE.Skeleton([new THREE.Bone()]);
  for (const cut of [false,true]) for (const side of [THREE.FrontSide,THREE.DoubleSide]) for (const bones of [false,true]) {
    const g=new THREE.BufferGeometry(), m=new THREE.MeshBasicMaterial({ side, map:cut ? new THREE.DataTexture(new Uint8Array(4),1,1) : null });
    for (const [name,n] of [['position',3],['normal',3],['uv',2],['skinIndex',4],['skinWeight',4]]) g.setAttribute(name,new THREE.Float32BufferAttribute(new Float32Array(3*n),n));
    const speck=bones ? new THREE.SkinnedMesh(g,m) : new THREE.Mesh(g,m);
    if (bones) speck.bind(skeleton,new THREE.Matrix4());
    speck.castShadow=true; speck.frustumCulled=false; root.add(speck);
  }
  return root;
}
