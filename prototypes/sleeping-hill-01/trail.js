import * as T from 'three';
import { Noise, smooth } from '../valley-01/util.js';
import { makeTextures } from '../valley-01/textures.js';
import { createShared, createMaterials } from '../valley-01/materials.js';
import { buildVista } from '../valley-01/vista.js';
import { saplings } from '../looped-hill-01/forest.js';
import { hillside, lift } from './hillside.js';
import { eyelid } from './eyelid.js';

const detail = {
  high:{tile:512,plants:1536,shadow:2048,ferns:620,grass:5200,farTrees:860,mtCols:214},
  low:{tile:256,plants:1024,shadow:1280,ferns:435,grass:3400,farTrees:630,mtCols:163},
  phone:{tile:256,plants:768,shadow:768,ferns:280,grass:1800,farTrees:370,mtCols:127}
};

async function paint(Q,seed,noise) {
  const tiles = makeTextures(Q,seed,noise,Q.aniso,{worn:true});
  for(let tile=tiles.next();;tile=tiles.next()) {
    if(tile.done)return tile.value;
    await new Promise(resolve=>setTimeout(resolve,0));
  }
}

export async function createGrove({scene,renderer,quality,seed,forest}) {
  const Q = {name:quality,aniso:4,bark:128,litter:512,leafTex:256,spray:256,
    farCell:192,mtRows:36,...detail[quality]};
  const noise = Noise(seed);
  const [tex,trees] = await Promise.all([paint(Q,seed,noise),saplings()]);
  const shared = createShared(tex);
  shared.uSunDir.value.set(-.56,.83,.94).normalize();
  shared.uFogP.value.x=.012;
  const mats = createMaterials(tex,shared,Q,false);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.07;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.type=T.PCFShadowMap;
  scene.fog=new T.FogExp2(0xacc6c7,.018);
  const sun = new T.DirectionalLight(0xffe6bf,4.23);
  sun.target.position.set(0,11,11);
  sun.position.copy(shared.uSunDir.value).multiplyScalar(86).add(sun.target.position);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(Q.shadow);
  sun.shadow.normalBias=.035;
  sun.shadow.bias=-.00031;
  Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:162});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun,sun.target,new T.HemisphereLight(0xd2ecff,0xd3c8a9,2.1));

  const terrain=hillside(scene,noise,mats,Q,trees);
  const face=eyelid(scene,noise,tex,mats);
  const vista=buildVista({root:scene,terrain,noise,tex,shared,Q,seed});
  // The valley's distant tree cards begin at 29 m, inside our starting view.
  const cards=scene.getObjectByName('valley-forest');
  const matrix=new T.Matrix4();
  let count=0;
  for(let i=0;i<cards.count;i++) {
    cards.getMatrixAt(i,matrix);
    if(Math.abs(matrix.elements[12])>22 || matrix.elements[14]<-26) {
      cards.setMatrixAt(count++,matrix);
    }
  }
  cards.count=count;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let breath=0, pose, inhale, rumble, shadowAt=-1;
  const height = (x,z)=>terrain.height(x,z)+breath*lift(x,z);
  return {
    spawn:{x:0,z:34,pitch:.255},height,constrain:terrain.constrain,
    positionCamera(camera,p) {
      pose=p;
      // Frame the width of the ridge on narrow portrait screens.
      const fov=T.MathUtils.clamp(80/camera.aspect,68,124);
      if(camera.fov!==fov) {
        camera.fov=fov;
        camera.updateProjectionMatrix();
      }
    },
    update(time,dt,camera) {
      // Short intake, long release, stillness before the next breath.
      const phase=time%9.7;
      const swell=smooth(0,3.8,phase)-smooth(4.05,9.3,phase);
      breath=swell*(reduced?.45:1);
      terrain.move(breath);
      face.position.y=lift(0,-10)*breath;
      pose.y=height(pose.x,pose.z)+1.62;
      camera.position.y=pose.y+pose.bob;
      if(Math.abs(shadowAt-breath)>(quality==='high'?.012:.047)){
        renderer.shadowMap.needsUpdate=true;
        shadowAt=breath;
      }
      vista.update(camera.position,camera.far);
      if(forest.ctx && !forest.muted) {
        inhale??=forest.layer(381,0,0,-.04);
        rumble??=forest.layer(100,0,0,.03);
        const now=forest.ctx.currentTime;
        const flow=Math.sin(Math.PI*swell);
        inhale.setTargetAtTime(flow*(phase<4?.19:.075),now,.2);
        rumble.setTargetAtTime(flow*(phase<4?.44:1.04),now,.32);
      }
    }
  };
}
