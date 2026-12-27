import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AIR } from '../../valley-01/materials.js';
import { makeHabitats } from './habitats.js';
import { createMotion as mole } from '../motion-mole/index.js';
import { createMotion as bloom } from '../motion-bloom/index.js';
import { createMotion as snail } from '../motion-snail/index.js';
import { createMotion as rat } from '../motion-rat/index.js';
import { createMotion as vent } from '../motion-vent/index.js';
import wreckMole from '../../wreck-mole-01/model/wreck-mole.glb?url';
import pelicanBloom from '../../pelican-bloom-01/model/pelican-bloom.glb?url';
import amber from '../../reef-snail-01/model/reef-snail.glb?url';
import turquoise from '../../reef-snail-01/model/reef-snail-turquoise.glb?url';
import octoRat from '../../octo-rat-02/model/octo-rat-game.glb?url';
import parent from '../../ventback-02/model/ventback.glb?url';
import clutch from '../../ventback-02/model/clutch.glb?url';

// Draw distances are specific to the silhouettes, in metres. The two grazers
// occupy different tracks on one rock. Positive X is forward on both shells.
const residents = [
  { variant:'mole', url:wreckMole, animate:mole, scale:2.45, far:12, radius:.8 },
  { variant:'bloom', url:pelicanBloom, animate:bloom, scale:1.18, far:16, radius:1 },
  { variant:'amber', pad:'snails', url:amber, animate:snail, scale:3.38,
    x:-.51, z:.14, yaw:-1.27, far:13, radius:.6 },
  { variant:'turquoise', pad:'snails', url:turquoise, animate:snail, scale:3.28,
    x:.54, z:-.079, yaw:-1.08, far:13, radius:.6 },
  { variant:'rat', url:octoRat, animate:rat, scale:1, far:18, radius:2.5 },
  { variant:'vent', pad:'ventback', url:parent, prop:clutch, animate:vent, scale:1,
    far:34, radius:5.2 },
];

// Keep the PBR materials, the model's alpha masks and the grove's directional mist.
// The distance fade uses coverage so the opaque parts keep writing depth.
export function inGrove(material, shared, coverage) {
  const coat = ['Pelage','Guard hairs','Wet underfur','Gold guard hairs','Fibres','Tactile whiskers'].includes(material.name);
  material.customProgramCacheKey = () => coat ? 'grove-fur' : 'grove-animal';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared, { uCoverage: coverage });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        ${AIR}
        uniform float uCoverage;`)
      .replace('#include <alphatest_fragment>', `
        #include <alphatest_fragment>
        float noise = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
        if (noise > uCoverage) discard;`)
      .replace('#include <lights_fragment_end>', `
        #include <lights_fragment_end>
        // A broad reflection of the clearing gives damp surfaces shape even
        // beneath a shadow. Reuse the grove's sky colour without a cubemap.
        vec3 eye = normalize(vViewPosition);
        vec3 skyDir = reflect(-eye,normal)*mat3(viewMatrix);
        float grazing = pow(1.-saturate(dot(eye,normal)),3.);
        vec3 skylight = mix(vec3(.045,.037,.018),uFogCool,smoothstep(-.4,.74,skyDir.y));
        vec3 spec = mix(vec3(.04),diffuseColor.rgb,metalnessFactor);
        reflectedLight.indirectSpecular += skylight*(spec+grazing*.18)*(1.-roughnessFactor*.55);
        reflectedLight.indirectDiffuse += diffuseColor.rgb*.14*(1.-metalnessFactor);
      `)
      .replace('#include <tonemapping_fragment>', `
        ${coat ? `// Soften isolated subpixel highlights on the fine gold tips.
        gl_FragColor.rgb /= 1.+5.7*max(max(gl_FragColor.r,gl_FragColor.g),gl_FragColor.b);` : ''}
        vec3 wp = cameraPosition - vViewPosition*mat3(viewMatrix);
        gl_FragColor.rgb = groveAir(gl_FragColor.rgb, wp);
        #include <tonemapping_fragment>`);
  };
}

function textures(group) {
  const maps = new Set();
  group.traverse(o => {
    if (o.material) for (const map of Object.values(o.material)) if (map?.isTexture) maps.add(map);
  });
  return maps;
}

// Both snail shells and the flower carry 2K inspection maps. Resize decoded
// images before uploading them on smaller displays, preserving their aspect.
export async function limitMaps(group, quality) {
  if (quality==='high' || !globalThis.createImageBitmap) return;
  const max = quality==='phone' ? 512 : 1024;
  for (const map of textures(group)) {
    const image = map.image;
    const ratio = max / Math.max(image.width, image.height);
    if (ratio>=1) continue;
    try {
      map.image = await createImageBitmap(image, {
        resizeWidth: Math.round(image.width*ratio), resizeHeight: Math.round(image.height*ratio),
        resizeQuality:'high', colorSpaceConversion:'none', premultiplyAlpha:'none'
      });
      map.needsUpdate = true;
      image.close?.();
    } catch { /* Older browsers can keep the original map. */ }
  }
}

export function release(group) {
  group.removeFromParent();
  for (const map of textures(group)) {
    map.dispose();
    if (!map.userData.lent) map.image?.close?.(); // others may still wear it
  }
  const resources = new Set();
  group.traverse(o => {
    if (o.geometry) resources.add(o.geometry);
    if (o.material) resources.add(o.material);
    if (o.skeleton) resources.add(o.skeleton);
  });
  resources.forEach(o => o.dispose());
}

function place(spec, pad, quality) {
  const root = new T.Group();
  root.name = 'Habitat • '+spec.variant;
  root.position.set(spec.x || 0, 0, spec.z || 0);
  root.rotation.y = spec.yaw || 0;
  root.scale.setScalar(spec.scale);
  root.visible = false;
  pad.add(root);
  const origin = root.getWorldPosition(new T.Vector3());
  const inverse = root.matrixWorld.clone().invert();
  const bounds = new T.Sphere(origin.clone(), spec.radius);
  bounds.center.y += spec.variant==='vent' ? 1.6 : .18;
  return { ...spec, root, origin, inverse, bounds,
    far: spec.far*(quality==='phone' ? .82 : 1),
    status:'waiting', distance:Infinity, time:0, coverage:{value:0}, details:[] };
}

export function createWildlife(options) {
  const {scene, renderer, quality, shared} = options;
  const habitat = makeHabitats(options);
  const actors = residents.filter(spec => habitat.pads[spec.pad || spec.variant])
    .map(spec => place(spec, habitat.pads[spec.pad || spec.variant], quality));
  const loader = new GLTFLoader(), frustum = new T.Frustum(), vp = new T.Matrix4();
  const eye = new T.Vector3(), localEye = new T.Vector3();
  let disposed = false, loading = 0;

  async function load(actor, camera) {
    actor.status = 'loading';
    loading++;
    const {root, variant, scale} = actor;
    try {
      const gltf = await loader.loadAsync(actor.url);
      root.add(gltf.scene);
      if (actor.prop && !disposed) root.add((await loader.loadAsync(actor.prop)).scene);
      if (!disposed) await limitMaps(root,quality);
      if (disposed) return;
      root.traverse(o => {
        if (!o.isMesh) return;
        const m = o.material;
        o.receiveShadow = true;
        inGrove(m,shared,actor.coverage);
        if (['Pelage','Guard hairs','Gold guard hairs','Dew','Tide-worn scales'].includes(m.name)) {
          actor.details.push(m);
        }
      });
      actor.motion = actor.animate({root,gltf,variant,scale,quality});
      root.updateMatrixWorld(true);
      // Start compilation during the approach, before these shaders are visible.
      renderer.compile(root,camera,scene);
      actor.status = 'ready';
    } catch (error) {
      actor.status = 'failed';
      if(options.onModelError) options.onModelError(error,variant==='bloom'?'pelican bloom':variant+' reef snail');
      else console.error('Grove wildlife',variant,error);
    } finally {
      loading--;
      if (disposed || actor.status==='failed') release(root);
    }
  }

  function update(_time, dt, camera) {
    if (disposed) return;
    camera.getWorldPosition(eye);
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp);
    for (const pad of Object.values(habitat.pads)) {
      pad.visible = eye.z < -11 && pad.position.distanceToSquared(eye) < 44*44;
    }
    let next;
    for (const actor of actors) {
      const {root, origin, far, coverage} = actor;
      const d = actor.distance = Math.hypot(origin.x-eye.x,origin.z-eye.z);
      if (actor.status==='waiting' && d < far+22 && (!next || d<next.distance)) next = actor;
      if (actor.status!=='ready') continue;
      root.visible = root.parent.visible && d<far && frustum.intersectsSphere(actor.bounds);
      if (!root.visible && d>Math.min(far,10)) continue;
      coverage.value = 1 - T.MathUtils.smoothstep(d,.77*far,far);
      for (const m of actor.details) m.visible = d < (quality==='phone' ? 3.8 : 6);
      localEye.copy(eye).applyMatrix4(actor.inverse);
      actor.motion.update(dt,d,localEye);
      actor.time += dt;
    }
    // Nothing downloads while the player is still looking at the opening.
    if (next && loading < (quality==='phone' ? 1 : 2)) load(next,camera);
  }

  function state() {
    return Object.fromEntries(actors.map(a => [a.variant, {
      x:a.origin.x, y:a.origin.y, z:a.origin.z, scale:a.scale, status:a.status,
      distance:a.distance, visible:a.root.visible, seconds:a.time, motion:a.motion?.state?.()
    }]));
  }

  function dispose() {
    disposed = true;
    for (const a of actors) {
      if (a.status==='loading') a.root.removeFromParent();
      if (a.status!=='ready') continue;
      a.motion.dispose?.();
      release(a.root);
    }
    habitat.dispose();
  }
  return {update, constrain:habitat.constrain, state, dispose};
}
