import { Group, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { inGrove, limitMaps, release } from '../living-grove-01/wildlife/index.js';
import ratUrl from '../octo-rat-02/model/octo-rat-game.glb?url';
import moleUrl from '../wreck-mole-01/model/wreck-mole.glb?url';
import parentUrl from '../ventback-02/model/ventback.glb?url';
import clutchUrl from '../ventback-02/model/clutch.glb?url';
import { groundPoint, nests, remains, clearPath, clearFrom } from './trail.js';
import { createFooting, EYE } from './footing.js';
import { tumble } from './tumble.js';

import { createSword } from './sword/index.js';
import { createGear } from './sword/gear.js';
import { practice } from './travel/trials.js';
import { createFinds } from './finds/index.js';
import { fairyRing } from './finds/fairy-ring.js';
import { createSatchel } from './satchel/index.js';
import { goods } from './satchel/models.js';
import { CARRIED } from './satchel/treasures.js';
import { createRat } from './rat/index.js';
import { createGleaners } from './rat/gleaners.js';
import { createCarrion } from './carrion/index.js';
import { createLoot } from './loot/index.js';
import { createDrops } from './loot/drops.js';
import { createVent } from './vent/index.js';
import { createSkyEvent } from './sky-event.js';
import { createUpriver } from './upriver.js';
import { createApparition } from './apparition/index.js';
import { population } from './wildlife/population.js';
import { sightFor } from './wildlife/sight.js';
import { burrow, roamers } from './wildlife/ranges.js';
import { hollowWildlife } from '../../game/wildlife/index.js';
import { arrive, plainBones } from '../../game/wildlife/arrive.js';
import { tracks } from '../../game/wildlife/pursuit.js';
import { worldSites } from './routes.js';
import { fly } from './flight.js';
import { createWonders } from './wonders/index.js';

const features=import.meta.glob('./wonders/*/index.js',{eager:true,import:'create'});

// options.arms names what the hero carries for this visit only, for trying things out.
export async function encounters(options) {
  const {world, player, scene, camera, quality, shared, renderer, fail, portals}=options;
  const loader=new GLTFLoader(), targets=[], actors=[], rats=[], placed=[];
  const obstacles=[];
  const carrion=remains.map(site=>groundPoint(world,site));
  const stock=goods({size:quality==='phone' ? 512 : 1024});
  const gear=createGear(options.arms ? {
    read(){ return JSON.stringify({sword:options.arms.includes('sword'),emeralds:options.arms}); }
  } : {
    read:()=>options.read('arms'), save:text=>{ if(!walk?.active) options.save('arms',text); }
  });
  const walk=practice(options.travel,gear);
  walk.start(options.destinationId);
  const ctx={...options,practice:walk,stock,gear,fullWorld:true,targets,carrion,obstacles,height:world.height,constrain:world.constrain,
    blocked:options.terrain?.blocked,
    clearPath(x,z,tx,tz) {
      if(ctx.wonders?.inside) return false;
      const feet=player.y-EYE*player.scale;
      if(x===player.x && z===player.z) return clearFrom(world,feet,x,z,tx,tz);
      if(tx===player.x && tz===player.z) return clearFrom(world,feet,tx,tz,x,z);
      return clearPath(world,x,z,tx,tz);
    },
    hurt(hit) {
      if(!options.active() || ctx.wonders?.inside || ctx.bites?.captured || !ctx.clearPath(player.x,player.z,hit.x,hit.z)) return 'miss';
      // Nobody bites from the foot of a cliff, or down from its edge.
      if(Math.abs(world.height(hit.x,hit.z)-player.y+EYE*player.scale)>3.2+.8*Math.hypot(hit.x-player.x,hit.z-player.z)) return 'miss';
      return sword.hurt(hit);
    },
    bruise(fall) { return options.active() ? sword.bruise(fall) : 'miss'; },
    quake(strength) { sword.quake(strength); }
  };
  const footing=ctx.footing=createFooting(ctx,tumble(ctx));
  ctx.jump=()=>{ if(!ctx.bites?.captured) ctx.wonders?.jump(); };
  ctx.hoist=()=>player.debugFlight ? null : footing.hoist;
  ctx.tracks=tracks(ctx);
  const sword=createSword(ctx);
  ctx.sword=sword;
  const satchel=ctx.satchel=createSatchel({...options,gear,captured:()=>!!ctx.bites?.captured},sword);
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
    plainBones(data.scene);
    return data;
  }
  function mount(id,gltf,{x,y,z},yaw=0,coverage={value:1}) {
    const root=new Group();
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
    return {id,root,gltf,x,z,coverage};
  }

  const ratModel=load(ratUrl);
  const piles=register(createCarrion(ctx,carrion));
  const drops=ctx.drops=register(createDrops(ctx));
  const ring=ctx.ring=register(fairyRing(ctx));
  const sky=ctx.sky=register(createSkyEvent(ctx));
  const finds=register(createFinds(ctx));
  const river=world.land.rising && register(createUpriver(ctx,footing));
  const apparition=register(createApparition(ctx));
  const model=await ratModel.catch(error=>{throw Object.assign(error,{model:'octo-rat'});});
  function ratAt(id,site) {
    const body=clone(model.scene);
    body.traverse(o=>{ if(o.isMesh) o.material=o.material.clone(); });
    return mount(id,{...model,scene:body},site);
  }
  for (const [i,home] of nests.entries()) {
    const rat=ratAt('rat-'+(i+1),groundPoint(world,home));
    rats.push(register(createRat(ctx,rat)));
    if(!i) renderer.compile(rat.root,camera,scene);
  }
  const gleaners=register(createGleaners(ctx,ratAt));
  let loot,vent,nestModels;
  // The rat is always ready on entry. The distant nest and the mole's
  // burrows stream in without delaying the first step through the shoots.
  async function loadMole() {
    const mole=mount('mole',await load(moleUrl),groundPoint(world,[1,-24]));
    const burrows=createLoot(ctx,mole);
    mole.root.visible=false;
    await arrive(mole.root,ctx);
    mole.root.visible=true;
    loot=register(burrows);
  }
  async function nestAt(site) {
    const [parent,eggs]=await nestModels;
    function instance(gltf) {
      const body=clone(gltf.scene);
      body.traverse(o=>{ if(o.isMesh) o.material=o.material.clone(); });
      return {...gltf,scene:body};
    }
    const guard=mount(site.id,instance(parent),site,1);
    const clutch=mount('clutch',instance(eggs),site,1,guard.coverage).root;
    return {...guard,clutch};
  }
  loadMole().catch(error=>fail(error,'wreck-mole'));
  function approachNest() {
    if(nestModels || player.z>=-12) return;
    nestModels=Promise.all([load(parentUrl),load(clutchUrl)]);
    nestAt({id:'vent',...groundPoint(world,[-12,-60])}).then(async site=>{
      const guard=createVent(ctx,site);
      // Neither the parent nor its eggs are drawn before they are ready.
      site.root.visible=site.clutch.visible=false;
      await Promise.all([arrive(site.root,ctx),arrive(site.clutch,ctx)]);
      vent=register(guard);
    }).catch(error=>fail(error,'Ventback'));
  }
  approachNest();
  const valley=population(ctx,{load,ratAt,nestAt});
  // Dens in the woods look for their own ground when somebody comes near.
  const woods=roamers().map(site=>({...site,settle:()=>burrow(ctx.terrain,site)}));
  const hollow=hollowWildlife(ctx,[...worldSites,...woods],load,sightFor(ctx));
  const [wonders]=await Promise.all([createWonders(ctx,features),hollow.prepare(),apparition.prepare()]);
  ctx.wonders=wonders;

  portals?.tell({
    carry(p,dy) { footing.carry(p,dy); },
    turned(angle) { sword.turned(angle); },
    parted() { sky.leave(); },
    moved() {
      ctx.tracks.reset();
      world.contacts?.reset();
      options.moved?.();
    }
  });

  return {
    step(realDt,input,bob) {
      const dt=sword.timeStep(realDt);
      if(ctx.bites?.captured) player.vx=player.vz=0;
      else {
        const [side,forward]=input.move(realDt);
        if(player.debugFlight) {
          const rise=input.held('KeyE')-input.held('KeyQ');
          const boost=input.held('ShiftLeft') || input.held('ShiftRight');
          fly(world,player,side,forward,rise,boost,realDt);
        } else {
          const pace=hollow.pace*sword.pace*finds.pace;
          wonders.move(player,side*pace,forward*pace,dt,sword.attacking,bob);
        }
      }
      sword.hurl(player.debugFlight ? 0 : footing.rush);
      sword.update(dt);
      wonders.update(dt);
      if(wonders.inside) return dt;
      ctx.tracks.update(dt,sword.noise);
      for (const actor of actors) actor.update(dt);
      approachNest();
      valley.update(dt);
      hollow.update(dt);
      if(!player.debugFlight) ctx.bites?.step(dt,ctx,sword);
      return dt;
    },
    before(dt){
      world.contacts?.sample(ctx,dt);
      sword.camera(dt);
      const lean=player.debugFlight ? 0 : footing.lean(player);
      if(!lean) return;
      // The whole view turns over with the ground under the feet.
      const {ax,az}=world.land.breaker.way, turn=new Quaternion().setFromAxisAngle(new Vector3(ax,0,az),lean), eye=new Vector3(player.x,player.y,player.z);
      camera.position.sub(eye).applyQuaternion(turn).add(eye);
      camera.quaternion.premultiply(turn);
    },
    after(dt){ sword.render(dt); satchel.update(); },
    satchel,gear,wonders,practice:walk,
    flight() { footing.release(); wonders.flight(); },
    reset(retry,destinationId) {
      if(!retry) walk.start(destinationId);
      ctx.tracks.reset();
      world.contacts?.reset();
      footing.release();
      sword.reset();
      satchel.reset(CARRIED);
      // A jump can reach a regional guardian before the grove's nest ever streamed in.
      approachNest();
      valley.reset(retry);
      hollow.reset(retry);
      for(const actor of actors) {
        // Retry keeps cleared fights and collected trinkets. The remaining
        // hunters return to their dens before the player moves.
        if(retry && (actor===loot || actor===sky || actor===ring || actor===drops || actor===river || actor.target?.hp===0)) continue;
        actor.reset();
      }
      wonders.reset(retry);
    },
    clear(){ sword.clear(); sky.clearForecast?.(); },
    state() {
      return {
        sword:sword.state(), progress:JSON.parse(gear.snapshot()), practice:walk.active,
        footing:footing.state(), wonders:wonders.state(), satchel:satchel.state(), rats:rats.map(a=>a.state()), gleaners:gleaners.state(), vent:vent?.state(),
        loot:loot?.state(),drops:drops.state(),sky:sky.state(),ring:ring.state(),carrion:piles.state(),population:valley.state(),
        snails:valley.snails(),hollow:hollow.state(),finds:finds.state(),apparition:apparition.state(),river:river && river.state(),
        targets:targets.map(({id,x,y,z,hp,state,engaged})=>({id,x,y,z,hp,state,engaged}))
      };
    },
    dispose() {
      wonders.dispose();
      sword.dispose?.();
      valley.dispose();
      hollow.dispose();
      for(const actor of actors) actor.dispose?.();
      for(const root of placed) release(root);
      stock.dispose();
    }
  };
}
