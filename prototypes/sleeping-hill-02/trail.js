import * as T from 'three';
import { advance } from '../../shared/walk.js';
import { Noise } from '../valley-01/util.js';
import { makeTextures } from '../valley-01/textures.js';
import { createShared, createMaterials } from '../valley-01/materials.js';
import { buildVista } from '../valley-01/vista.js';
import { buildAtmosphere } from '../valley-01/atmosphere.js';
import { FlexField } from '../valley-01/interaction.js';
import { paintWild } from '../valley-sword-01/environment/atlas.js';
import { saplings } from '../looped-hill-01/forest.js';
import { breathing, landscape } from './land.js';
import { woodland, treeline } from './wood.js';
import { tarns } from './water.js';

const detail={
  high:{tile:512,plants:1536,litter:1024,wild:1536,shadow:3072,tufts:33000,blades:12,beds:780,farTrees:1700,mtCols:236,step:.21,mirror:640},
  low:{tile:256,plants:1024,litter:768,wild:1024,shadow:1280,tufts:17600,blades:7,beds:540,farTrees:1130,mtCols:194,step:.32,mirror:320},
  phone:{tile:256,plants:768,litter:512,wild:768,shadow:1024,tufts:13200,blades:7,beds:410,farTrees:820,mtCols:149,step:.34,mirror:0}
};

async function paint(Q,seed,noise) {
  const tiles=makeTextures(Q,seed,noise,Q.aniso,{worn:true});
  for(let tile=tiles.next();;tile=tiles.next()) {
    if(tile.done) return {...tile.value,wild:paintWild(Q.wild,seed,Q.aniso)};
    await new Promise(resolve=>setTimeout(resolve,0));
  }
}

function light(scene,renderer,shared,Q) {
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.09;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.type=T.PCFShadowMap;
  scene.fog=new T.FogExp2(0xacc6c7,.018);
  const sun=new T.DirectionalLight(0xffe6bf,5.68);
  sun.target.position.set(0,8,7);
  sun.position.copy(shared.uSunDir.value).multiplyScalar(94).add(sun.target.position);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(Q.shadow);
  sun.shadow.normalBias=.043;
  sun.shadow.bias=-.00043;
  Object.assign(sun.shadow.camera,{left:-42,right:42,top:40,bottom:-40,near:1,far:182});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun,sun.target,new T.HemisphereLight(0xd2ecff,0xa59162,2.01));
}

// Reserve the walkable circle for modelled trees. Place the nearer flat
// trees on the hillside behind the trail, where the original grove ends.
function distance(env) {
  const vista=buildVista(env);
  const cards=env.root.getObjectByName('valley-forest'), m=new T.Matrix4();
  for(let i=0;i<cards.count;i++) {
    cards.getMatrixAt(i,m);
    const x=m.elements[12],z=m.elements[14];
    if(Math.hypot(x,z)>62) continue;
    const south=97+z*.53;
    m.setPosition(x,env.terrain.height(x,south)-.6,south);
    cards.setMatrixAt(i,m);
  }
  buildAtmosphere(env);
  return vista;
}

export async function createGrove({scene,renderer,quality,seed,forest,shoreline,scenery=tarns,detailOverrides}) {
  const Q={name:quality,aniso:4,a2c:false,bark:128,leafTex:384,spray:256,fadeSmall:[10,19,4],
    fadeGrass:quality==='high'?[18,30,4]:[14,24,4],farCell:256,mtRows:38,beams:1,mist:6,motes:115,...detail[quality],...detailOverrides};
  const noise=Noise(seed);
  const [tex,trees,plates]=await Promise.all([paint(Q,seed,noise),saplings(),treeline()]);
  const shared=createShared(tex), flex=new FlexField();
  shared.uField.value=flex.texture;
  shared.uFieldR.value.copy(flex.rect);
  shared.uFogP.value.x=.012;
  const mats=createMaterials(tex,shared,Q,false);
  light(scene,renderer,shared,Q);
  const terrain=landscape(scene,noise,mats.ground,Q.step,shoreline);
  const env={root:scene,renderer,terrain,Q,seed,noise,tex,shared,mats};
  const wood=woodland(env,trees,plates), water=scenery(env), vista=distance(env);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pose, breath=0, shadowAt=-1, inhale, rumble;
  const height=(x,z)=>terrain.height(x,z)+breath*terrain.swell(x,z);
  return {
    spawn:{x:0,z:34,pitch:.225},height,constrain:wood.constrain,
    advance:(p,world,side,forward,dt,bob)=>advance(p,world,side,forward,dt,bob,4.1),
    positionCamera(camera,p) {
      pose=p;
      camera.layers.enable(1);
      const fov=T.MathUtils.clamp(78/camera.aspect,65,112);
      if(camera.fov!==fov) {
        camera.fov=fov;
        camera.updateProjectionMatrix();
      }
    },
    update(time,dt,camera) {
      shared.uTime.value=time;
      const swell=breathing(time), next=swell*(reduced?.45:1);
      // Walking smooths over small bumps, but the rise under the player
      // must arrive on the exact same frame as the surrounding stones.
      pose.y+=(next-breath)*terrain.swell(pose.x,pose.z);
      camera.position.y=pose.y+pose.bob;
      breath=next;
      terrain.move(breath);
      wood.move(breath,camera.position);
      water(breath,camera.position);
      flex.update(dt,pose.x,pose.z);
      if(Math.abs(shadowAt-breath)>(quality==='high'?.007:.027)){
        renderer.shadowMap.needsUpdate=true;
        shadowAt=breath;
      }
      vista.update(camera.position,camera.far);
      if(forest.ctx && !forest.muted) {
        inhale??=forest.layer(381,0,0,-.04);
        rumble??=forest.layer(100,0,0,.03);
        const now=forest.ctx.currentTime;
        const flow=Math.sin(Math.PI*swell);
        inhale.setTargetAtTime(flow*(time%9.7<4?.19:.075),now,.2);
        rumble.setTargetAtTime(flow*(time%9.7<4?.44:1.04),now,.32);
      }
    }
  };
}
