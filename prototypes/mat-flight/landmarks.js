import * as THREE from 'three';
import { growElder } from '../valley-sword-01/environment/valley/elder.js';
import { PLACES } from '../valley-sword-01/environment/valley/geography.js';
import { finish } from '../valley-sword-01/environment/valley/land.js';
import { plunge } from '../valley-sword-01/environment/course.js';
import { waterY } from '../valley-sword-01/environment/terrain.js';
import { place as plant, Rand, TAU } from '../valley-01/util.js';
import { at, heading } from './flight.js';

// Give a valley landmark its own frame on this shorter route. The original
// world coordinates inside it still work for planting and running water.
function place(scene,s,side,y,angle,scale,origin) {
  const frame=new THREE.Group(), yaw=heading(s);
  frame.position.copy(at(s));
  frame.position.x+=side*Math.cos(yaw);
  frame.position.z-=side*Math.sin(yaw);
  frame.position.y=y;
  frame.rotation.y=yaw+angle;
  frame.scale.set(...scale);
  const local=new THREE.Group();
  local.position.copy(origin).negate();
  frame.add(local);
  scene.add(frame);
  frame.updateMatrixWorld();
  return local;
}

function hollow({scene,terrain,mats,noise,seed}) {
  const {x,z}=PLACES.elder;
  // Both arched openings sit a little east of the heartwood. Give the
  // riders room to finish the left turn as the first arch goes overhead.
  const parent=place(scene,132,-1.16,-90,0,[1.58,1.12,1],new THREE.Vector3(x,0,z));
  const p=new THREE.Vector3();
  const land={
    height(u,v) {
      p.set(u,0,v).applyMatrix4(parent.matrixWorld);
      return (terrain.height(p.x,p.z)-p.y)/parent.parent.scale.y;
    },
    trail:u=>({d:Math.abs(u-x-.8)})
  };
  // Replant the Elder's great roots on this slope. Its walking collision
  // circles aren't needed in a guided flight, but it marks each one it gets.
  finish(growElder({ parent,root:scene.getObjectByName('first-walk'),land,
    Q:{name:'low'},mats,noise,seed,bare:[],solids:{add:()=>({})} }));
}

// The lee side of the escarpment used to be buried in the mountainside.
// Bank it up with the grove's boulders where the new shore slopes away.
function bank({scene,terrain,mats,seed}) {
  const R=Rand(seed+85), pile=[];
  for(let i=0;i<38;i++) {
    const s=R.range(68,82), yaw=heading(s), p=at(s);
    const side=R.range(7,22);
    p.x+=side*Math.cos(yaw);
    p.z-=side*Math.sin(yaw);
    const r=side<10 ? R.range(.6,1.65) : R.range(2,4.2);
    const h=r*R.range(.61,1.18);
    pile.push(plant(p.x,terrain.height(p.x,p.z)+.24*h,p.z,R()*TAU,r,null,0,h));
  }
  const rocks=new THREE.InstancedMesh(scene.getObjectByName('stone').geometry,mats.rock,pile.length);
  pile.forEach((m,i)=>rocks.setMatrixAt(i,m));
  rocks.castShadow=rocks.receiveShadow=true;
  scene.add(rocks);
}

function spring(scene) {
  const level=-89.28;
  const group=place(scene,88,9.3,level,-.32,[1.78,2.26,1.24],new THREE.Vector3(plunge.x,waterY,plunge.z));
  const cliff=scene.getObjectByName('spring-bedrock').clone();
  group.add(cliff,scene.getObjectByName('cliff-roots').clone());
  const source=cliff.material;
  cliff.material=source.clone();
  cliff.material.customProgramCacheKey=()=>source.customProgramCacheKey()+'-brook';
  cliff.material.onBeforeCompile=(shader,renderer)=>{
    source.onBeforeCompile(shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#define WATER ('+waterY.toFixed(2)+')','#define WATER ('+level+')');
  };

  // The spring models its currents, reflections and spray in grove space.
  // Keep that simulation intact and transform just the eye and projection.
  const eye={value:new THREE.Vector3()};
  const inverse=group.matrixWorld.clone().invert();
  for(const name of ['spring-pool','white-water','fall-vapour','fall-spray']){
    const part=scene.getObjectByName(name).clone();
    const original=part.material;
    const local=shader=>'uniform vec3 uLocalEye;\n'+shader.replaceAll('cameraPosition','uLocalEye');
    part.material=original.clone();
    part.material.uniforms={...original.uniforms,uLocalEye:eye};
    part.material.vertexShader=local(original.vertexShader).replaceAll('viewMatrix*','modelViewMatrix*');
    part.material.fragmentShader=local(original.fragmentShader);
    group.add(part);
  }
  return camera=>eye.value.copy(camera.position).applyMatrix4(inverse);
}

export function createLandmarks(env) {
  hollow(env);
  bank(env);
  return spring(env.scene);
}
