import * as T from 'three';
import { Noise } from '../valley-01/util.js';
import { makeTextures } from '../valley-01/textures.js';
import { createMaterials, createShared } from '../valley-01/materials.js';
import { buildVista } from '../valley-01/vista.js';
import { districtTrees } from '../valley-sword-01/environment/valley/crowns.js';
import { createEdges } from '../valley-sword-01/edges.js';
import { passage } from './stone.js';
import { nightSky } from './sky.js';
import { colonies, nightLight } from './mushrooms.js';
import { relief, sculpt } from './valley.js';

// The valley's height-to-normal pass wraps indices with a bit mask.
// Keep all of its tile dimensions powers of two.
const detail={
  high:{blades:5050,rockCount:2210,tile:512,bark:512,shadow:3072},
  low:{blades:2950,rockCount:1400,tile:256,bark:256,shadow:1536},
  phone:{blades:1690,rockCount:790,tile:256,bark:256,shadow:1024}
};

function landscape(night,Q,noise,tex,trees,msaa) {
  const scene=new T.Scene(),shared=createShared(tex),mats=createMaterials(tex,shared,Q,msaa);
  const height=relief(noise,night);
  const sun=new T.DirectionalLight(night?0x8db8ff:0xffe6ae,night?1.31:4.7);
  const world={scene,shared,mats,sun,height,Q,night,dir:night?-1:1,water:night?-.52:-Infinity,solids:[]};
  if(night) {
    shared.uFogCool.value.setRGB(.057,.085,.197);
    shared.uFogWarm.value.setRGB(.087,.15,.273);
    shared.uFogP.value.set(.016,.039,0,.26);
    scene.add(sun,new T.HemisphereLight(0x84a8ff,0x645389,.64));
  } else {
    shared.uSunDir.value.set(.8,1,.59).normalize();
    shared.uFogP.value.x=.032;
    shared.uFogCool.value.setRGB(.195,.36,.38);
    sun.position.copy(shared.uSunDir.value).multiplyScalar(44);
    sun.castShadow=true;
    sun.shadow.mapSize.setScalar(Q.shadow);
    sun.shadow.normalBias=.007;
    sun.shadow.bias=-.00005;
    sun.shadow.autoUpdate=false;
    sun.shadow.needsUpdate=true;
    Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:1,far:69});
    sun.shadow.camera.updateProjectionMatrix();
    scene.add(sun,new T.HemisphereLight(0xcfe8ff,0xd4bb9b,1.86));
  }
  sculpt(world,noise,trees);
  return world;
}

function avoid(world,p) {
  for(const [x,z,r] of world.solids) {
    const dx=p.x-x,dz=p.z-z;
    if(Math.abs(dx)>=r||Math.abs(dz)>=r)continue;
    const d=Math.hypot(dx,dz);
    if(!d) { p.x=x+r;continue; }
    if(d<r) {
      p.x=x+dx*r/d;
      p.z=z+dz*r/d;
    }
  }
  const center=world.night?-51:0,r=world.night?61:18;
  const d=Math.hypot(p.x,p.z-center);
  if(d>r) {
    p.x*=r/d;
    p.z=center+(p.z-center)*r/d;
  }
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
  const day=landscape(false,Q,noise,tex,trees,msaa),night=landscape(true,Q,noise,tex,trees,msaa);
  const vista=buildVista({root:day.scene,terrain:{height:day.height,valleyX:()=>0},noise,tex,shared:day.shared,Q,seed});
  const {glow,stamp}=nightLight(night);
  const fruit=colonies(night,tex,stamp);
  const sky=nightSky(night,tex,glow),door=passage(scene,day,night,noise,renderer);
  const entrance={position:new T.Vector3()};

  let here=day,orbit=0,nextCall=0;
  // Match the shared walk's one-use return pose on a detail change. Its
  // coordinates alone cannot say which side the player is exploring.
  const key='shipwreck.night-cave-01.';
  let restore=false;
  try {
    restore=!!sessionStorage.getItem(key+'return')&&sessionStorage.getItem(key+'night')==='yes';
    sessionStorage.removeItem(key+'night');
  }catch{}
  document.getElementById('quality').addEventListener('change',()=>{
    try{sessionStorage.setItem(key+'night',here===night?'yes':'no');}catch{}
  });

  return {
    get spawn() {
      here=restore?night:day;
      restore=false;
      orbit=nextCall=0;
      return {x:0,z:7.6,yaw:0,pitch:.014};
    },
    height:(x,z)=>here.height(x,z),
    constrain(x,z,ox,oz) {
      const p={x,z};
      avoid(here,p);
      door.collide(p,here.dir);
      if(oz*here.dir>=0&&p.z*here.dir<0&&Math.abs(p.x)<1.07)here=here===day?night:day;
      return p;
    },
    afterRender:edges?.draw,
    update(time,dt,camera) {
      const zoom=T.MathUtils.clamp(camera.aspect,.62,1);
      if(camera.zoom!==zoom) {
        camera.zoom=zoom;
        camera.updateProjectionMatrix();
      }
      day.shared.uTime.value=night.shared.uTime.value=time;
      if(here===night) {
        orbit+=dt;
        // The wood's calls give way to a lower two-note echo over the lake.
        if(forest.ctx&&!forest.muted) {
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
      }
      sky(time,orbit,camera);
      vista.update(camera.position,camera.far);
      fruit(camera);
      day.cull(here===day?camera:entrance);
      night.cull(camera);
      door.draw(camera,here,here===day?night:day);
    }
  };
}
