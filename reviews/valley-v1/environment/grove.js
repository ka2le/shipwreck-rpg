// Sword walk. Build the original valley in seed order and share Living Grove's
// collision field and trees. Only the plants, stone and water change here.
import * as THREE from 'three';
import { Noise } from '../../../prototypes/valley-01/util.js';
import { SPAWN, SUN, BOUGHS, PATH_FERNS } from '../../../prototypes/valley-01/layout.js';
import { makeTextures } from '../../../prototypes/valley-01/textures.js';
import { createShared, createMaterials } from '../../../prototypes/valley-01/materials.js';
import { makeTerrain, buildGround } from '../../../prototypes/valley-01/terrain.js';
import { buildTrees } from '../../../prototypes/valley-01/trees.js';
import { buildPlants, buildBoughs } from '../../../prototypes/valley-01/plants.js';
import { FlexField, Boughs } from '../../../prototypes/valley-01/interaction.js';
import { buildTrails } from '../../../prototypes/valley-01/trailing.js';
import { buildDetail } from '../../../prototypes/valley-01/detail.js';
import { buildVista } from '../../../prototypes/valley-01/vista.js';
import { buildAtmosphere } from '../../../prototypes/valley-01/atmosphere.js';
import { habitats, lowerTerrain, extendGround } from './terrain.js';
import { nursery, openWay, prune, visibleShoots } from './growth.js';
import { escarpment } from './spring.js';
import { floorCover, groveFloor } from './understory.js';
import { growFlora } from './flora.js';
import { paintWild } from './atlas.js';
import { waterTile, fallingWater } from './water.js';
import { breeze } from './leaf.js';
import { buildWood } from '../../../prototypes/living-grove-01/landscape/growth.js';
import { openValley } from './valley/roam.js';
import { createValley } from './valley/index.js';

const HIGH = {
  name: 'high', a2c: true, aniso: 8, bark: 512, tile: 512, litter: 1024, plants: 2048, spray: 1024, farCell: 512, shadow: 4096,
  gx: 176, gz: 216, trunkSeg: 118, trunkRings: 70, limbSeg: 12, rootSeg: 10, trailChance: .72, branchLevels: 2, leafKeep: 0.7, leafScale: 1.03, boughCards: 7, boughSub: 2,
  bgTrees: 46, bgSeg: 14, bgLeafKeep: 0.6, rocks: 165, rockRows: 20,
  heroFern: 245, fern: 580, shrubs: 230, grass: 2400, grassBlades: 17, carpet: 1550, wort: 210, fallen: 570, rare: 1, coils: 34,
  beams: 2, mist: 0, motes: 280, mtCols: 320, mtRows: 48, farTrees: 900, fadeSmall: [11, 19, 6], fadeGrass: [15, 26, 6],
  // Close layer. close* give [nearest z, distance from the path] or a count; the rest stays painted.
  close: true, leafTex: 1536, leafGap: .08, leafRows: 3,
  closeShrubs: [-6, 5.4], shrubModel: { stems: 7, nodes: 4, leaves: 4, rows: 2, size: 0.145 },
  closeFerns: 46, closeFernZ: -2, fernModel: { fronds: 13, nodes: 18, rows: 2 },
  sprays: [3, 5, 7], sprayZ: 0.5, sprayModel: { nodes: 7, leaves: 5, rows: 2, size: 0.11 },
  ivy: 4, lichen: 16, epiphytes: 64, mushrooms: 3, sticks: 90,
  crestMoss: 26, perchMoss: 620, rockMoss: 22, mossShoots: 34, mossZ: -4, fadeMoss: [8, 13, 4],
  wild: 2048, ripples: 256, // the lower wood's own leaves and the tile its water moves with
};
const LOW = {
  ...HIGH, name: 'low', a2c: false, aniso: 2, bark: 512, tile: 256, litter: 512, plants: 1024, spray: 512, farCell: 256, shadow: 2048,
  gx: 128, gz: 156, trunkSeg: 78, trunkRings: 48, limbSeg: 8, rootSeg: 7, trailChance: .43, branchLevels: 1, leafKeep: 0.83, leafScale: 1.21, boughCards: 5, boughSub: 1,
  bgTrees: 36, bgSeg: 9, bgLeafKeep: 0.42, rocks: 105, rockRows: 13,
  heroFern: 155, fern: 330, shrubs: 135, grass: 1260, grassBlades: 12, carpet: 850, wort: 120, fallen: 320, rare: 0.8, coils: 18,
  beams: 1, mist: 4, motes: 130, mtCols: 200, mtRows: 32, farTrees: 560, fadeSmall: [8, 14, 4], fadeGrass: [11, 18, 5],
  leafTex: 1024, leafGap: .095, leafRows: 2,
  closeShrubs: [1.5, 4.2], shrubModel: { stems: 5, nodes: 3, leaves: 4, rows: 2, size: 0.165 },
  closeFerns: 30, closeFernZ: 4, fernModel: { fronds: 9, nodes: 14, rows: 1 },
  sprays: [5, 7], sprayModel: { nodes: 5, leaves: 4, rows: 2, size: 0.125 },
  ivy: 2, lichen: 9, epiphytes: 34, mushrooms: 2, sticks: 46,
  crestMoss: 10, perchMoss: 220, rockMoss: 9, mossShoots: 18, mossZ: -1, fadeMoss: [6, 10, 3],
  wild: 1024,
};
const PHONE = {
  ...LOW, name: 'phone', aniso: 1, shadow: 1536, gx: 108, gz: 132, trunkSeg: 52, trunkRings: 34, bark: 256, limbSeg: 6, rootSeg: 5, trailChance: .14, rockRows: 10, rocks: 60, bgTrees: 28, bgLeafKeep: 0.36, heroFern: 92, fern: 210, shrubs: 88, grass: 680, carpet: 490, wort: 68, fallen: 180, motes: 80, farTrees: 420, mist: 5,
  close: false, leafTex: 512, leafGap: .17,
  closeShrubs: [8, 2.8], shrubModel: { stems: 4, nodes: 2, leaves: 3, rows: 2, size: 0.21 }, closeFerns: 0,
  sprays: [7], sprayZ: 6, sprayModel: { nodes: 3, leaves: 3, rows: 2, size: 0.17 },
  ivy: 1, lichen: 0, epiphytes: 10, mushrooms: 1, sticks: 14,
  crestMoss: 3, perchMoss: 30, rockMoss: 3, mossShoots: 10, fadeMoss: [4.5, 7, 2],
  wild: 512, ripples: 128,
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

// Fit the one baked shadow map tightly around the walkable grove, seen from the sun.
function fitSun(light) {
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

export async function createGrove({ scene, renderer, quality = 'high', seed = 1, populate }) {
  const Q = QUALITY[quality] || HIGH;
  seed = (Math.abs(Math.floor(seed)) || 1) % 100000;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // redraw only when entering another part of the valley
  scene.background = new THREE.Color().setRGB(0.5, 0.6, 0.62);

  const noise = Noise(seed), root = new THREE.Group();
  root.name = 'awakening-grove';
  const tex = await run(makeTextures(Q, seed, noise, renderer.capabilities.getMaxAnisotropy()));
  tex.wild = paintWild(Q.wild, seed, Math.min(Q.aniso, 4)); await breathe();
  tex.water = waterTile(seed, Q.ripples); await breathe();

  const terrain = makeTerrain(noise), shared = createShared(tex), flex = new FlexField(), boughs = new Boughs(terrain);
  shared.uStorm = { value:new THREE.Vector3() };
  shared.uField.value = flex.texture; shared.uFieldR.value.copy(flex.rect);
  const attrs = renderer.getContext().getContextAttributes();
  const mats = breeze(createMaterials(tex, shared, Q, !!(attrs && attrs.antialias)));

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
  const env = { root, terrain, noise, tex, shared, mats, Q, seed, flex, boughs, trails: [], heroes: {}, forks: [], perches: [], mossy: [], lianas: [] };
  const ground=buildGround(terrain, mats.ground, Q);
  root.add(ground); await breathe();
  await run(buildTrees(env));
  const trails = buildTrails(env, env.trails);
  await run(buildPlants(env));
  buildBoughs(env); await breathe();
  await run(buildDetail(env));
  const vista = buildVista(env); await breathe();
  const air = buildAtmosphere(env);

  // One field covers the lower walk and the whole valley past it. The first wood still plants itself by
  // the lower walk's own trails and gives way only where a newer trail leaves them.
  const lower=lowerTerrain(terrain), ways=await run(openValley(noise,lower)), wide=ways.terrain;
  const open=(x,z,pad)=>{ if(z>-54) return false; const t=ways.land.trail(x,z); return t.d<t.w+pad; };
  const joined={...lower,height:wide.height,normal:wide.normal,solid:wide.solid};
  const woods=new THREE.Group(), brush=new FlexField();
  woods.name='spring-wood';
  brush.c=.64; brush.x0=-25.6; brush.z0=-79;
  brush.rect.set(brush.x0,brush.z0,1/(brush.w*brush.c),1/(brush.h*brush.c));
  const below={...env,root:woods,terrain:joined,flex:brush,trails:[],air,open};
  const flora=growFlora({Q,seed,mats,tex}), stock=nursery(below,root,flora); await breathe();
  { const way=openWay(stock,joined,open); buildWood({...below,terrain:way.terrain},way.stock); } await breathe();
  // Trees and rock settle every solid of the first wood. Nothing after this line adds one to it.
  const rock=escarpment(below,stock); await breathe();
  const revealGround=extendGround({...below,terrain:{...joined,pathDist:wide.pathDist}},ground); await breathe();
  fallingWater(below,rock); await breathe();
  floorCover(below,stock); await breathe();
  stock.finish(); await breathe();
  // A few low families join the first grove. They stay in a group of their own, clear of its layout.
  const herbs=new THREE.Group(); herbs.name='grove-herbs';
  const tuck=nursery({...env,root:herbs,terrain:{...terrain,gap:()=>99,pond:()=>9}},root,flora);
  groveFloor(env,tuck); tuck.finish();
  const cullHerbs=prune(herbs.children,Q);
  const pendants=buildTrails(below,below.trails);
  const upperShoots=visibleShoots(root), lowerShoots=visibleShoots(woods);
  const approach=featherCrowns(woods);
  const revealForest=forestEdge(root,terrain,wide);
  const cull=prune(woods.children,Q);
  const upperDetail=root.children.filter(m=>m.isInstancedMesh &&
    !['canopy','forest-trunks','valley-forest','stone'].includes(m.name));
  const sway=root.getObjectByName('springy-boughs');
  const upperBounds=new THREE.Box3(new THREE.Vector3(-30,-6,-22),new THREE.Vector3(30,26,30));
  const frustum=new THREE.Frustum(), vp=new THREE.Matrix4();
  const wildlife=await populate({scene,renderer,quality,seed,shared,tex,mats,noise,terrain:wide,habitats});
  const updateSun=shadowTravel(sun,renderer);
  const valley=await run(createValley({ways,Q,seed,root,tex,mats,shared,flora,px:air.moteMat.uniforms.uPx}));
  woods.visible=false;
  root.add(woods,herbs);
  // From the far side of the valley the whole first walk is put away at once.
  const home=new THREE.Group(); home.name='first-walk';
  for(const o of [...root.children]) if(!o.isLight && o!==sun.target && o.name!=='sky') home.add(o);
  root.add(home,valley.group);
  const farRange=root.getObjectByName('far-range'), mist=root.getObjectByName('mist');

  scene.add(root);
  root.updateMatrixWorld(true);
  renderer.shadowMap.needsUpdate = true;
  valley.warm(renderer,scene,[woods]); await breathe();

  const eye = new THREE.Vector3(), size = new THREE.Vector2();
  let first = true;

  function update(time, delta, camera) {
    const dt = Math.min(Math.max(delta || 0, 0), 0.1);
    if (first) {
      first = false; renderer.shadowMap.needsUpdate = true;
      if (camera.far < 4200) { camera.far = 4200; camera.updateProjectionMatrix(); } // the summits stand 2.5 km off
    }
    camera.getWorldPosition(eye);
    shared.uTime.value = time;
    if(eye.z>-23) flex.update(dt, eye.x, eye.z);
    if(eye.z<-11 && eye.z>-90) brush.update(dt,eye.x,eye.z);
    if(eye.z<-66) valley.cover.tread(dt,eye);
    const active=eye.z<-75 ? valley.cover.field : eye.z<-17 ? brush : flex;
    shared.uField.value=active.texture; shared.uFieldR.value.copy(active.rect);
    if(eye.z>-60) { boughs.update(time, dt, eye.x, eye.z); trails.update(time, dt, eye); }
    vista.update(eye, camera.far);
    // Keep the entire opening composition. Beyond the first bends the lower
    // wood replaces the flat distant trees beneath the mountain skyline.
    const revealed=eye.z<7;
    if(woods.visible!==revealed) {
      woods.visible=revealed;
      revealGround(revealed); revealForest(revealed);
      // The painted range gives way to the ground it was a picture of.
      valley.group.visible=revealed; farRange.visible=!revealed;
      mist.geometry.setDrawRange(0,revealed ? mist.geometry.index.count-18 : Infinity);
      if(!revealed) renderer.shadowMap.needsUpdate=true;
    }
    valley.update(time,dt,camera,eye);
    home.visible=!revealed || !valley.state.away;
    mist.visible=eye.z>-92;
    if(revealed && eye.z>-130) {
      approach.update(eye.z);
      pendants.update(time,dt,eye);
      cull(eye);
    }
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const towardGrove=eye.z>-22 || frustum.intersectsBox(upperBounds);
    for (const m of upperDetail) m.visible=towardGrove && eye.z>-39;
    herbs.visible=towardGrove && eye.z>-39;
    if(herbs.visible) { cullHerbs(eye); upperShoots(frustum); }
    if(revealed && eye.z>-130) lowerShoots(frustum);
    sway.visible=towardGrove && eye.z>-30;
    ground.visible=towardGrove;
    if(eye.z>-190) wildlife.update(time,dt,camera);
    updateSun(eye);
    renderer.getDrawingBufferSize(size);
    air.moteMat.uniforms.uPx.value = size.y * 0.5 * camera.projectionMatrix.elements[5];
  }

  return {
    spawn: { ...SPAWN },
    height: wide.height,
    constrain(x,z,ox,oz) {
      const p=wide.constrain(x,z,ox,oz);
      return p.z < -19 && p.z > -90 ? wildlife.constrain(p.x,p.z,ox,oz) : p;
    },
    update,
    overcast(x,z,density) {
      shared.uStorm.value.set(x,z,density);
      sun.intensity=clearSun*(1-.49*density);
      valley.overcast(density);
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
      flex.texture.dispose(); brush.texture.dispose(); sun.dispose(); sky.dispose();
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

// Move a single fixed-size shadow map in whole texels. Overlapping parts stay
// aligned and slowly walking near a boundary won't repeatedly trigger a bake.
function shadowTravel(sun,renderer) {
  const base=sun.position.clone(), target=sun.target.position.clone(), cam=sun.shadow.camera;
  const dir=base.clone().sub(target).normalize(), right=new THREE.Vector3(0,1,0).cross(dir).normalize();
  const up=dir.clone().cross(right);
  const dx=(cam.right-cam.left)/sun.shadow.mapSize.x, dy=(cam.top-cam.bottom)/sun.shadow.mapSize.y;
  const step=new THREE.Vector3(), center=new THREE.Vector3();
  const tight=[cam.left,cam.right,cam.bottom,cam.top], normalBias=sun.shadow.normalBias;
  let wide=1;
  return eye=>{
    const initial=eye.z>=0;
    if(initial && center.z===0) return;
    // Open country is seen from farther off. The same map covers more of it, and moves less often.
    const next=eye.z<(wide>1 ? -72 : -78) ? 2.1 : 1;
    if(!initial && next===wide && Math.hypot(center.x-eye.x,center.z-eye.z)<13*wide) return;
    if(next!==wide) {
      wide=next; [cam.left,cam.right,cam.bottom,cam.top]=tight.map(v=>v*wide);
      sun.shadow.normalBias=normalBias*(wide>1 ? 1.7 : 1); cam.updateProjectionMatrix();
    }
    if(initial) center.set(0,0,0); else center.set(eye.x,eye.y-1.6,eye.z-(wide>1 ? 0 : 2.7));
    const sx=dx*wide, sy=dy*wide;
    step.copy(right).multiplyScalar(Math.round(center.dot(right)/sx)*sx)
      .addScaledVector(up,Math.round(center.dot(up)/sy)*sy)
      .addScaledVector(dir,center.dot(dir));
    sun.position.copy(base).add(step); sun.target.position.copy(target).add(step);
    renderer.shadowMap.needsUpdate=true;
  };
}
