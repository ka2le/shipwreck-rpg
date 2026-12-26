import {Group} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {release} from '../../living-grove-01/wildlife/index.js';
import {smooth} from '../../valley-01/util.js';
import {createPack} from './pack.js';
import {Rootknife} from './motion.js';
import {farther} from '../../../game/wildlife/distant.js';
import {plainBones} from '../../../game/wildlife/arrive.js';
import modelUrl from './rootknife.glb?url';

export function createRivals(ctx,camp=null) {
  const pack=createPack(ctx,237,camp), parent=new Group(), models=[];
  parent.name='Cinder Rootknives';
  ctx.scene.add(parent);
  let disposed=false;
  // Stream alongside the other animals. Never admit an unseen combatant.
  ctx.cinderModel ??= new GLTFLoader().loadAsync(modelUrl);
  ctx.cinderModel.then(({scene})=>{
    if(disposed) return release(scene);
    plainBones(scene);
    for(const e of pack.targets) {
      const rig=new Rootknife(clone(scene),ctx.shared);
      rig.root.name=e.id;
      parent.add(rig.root,rig.shade.mesh);
      if(camp?.steps) rig.far=farther(rig.root,camp.steps);
      models.push(rig);
    }
    reset();
    ctx.renderer.compile(models[0].root,ctx.camera,ctx.scene);
  }).catch(error=>ctx.fail(error,'Cinder Rootknife'));

  function reset() {
    pack.reset();
    if(!models.length) {
      for (const e of pack.targets) e.hp=0;
      return;
    }
    for (const e of pack.targets) models[e.slot].reset(e);
    update(0);
  }
  function update(dt) {
    if(!models.length) return;
    pack.update(dt);
    for(const e of pack.targets) {
      const rig=models[e.slot],d=Math.hypot(e.x-ctx.player.x,e.z-ctx.player.z);
      const gone=e.hp?0:-e.t;
      const far=camp?.sight ?? (camp ? 32 : 20);
      rig.root.visible=d<far && gone<9;
      rig.shade.mesh.visible=rig.root.visible && d<11;
      if(!rig.root.visible) continue;
      if(e.struck) {
        rig.struck(e.struck.side,e.struck.heavy);
        e.struck=null;
      }
      rig.far?.at(d);
      rig.coverage.value=smooth(far,camp?.sight ? far*.78 : far-6,d)*smooth(9,6,gone);
      rig.update(e,dt,e.x,e.z,ctx.height,pack.clock+e.slot*3.1);
      if(rig.shade.mesh.visible) rig.shade.pose(rig.bones,ctx.height,smooth(11,8,d)*rig.coverage.value);
    }
  }
  return {
    targets:pack.targets, update, reset, root:parent,
    state:()=>({...pack.state(),ready:models.length===pack.targets.length}),
    dispose() {disposed=true; for(const rig of models) rig.far?.dispose(); release(parent);}
  };
}
