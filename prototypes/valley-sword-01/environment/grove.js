// Sword walk. Build the original valley in seed order and share Living Grove's
// collision field and trees. Only the plants, stone and water change here.
import * as THREE from 'three';
import { Noise, clamp, smooth } from '../../valley-01/util.js';
import { SPAWN, SUN, BOUGHS, LOG, PATH_FERNS } from '../../valley-01/layout.js';
import { makeTextures } from '../../valley-01/textures.js';
import { createShared, createMaterials } from '../../valley-01/materials.js';
import { makeTerrain, buildGround } from '../../valley-01/terrain.js';
import { buildTrees } from '../../valley-01/trees.js';
import { buildPlants, buildBoughs } from '../../valley-01/plants.js';
import { FlexField, Boughs } from '../../valley-01/interaction.js';
import { buildTrails } from '../../valley-01/trailing.js';
import { buildDetail } from '../../valley-01/detail.js';
import { buildVista } from '../../valley-01/vista.js';
import { buildAtmosphere } from '../../valley-01/atmosphere.js';
import { habitats, lowerTerrain, extendGround } from './terrain.js';
import { nursery, openWay, prune, visibleShoots } from './growth.js';
import { escarpment } from './spring.js';
import { floorCover, groveFloor } from './understory.js';
import { growFlora } from './flora.js';
import { paintWild, paintNeedles, paintWillow } from './atlas.js';
import { waterTile, fallingWater } from './water.js';
import { SOIL, breeze, kin, surroundings } from './leaf.js';
import { createDodge } from './dodge.js';
import { createContacts } from './contacts.js';
import { buildWood } from '../../living-grove-01/landscape/growth.js';
import { openValley } from './valley/roam.js';
import { createValley } from './valley/index.js';
import { districtFlora } from './valley/thickets.js';
import { stoneShape, mineral } from './valley/mineral.js';

const HIGH = {
  name: 'high', a2c: true, aniso: 8, bark: 512, tile: 512, litter: 1024, plants: 2048, spray: 1024, farCell: 512, shadow: 4096,
  gx: 176, gz: 216, trunkSeg: 118, trunkRings: 70, limbSeg: 12, rootSeg: 10, trailChance: .72, branchLevels: 2, leafKeep: 0.7, leafScale: 1.03, boughCards: 7, boughSub: 2,
  bgTrees: 46, bgSeg: 14, bgLeafKeep: 0.6, rocks: 165, rockRows: 20,
  heroFern: 245, fern: 580, shrubs: 230, grass: 2400, grassBlades: 17, carpet: 1550, wort: 210, fallen: 570, rare: 1, coils: 34,
  beams: 2, mist: 0, motes: 280, mtCols: 320, mtRows: 48, farTrees: 900, fadeSmall: [14, 24, 5], fadeGrass: [18, 30, 5],
  // Close layer. close* give [nearest z, distance from the path] or a count; the rest stays painted.
  close: true, leafTex: 1536, leafGap: .08, leafRows: 3,
  closeShrubs: [-6, 5.4], shrubModel: { stems: 7, nodes: 4, leaves: 4, rows: 2, size: 0.145 },
  closeFerns: 46, closeFernZ: -2, fernModel: { fronds: 13, nodes: 18, rows: 2 },
  sprays: [3, 5, 7], sprayZ: 0.5, sprayModel: { nodes: 7, leaves: 5, rows: 2, size: 0.11 },
  ivy: 4, lichen: 16, epiphytes: 64, mushrooms: 3, sticks: 90,
  crestMoss: 26, perchMoss: 620, rockMoss: 22, mossShoots: 34, mossZ: -4, fadeMoss: [8, 13, 4],
  wild: 2048, ripples: 256, // the lower wood's own leaves and the tile its water moves with
  needles: 768, // height of the fir sprays, which are read at arm's length
};
// Keep the High planting and collision survey. Spend the extra detail on each tuft and surface.
const EXTRA_HIGH = {
  ...HIGH, extraHigh:true, aniso:16, tile:1024, ripples:512, grassBlades:21,
  fadeSmall:[21,34,6], fadeGrass:[27,42,6], fadeMoss:[12,19,4],
};
const LOW = {
  ...HIGH, name: 'low', a2c: false, aniso: 2, bark: 512, tile: 256, litter: 512, plants: 1024, spray: 512, farCell: 256, shadow: 2048,
  gx: 128, gz: 156, trunkSeg: 78, trunkRings: 48, limbSeg: 8, rootSeg: 7, trailChance: .43, branchLevels: 1, leafKeep: 0.83, leafScale: 1.21, boughCards: 5, boughSub: 1,
  bgTrees: 36, bgSeg: 9, bgLeafKeep: 0.42, rocks: 105, rockRows: 13,
  heroFern: 155, fern: 330, shrubs: 135, grass: 1260, grassBlades: 12, carpet: 850, wort: 120, fallen: 320, rare: 0.8, coils: 18,
  beams: 1, mist: 4, motes: 130, mtCols: 200, mtRows: 32, farTrees: 560, fadeSmall: [11, 19, 4], fadeGrass: [14, 23, 4],
  leafTex: 1024, leafGap: .095, leafRows: 2,
  closeShrubs: [1.5, 4.2], shrubModel: { stems: 5, nodes: 3, leaves: 4, rows: 2, size: 0.165 },
  closeFerns: 30, closeFernZ: 4, fernModel: { fronds: 9, nodes: 14, rows: 1 },
  sprays: [5, 7], sprayModel: { nodes: 5, leaves: 4, rows: 2, size: 0.125 },
  ivy: 2, lichen: 9, epiphytes: 34, mushrooms: 2, sticks: 46,
  crestMoss: 10, perchMoss: 220, rockMoss: 9, mossShoots: 18, mossZ: -1, fadeMoss: [6, 10, 3],
  wild: 1024, needles: 512,
};
const PHONE = {
  ...LOW, name: 'phone', aniso: 1, shadow: 1536, gx: 108, gz: 132, trunkSeg: 52, trunkRings: 34, bark: 256, limbSeg: 6, rootSeg: 5, trailChance: .14, rockRows: 10, rocks: 60, bgTrees: 28, bgLeafKeep: 0.36, heroFern: 92, fern: 210, shrubs: 88, grass: 680, carpet: 490, wort: 68, fallen: 180, motes: 80, farTrees: 420, mist: 5,
  close: false, leafTex: 512, leafGap: .17,
  closeShrubs: [8, 2.8], shrubModel: { stems: 4, nodes: 2, leaves: 3, rows: 2, size: 0.21 }, closeFerns: 0,
  sprays: [7], sprayZ: 6, sprayModel: { nodes: 3, leaves: 3, rows: 2, size: 0.17 },
  ivy: 1, lichen: 0, epiphytes: 10, mushrooms: 1, sticks: 14,
  crestMoss: 3, perchMoss: 30, rockMoss: 3, mossShoots: 10, fadeMoss: [4.5, 7, 2],
  wild: 512, ripples: 128, needles: 256,
};
const QUALITY = { high: HIGH, low: LOW, phone: PHONE };

const breathe = () => new Promise((r) => setTimeout(r, 0));
// Let the page draw between steps, but not after every small one.
async function run(gen) {
  let s = gen.next(), last = performance.now();
  while (!s.done) {
    if (performance.now() - last > 20) { await breathe(); last = performance.now(); }
    s = gen.next();
  }
  return s.value;
}

// How high the soil lies under the first two groves, two metres to a texel. Their trees sway by it.
function soilMap(height) {
  const [x0,z0,w,h]=SOIL, W=w/2, H=h/2, data=new Uint16Array(W*H);
  for(let j=0;j<H;j++) for(let i=0;i<W;i++) data[j*W+i]=THREE.DataUtils.toHalfFloat(height(x0+2*i+1,z0+2*j+1));
  const map=new THREE.DataTexture(data,W,H,THREE.RedFormat,THREE.HalfFloatType);
  map.minFilter=map.magFilter=THREE.LinearFilter; map.needsUpdate=true;
  return map;
}

// Fit the one baked shadow map tightly around the walkable grove, seen from the sun.
export function fitSun(light) {
  const S = new THREE.Vector3(SUN.x, SUN.y, SUN.z).normalize(), C = new THREE.Vector3(0, 0, -1);
  light.position.copy(C).addScaledVector(S, 70); light.target.position.copy(C);
  const X = new THREE.Vector3(0, 1, 0).cross(S).normalize(), Y = S.clone().cross(X), p = new THREE.Vector3(), cam = light.shadow.camera;
  let l = 1e9, r = -1e9, b = 1e9, t = -1e9;
  for (const x of [-17, 17]) for (const y of [-1, 9]) for (const z of [-23, 21]) {
    p.set(x, y, z).sub(light.position); const u = p.dot(X), v = p.dot(Y);
    l = Math.min(l, u); r = Math.max(r, u); b = Math.min(b, v); t = Math.max(t, v);
  }
  cam.left = l; cam.right = r; cam.bottom = b; cam.top = t; cam.near = 4; cam.far = 125; cam.updateProjectionMatrix();
}

export async function createGrove({ scene, renderer, quality = 'high', extraHigh = false, seed = 1, populate, clearings, camps, dense = false, fullWorld = false, flightStart, strokes, beds, rising, onForest, trees, mountains }) {
  const Q = { ...(extraHigh ? EXTRA_HIGH : QUALITY[quality] || HIGH), fullWorld };
  seed = (Math.abs(Math.floor(seed)) || 1) % 100000;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // redrawn a little ahead of the walk, see shadowTravel
  scene.background = new THREE.Color().setRGB(0.5, 0.6, 0.62);

  const noise = Noise(seed), root = new THREE.Group();
  root.name = 'awakening-grove';
  const art=await trees?.nursery(Q,renderer), opening=trees?.opening(art);
  if (art) art.send=texture=>renderer.initTexture(texture);
  const tex = await run(makeTextures(Q, seed, noise, renderer.capabilities.getMaxAnisotropy(), {worn: !flightStart, art}));
  tex.wild = paintWild(Q.wild, seed, Math.min(Q.aniso, 4)); await breathe();
  if (!art) tex.needles = await run(paintNeedles(Q.needles, seed, Math.min(Q.aniso, 4), !flightStart));
  if (!flightStart && !art) { tex.willow = paintWillow(Q.needles, seed, Q.aniso); await breathe(); }
  tex.water = waterTile(seed, Q.ripples); await breathe();

  const terrain = makeTerrain(noise), shared = createShared(tex), flex = new FlexField(), boughs = new Boughs(terrain);
  // The valley blends this density into its mountain haze, including the view through a gate.
  if(extraHigh) shared.uFogP.value.x*=.6;
  shared.uSunC = { value:new THREE.Color() }; // sunlight as it is now, for what is drawn outside three's lights
  Object.assign(shared, surroundings(fullWorld));
  const dodge = createDodge(shared);
  const contacts = fullWorld ? createContacts(Q.name==='phone') : null;
  shared.uField.value = flex.texture; shared.uFieldR.value.copy(flex.rect);
  const attrs = renderer.getContext().getContextAttributes();
  const mats = breeze(createMaterials(tex, shared, Q, !!(attrs && attrs.antialias)),fullWorld);

  // Warm low sun through the canopy; cool sky whose axis leans back toward the visitor, so the
  // shaded faces of the great trunks keep their form instead of going flat.
  let clearSun = 7;
  const sun = new THREE.DirectionalLight(new THREE.Color().setRGB(1, 0.85, 0.64), clearSun);
  sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = Q.name === 'high' ? 0.03 : 0.05; sun.shadow.radius = Q.name === 'high' ? 1.7 : 1.3;
  fitSun(sun);
  const sky = new THREE.HemisphereLight(new THREE.Color().setRGB(0.6, 0.75, 0.9), new THREE.Color().setRGB(0.23, 0.245, 0.13), 2.9);
  sky.position.set(0.25, 1, 0.6);
  root.add(sun, sun.target, sky);

  // The trees fill in heroes, forks, perches, mossy and lianas: surfaces for the close layer to grow on.
  const env = { root, terrain, noise, tex, shared, mats, Q, seed, flex, boughs, opening, trails: [], heroes: {}, forks: [], perches: [], mossy: [], lianas: [] };
  const ground=buildGround(terrain, mats.ground, Q);
  root.add(ground); await breathe();
  await run(buildTrees(env, flightStart ? undefined : {stoneShape, stoneSurface:mineral(mats.rock)}));
  const trails = buildTrails(env, env.trails);
  await run(buildPlants(env));
  buildBoughs(env); await breathe();
  await run(buildDetail(env));
  const vista = buildVista(env); await breathe();
  const air = buildAtmosphere(env);

  // One field covers the lower walk and the whole valley past it. The first wood still plants itself by
  // the lower walk's own trails and gives way only where a newer trail leaves them.
  // The flying course is authored against the original slopes and treetops.
  const lower=lowerTerrain(terrain), ways=await run(openValley(noise,lower,{strokes:flightStart ? null : strokes,beds,rising,breaker:dense,fullWorld,camps})), wide=ways.terrain;
  if(!flightStart) shared.uSoil.value=soilMap(wide.height); // nothing blows over the flying course
  const open=(x,z,pad)=>{ if(z>-54) return false; const t=ways.land.trail(x,z); return t.d<t.w+pad; };
  const joined={...lower,height:wide.height,normal:wide.normal,solid:wide.solid};
  const woods=new THREE.Group(), brush=new FlexField();
  woods.name='spring-wood';
  brush.c=.64; brush.x0=-25.6; brush.z0=-79;
  brush.rect.set(brush.x0,brush.z0,1/(brush.w*brush.c),1/(brush.h*brush.c));
  const below={...env,root:woods,terrain:joined,flex:brush,trails:[],air,open};
  const flora=growFlora({Q,seed,mats,tex});
  art?.grow(mats,flora);
  const stock=nursery(below,root,flora); await breathe();
  { const way=openWay(opening?.ridge(stock) ?? stock,joined,open); buildWood({...below,terrain:way.terrain},way.stock); } await breathe();
  opening?.landmarks(joined);
  // Trees and rock settle every solid of the first wood. Nothing after this line adds one to it.
  const rock=escarpment(below,stock); await breathe();
  const revealGround=extendGround({...below,terrain:{...joined,pathDist:wide.pathDist}},ground); await breathe();
  fallingWater(below,rock); await breathe();
  floorCover(below,stock);
  if(art)for(const [x,z] of [[-8.5,-25],[-7.3,-24.3],[6.8,-28.2],[-16.1,-43.1],[12.25,-49.2],[-10.4,-59.2]]){
    if(joined.pathDist(x,z)>1.65)stock.plant(x>0?'whortleberry':'dogwood',x,z,.88,.18,.3);
  }
  await breathe();
  stock.finish(); await breathe();
  // A few low families join the first grove. They stay in a group of their own, clear of its layout.
  const herbs=new THREE.Group(); herbs.name='grove-herbs';
  const tuck=nursery({...env,root:herbs,terrain:{...terrain,gap:()=>99,pond:()=>9}},root,flora);
  groveFloor(env,tuck);
  if(art)for(const [name,x,z,s] of [
    ['dogwood',-3.1,12.34,.9],['whortleberry',-2.67,11.46,.77],
    ['whortleberry',3.24,7.6,.96],['dogwood',4.26,6.1,.85],
    ['dogwood',-4.05,.5,1.05],['whortleberry',3.4,-4.45,1.1],
  ])tuck.plant(name,x,z,s,.21,.3);
  tuck.finish();
  const cullHerbs=prune(herbs.children,Q);
  const pendants=buildTrails(below,below.trails);
  const upperShoots=visibleShoots(root), lowerShoots=visibleShoots(woods);
  const approach=featherCrowns(woods);
  const revealForest=forestEdge(root,terrain,wide);
  const branches=opening?.trim(root,woods);
  const cull=prune(woods.children,Q);
  const upperDetail=root.children.filter(m=>m.isInstancedMesh &&
    !['canopy','forest-trunks','valley-forest','stone'].includes(m.name));
  const sway=root.getObjectByName('springy-boughs');
  // On the way down the first grove's plants let go leaf by leaf behind the walker. They are put away once
  // the last of them is gone. Grass, moss and the like have a shorter reach of their own already.
  const upperFade=new THREE.Vector3(1e5,2e5,7), relatives=new Map();
  for(const m of upperDetail) {
    const base=m.material, key=base.customProgramCacheKey();
    if(!key.includes('grove-leaf-') || /leaf-\w+-\w+-true/.test(key)) continue;
    if(!relatives.has(base)) relatives.set(base,kin(base,{fade:upperFade}));
    m.material=relatives.get(base);
  }
  sway.material=kin(sway.material,{fade:[33,44,0]}); // one mesh about the origin, so this counts from there
  const upperBounds=new THREE.Box3(new THREE.Vector3(-30,-6,-22),new THREE.Vector3(30,26,30));
  const frustum=new THREE.Frustum(), vp=new THREE.Matrix4();
  const wildlife=await populate({scene,renderer,quality,extraHigh,seed,shared,tex,mats,noise,terrain:wide,habitats});
  let travel=shadowTravel(sun,renderer,shared);
  // The walker and the view through a gate each keep one shadow, stationary until that eye moves.
  // Clone the opening fit now, before the travel routine moves it. The GPU map is lazy.
  const gateSun=sun.clone(false);
  gateSun.shadow.mapSize.clampScalar(1,2048);
  const gateLight=shadowTravel(gateSun,renderer,shared);
  if (ways.land.paint) { Object.assign(flora,districtFlora({Q,seed,mats,tex})); await breathe(); }
  const valley=await run(createValley({ways,Q,seed,root,tex,mats,shared,contacts,flora,px:air.moteMat.uniforms.uPx,clearings,camps,dense,flightStart,art,plant:trees?.plant,mountains}));
  onForest?.(valley.forest,shared);
  // The stones of the first two woods can be climbed like those of the valley. So can the log beside the path.
  { const {holds}=ways.land, stones=[];
    root.traverse(o=>{ if(o.name==='stone' && o.isInstancedMesh) stones.push(o); if(/^(spring-bedrock|ledge-crags)$/.test(o.name)) holds.rock(o.geometry); });
    woods.traverse(o=>{ if(o.name==='stone' && o.isInstancedMesh) stones.push(o); if(/^(spring-bedrock|ledge-crags)$/.test(o.name)) holds.rock(o.geometry); });
    for(const {geometry,instanceMatrix:{array},count} of stones) for(let i=0;i<count*16;i+=16) if(Math.hypot(array[i+4],array[i+5],array[i+6])>.2) holds.stone(geometry,array,i);
    const [ax,az]=LOG.from, [bx,bz]=LOG.to, a=terrain.height(ax,az), b=terrain.height(bx,bz), trunk=[];
    for(let i=0;i<=22;i++) { const t=i/22; trunk.push([ax+(bx-ax)*t,a+(b-a)*t+LOG.r*.6,az+(bz-az)*t+Math.sin(t*5)*.12,LOG.r*(1-.16*t)]); }
    holds.limb(trunk).mine=c=>c.r===LOG.r && trunk.some(([x,,z])=>Math.hypot(c.x-x,c.z-z)<.2);
    for(const list of [ways.solids.all,...lower.solids]) holds.claim(list); }
  woods.visible=false;
  root.add(woods,herbs);
  // From the far side of the valley the whole first walk is put away at once.
  const home=new THREE.Group(); home.name='first-walk';
  for(const o of [...root.children]) if(!o.isLight && o!==sun.target && o.name!=='sky') home.add(o);
  const farRange=home.getObjectByName('far-range'), mist=home.getObjectByName('mist');

  const eye = new THREE.Vector3(SPAWN.x,1.6,SPAWN.z), size = new THREE.Vector2();
  // The shadow map is drawn of the wood as it stands, not of the part that the camera happens to face, or
  // shade would come and go with a turn of the head. The lower wood's shade grows in with its crowns.
  const upperCasters=upperDetail.filter(m=>m.castShadow), held=[];
  const hold=(o,k,v)=>{ if(o[k]!==v) { held.push(o,k,o[k]); o[k]=v; } };
  const strike=()=>{
    while(held.length) { const v=held.pop(), k=held.pop(); held.pop()[k]=v; }
    valley.strike();
  };
  const stage=()=>{
    if(held.length) strike();
    branches?.stage(hold);
    if(eye.z>-47) { for(const m of upperCasters) hold(m,'visible',true); hold(herbs,'visible',true); }
    const {share}=travel.map;
    hold(woods,'visible',share>0);
    if(share>0 && share<1) for(const m of woods.children) if(m.castShadow) {
      if(m.isInstancedMesh) hold(m,'count',Math.round(m.count*share)); else hold(m,'visible',share>.5);
    }
    valley.stage(travel.map);
  };
  const cue=prompter('shadow-cue'), coda=prompter('shadow-coda');
  cue.onBeforeShadow=stage;
  // three uploads a list of instances once per counted frame, and counts this drawing towards the next one. Plants
  // that are sorted anew right after it would show for a frame with their old places and their new number.
  coda.onAfterShadow=()=>{ strike(); renderer.info.render.frame++; };
  root.add(cue,home,valley.group);
  if(art)root.add(valley.forest.group);
  root.add(coda); // drawn in this order

  scene.add(root);
  root.updateMatrixWorld(true);
  renderer.shadowMap.needsUpdate = true;
  // The crowns behind the lip have one shader to fade in with and another once they stand.
  for (const z of [0,-9]) { approach.update(z); renderer.compile(woods,new THREE.PerspectiveCamera(),scene); }
  valley.warm(renderer,scene,art?[woods,valley.forest.group]:[woods]); await breathe();

  let first = true;

  function through({camera,renderGate}) {
    const saved=travel, shade=sun.shadow, redraw=renderer.shadowMap.needsUpdate;
    const position=sun.position.clone(), target=sun.target.position.clone(), firstWalk=home.visible;
    try {
      travel=gateLight;
      renderer.shadowMap.needsUpdate=!gateSun.shadow.map;
      travel.update(camera.position,0);
      sun.position.copy(gateSun.position); sun.target.position.copy(gateSun.target.position);
      sun.shadow=gateSun.shadow;
      home.visible=camera.position.length()<200;
      vista.update(camera.position,camera.far);
      renderGate();
    } finally {
      travel=saved; sun.shadow=shade; renderer.shadowMap.needsUpdate=redraw;
      sun.position.copy(position); sun.target.position.copy(target);
      home.visible=firstWalk;
      vista.update(eye,camera.far);
    }
  }

  function update(time, delta, camera, ahead, flying=false) {
    const dt = Math.min(Math.max(delta || 0, 0), 0.1);
    if (first) {
      first = false; renderer.shadowMap.needsUpdate = true;
      if (camera.far < 4200) { camera.far = 4200; camera.updateProjectionMatrix(); } // the summits stand 2.5 km off
    }
    camera.getWorldPosition(eye);
    shared.uTime.value = time;
    if(eye.z>-23) flex.update(dt, eye.x, eye.z,contacts);
    if(eye.z<-11 && eye.z>-90) brush.update(dt,eye.x,eye.z,contacts);
    if(eye.z<-66) valley.cover.tread(dt,eye,contacts);
    const active=eye.z<-75 ? valley.cover.field : eye.z<-17 ? brush : flex;
    shared.uField.value=active.texture; shared.uFieldR.value.copy(active.rect);
    shared.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity);
    dodge.update(dt);
    const blow=shared.uShock.value;
    if(blow.w) { blow.z+=26*dt; blow.w=blow.w<.02 ? 0 : blow.w*Math.exp(-1.5*dt); }
    if(eye.z>-60) {
      dodge.turn(boughs,dt); dodge.shove(trails.states,dt);
      boughs.update(time, dt, eye.x, eye.z); trails.update(time, dt, eye);
    }
    vista.update(eye, camera.far);
    // Keep the entire opening composition. Beyond the first bends the lower
    // wood replaces the flat distant trees beneath the mountain skyline.
    const revealed=flying || eye.z<7;
    if(woods.visible!==revealed) {
      woods.visible=revealed;
      revealGround(revealed); revealForest(revealed);
      // The painted range gives way to the ground it was a picture of.
      valley.group.visible=revealed; farRange.visible=!revealed;
      mist.geometry.setDrawRange(0,revealed ? mist.geometry.index.count-18 : Infinity);
    }
    if (ahead?.renderGate) {
      const portal=ahead;
      ahead={ ...portal, renderGate:()=>through(portal) };
    }
    valley.update(time,dt,camera,eye,ahead);
    home.visible=!revealed || !valley.state.away;
    mist.visible=eye.z>-92;
    if(revealed && eye.z>-130) {
      approach.update(eye.z);
      dodge.shove(pendants.states,dt);
      pendants.update(time,dt,eye);
      cull(eye);
    }
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(home.visible) branches?.update(frustum,1.4*shared.uGale.value.z);
    const towardGrove=eye.z>-22 || frustum.intersectsBox(upperBounds);
    const end=110-86*smooth(-14,-46,eye.z); upperFade.set(end*.62,end,7);
    for (const m of upperDetail) m.visible=towardGrove && eye.z>-47;
    herbs.visible=towardGrove && eye.z>-47;
    if(eye.z>-47) cullHerbs(eye); // also while the camera looks away, because they throw shadows
    if(herbs.visible) upperShoots(frustum);
    if(revealed && eye.z>-130) lowerShoots(frustum);
    sway.visible=towardGrove && eye.z>-44;
    ground.visible=towardGrove;
    if(eye.z>-190) wildlife.update(time,dt,camera);
    travel.update(eye,dt);
    renderer.getDrawingBufferSize(size);
    air.moteMat.uniforms.uPx.value = size.y * 0.5 * camera.projectionMatrix.elements[5];
  }

  const coming={};
  const amongAnimals=(p,ox,oz)=>p.z<-19 && p.z>-90 ? wildlife.constrain(p.x,p.z,ox,oz) : p;
  return {
    spawn: { ...SPAWN },
    prepareTrees:valley.forest.prepare,
    gateWood:valley.forest.wood,
    treeReport:valley.forest.report,
    habitatTree:art?.habitat,
    eachPlant:valley.cover.eachPlant,
    contacts,
    land: ways.land,
    height: wide.height,
    constrain(x,z,ox,oz) { return amongAnimals(wide.constrain(x,z,ox,oz),ox,oz); },
    // The same ground for feet that may leave it. Animals keep to the one above.
    loose: Object.assign(Object.create(ways.loose),{
      walk:(x,z,ox,oz,feet,bold)=>amongAnimals(ways.loose.walk(x,z,ox,oz,feet,bold),ox,oz),
      fall:(x,z,ox,oz,feet)=>amongAnimals(ways.loose.fall(x,z,ox,oz,feet),ox,oz),
    }),
    update,
    // Nobody can see the valley just now: gather it around the next place without a stall. settled() says when it stands.
    behind(on) { valley.state.behind=on; },
    settled:()=>valley.settled(), unsettled:()=>valley.unsettled(),
    // A storm: where its eye stands, how dark it makes the day, how hard it blows (0..1) and how far around.
    overcast(x,z,density,wind=0,reach=150) {
      shared.uGale.value.set(x,z,wind,reach);
      sun.intensity=clearSun*(1-.49*density);
      valley.overcast(density);
    },
    // Something heavy struck the ground. The blow runs outward through the trees.
    shock(x,z,force) { shared.uShock.value.set(x,z,0,force); },
    // What is about to come down, nearest first: [{x,z,eta,radius}] in metres and seconds, [] for nothing.
    // Plants and crowns around each landing lean out of the way and swing back afterwards. Only looks at it.
    // Whoever else has something to say about it keeps a list of its own.
    avoidDebris(points,who='sky') {
      if(who!=='sky' && !points.length) delete coming[who]; else coming[who]=points;
      const lists=Object.values(coming);
      dodge.predict(lists.length>1 ? lists.flat() : lists[0] ?? []);
    },
    contact: () => eye.z<-75 ? Math.min(1,valley.cover.field.rustle) : Math.min(1, Math.max(eye.z<-17?brush.rustle:flex.rustle, boughs.contact,
      trails.contact,woods.visible?pendants.contact:0)),
    // ---- optional ----
    camera: { fov: 68, near: 0.06, far: 4200 },
    interactions: {
      trailContact: () => Math.max(trails.contact,woods.visible?pendants.contact:0),
      trailCount: trails.states.length+pendants.states.length,
      wildlife: wildlife.state,
      boughs: BOUGHS.map((b) => ({ x: b.x + b.dir[0] * b.len * 0.8, z: b.z + b.dir[1] * b.len * 0.8 })),
      ferns: PATH_FERNS.slice(0, 9).map(([x, z]) => ({ x, z })),
      boughState: () => boughs.state.map((s) => ({ yaw: s.yaw, velocity: s.vel })),
    },
    // Live grading without touching the art files, e.g. look({ exposure: 1.1, sun: 7.5, sky: 3.1, mist: 0.01 })
    look({ exposure, sun: s, sky: k, mist } = {}) {
      if (exposure !== undefined) renderer.toneMappingExposure = exposure;
      if (s !== undefined) sun.intensity = clearSun = s;
      if (k !== undefined) sky.intensity = k;
      if (mist !== undefined) valley.mist = mist;
    },
    rebakeShadows() { renderer.shadowMap.needsUpdate = true; },
    dispose() {
      gateSun.dispose();
      wildlife.dispose();
      approach.dispose();
      valley.dispose(); revealGround.dispose();
      scene.remove(root);
      const seen = new Set();
      root.traverse((o) => {
        if (o.geometry) seen.add(o.geometry);
        if (o.material) seen.add(o.material);
        if (o.isInstancedMesh) o.dispose();
      });
      seen.forEach((d) => d.dispose());
      Object.values(tex).forEach((t) => t.dispose());
      flex.texture.dispose(); brush.texture.dispose(); shared.uSoil.value?.dispose(); sun.dispose(); sky.dispose();
    },
  };
}

// Behind the lip only the tops of the next trees can be seen. Reveal them
// gradually through the mist as the visitor comes out from under the Elder.
function featherCrowns(woods) {
  const variants=new Map(), trees=[];
  for(const mesh of woods.children) {
    if(!['canopy','ridge-wood','forest-trunks'].includes(mesh.name)) continue;
    const source=mesh.material;
    if(!variants.has(source)) {
      const m=source.clone();
      if(source.isShaderMaterial) {
        m.uniforms=source.uniforms;
        m.map=source.map;
        m.fragmentShader=m.fragmentShader.replace('vColorClip.rgb,1.);','vColorClip.rgb,1.-smoothstep(-2.,7.,cameraPosition.z));');
      }
      m.transparent=true; m.forceSinglePass=true;
      m.customProgramCacheKey=()=>source.customProgramCacheKey()+'-lower';
      m.onBeforeCompile=shader=>{
        source.onBeforeCompile(shader);
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          #include <opaque_fragment>
          gl_FragColor.a=1.-smoothstep(-2.,7.,cameraPosition.z);`);
      };
      variants.set(source,m);
    }
    trees.push({mesh,source,fade:variants.get(source)});
  }
  let fading=false;
  return {
    update(z) {
      if(fading === (z>-2)) return;
      fading=z>-2;
      for (const {mesh,source,fade} of trees) mesh.material=fading?fade:source;
    },
    dispose() {
      for(const {mesh,source} of trees) mesh.material=source;
      for(const m of variants.values()) m.dispose();
    },
  };
}

// Keep the distant valley cards behind the walk. Retain the original matrices
// for returning uphill and for R, including the opening's authored skyline.
// The cards that stay stand on the valley's ground, which leaves the old one
// some way up both sides. Past that the valley's own forest begins.
function forestEdge(root,old,wide) {
  const changes=[];
  for(const mesh of root.children) {
    if(!['valley-forest','forest-trunks','shrub','fern-far','grass','sorrel','fern','canopy'].includes(mesh.name)) continue;
    const kept=[], orig=mesh.instanceMatrix.array;
    let moved=false;
    for(let i=0;i<orig.length;i+=16) {
      const x=orig[i+12], z=orig[i+14];
      if(mesh.name==='valley-forest' ? z<-66 || Math.abs(x)>=80 || z<-23 && Math.abs(x)<39 :
        z< (mesh.name==='canopy' ? -23 : -20.5) && Math.abs(x)<38) continue;
      const rise=Math.abs(x)>43 || z>43 ? wide.height(x,z)-old.height(x,z) : 0;
      if(rise) moved=true;
      kept.push(...orig.subarray(i,i+13),orig[i+13]+rise,orig[i+14],orig[i+15]);
    }
    if(moved || kept.length!==orig.length) changes.push({mesh,above:orig.slice(),below:new Float32Array(kept)});
  }
  return reveal=>{
    for(const {mesh,above,below} of changes) {
      const matrices=reveal ? below : above;
      mesh.instanceMatrix.array.set(matrices);
      mesh.instanceMatrix.needsUpdate=true;
      mesh.count=matrices.length/16;
    }
  };
}

// Draws nothing. It stands first or last among its siblings and is told when their shadows are drawn.
function prompter(name) {
  const none=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(9),3));
  const m=new THREE.InstancedMesh(none,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}),1);
  m.name=name; m.count=0; m.castShadow=true; m.frustumCulled=false; m.matrixAutoUpdate=false;
  return m;
}

// One shadow map of a fixed size serves the whole walk. What the eye gets to see of it is a window around the
// walker that lies well inside, so the next map can be drawn a little ahead of the walk while nothing in view
// changes: its texels stay on one grid, and what the window uncovers later is in place already. Past the
// window the light settles on the wood's own shade (see leaf.js). The opening keeps its first map as a whole.
export function shadowTravel(sun,renderer,{uShadeU,uShadeV,uShadeK}) {
  const base=sun.position.clone(), target=sun.target.position.clone(), cam=sun.shadow.camera, normalBias=sun.shadow.normalBias;
  const dir=base.clone().sub(target).normalize(), right=new THREE.Vector3(0,1,0).cross(dir).normalize(), up=dir.clone().cross(right);
  const tight=[cam.left,cam.right,cam.bottom,cam.top], axes=[right,up], from=axes.map(a=>target.dot(a));
  const mid=[(cam.left+cam.right)/2,(cam.bottom+cam.top)/2], half=[(cam.right-cam.left)/2,(cam.top-cam.bottom)/2];
  const texel=[2*half[0]/sun.shadow.mapSize.x,2*half[1]/sun.shadow.mapSize.y], opening=[from[0]+mid[0],from[1]+mid[1]];
  const spare=[4.35,3.25]; // metres between the window and the rim of the map while the walker stands at its middle
  const map={ axes, at:[...opening], half:[...half], scale:1, first:true, share:-1 };
  const at=[...opening], need=[0,0], last=[NaN,NaN], pace=[0,0], shift=[0,0], step=new THREE.Vector3();
  let lastZ=NaN, down=0;
  // Open country is seen from farther off. The same map covers more of it, and moves less often.
  const scaleAt=z=>1+1.1*smooth(-62,-112,z);
  const covers=(c,h)=>Math.abs(at[0]-c[0])+need[0]<=h[0]+.02 && Math.abs(at[1]-c[1])+need[1]<=h[1]+.02;

  function draw(scale,eye) { // without an eye it is the opening's own map again
    let deep=0;
    if(eye) deep=(eye.x-target.x)*dir.x+(eye.y-1.6-target.y)*dir.y+(eye.z-target.z)*dir.z;
    for(let i=0;i<2;i++) {
      const grid=texel[i]*scale, room=.9*(half[i]*scale-need[i]);
      shift[i]=eye ? Math.round((at[i]+clamp(pace[i]*3.5,-room,room)-from[i]-mid[i]*scale)/grid)*grid : 0;
      map.at[i]=from[i]+mid[i]*scale+shift[i]; map.half[i]=half[i]*scale;
    }
    if(map.scale!==scale) {
      map.scale=scale; [cam.left,cam.right,cam.bottom,cam.top]=tight.map(v=>v*scale);
      sun.shadow.normalBias=normalBias*(1+.64*(scale-1)); cam.updateProjectionMatrix();
    }
    map.first=!eye;
    step.copy(right).multiplyScalar(shift[0]).addScaledVector(up,shift[1]).addScaledVector(dir,deep);
    sun.position.copy(base).add(step); sun.target.position.copy(target).add(step);
    renderer.shadowMap.needsUpdate=true;
  }

  return { map, update(eye,dt) {
    // t is 0 in the opening, where nothing but the first map is ever seen, and 1 from the first bend on.
    const t=smooth(4,-3,eye.z), scale=scaleAt(eye.z), jump=!(Math.hypot(eye.z-lastZ)<1.5), k=1-Math.exp(-dt/1.2);
    down=jump || !(dt>0) ? 0 : down+((eye.z-lastZ)/dt-down)*k; lastZ=eye.z;
    for(let i=0;i<2;i++) {
      const a=axes[i], e=eye.x*a.x+(eye.y+2.4)*a.y+eye.z*a.z; // centred on what stands around the walker
      if(jump) pace[i]=0; else if(dt>0) pace[i]+=((e-last[i])/dt-pace[i])*k;
      last[i]=e; at[i]=opening[i]+(e-opening[i])*t; need[i]=half[i]*scale-spare[i]*scale**.8;
    }
    const own=scale===1 && covers(opening,half);
    if(own && t<1) { if(!map.first) draw(1,null); }
    else if(!covers(map.at,map.half) || map.scale>scale*1.35) {
      if(own) draw(1,null); else draw(Math.max(scale,scaleAt(eye.z+clamp(down*3,-10,10))),eye);
    }
    const share=clamp((7-eye.z)/9,0,1);
    if(share!==map.share && (share===0 || share===1 || Math.abs(share-map.share)>=1/6)) { map.share=share; renderer.shadowMap.needsUpdate=true; }
    const ru=half[0]*1.25*(1-t)+need[0]*t, rv=half[1]*1.25*(1-t)+need[1]*t;
    uShadeU.value.set(right.x/ru,right.y/ru,right.z/ru,-at[0]/ru);
    uShadeV.value.set(up.x/rv,up.y/rv,up.z/rv,-at[1]/rv);
    uShadeK.value.set(.97-.55*t,t);
  } };
}
