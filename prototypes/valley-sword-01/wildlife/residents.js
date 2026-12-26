import { Group, MathUtils } from 'three';
import { Noise } from '../../valley-01/util.js';
import { makeHabitats } from '../../living-grove-01/wildlife/habitats.js';
import { inGrove, release } from '../../living-grove-01/wildlife/index.js';
import { bloomRig } from './bloom-rig.js';
import bloomUrl from '../../pelican-bloom-01/model/pelican-bloom.glb?url';
import { bloomBed, clearance, scale } from './rosette.js';
import { dissolve } from './sight.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { farther } from '../../../game/wildlife/distant.js';

// Several can stand in view. They share the geometry and the maps of the first.
const loaded=new WeakMap();
async function flower(load) {
  if(!loaded.has(load)) loaded.set(load,load(bloomUrl));
  const gltf=await loaded.get(load), scene=clone(gltf.scene);
  scene.traverse(o=>{ if(o.isMesh) o.material=o.material.clone(); });
  return {...gltf,scene};
}

// One streamed plant shares the opening's rig, terrain fit and contact.
// In open country it is seen from sight metres off and wears the plainer copies of steps.
export async function residents(ctx,kind,load,{sight=31,steps}={}) {
  const gltf=await flower(load);
  const root=new Group(), coverage={value:0}, details=new Set();
  const bed=makeHabitats({...ctx,scene:root,habitats:{[kind]:{x:0,y:0,z:0}},
    noise:Noise(17653),residentPads:[kind]});
  const pad=bed.pads[kind];
  const plant=bloomBed(pad,ctx.terrain);
  gltf.scene.scale.setScalar(scale);
  pad.add(gltf.scene);
  gltf.scene.traverse(o=>{
    if(!o.isMesh) return;
    o.receiveShadow=true;
    inGrove(o.material,ctx.shared,coverage);
    if(o.material.name==='Dew') details.add(o.material);
  });
  const motion=bloomRig(gltf,pad,ctx);
  const far=steps && farther(gltf.scene,steps), open=!!steps;
  if(open) pad.traverse(o=>{ if(o.name==='bloom ground') dissolve(o.material,coverage); });
  const obstacle={bodyRadius:clearance-.27};
  function place(site) {
    const {x,z,seed}=site;
    plant(x,z,seed%6.28);
    motion.place(site.id);
    Object.assign(obstacle,{x,z});
  }
  function update(dt,d) {
    pad.visible=d<sight;
    if(!pad.visible) return;
    coverage.value=1-MathUtils.smoothstep(d,open ? sight*.78 : 25,sight);
    for(const material of details) material.visible=d<(open ? 18 : 9);
    if(far) far.at(d);
    motion.update(dt);
  }
  return {
    root,place,update,obstacle,leave:motion.leave,
    state:()=>({visible:pad.visible,motion:[motion.state()],scale}),
    dispose(){ motion.leave(); if(far) far.dispose(); release(gltf.scene); bed.dispose(); }
  };
}
