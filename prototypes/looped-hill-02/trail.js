import * as T from 'three';
import { Noise } from '../valley-01/util.js';
import { makeTextures } from '../valley-01/textures.js';
import { createShared, createMaterials } from '../valley-01/materials.js';
import { paintWild } from '../valley-sword-01/environment/atlas.js';
import { createEdges } from '../valley-sword-01/edges.js';
import { saplings, plant } from '../looped-hill-01/forest.js';
import { walker } from '../looped-hill-01/profile.js';
import { formation } from './ridge.js';
import { coppice } from './wood.js';
import { valley } from './valley.js';

const detail={
  high:{tile:512,plants:1536,litter:1024,wild:1536,shadow:3072,grass:5200,farTrees:1800,mtCols:270},
  low:{tile:256,plants:1024,litter:768,wild:1024,shadow:2048,grass:3200,farTrees:1220,mtCols:192},
  phone:{tile:256,plants:768,litter:512,wild:768,shadow:1024,grass:1800,farTrees:750,mtCols:142}
};

async function paint(Q,seed,noise) {
  const tiles=makeTextures(Q,seed,noise,Q.aniso,{worn:true});
  for(let tile=tiles.next();;tile=tiles.next()) {
    if(tile.done) return {...tile.value,wild:paintWild(Q.wild,seed,Q.aniso)};
    await new Promise(resolve=>setTimeout(resolve,0));
  }
}

function light(scene,renderer,shared,Q) {
  shared.uSunDir.value.set(.82,.56,.73).normalize();
  shared.uFogCool.value.setRGB(.16,.33,.41);
  shared.uFogWarm.value.setRGB(.94,.69,.41);
  shared.uFogP.value.set(.008,.015,0,.17);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.07;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  scene.fog=new T.FogExp2(0x9dbfc7,.006);
  const sun=new T.DirectionalLight(0xffdb9c,5.25);
  sun.target.position.set(0,12,0);
  sun.position.copy(shared.uSunDir.value).multiplyScalar(80).add(sun.target.position);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(Q.shadow);
  sun.shadow.normalBias=.036;
  sun.shadow.bias=-.00032;
  Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:1,far:155});
  sun.shadow.camera.updateProjectionMatrix();
  // Light bounced off the meadow grazes the underside of the curl.
  const bounce=new T.DirectionalLight(0xffdeb4,1.66);
  bounce.position.set(-.6,-.72,.76);
  scene.add(sun,sun.target,bounce,new T.HemisphereLight(0xc3e6ff,0xa6a7a5,2));
}

export async function createGrove({scene,renderer,quality,seed}) {
  const Q={name:quality,aniso:4,bark:256,leafTex:256,spray:256,fadeSmall:[13,22,4],
    fadeGrass:[18,29,4],farCell:256,mtRows:42,beams:1,mist:5,motes:145,...detail[quality]};
  const noise=Noise(seed);
  const [tex,trees]=await Promise.all([paint(Q,seed,noise),saplings()]);
  const shared=createShared(tex);
  light(scene,renderer,shared,Q);
  const mats=createMaterials(tex,shared,Q,false);
  const env={root:scene,renderer,tex,noise,shared,mats,seed,Q};
  const trunks=plant(scene,trees,mats,Q);
  const foliage=coppice(env,trunks);
  formation(env,trunks,foliage);
  foliage.finish();
  const vista=valley(env);
  const edges=renderer.getContextAttributes().antialias ? null : createEdges(renderer);
  return {
    ...walker(trunks),
    update(time,dt,camera) {
      shared.uTime.value=time;
      foliage.update(camera.position);
      vista(camera);
    },
    afterRender:edges?.draw
  };
}
