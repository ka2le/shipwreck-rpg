import { Group, MathUtils, Vector3 } from 'three';
import { Noise } from '../../valley-01/util.js';
import { makeHabitats } from '../../living-grove-01/wildlife/habitats.js';
import { inGrove, release } from '../../living-grove-01/wildlife/index.js';
import { createMotion as brace } from '../../living-grove-01/motion-bloom/index.js';
import { createMotion as graze } from '../../living-grove-01/motion-snail/index.js';
import bloomUrl from '../../pelican-bloom-01/model/pelican-bloom.glb?url';
import amberUrl from '../../reef-snail-01/model/reef-snail.glb?url';
import fanUrl from '../../reef-snail-01/model/reef-snail-turquoise.glb?url';
import { clearance, scale } from './rosette.js';

const up = new Vector3(0,1,0);

// Reuse the grove's planted soil, grazing rock and all three reactive rigs.
// Only one colony of each kind is in drawing range at any point on the walk.
export async function residents(ctx,kind,load) {
  const bloom=kind==='bloom';
  const models=await Promise.all((bloom?[bloomUrl]:[amberUrl,fanUrl]).map(load));
  const root=new Group(), coverage={value:0}, details=new Set();
  const bed=makeHabitats({...ctx,scene:root,habitats:{[kind]:{x:0,y:0,z:0}},
    noise:Noise(17653),residentPads:[kind]});
  const pad=bed.pads[kind];
  if(bloom) pad.getObjectByName('bloom ground').geometry.scale(scale/1.18,1,scale/1.18);
  const local=models.map(({scene})=>{
    const mount=new Group();
    mount.add(scene); pad.add(mount);
    scene.traverse(o=>{
      if(!o.isMesh) return;
      o.receiveShadow=true;
      inGrove(o.material,ctx.shared,coverage);
      if(['Dew','Tide-worn scales'].includes(o.material.name)) details.add(o.material);
    });
    return mount;
  });
  const motion=models.map((gltf,i)=>bloom ? brace({gltf}) : graze({gltf,variant:i?'turquoise':'amber'}));
  const obstacle={bodyRadius:bloom?clearance-.27:1.26};
  function place(site) {
    const {x,y,z,seed}=site;
    root.position.set(x,y-.04,z);
    root.quaternion.setFromUnitVectors(up,ctx.terrain.normal(x,z));
    pad.rotation.y=seed%6.28;
    if(bloom) local[0].scale.setScalar(scale);
    else {
      local[0].position.set(-.51,0,.14); local[0].rotation.y=-1.27; local[0].scale.setScalar(3.38);
      local[1].position.set(.54,0,-.079); local[1].rotation.y=-1.08; local[1].scale.setScalar(3.28);
    }
    Object.assign(obstacle,{x,z});
  }
  function update(dt,d) {
    pad.visible=d<(bloom?31:24);
    if(!pad.visible) return;
    coverage.value=1-MathUtils.smoothstep(d,bloom?25:18,bloom?31:24);
    for(const material of details) material.visible=d<9;
    for(const anim of motion) anim.update(dt,bloom?d-clearance+.88:d);
  }
  return {
    root,place,update,obstacle,
    state:()=>({visible:pad.visible,motion:motion.map(m=>m.state())}),
    dispose(){ for(const m of local) release(m); bed.dispose(); }
  };
}
