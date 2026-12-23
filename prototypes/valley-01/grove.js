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
import { buildVista } from './vista.js';
import { buildAtmosphere } from './atmosphere.js';

const HIGH = {
  name: 'high', a2c: true, aniso: 8, bark: 512, tile: 512, litter: 1024, plants: 2048, spray: 1024, farCell: 512, shadow: 4096,
  gx: 176, gz: 216, trunkSeg: 76, trunkRings: 46, limbSeg: 9, rootSeg: 8, branchLevels: 2, leafKeep: 0.6, leafScale: 1, boughCards: 6, boughSub: 2,
  bgTrees: 46, bgSeg: 14, bgLeafKeep: 0.6, rocks: 130, rockRows: 16,
  heroFern: 150, fern: 380, shrubs: 130, grass: 1500, grassBlades: 15, carpet: 950, wort: 110, fallen: 420, rare: 1, coils: 34,
  beams: 2, mist: 0, motes: 280, mtCols: 320, mtRows: 48, farTrees: 900, fadeSmall: [11, 19, 6], fadeGrass: [15, 26, 6],
};
const LOW = {
  ...HIGH, name: 'low', a2c: false, aniso: 2, bark: 256, tile: 256, litter: 512, plants: 1024, spray: 512, farCell: 256, shadow: 2048,
  gx: 128, gz: 156, trunkSeg: 46, trunkRings: 30, limbSeg: 6, rootSeg: 5, branchLevels: 1, leafKeep: 0.72, leafScale: 1.22, boughCards: 5, boughSub: 1,
  bgTrees: 36, bgSeg: 9, bgLeafKeep: 0.42, rocks: 70, rockRows: 10,
  heroFern: 84, fern: 190, shrubs: 76, grass: 720, grassBlades: 11, carpet: 460, wort: 64, fallen: 220, rare: 0.8, coils: 18,
  beams: 1, mist: 4, motes: 130, mtCols: 200, mtRows: 32, farTrees: 560, fadeSmall: [8, 14, 4], fadeGrass: [11, 18, 5],
};
const PHONE = { ...LOW, name: 'phone', aniso: 1, shadow: 1536, gx: 108, gz: 132, trunkSeg: 38, trunkRings: 26, bgTrees: 28, bgLeafKeep: 0.36, heroFern: 64, fern: 130, shrubs: 56, grass: 480, carpet: 300, wort: 46, fallen: 150, motes: 80, farTrees: 420, mist: 5 };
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

  const env = { root, terrain, noise, tex, shared, mats, Q, seed, flex, boughs };
  root.add(buildGround(terrain, mats.ground, Q)); await breathe();
  await run(buildTrees(env));
  await run(buildPlants(env));
  buildBoughs(env); await breathe();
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
    vista.update(eye, camera.far);
    renderer.getDrawingBufferSize(size);
    air.moteMat.uniforms.uPx.value = size.y * 0.5 * camera.projectionMatrix.elements[5];
  }

  return {
    spawn: { ...SPAWN },
    height: terrain.height,
    constrain: terrain.constrain,
    update,
    contact: () => Math.min(1, Math.max(flex.rustle, boughs.contact)),
    // ---- optional ----
    camera: { fov: 68, near: 0.06, far: 1100 },
    interactions: {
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
