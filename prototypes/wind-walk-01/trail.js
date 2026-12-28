import * as T from 'three';
import { Noise, smooth } from '../valley-01/util.js';
import { makeTextures } from '../valley-01/textures.js';
import { createShared, createMaterials } from '../valley-01/materials.js';
import { buildVista } from '../valley-01/vista.js';
import { buildAtmosphere } from '../valley-01/atmosphere.js';
import { FlexField } from '../valley-01/interaction.js';
import { paintWild } from '../valley-sword-01/environment/atlas.js';
import { surroundings } from '../valley-sword-01/environment/leaf.js';
import { createEdges } from '../valley-sword-01/edges.js';
import { saplings } from '../looped-hill-01/forest.js';
import { treeline } from '../sleeping-hill-02/wood.js';
import { crossing, spawn, windSpeed } from './current.js';
import { cliffs, stone, rapids } from './ravine.js';
import { groves, beds } from './groves.js';
import { fallingLeaves } from './leaves.js';

const detail={
  high:{tile:512,plants:1536,litter:1024,wild:1536,shadow:3072,tufts:11400,treeRange:28,farTrees:2200,mtCols:285,step:.27,density:1.16},
  low:{tile:256,plants:1024,litter:768,wild:1024,shadow:1536,tufts:7200,treeRange:17,farTrees:1480,mtCols:207,step:.4,density:1},
  phone:{tile:256,plants:768,litter:512,wild:768,shadow:1024,tufts:5250,treeRange:14,farTrees:1040,mtCols:163,step:.48,density:.85}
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
  renderer.toneMappingExposure=1.04;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.type=T.PCFShadowMap;
  const sun=new T.DirectionalLight(0xffe6c6,6.1);
  sun.position.copy(shared.uSunDir.value).multiplyScalar(94);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(Q.shadow);
  sun.shadow.normalBias=.047;
  sun.shadow.bias=-.00043;
  Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:1,far:172});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun,sun.target,new T.HemisphereLight(0xd0eeff,0xa18a6b,2.1));
}

function valley(env) {
  const vista=buildVista(env);
  const cards=env.root.getObjectByName('valley-forest'), m=new T.Matrix4();
  for(let i=0;i<cards.count;i++) {
    cards.getMatrixAt(i,m);
    const x=m.elements[12],z=m.elements[14];
    if(Math.hypot(x,z)>58 && z<48 && (Math.abs(x)>19 || z< -135)) continue;
    const south=81+z*.44;
    m.setPosition(x,env.terrain.height(x,south)-.6,south);
    cards.setMatrixAt(i,m);
  }
  buildAtmosphere(env);
  return vista;
}

function sound(forest) {
  let rush,breeze,lull;
  return (pose,t)=>{
    if(!forest.ctx || forest.muted) return;
    const gust=windSpeed(t), force=Math.abs(gust);
    const high=pose.wind||0, air=pose.fall||0;
    rush??=forest.layer(310,0,0,.03);
    breeze??=forest.layer(1520,0,0,-.54);
    lull??=forest.layer(820,0,0,.54);
    const now=forest.ctx.currentTime;
    rush.setTargetAtTime(.08+.27*high+.18*force+air,now,.18);
    breeze.setTargetAtTime(.014+high*.085*(.5+.5*gust)+air*.15,now,.23);
    lull.setTargetAtTime(.014+high*.12*(.5-.5*gust),now,.23);
    if(high || air) {
      // Replace the dry thump of the forest floor with an answering gust.
      if(pose.walked>=forest.nextStep-.28) {
        forest.sound(false,forest.side?.4:-.4,0,.34,2300,370,.109);
        forest.side=!forest.side;
        forest.nextStep=pose.walked+.88;
      }
    }
  };
}

export async function createGrove({scene,renderer,quality,seed,forest}) {
  const Q={name:quality,aniso:4,a2c:false,bark:128,leafTex:384,spray:256,fadeSmall:[10,19,4],
    fadeGrass:[14,24,4],farCell:256,mtRows:38,beams:1,mist:5,motes:92,...detail[quality]};
  const noise=Noise(seed);
  const [tex,trees,plates]=await Promise.all([paint(Q,seed,noise),saplings(),treeline()]);
  const shared={...createShared(tex),...surroundings(),uSunC:{value:new T.Color(3.21,2.61,1.56)}};
  const flex=new FlexField();
  flex.c=.73;flex.x0=-29.2;flex.z0=-38.7;
  flex.rect.set(flex.x0,flex.z0,1/(flex.w*flex.c),1/(flex.h*flex.c));
  shared.uField.value=flex.texture;
  shared.uFieldR.value.copy(flex.rect);
  shared.uFogCool.value.setRGB(.22,.38,.48);
  shared.uFogP.value.set(.01,.026,0,.31);
  const mats=createMaterials(tex,shared,Q,false);
  light(scene,renderer,shared,Q);
  const terrain=cliffs(scene,mats,noise,Q), obstacles=[];
  const env={root:scene,renderer,terrain,Q,seed,noise,tex,shared,mats,flex};
  const canopy=groves(env,trees,plates,obstacles), vista=valley(env);
  stone(env,obstacles);
  rapids(env);
  const shrubs=beds(env);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wind=crossing(terrain,reduced), leaves=fallingLeaves(env,wind.amount), air=sound(forest);
  const edges=renderer.getContextAttributes().antialias ? null : createEdges(renderer);
  let pose,playing=false,first=true,shadeX=999,shadeZ=999;
  return {
    spawn,height:wind.height,advance:wind.advance,contact:()=>flex.rustle,
    constrain(x,z) {
      for(const q of obstacles) {
        const dx=x-q.x, dz=z-q.z, d=Math.hypot(dx,dz);
        if(d>0 && d<q.radius) {
          x=q.x+dx/d*q.radius;
          z=q.z+dz/d*q.radius;
        }
      }
      const k=Math.min(1,38/Math.hypot(x,z));
      return {x:x*k,z:z*k};
    },
    positionCamera(camera,p,active) {
      if(pose!==p) {
        first=!active;
        p.time??=0;
        wind.at(p.time);
        pose=p;
      }
      playing=active;
      const fov=T.MathUtils.clamp(78/camera.aspect,69,105);
      if(camera.fov!==fov) {
        camera.fov=fov;
        camera.updateProjectionMatrix();
      }
    },
    update(time,dt,camera) {
      if(playing) first=false;
      if(first) pose.time+=dt;
      const t=pose.time;
      shared.uTime.value=t;
      canopy(pose.x,pose.z);
      shrubs(pose.x,pose.z);
      leaves(pose,t,playing||first?dt:0);
      flex.update(dt,pose.x,pose.z);
      if(Math.hypot(pose.x-shadeX,pose.z-shadeZ)>7) {
        renderer.shadowMap.needsUpdate=true;
        shadeX=pose.x;shadeZ=pose.z;
      }
      vista.update(camera.position,camera.far);
      air(pose,t);
      renderer.domElement.style.opacity=String(1-smooth(.59,.87,pose.fall||0));
    },
    ready() {
      // The shared detail menu reloads the scene at the same x,z. Keep
      // the gust at the same phase there, even when paused mid-fall.
      const key='shipwreck.wind-walk-01.wind';
      try {
        const saved=JSON.parse(sessionStorage.getItem(key));
        sessionStorage.removeItem(key);
        if(saved && saved.x===pose.x && saved.z===pose.z) {
          Object.assign(pose,saved);
          first=false;
          wind.at(pose.time);
        }
      } catch {}
      document.getElementById('quality').addEventListener('change',()=>{
        const {x,y,z,fall,time,safe,wind}=pose;
        try { sessionStorage.setItem(key,JSON.stringify({x,y,z,fall,time,safe,wind})); } catch {}
      });
    },
    afterRender:edges?.draw
  };
}
