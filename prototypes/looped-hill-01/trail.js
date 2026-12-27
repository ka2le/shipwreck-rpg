import * as T from 'three';
import { Noise } from '../valley-01/util.js';
import { makeTextures } from '../valley-01/textures.js';
import { createMaterials, createShared } from '../valley-01/materials.js';
import { buildVista } from '../valley-01/vista.js';
import { walker, width } from './profile.js';
import { land } from './terrain.js';
import { saplings, plant } from './forest.js';

const detail = {
  high: {tile:512,plants:1536,shadow:3072,grass:7100,farTrees:1100,mtCols:242},
  low: {tile:256,plants:1024,shadow:2048,grass:4400,farTrees:740,mtCols:189},
  phone: {tile:256,plants:768,shadow:1024,grass:2600,farTrees:480,mtCols:130}
};

async function paint(Q,seed,noise) {
  const tiles = makeTextures(Q,seed,noise,Q.aniso,{worn:true});
  for (let tile=tiles.next();;tile=tiles.next()) {
    if (tile.done) return tile.value;
    await new Promise(resolve=>setTimeout(resolve,0));
  }
}

export async function createGrove({scene,renderer,quality,seed}) {
  const Q = {name:quality,aniso:4,bark:128,litter:512,leafTex:256,spray:256,
    farCell:192,mtRows:36,...detail[quality]};
  const noise = Noise(seed);
  const [tex, trees] = await Promise.all([paint(Q,seed,noise),saplings()]);
  const shared = createShared(tex);
  shared.uSunDir.value.set(.82,.83,.66).normalize();
  shared.uFogP.value.x = .008;
  const mats = createMaterials(tex,shared,Q,false);

  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.09;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  scene.fog=new T.FogExp2(0xc9d8db,.009);
  const sun = new T.DirectionalLight(0xffe6bc,4.35);
  sun.target.position.set(0,12,0);
  sun.position.copy(shared.uSunDir.value).multiplyScalar(80).add(sun.target.position);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(Q.shadow);
  sun.shadow.normalBias=.047;
  sun.shadow.bias=-.00038;
  Object.assign(sun.shadow.camera,{left:-39,right:39,top:39,bottom:-39,near:1,far:155});
  sun.shadow.camera.updateProjectionMatrix();
  const sky = new T.HemisphereLight(0xd2ecff,0xd3c8a9,2.4);
  scene.add(sun,sun.target,sky);

  const terrain=land(scene,noise,tex,mats,Q);
  const trunks=plant(scene,trees,mats,Q);
  const vista=buildVista({root:scene,terrain,noise,tex,shared,Q,seed});
  // Keep the establishing view outside the forest. Once the walk starts,
  // the trees that would otherwise block that view fill the valley again.
  const forest=scene.getObjectByName('valley-forest');
  const foreground=[], background=[];
  for(let i=0;i<forest.count;i++) {
    const m=new T.Matrix4();
    forest.getMatrixAt(i,m);
    (m.elements[12]>width+6 ? foreground : background).push(m);
  }
  [...background,...foreground].forEach((m,i)=>forest.setMatrixAt(i,m));
  // The original grove has one gap. Here the opposite skyline becomes the
  // focal point halfway around the hill, when the player is upside down.
  const mountains=scene.getObjectByName('mountains');
  for (const turn of [-1,1]) {
    const peaks=mountains.clone();
    peaks.rotation.y=turn*2*Math.PI/3;
    mountains.parent.add(peaks);
  }
  return {
    ...walker(trunks),
    update(time,dt,camera) {
      shared.uTime.value=time;
      forest.count=background.length+(camera.position.x>width ? 0 : foreground.length);
      vista.update(camera.position,camera.far);
    }
  };
}
