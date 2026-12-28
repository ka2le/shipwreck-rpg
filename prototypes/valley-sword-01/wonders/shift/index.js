import { Group } from 'three';
import { flock } from '../../../walking-mountain-01/flock.js';
import { falls } from '../../../walking-mountain-03/falls.js';
import { crossing, shift } from '../../../walking-mountain-03/pass.js';
import { LAKE } from '../../environment/valley/geography.js';
import { swap } from '../../environment/valley/ground.js';
import { mist } from './mist.js';
import { sites } from './place.js';
import { rumble } from './sound.js';

// Let a walker arrive on either side of the wreck and look across the lake.
// Glancing down the trail, looking at the sky or fighting leaves it for later.
function watching({x,z,yaw,pitch},ridge) {
  if(x < -128 || x > 235 || z < -590 || z > -393 || pitch < -.08 || pitch > .65) return false;
  const bearing=Math.atan2(x-ridge.x,z-ridge.z);
  return Math.cos(yaw-bearing)>.84;
}

export function create(ctx) {
  const {scene,sky,player,forest,targets}=ctx;
  const root=new Group(),birds=new Group();
  root.name='moving-mountain';
  // The range first comes into view on leaving the opening grove.
  (scene.getObjectByName('wide-valley') ?? scene).add(root);
  const {mountain,edge}=crossing(ctx);
  const ridge=mountain.position;
  // A dusting on the same steep slate faces as the neighbouring range.
  // Keep the seams, shadows and snow in local space as the ridge slides.
  swap(mountain.children[0].material,'fragmentShader','vec3 mineral=',`
    snow=max(snow,.83*smoothstep(.14,.36,grade+(p.y-603.)*.00017)*smoothstep(62.,532.,p.y));
    vec3 mineral=`);
  root.add(mountain,birds);
  const water=falls(mountain,edge,ctx), drift=mist(root,ctx.shared,ridge);
  const shore=sites[0];
  birds.scale.set(.6,.55,.8);
  birds.position.set(shore.x*(1-birds.scale.x),LAKE*(1-birds.scale.y),shore.z*(1-birds.scale.z));
  const fly=flock(birds), grind=rumble(forest,player,ridge);
  let age=0,drawn=0,air=0,look=0;
  function reset(retry) {
    if(retry) return;
    grind.stop();
    age=drawn=air=look=0;
    ridge.x=shift(0);
    fly(0);
  }
  function update(dt) {
    air+=dt;
    if(age>=73) return;
    if(age===0) {
      if(sky.raging || !watching(player,ridge) || targets.some(t=>t.hp && t.engaged)) {
        look=0;
        return;
      }
      look+=dt;
      if(look<.35) return;
      sky.defer(40);
    }
    age+=dt;
    ridge.x=shift(age);
  }
  function view(_,dt) {
    if(!dt) return;
    drift(air);
    water(air);
    if(age!==drawn) {
      fly(age);
      grind.update(age);
      drawn=age;
    }
  }
  return {
    reset,update,view,
    state:()=>({age,x:ridge.x,birds:birds.children[0].visible}),
    dispose() {
      reset(false);
      root.removeFromParent();
      root.traverse(o=>{o.geometry?.dispose(); o.material?.dispose();});
    }
  };
}
