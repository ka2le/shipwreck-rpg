import * as T from 'three';
import { Noise } from '../valley-01/util.js';
import { makeTextures } from '../valley-01/textures.js';
import { createMaterials, createShared } from '../valley-01/materials.js';
import { buildVista } from '../valley-01/vista.js';
import { createEdges } from '../valley-sword-01/edges.js';
import { terrainHeight, woodland } from './grove.js';
import { meadow } from './meadow.js';
import { flowers } from './flowers.js';
import { beetles } from './beetles.js';
import { burrow } from './burrow.js';
import { spawn, walk, collision, positionCamera, sizeAt, inRoom } from './scale.js';

const detail={
  high:{ferns:880,blades:2860,grit:4580,border:1640,tile:512,bark:512,shadow:3072},
  low:{ferns:595,blades:2030,grit:3010,border:853,tile:384,bark:384,shadow:2048},
  phone:{ferns:327,blades:1380,grit:1770,border:520,tile:256,bark:256,shadow:1024}
};

function daylight(scene,renderer,shared,Q) {
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.1;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  shared.uSunDir.value.set(.82,.92,.52).normalize();
  shared.uFogP.value.x=.032;
  shared.uFogCool.value.setRGB(.19,.35,.37);
  const sun=new T.DirectionalLight(0xffe6af,4.7);
  sun.target.position.set(0,0,1.3);
  sun.position.copy(shared.uSunDir.value).multiplyScalar(44).add(sun.target.position);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(Q.shadow);
  sun.shadow.normalBias=.003;
  sun.shadow.bias=-.00005;
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:1,far:69});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun,sun.target,new T.HemisphereLight(0xcfe8ff,0xd4bb9b,1.92));
  const glade=new T.PointLight(0xffe6ae,1.29,2.56);
  glade.position.set(-.04,.59,1.13);
  scene.add(glade);
}

export async function createGrove({scene,renderer,quality,seed,forest}) {
  const Q={name:quality,aniso:4,litter:768,plants:1024,leafTex:512,spray:512,close:true,
    farCell:192,farTrees:380,mtCols:144,mtRows:26,...detail[quality]};
  const noise=Noise(seed);
  const tiles=makeTextures(Q,seed,noise,Q.aniso,{worn:true});
  let tile=tiles.next();
  while(!tile.done) {
    await new Promise(resolve=>setTimeout(resolve,0));
    tile=tiles.next();
  }
  const tex=tile.value;
  const shared=createShared(tex),msaa=renderer.getContextAttributes().antialias;
  const mats=createMaterials(tex,shared,Q,msaa);
  const edges=msaa?null:createEdges(renderer);
  daylight(scene,renderer,shared,Q);
  const height=terrainHeight(noise),solids=[];
  const outside=new T.Group();
  scene.add(outside);
  woodland(outside,mats,tex,Q,seed,noise,height,solids);
  const vista=buildVista({root:outside,terrain:{height,valleyX:()=>0},noise,tex,shared,Q,seed});
  const field=meadow(outside,mats,height,Q);
  flowers(outside,height,solids);
  const bugs=beetles(outside,height,solids);
  // Draw the solid near surfaces before the layered leaves behind them.
  for(const item of outside.children) {
    if(item.material===mats.canopy || item.material===mats.fern) item.renderOrder=2;
    if(item.material===mats.ground) item.renderOrder=1;
  }
  const sight=new T.Frustum(),projection=new T.Matrix4();
  const doorway=new T.Box3(new T.Vector3(-.084,-.01,-.02),new T.Vector3(.084,.24,.02));
  const open=burrow(scene,forest,mats);
  let brushing=0;
  return {
    spawn,advance:walk,constrain:collision(solids),positionCamera,
    contact:()=>brushing,afterRender:edges?.draw,
    height:(x,z)=>height(x,z)+1.62*(sizeAt(x,z)-1),
    update(time,dt,camera) {
      shared.uTime.value=time;
      const {x,z}=camera.position;
      open(x,z,time);
      // Skip the entire grove when the chamber walls hide the doorway.
      outside.visible=!inRoom(x,z) || renderer.shadowMap.needsUpdate ||
        sight.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsBox(doorway);
      brushing=outside.visible?field.contact(x,z):0;
      if(!outside.visible) return;
      field.update(time,camera.position,renderer.shadowMap.needsUpdate);
      bugs(time,camera.position);
      vista.update(camera.position,camera.far);
    }
  };
}
