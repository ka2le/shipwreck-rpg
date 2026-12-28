import * as T from 'three';
import { shore } from '../../../night-cave-03/grove.js';
import { moonlight } from '../../../night-cave-03/sky.js';
import { colonies, nightLight } from '../../../night-cave-03/mushrooms.js';
import { boulder, floor, ivy, outcrops, scree } from './stone.js';
import { foot, sites } from './place.js';

// Keep the valley's textures and sunlight. The night pass belongs only
// to this pair of materials, never the originals shared by the forest.
function copy(material) {
  const m=material.clone();
  m.onBeforeCompile=material.onBeforeCompile;
  m.customProgramCacheKey=material.customProgramCacheKey;
  return m;
}

// The study lights are measured from the mouth, in local metres. Keep
// real positions for shadow projection and for the player's perspective.
// Under the lip reserve the front part of the depth buffer for the vault.
// Even a root directly overhead then stays outside while the open end of
// the passage still looks out on the real valley, from this very camera.
function settle(m,origin,depth,local='') {
  const compile=m.onBeforeCompile, key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-under-stone';
  m.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    shader.uniforms.uMouth={value:origin};
    shader.uniforms.uVault=depth;
    const tail=shader.vertexShader.lastIndexOf('}');
    shader.vertexShader='uniform vec3 uMouth; uniform float uVault;\n'+shader.vertexShader.slice(0,tail)+
      (local ? local+' -= uMouth;\n' : '')+
      'gl_Position.z=mix(-gl_Position.w,gl_Position.z,uVault);\n}';
    if(local) shader.fragmentShader='uniform vec3 uMouth;\n'+
      shader.fragmentShader.replaceAll('cameraPosition','(cameraPosition-uMouth)');
  };
}

export function chamber(ctx) {
  const {scene,tex,noise,quality}=ctx, [rock]=sites;
  const root=new T.Group(), room=new T.Group();
  root.name='night-rock';
  root.position.set(rock.x,foot,rock.z);
  scene.add(root);
  const height=shore(noise), visibility={value:0}, depth={value:1}, seconds={value:0};
  const mats={ground:copy(ctx.mats.ground),rock:copy(ctx.mats.rock)};
  const cave={scene:root,shared:{uTime:seconds},mats,Q:{name:quality},height,water:-4.8,solids:[],visibility};
  const wall=boulder(cave,noise);
  const apron=floor(cave,noise);
  ivy({scene:root,mats:ctx.mats});
  root.add(room);
  cave.scene=room;
  outcrops(cave);
  scree(cave,noise,root,ctx.mats.rock);

  const {glow,stamp}=nightLight(height);
  const sky=moonlight(cave,tex,glow), lake=room.children.at(-1);
  colonies(cave,tex,stamp);
  const spores=room.children.at(-1).material;
  // Billboards in the original study were already at the world origin.
  spores.vertexShader=spores.vertexShader.replace('viewMatrix','modelViewMatrix');
  settle(mats.rock,root.position,depth,'vWP');
  settle(mats.ground,root.position,depth,'vWP');
  settle(lake.material,root.position,depth,'world');
  for(const m of new Set(room.children.filter(o=>o.isInstancedMesh).map(o=>o.material))) {
    if(m!==mats.rock) settle(m,root.position,depth);
  }
  settle(spores,root.position,depth);
  const {galaxy,moon}=lake.material.uniforms;
  // Compile the hidden side while still approaching the mouth.
  ctx.renderer.compile(root,ctx.camera,scene);
  return {
    root, height, constrain:wall.constrain, moon,
    show(inside,k,time) {
      wall.under(inside);
      apron(inside);
      room.visible=inside;
      depth.value=inside ? .46 : 1;
      visibility.value=k**3;
      seconds.value=time;
      sky(time);
    },
    dispose() {
      root.removeFromParent();
      const resources=new Set([glow,galaxy.value]);
      root.traverse(o=>{
        if(o.geometry) resources.add(o.geometry);
        if(o.material && o.material!==ctx.mats.ivy && o.material!==ctx.mats.rock) resources.add(o.material);
        if(o.isInstancedMesh) resources.add(o);
      });
      for(const item of resources) item.dispose();
    }
  };
}
