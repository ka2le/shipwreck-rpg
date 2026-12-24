import { Group, MathUtils } from 'three';
import { Noise } from '../../valley-01/util.js';
import { makeHabitats } from '../../living-grove-01/wildlife/habitats.js';
import { inGrove, release } from '../../living-grove-01/wildlife/index.js';
import { bloomRig } from './bloom-rig.js';
import bloomUrl from '../../pelican-bloom-01/model/pelican-bloom.glb?url';
import { bloomBed, clearance, scale } from './rosette.js';

// One streamed plant shares the opening's rig, terrain fit and contact.
export async function residents(ctx,kind,load) {
  const gltf=await load(bloomUrl);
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
  const obstacle={bodyRadius:clearance-.27};
  function place(site) {
    const {x,z,seed}=site;
    plant(x,z,seed%6.28);
    motion.place(site.id);
    Object.assign(obstacle,{x,z});
  }
  function update(dt,d) {
    pad.visible=d<31;
    if(!pad.visible) return;
    coverage.value=1-MathUtils.smoothstep(d,25,31);
    for(const material of details) material.visible=d<9;
    motion.update(dt);
  }
  return {
    root,place,update,obstacle,leave:motion.leave,
    state:()=>({visible:pad.visible,motion:[motion.state()],scale}),
    dispose(){ motion.leave(); release(gltf.scene); bed.dispose(); }
  };
}
