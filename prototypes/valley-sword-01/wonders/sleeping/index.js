import * as T from 'three';
import { smooth } from '../../../valley-01/util.js';
import { breathing, poolLevel, poolRise } from '../../../sleeping-hill-02/land.js';
import { spring } from '../../../sleeping-hill-03/spring.js';
import { outcrop } from '../../../sleeping-hill-03/stone.js';
import { waterside } from '../../../sleeping-hill-03/waterside.js';
import { kin } from '../../environment/leaf.js';
import { swap } from '../../environment/valley/ground.js';
import { GIRTH } from '../../environment/valley/timber.js';
import { hill, sites, trees } from './place.js';
import { hillside } from './soil.js';
import { meadow } from './meadow.js';
import { ripples } from './ripples.js';

// Keep the study's stone and wet-sand shaders private to the hill. They
// project texture from the unraised rock and the horizontal soil plane.
function makeHill(ctx,clock) {
  const {scene,quality,world,noise,tex,seed}=ctx, root=new T.Group();
  root.name='Sleeping hillside';
  root.position.copy(hill);
  scene.add(root);
  const mats={ground:kin(ctx.mats.ground),rock:kin(ctx.mats.rock)};
  const terrain=hillside(root,world.land,mats.ground,quality);
  const env={root,terrain,noise,tex,seed,mats,Q:{name:quality},shared:{...ctx.shared,uTime:clock}};
  const water=spring({...env,shared:ctx.shared}), stone=outcrop(env), fringe=waterside(env);
  const ponds=root.getObjectByName('Tarns'), vapour=root.getObjectByName('Exhalation');
  const flowers=meadow(ctx,terrain);
  // The study lives at sea level. The valley's waterline and the air around
  // the exposed seam are in world metres, even while the shelf is moving.
  const compile=mats.ground.onBeforeCompile;
  mats.ground.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    swap(shader,'fragmentShader','uLevel-vWP.y',`uLevel+(${hill.y})-vWP.y`);
  };
  const rock=root.children.find(m=>m.isInstancedMesh).material, paint=rock.onBeforeCompile;
  rock.onBeforeCompile=(shader,renderer)=>{
    paint(shader,renderer);
    swap(shader,'vertexShader','vOriginY=org.y;','vOriginY=org.y+modelMatrix[3].y;');
  };
  // The study keeps the smallest stones and the plume out of its mirror.
  // Here the main camera draws the valley on layer zero.
  root.traverse(o=>o.layers.set(0));
  const eye=new T.Vector3();
  let shadow=-1;
  return {
    terrain,root,vapour,rings:ripples(ctx,ponds),
    view(t,camera,d) {
      root.visible=d<130;
      flowers.move(t,d<87,camera);
      if(!root.visible) return;
      eye.copy(camera.position).sub(root.position);
      stone(t,eye);
      water(t,eye);
      fringe.position.y=poolRise*t;
      fringe.visible=Math.hypot(eye.x,eye.z+6)<33;
      if(d<53 && Math.abs(t-shadow)>(quality==='high'?.018:.043)) {
        ctx.renderer.shadowMap.needsUpdate=true;
        shadow=t;
      }
    },
    dispose() {
      flowers.dispose();
      root.removeFromParent();
      ponds.material.uniforms.uWater.value.dispose();
      const materials=new Set([mats.rock]);
      root.traverse(o=>{
        if(o.isInstancedMesh) o.dispose();
        if(o.isMesh) { o.geometry.dispose(); materials.add(o.material); }
      });
      for(const m of materials) m.dispose();
    }
  };
}

export function create(ctx) {
  const {world,player,footing,forest,reduced}=ctx, clock={value:0};
  let patch, breath=0, sound, sounding=false;
  const distance=()=>Math.hypot(player.x-hill.x,player.z-hill.z);
  // Leave the arms of the split accessible right down to the wet gravel.
  for(const [x,z,r] of [[-.49,-2,.69],[.19,-3.39,1.04],[.56,-4.59,.66]])
    ctx.terrain.solid(hill.x+x,hill.z+z,r,true);
  for(const [x,z,form,size] of trees)
    ctx.terrain.solid(hill.x+x,hill.z+z,(GIRTH[form] ?? .42)*size,true);
  function prepare() {
    patch ??=makeHill(ctx,clock);
    world.land.moving=patch.terrain.surface;
  }
  function hush() {
    if(!sounding) return;
    for(const gain of sound) gain.setTargetAtTime(0,forest.ctx.currentTime,.12);
    sounding=false;
  }
  return {
    reset(retry) {
      hush();
      patch?.rings.clear();
      if(distance()>=130) return;
      prepare();
      const {start}=sites[0];
      if(!retry && Math.hypot(player.x-start.x,player.z-start.z)<.1) ctx.sky.defer(26);
      clock.value=breath=0;
      patch.terrain.move(0);
      if(distance()<31) player.y=world.height(player.x,player.z)+1.62;
    },
    update(dt) {
      if(!patch) return;
      const d=distance();
      if(d>=130) return;
      patch.rings.update(dt,d);
      clock.value=(clock.value+dt)%9.7;
      const next=breathing(clock.value)*.72*(reduced?.45:1);
      const {terrain}=patch;
      // Take the rise out of the walking lag. A jump leaves the soil
      // behind and uses the ordinary gravity and the live landing height.
      if(d<30 && next!==breath && !player.debugFlight && footing.state().mode==='walk') {
        const dy=(next-breath)*terrain.swell(player.x-hill.x,player.z-hill.z);
        if(dy) { player.y+=dy; footing.carry(player,dy); }
      }
      terrain.move(breath=next);
    },
    view(time,dt,camera) {
      const d=distance();
      if(d<130 && !world.land.moving) prepare();
      if(!patch) return;
      if(d>=130 && !patch.root.visible) return;
      if(d>=130) delete world.land.moving;
      patch.view(breath,camera,d);
      if(forest?.ctx && dt && !forest.muted && d<39) {
        sound ??= [forest.layer(381,0,0,-.04),forest.layer(100,0,0,.03)];
        sounding=true;
        const strength=smooth(39,8,d)*Math.sin(Math.PI*breathing(clock.value));
        const inhale=clock.value<4;
        sound[0].setTargetAtTime(strength*(inhale?.16:.067),forest.ctx.currentTime,.2);
        sound[1].setTargetAtTime(strength*(inhale?.36:.87),forest.ctx.currentTime,.32);
      } else if(sound) hush();
    },
    state() {
      return {visible:!!patch?.root.visible,breath,phase:clock.value,
        pond:hill.y+poolLevel+breath*poolRise,vapour:!!(patch?.root.visible && patch.vapour.visible)};
    },
    dispose() {
      hush();
      if(!patch) return;
      delete world.land.moving;
      patch.dispose();
    }
  };
}
