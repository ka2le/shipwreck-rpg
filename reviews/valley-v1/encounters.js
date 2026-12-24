import { Group } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { inGrove, limitMaps, release } from '../../prototypes/living-grove-01/wildlife/index.js';
import ratUrl from '../../prototypes/octo-rat-02/model/octo-rat-game.glb?url';
import moleUrl from '../../prototypes/wreck-mole-01/model/wreck-mole.glb?url';
import parentUrl from '../../prototypes/ventback-02/model/ventback.glb?url';
import clutchUrl from '../../prototypes/ventback-02/model/clutch.glb?url';
import { groundPoint, nests, remains, walker, clearPath } from './trail.js';

import { createSword } from './sword/index.js';
import { createRat } from './rat/index.js';
import { createRivals } from './rivals/index.js';
import { createCarrion } from './carrion/index.js';
import { createLoot } from './loot/index.js';
import { createVent } from './vent/index.js';
import { createSkyEvent } from './sky-event.js';

export async function encounters(options) {
  const {world, player, scene, camera, quality, shared, renderer, fail}=options;
  const loader=new GLTFLoader(), targets=[], actors=[], rats=[], placed=[];
  const move=walker(world,targets);
  const carrion=remains.map(site=>groundPoint(world,site));
  const ctx={...options,targets,carrion,height:world.height,constrain:world.constrain,
    clearPath:(...p)=>clearPath(world,...p),
    hurt(hit) {
      if(!options.active() || !clearPath(world,player.x,player.z,hit.x,hit.z)) return 'miss';
      return sword.hurt(hit);
    }
  };
  const sword=createSword(ctx);
  function register(actor) {
    if(actor.target) targets.push(actor.target);
    if(actor.targets) targets.push(...actor.targets);
    actors.push(actor);
    actor.reset();
    return actor;
  }
  async function load(url) {
    const data=await loader.loadAsync(url);
    await limitMaps(data.scene,quality);
    return data;
  }
  function mount(id,gltf,{x,y,z},yaw=0) {
    const root=new Group(), coverage={value:1};
    root.name=id;
    root.add(gltf.scene);
    root.position.set(x,y,z);
    root.rotation.y=yaw;
    root.traverse(o=>{
      if (!o.isMesh) return;
      o.receiveShadow=true;
      inGrove(o.material,shared,coverage);
    });
    scene.add(root);
    placed.push(root);
    root.updateMatrixWorld(true);
    return {id,root,gltf,x,z};
  }

  const ratModel=load(ratUrl);
  const piles=register(createCarrion(ctx,carrion));
  const sky=ctx.sky=register(createSkyEvent(ctx));
  const model=await ratModel.catch(error=>{throw Object.assign(error,{model:'octo-rat'});});
  const rivals=register(createRivals(ctx));
  for (const [i,home] of nests.entries()) {
    const body=clone(model.scene);
    body.traverse(o=>{ if(o.isMesh) o.material=o.material.clone(); });
    const rat=mount('rat-'+(i+1),{...model,scene:body},groundPoint(world,home));
    rats.push(register(createRat(ctx,rat)));
    if(!i) renderer.compile(rat.root,camera,scene);
  }
  let loot,vent,loadingVent=false;
  // The rat is always ready on entry. The distant nest and the mole's
  // burrows stream in without delaying the first step through the shoots.
  async function loadMole() {
    const mole=mount('mole',await load(moleUrl),groundPoint(world,[1,-24]));
    loot=register(createLoot(ctx,mole));
    renderer.compile(mole.root,camera,scene);
  }
  async function loadNest() {
    loadingVent=true;
    const [parent,eggs]=await Promise.all([load(parentUrl),load(clutchUrl)]);
    const site=groundPoint(world,[-12,-60]);
    const guard=mount('vent',parent,site,1);
    const clutch=mount('clutch',eggs,site,1).root;
    vent=register(createVent(ctx,{...guard,clutch}));
    renderer.compile(guard.root,camera,scene);
  }
  loadMole().catch(error=>fail(error,'wreck-mole'));
  function approachNest() {
    if(!loadingVent && player.z<-12) loadNest().catch(error=>fail(error,'Ventback'));
  }
  approachNest();

  return {
    step(realDt,input,bob) {
      const dt=sword.timeStep(realDt);
      const [side,forward]=input.move(realDt);
      move(player,side,forward,dt,sword.attacking,bob);
      sword.update(dt);
      for (const actor of actors) actor.update(dt);
      approachNest();
      return dt;
    },
    before(dt){ sword.camera(dt); },
    after(dt){ sword.render(dt); },
    reset(retry) {
      sword.reset();
      for(const actor of actors) {
        // Retry keeps cleared fights and collected trinkets. The remaining
        // hunters return to their dens before the player moves.
        if(retry && (actor===loot || actor===sky || actor.target?.hp===0 ||
            actor===rivals && !actor.targets.some(t=>t.engaged))) continue;
        actor.reset();
      }
    },
    clear(){ sword.clear(); },
    state() {
      return {
        sword:sword.state(), rats:rats.map(a=>a.state()), vent:vent?.state(),
        rivals:rivals.state(),loot:loot?.state(),sky:sky.state(),carrion:piles.state(),
        targets:targets.map(({id,x,y,z,hp,state,engaged})=>({id,x,y,z,hp,state,engaged}))
      };
    },
    dispose() {
      sword.dispose?.();
      for(const actor of actors) actor.dispose?.();
      for(const root of placed) release(root);
    }
  };
}
