import { MathUtils } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { inGrove, limitMaps, release } from '../living-grove-01/wildlife/index.js';
import { bloomRig } from '../valley-sword-01/wildlife/bloom-rig.js';
import { plantBloom, scale } from '../valley-sword-01/wildlife/rosette.js';
import bloomUrl from '../pelican-bloom-01/model/pelican-bloom.glb?url';

// Keep the same ground, rig and material response as the waterfall encounter.
// Load the only resident before Enter becomes available.
export async function plant(options) {
  const {quality, shared}=options;
  const bed=plantBloom(options);
  const gltf=await new GLTFLoader().loadAsync(bloomUrl).catch(error=>{
    throw Object.assign(error,{model:'pelican plant'});
  });
  const flower=gltf.scene, coverage={value:1};
  await limitMaps(flower,quality);
  flower.scale.setScalar(scale);
  flower.traverse(mesh=>{
    if (!mesh.isMesh) return;
    mesh.receiveShadow=true;
    inGrove(mesh.material,shared,coverage);
  });
  bed.pad.add(flower);
  const motion=bloomRig(gltf,bed.pad,options);
  motion.place('waterfall-bloom');
  const {x,y,z}=bed.pad.position;
  const far=quality==='phone'?22:29;
  let distance;
  return {
    update(time,dt,camera) {
      distance=Math.hypot(x-camera.position.x,z-camera.position.z);
      bed.pad.visible=distance<far;
      coverage.value=1-MathUtils.smoothstep(distance,.76*far,far);
      if (bed.pad.visible) motion.update(dt);
    },
    constrain:bed.constrain,
    state:()=>({bloom:{x,y,z,scale,status:'ready',visible:bed.pad.visible,distance,motion:motion.state()}}),
    dispose() {
      motion.leave();
      release(flower);
      bed.dispose();
    }
  };
}
