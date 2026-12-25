import * as THREE from 'three';
import { growElder } from '../valley-sword-01/environment/valley/elder.js';
import { PLACES } from '../valley-sword-01/environment/valley/geography.js';
import { finish } from '../valley-sword-01/environment/valley/land.js';
import { plunge } from '../valley-sword-01/environment/course.js';
import { waterY } from '../valley-sword-01/environment/terrain.js';
import { place as plant, Rand, TAU } from '../valley-01/util.js';
import { at, heading } from './flight.js';
import { Clay, clay, crownPaint, pebble } from './clay.js';
import { bluff, timber } from './woods.js';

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

function hollow({scene,terrain,mats,noise,seed,shared}) {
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
  // circles aren't needed in a guided flight.
  finish(growElder({ parent,root:scene.getObjectByName('first-walk'),land,
    Q:{name:'low'},mats,noise,seed,bare:[],solids:{add(){}} }));
  const side=THREE.DoubleSide, bark=timber(shared,{side}), heart=timber(shared,{dark:'#a56c3c',light:'#f2c68c',mossy:0,side});
  const elder=parent.getObjectByName('hollow-elder'), leaves=new Clay();
  leaves.puffs([[0,0,0,.8,.8],[.75,-.12,.2,.56,.82],[-.62,-.1,.42,.58,.82],[-.2,-.14,-.74,.6,.8],[.3,.42,-.1,.52,.84]],
    {n:3,bump:.12,grain:3.2,paint:crownPaint(['#23853f','#5cbd3e','#bce857'])});
  elder.traverse(m=>{
    if(!m.isMesh) return;
    if(m.name==='elder-crown') { m.geometry=leaves.build(); m.material=clay(); }
    else if(m.name==='elder-heartwood') m.material=heart;
    else if(m.geometry.attributes.aBark && !m.isInstancedMesh) m.material=bark;
    else m.name='gone';
  });
  for(let m;m=elder.getObjectByName('gone');) m.removeFromParent(); // hanging moss and fungus
  smile(scene,parent.parent,elder.getObjectByName('elder-bark'));
}

// The old tree is a friend, too: sleepy eyes, round cheeks and a smile above the arch.
function smile(scene,frame,trunk) {
  const ray=new THREE.Raycaster(), from=new THREE.Vector3(), way=new THREE.Vector3(0,0,-1).transformDirection(frame.matrixWorld);
  trunk.updateWorldMatrix(true,false);
  const on=(x,y,lift=.1)=>{ // a point on the bark, metres to the right of the arch and above the ground
    ray.set(from.set(x/frame.scale.x,y/frame.scale.y,30).applyMatrix4(frame.matrixWorld),way);
    const hit=ray.intersectObject(trunk)[0];
    return hit ? hit.point.addScaledVector(way,-lift) : null;
  };
  const face=new Clay(), line=(points,r,color)=>{
    const row=points.map(([x,y])=>on(x,y)).filter(Boolean);
    if(row.length>2) face.limb(row.map((p,i)=>[p.x,p.y,p.z,r*(i===0 || i===row.length-1 ? .55 : 1)]),color,{sides:7,steps:12});
  };
  const arc=(x,y,w,h,n=6)=>Array.from({length:n+1},(_,i)=>{ const u=i/n*2-1; return [x+u*w,y+h*(1-u*u)]; });
  for(const e of [-1,1]) {
    line(arc(e*2.5,11.2,1.15,.95),.2,'#5b2f1f');
    const cheek=on(e*4,9.8,.02);
    if(cheek) face.ball(cheek.x,cheek.y,cheek.z,.72,'#ff8f7a',{sy:.8,sz:.8,n:3});
  }
  line(arc(0,10,1.9,-1.15),.2,'#5b2f1f');
  const nose=on(0,10.9,.1);
  if(nose) face.ball(nose.x,nose.y,nose.z,.62,'#d39a62',{sy:.86,n:4});
  scene.add(new THREE.Mesh(face.build(),clay()));
}

// The lee side of the escarpment used to be buried in the mountainside.
// Bank it up with the grove's boulders where the new shore slopes away.
function bank({scene,terrain,seed}) {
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
  const rocks=new THREE.InstancedMesh(pebble(3,{n:4}),clay(),pile.length);
  pile.forEach((m,i)=>rocks.setMatrixAt(i,m));
  rocks.castShadow=rocks.receiveShadow=true;
  scene.add(rocks);
}

function spring(scene,shared) {
  const level=-89.28;
  const group=place(scene,88,9.3,level,-.32,[1.78,2.26,1.24],new THREE.Vector3(plunge.x,waterY,plunge.z));
  const cliff=scene.getObjectByName('spring-bedrock').clone();
  group.add(cliff);
  cliff.material=bluff(shared,{side:THREE.DoubleSide});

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
  return spring(env.scene,env.shared);
}
