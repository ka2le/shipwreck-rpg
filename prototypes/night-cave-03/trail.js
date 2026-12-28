import * as T from 'three';
import { Noise, smooth } from '../valley-01/util.js';
import { makeTextures } from '../valley-01/textures.js';
import { createMaterials, createShared } from '../valley-01/materials.js';
import { buildVista } from '../valley-01/vista.js';
import { districtTrees } from '../valley-sword-01/environment/valley/crowns.js';
import { createEdges } from '../valley-sword-01/edges.js';
import { cavern } from './cavern.js';
import { moonlight } from './sky.js';
import { colonies, nightLight } from './mushrooms.js';
import { shore, grove } from './grove.js';

// The valley's height-to-normal pass wraps indices with a bit mask.
// Keep all of its tile dimensions powers of two.
const detail={
  high:{blades:5050,rockCount:2210,tile:512,bark:512,shadow:3072},
  low:{blades:2950,rockCount:1400,tile:256,bark:256,shadow:1536},
  phone:{blades:1690,rockCount:790,tile:256,bark:256,shadow:1024}
};

function sunlight({scene,shared,Q}) {
  const sun=new T.DirectionalLight(0xffe6ae,4.7);
  shared.uSunDir.value.set(.82,1,.65).normalize();
  shared.uFogP.value.x=.026;
  shared.uFogCool.value.setRGB(.195,.36,.38);
  sun.position.copy(shared.uSunDir.value).multiplyScalar(44);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(Q.shadow);
  sun.shadow.normalBias=.007;
  sun.shadow.bias=-.00005;
  sun.shadow.autoUpdate=false;
  sun.shadow.needsUpdate=true;
  Object.assign(sun.shadow.camera,{left:-16,right:16,top:15,bottom:-15,near:1,far:69});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun,new T.HemisphereLight(0xcfe8ff,0xd4bb9b,1.86));
}

export async function createGrove({scene,renderer,quality,seed,forest}) {
  const Q={name:quality,aniso:4,a2c:false,litter:quality==='high'?1024:512,plants:1024,leafTex:512,spray:512,close:true,
    farCell:192,farTrees:390,mtCols:144,mtRows:26,...detail[quality]};
  const noise=Noise(seed);
  const tiles=makeTextures(Q,seed,noise,Q.aniso,{worn:true});
  let tile=tiles.next();
  while(!tile.done) {
    await new Promise(resolve=>setTimeout(resolve,0));
    tile=tiles.next();
  }
  const tex=tile.value;
  const msaa=renderer.getContextAttributes().antialias,edges=msaa?null:createEdges(renderer);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.09;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const trees=districtTrees({Q:{name:Q.name==='high'?'low':'phone'},seed,tex});
  const shared=createShared(tex),mats=createMaterials(tex,shared,Q,msaa);
  const height=shore(noise);
  const world={scene,shared,mats,height,Q,water:-4.8,solids:[],visibility:{value:0}};
  sunlight(world);
  // Keep the distant tree cards beyond the buried vault.
  const treeLine=(x,z)=>Math.abs(x)<26&&z<0&&z>-48?-100:height(x,z);
  const vista=buildVista({root:scene,terrain:{height:treeLine,valleyX:()=>0},noise,tex,shared,Q,seed});
  grove(world,noise,trees);
  const constrain=cavern(world,noise);
  const {glow,stamp}=nightLight(height);
  const sky=moonlight(world,tex,glow);
  colonies(world,tex,stamp);

  let orbit=0,nextCall=0;
  return {
    get spawn() {
      orbit=nextCall=0;
      return {x:0,z:11.6,yaw:0,pitch:.01};
    },
    height,constrain,
    afterRender:edges?.draw,
    update(time,dt,camera) {
      const zoom=T.MathUtils.clamp(camera.aspect,.62,1);
      if(camera.zoom!==zoom) {
        camera.zoom=zoom;
        camera.updateProjectionMatrix();
      }
      shared.uTime.value=time;
      const {x,z}=camera.position;
      const shelter=smooth(4.3,-1.8,z)*(1-smooth(1.6,3,Math.abs(x))*smooth(-3.2,-.4,z));
      // In daylight only the stone is bright enough to see. Details appear
      // gradually as the projecting lip cuts the sun off on the way down.
      world.visibility.value=.001+.999*shelter**3;
      orbit+=dt*shelter;
      if(shelter>.4&&forest.ctx&&!forest.muted) {
        forest.nextCall=forest.ctx.currentTime+3;
        if(orbit>nextCall) {
          const pan=.69*Math.sin(orbit*2.7);
          for(const [delay,gain] of [[0,.027],[.81,.009]]) {
            forest.sound(true,pan,delay,.48,389,351,gain);
            forest.sound(true,-pan,delay+.52,.93,285,252,gain);
          }
          nextCall=orbit+9+2*Math.cos(orbit);
        }
      }
      sky(orbit);
      vista.update(camera.position,camera.far);
    }
  };
}
