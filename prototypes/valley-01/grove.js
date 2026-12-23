// Awakening Grove - the first breath of The Hollow.
// createGrove({ scene, renderer, quality, seed }) builds the whole place and returns the contract
// used by the engine: spawn, height, constrain, update, contact (plus a few optional extras).
import * as THREE from 'three';
import { Noise } from './util.js';
import { SPAWN, SUN, BOUGHS, PATH_FERNS } from './layout.js';
import { makeTextures } from './textures.js';
import { createShared, createMaterials } from './materials.js';
import { makeTerrain, buildGround } from './terrain.js';
import { buildTrees } from './trees.js';
import { buildPlants, buildBoughs } from './plants.js';
import { FlexField, Boughs } from './interaction.js';
import { buildTrails } from './trailing.js';
import { buildDetail } from './detail.js';
import { buildVista } from './vista.js';
import { buildAtmosphere } from './atmosphere.js';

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
};
const PHONE = {
  ...LOW, name: 'phone', aniso: 1, shadow: 1536, gx: 108, gz: 132, trunkSeg: 52, trunkRings: 34, bark: 256, limbSeg: 6, rootSeg: 5, trailChance: .14, rockRows: 10, rocks: 60, bgTrees: 28, bgLeafKeep: 0.36, heroFern: 92, fern: 210, shrubs: 88, grass: 680, carpet: 490, wort: 68, fallen: 180, motes: 80, farTrees: 420, mist: 5,
  close: false, leafTex: 512, leafGap: .17,
  closeShrubs: [8, 2.8], shrubModel: { stems: 4, nodes: 2, leaves: 3, rows: 2, size: 0.21 }, closeFerns: 0,
  sprays: [7], sprayZ: 6, sprayModel: { nodes: 3, leaves: 3, rows: 2, size: 0.17 },
  ivy: 1, lichen: 0, epiphytes: 10, mushrooms: 1, sticks: 14,
  crestMoss: 3, perchMoss: 30, rockMoss: 3, mossShoots: 10, fadeMoss: [4.5, 7, 2],
};
const QUALITY = { high: HIGH, low: LOW, phone: PHONE };

const breathe = () => new Promise((r) => setTimeout(r, 0));
async function run(gen) { let s = gen.next(); while (!s.done) { await breathe(); s = gen.next(); } return s.value; }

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

export async function createGrove({ scene, renderer, quality = 'high', seed = 1 }) {
  const Q = QUALITY[quality] || HIGH;
  seed = (Math.abs(Math.floor(seed)) || 1) % 100000;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // the sun stands still: shadows are rendered once
  scene.background = new THREE.Color().setRGB(0.5, 0.6, 0.62);

  const noise = Noise(seed), root = new THREE.Group();
  root.name = 'awakening-grove';
  const tex = await run(makeTextures(Q, seed, noise, renderer.capabilities.getMaxAnisotropy()));

  const terrain = makeTerrain(noise), shared = createShared(tex), flex = new FlexField(), boughs = new Boughs(terrain);
  shared.uField.value = flex.texture; shared.uFieldR.value.copy(flex.rect);
  const attrs = renderer.getContext().getContextAttributes();
  const mats = createMaterials(tex, shared, Q, !!(attrs && attrs.antialias));

  // Warm low sun through the canopy; cool sky whose axis leans back toward the visitor, so the
  // shaded faces of the great trunks keep their form instead of going flat.
  const sun = new THREE.DirectionalLight(new THREE.Color().setRGB(1, 0.85, 0.64), 7);
  sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = Q.name === 'high' ? 0.03 : 0.05; sun.shadow.radius = Q.name === 'high' ? 1.7 : 1.3;
  fitSun(sun);
  const sky = new THREE.HemisphereLight(new THREE.Color().setRGB(0.6, 0.75, 0.9), new THREE.Color().setRGB(0.23, 0.245, 0.13), 2.9);
  sky.position.set(0.25, 1, 0.6);
  root.add(sun, sun.target, sky);

  // The trees fill in heroes, forks, perches, mossy and lianas: surfaces for the close layer to grow on.
  const env = { root, terrain, noise, tex, shared, mats, Q, seed, flex, boughs, trails: [], heroes: {}, forks: [], perches: [], mossy: [], lianas: [] };
  root.add(buildGround(terrain, mats.ground, Q)); await breathe();
  await run(buildTrees(env));
  const trails = buildTrails(env, env.trails);
  await run(buildPlants(env));
  buildBoughs(env); await breathe();
  await run(buildDetail(env));
  const vista = buildVista(env); await breathe();
  const air = buildAtmosphere(env);

  scene.add(root);
  root.updateMatrixWorld(true);
  renderer.shadowMap.needsUpdate = true;

  const eye = new THREE.Vector3(), size = new THREE.Vector2();
  let first = true;

  function update(time, delta, camera) {
    const dt = Math.min(Math.max(delta || 0, 0), 0.1);
    if (first) {
      first = false; renderer.shadowMap.needsUpdate = true;
      if (camera.far < 1100) { camera.far = 1100; camera.updateProjectionMatrix(); } // the peaks stand at 850 m
    }
    camera.getWorldPosition(eye);
    shared.uTime.value = time;
    flex.update(dt, eye.x, eye.z);
    boughs.update(time, dt, eye.x, eye.z);
    trails.update(time, dt, eye);
    vista.update(eye, camera.far);
    renderer.getDrawingBufferSize(size);
    air.moteMat.uniforms.uPx.value = size.y * 0.5 * camera.projectionMatrix.elements[5];
  }

  return {
    spawn: { ...SPAWN },
    height: terrain.height,
    constrain: terrain.constrain,
    update,
    contact: () => Math.min(1, Math.max(flex.rustle, boughs.contact, trails.contact)),
    // ---- optional ----
    camera: { fov: 68, near: 0.06, far: 1100 },
    interactions: {
      trailContact: () => trails.contact,
      trailCount: trails.states.length,
      boughs: BOUGHS.map((b) => ({ x: b.x + b.dir[0] * b.len * 0.8, z: b.z + b.dir[1] * b.len * 0.8 })),
      ferns: PATH_FERNS.slice(0, 9).map(([x, z]) => ({ x, z })),
      boughState: () => boughs.state.map((s) => ({ yaw: s.yaw, velocity: s.vel })),
    },
    // Live grading without touching the art files, e.g. look({ exposure: 1.1, sun: 7.5, sky: 3.1, mist: 0.01 })
    look({ exposure, sun: s, sky: k, mist } = {}) {
      if (exposure !== undefined) renderer.toneMappingExposure = exposure;
      if (s !== undefined) sun.intensity = s;
      if (k !== undefined) sky.intensity = k;
      if (mist !== undefined) shared.uFogP.value.x = mist;
    },
    rebakeShadows() { renderer.shadowMap.needsUpdate = true; },
    dispose() {
      scene.remove(root);
      const seen = new Set();
      root.traverse((o) => {
        if (o.geometry) seen.add(o.geometry);
        if (o.material) seen.add(o.material);
        if (o.isInstancedMesh) o.dispose();
      });
      seen.forEach((d) => d.dispose());
      Object.values(tex).forEach((t) => t.dispose());
      flex.texture.dispose(); sun.dispose(); sky.dispose();
    },
  };
}
