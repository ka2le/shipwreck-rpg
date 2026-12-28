import * as T from 'three';
import { Noise } from '../valley-01/util.js';
import { makeTextures } from '../valley-01/textures.js';
import { createMaterials, createShared } from '../valley-01/materials.js';
import { buildVista } from '../valley-01/vista.js';
import { createEdges } from '../valley-sword-01/edges.js';
import { woodland } from './grove.js';
import { burrow } from './burrow.js';
import { verge } from './beetles.js';
import { spawn, walk, constrain, positionCamera, sizeAt } from './scale.js';

const detail = {
  high:{plantsAround:1640,tile:512,bark:512,shadow:3072},
  low:{plantsAround:1070,tile:384,bark:384,shadow:2048},
  phone:{plantsAround:650,tile:256,bark:256,shadow:1024}
};

export async function createGrove({scene,renderer,quality,seed,forest}) {
  const Q={name:quality,aniso:4,litter:768,plants:1024,leafTex:256,spray:512,
    farCell:192,farTrees:380,mtCols:144,mtRows:26,...detail[quality]};
  const noise=Noise(seed);
  const tiles=makeTextures(Q,seed,noise,Q.aniso,{worn:true});
  let tile=tiles.next();
  while(!tile.done) {
    await new Promise(resolve=>setTimeout(resolve,0));
    tile=tiles.next();
  }
  const tex=tile.value;
  const shared=createShared(tex);
  shared.uSunDir.value.set(.82,.92,.52).normalize();
  shared.uFogP.value.x=.026;
  const mats=createMaterials(tex,shared,Q,false);
  const edges=renderer.getContextAttributes().antialias ? null : createEdges(renderer);

  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.1;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  const sun=new T.DirectionalLight(0xffe6af,4.79);
  sun.target.position.set(0,0,2.1);
  sun.position.copy(shared.uSunDir.value).multiplyScalar(44).add(sun.target.position);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(Q.shadow);
  sun.shadow.normalBias=.007;
  sun.shadow.bias=-.00015;
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:1,far:69});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun,sun.target,new T.HemisphereLight(0xcfe8ff,0xd4bb9b,2.05));
  const glade=new T.PointLight(0xffe6ae,1.22,1.91);
  glade.position.set(-.04,.59,1.13);
  scene.add(glade);

  const terrain=woodland(scene,mats,tex,Q,seed,noise);
  const vista=buildVista({root:scene,terrain,noise,tex,shared,Q,seed});
  const open=burrow(scene,forest), move=verge(scene);
  return {
    spawn,advance:walk,constrain,positionCamera,
    afterRender:edges?.draw,
    height:(x,z)=>1.62*(sizeAt(x,z)-1),
    update(time,dt,camera) {
      shared.uTime.value=time;
      open(camera.position.z,time);
      move(time,camera.position.z);
      vista.update(camera.position,camera.far);
    }
  };
}
