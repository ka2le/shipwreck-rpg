import { Frustum, MathUtils, Matrix4, Sphere, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createWildlife as grazers, inGrove, limitMaps, release } from '../../../prototypes/living-grove-01/wildlife/index.js';
import { createMotion } from '../../../prototypes/living-grove-01/motion-bloom/index.js';
import bloomUrl from '../../../prototypes/pelican-bloom-01/model/pelican-bloom.glb?url';
import { clearance, plantBloom, scale } from './rosette.js';

export function createWildlife(options) {
  const {quality, renderer, scene, shared} = options;
  const snails = grazers({...options, residentPads:['snails']});
  const bed = plantBloom(options);
  const {x,y,z} = bed.pad.position;
  const eye = new Vector3(), vp = new Matrix4(), frustum = new Frustum();
  const bounds = new Sphere(new Vector3(x,y+.33*scale,z), .66*scale);
  const far = quality==='phone' ? 22 : 29;
  const coverage = {value:0}, dew = new Set();
  let status='waiting', distance=Infinity, seconds=0, motion, flower, disposed=false;
  bed.pad.visible=false;

  async function load(camera) {
    status='loading';
    const gltf=await new GLTFLoader().loadAsync(bloomUrl);
    if (!disposed) await limitMaps(gltf.scene,quality);
    if (disposed) return release(gltf.scene);
    flower=gltf.scene;
    flower.scale.setScalar(scale);
    flower.traverse(mesh=>{
      if (!mesh.isMesh) return;
      mesh.receiveShadow=true;
      inGrove(mesh.material,shared,coverage);
      if (mesh.material.name==='Dew') dew.add(mesh.material);
    });
    motion=createMotion({gltf});
    bed.pad.add(flower);
    renderer.compile(flower,camera,scene);
    status='ready';
  }

  function update(time,dt,camera) {
    snails.update(time,dt,camera);
    camera.getWorldPosition(eye);
    distance=Math.hypot(x-eye.x,z-eye.z);
    if (status==='waiting' && distance<40) load(camera).catch(error=>{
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
    // Keep the original step-in and step-back distances measured from
    // the leaf tips, not from the centre of the larger dome.
    motion.update(dt,distance-clearance+.88);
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
        visible:!!flower?.visible, motion:motion?.state()}};
    },
    dispose() {
      disposed=true;
      if (flower) release(flower);
      bed.dispose();
      snails.dispose();
    }
  };
}
