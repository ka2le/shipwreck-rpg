import { distance, inRoom } from './place.js';
import { grow } from './garden.js';
import { gardenWalk } from './walk.js';

export function create(ctx) {
  const {player,camera}=ctx;
  const solids=[], walk=gardenWalk(ctx,solids);
  ctx.gardenSolids=solids; // Also the roots and mushroom stems the beetles have to go around.
  const normal=camera.near;
  let garden,changed=false;
  function lens(scale) {
    if(scale===1 && !changed) return;
    changed=scale!==1;
    if(camera.near===normal*scale) return;
    camera.near=normal*scale;
    camera.updateProjectionMatrix();
  }
  function view(time) {
    const d=distance(player.x,player.z);
    if(!garden && d<620) garden=grow(ctx,solids);
    garden?.view(d,camera,time);
    lens(player.scale);
  }
  return {
    ...walk,
    reset() {
      walk.reset();
      lens(player.scale);
    },
    update() {
      // Do not schedule a fresh, human-sized wreck to land across the
      // tiny doorway. A squall that was already overhead passes normally.
      if(player.scale<1) ctx.sky.defer(2);
    },
    view,
    state:()=>({scale:player.scale,room:inRoom(player.x,player.z),distance:distance(player.x,player.z)}),
    dispose() {
      lens(1);
      garden?.dispose();
    }
  };
}
