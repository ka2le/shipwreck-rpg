import { Frustum, MathUtils, Matrix4, Sphere, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createWildlife as grazers, inGrove, limitMaps, release } from '../../living-grove-01/wildlife/index.js';
import { bloomRig } from './bloom-rig.js';
import { createMeal, silverfish } from './meal.js';
import bloomUrl from '../../pelican-bloom-01/model/pelican-bloom.glb?url';
import { plantBloom, scale } from './rosette.js';
import { SIGHT, dissolve } from './sight.js';
import { farther } from '../../../game/wildlife/distant.js';
import { arrive, plainBones } from '../../../game/wildlife/arrive.js';

// The bloom by the waterfall has open sky over the pool, in full view of the trail. Fish reach it from there.
// Those under the trees and along the shore get none.
const POOL={x:.43,z:-.9};

export function createWildlife(options) {
  const {quality, renderer, scene, shared} = options;
  const snails = grazers({...options, residentPads:['snails']});
  const bed = plantBloom(options);
  const {x,y,z} = bed.pad.position;
  const eye = new Vector3(), vp = new Matrix4(), frustum = new Frustum();
  const bounds = new Sphere(new Vector3(x,y+.33*scale,z), .66*scale);
  const { bloom:far, large } = SIGHT[quality] ?? SIGHT.low;
  const coverage = {value:0}, dew = new Set();
  let status='waiting', distance=Infinity, seconds=0, motion, flower, plain, disposed=false;
  bed.pad.visible=false;

  async function load(camera) {
    status='loading';
    const gltf=await new GLTFLoader().loadAsync(bloomUrl);
    if (!disposed) await limitMaps(gltf.scene,quality);
    if (disposed) return release(gltf.scene);
    flower=gltf.scene;
    plainBones(flower);
    flower.scale.setScalar(scale);
    flower.traverse(mesh=>{
      if (!mesh.isMesh) return;
      mesh.receiveShadow=true;
      inGrove(mesh.material,shared,coverage);
      if (mesh.material.name==='Dew') dew.add(mesh.material);
    });
    bed.pad.add(flower);
    plain=farther(flower,large);
    bed.pad.traverse(o=>{ if(o.name==='bloom ground') dissolve(o.material,coverage); });
    motion=bloomRig(gltf,bed.pad,options);
    motion.place('waterfall-bloom');
    flower.visible=false;
    await arrive(flower,{renderer,camera,scene});
    if (disposed) return;
    motion.meal=createMeal(motion,silverfish(scene,shared),POOL);
    status='ready';
  }

  function update(time,dt,camera) {
    snails.update(time,dt,camera);
    camera.getWorldPosition(eye);
    distance=Math.hypot(x-eye.x,z-eye.z);
    if (status==='waiting' && distance<far+11) load(camera).catch(error=>{
      status='failed';
      if (!disposed) options.onModelError(error,'pelican bloom');
    });
    bed.pad.visible=distance<far;
    if (status!=='ready') return;
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    flower.visible=bed.pad.visible && frustum.intersectsSphere(bounds);
    if (!flower.visible && distance>10) return;
    coverage.value=1-MathUtils.smoothstep(distance,.76*far,far);
    for (const material of dew) material.visible=distance<(quality==='phone' ? 7 : 12);
    plain.at(distance);
    motion.update(dt);
    seconds+=dt;
  }

  return {
    update,
    constrain(x,z) {
      const p=bed.constrain(x,z);
      return snails.constrain(p.x,p.z);
    },
    state() {
      return {...snails.state(), bloom:{x,y,z,scale,status,distance,seconds,
        visible:!!flower?.visible, motion:motion?.state(), meal:motion?.meal?.state()}};
    },
    dispose() {
      disposed=true;
      motion?.leave();
      motion?.meal?.dispose();
      plain?.dispose();
      if (flower) release(flower);
      bed.dispose();
      snails.dispose();
    }
  };
}
