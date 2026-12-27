import { createGrove as createValley } from '../valley-sword-01/environment/grove.js';
import * as trees from '../valley-sword-01/environment/trees/index.js';
import { FALLS } from '../valley-sword-01/environment/valley/gorge.js';
import { createEdges } from '../valley-sword-01/edges.js';
import { smooth } from '../valley-01/util.js';
import { start, bank, crossing } from './ride.js';
import { reverseCurrent } from './current.js';

function riverSound(forest) {
  let rumble, hiss;
  return {
    plunge() {
      if(!forest.ctx || forest.muted) return;
      forest.sound(false,0,0,.8,1700,180,.7);
      forest.sound(false,.12,.17,.97,5300,820,.21);
    },
    update({x,y,z}) {
      if(!forest.ctx) return;
      rumble??=forest.layer(260,0,0,-.12);
      hiss??=forest.layer(2200,0,0,.14);
      const near=smooth(95,50,Math.hypot(x-FALLS.x-9,z-FALLS.z));
      const force=smooth(62,11,Math.hypot(x-FALLS.x-9,z-FALLS.z)) * smooth(-5,-19,y);
      const t=forest.ctx.currentTime;
      rumble.setTargetAtTime(.14*near+force*.84,t,.17);
      hiss.setTargetAtTime(.035*near+force*.24,t,.13);
    }
  };
}

export async function createGrove({scene,renderer,quality,seed,forest}) {
  const clearings=[{...bank,r:7}];
  const world=await createValley({
    scene,renderer,quality,seed,trees,dense:true,clearings,beds:{clearings},
    populate:()=>({update(){},dispose(){},constrain:(x,z)=>({x,z})})
  });
  await world.prepareTrees(start);
  const audio=riverSound(forest), water=reverseCurrent(scene);
  const edges=renderer.getContextAttributes().antialias ? null : createEdges(renderer);
  return {
    ...world,spawn:start,advance:crossing(world,audio.plunge),
    afterRender:edges?.draw,
    update(time,dt,camera) {
      water(time);
      world.update(time,dt,camera);
      audio.update(camera.position);
    },
    ready:restoreRide
  };
}

// The shared detail selector reloads at the player's ground coordinates.
// In the air we also need the height and the phase of the crossing.
function restoreRide(reset,pose) {
  const key='shipwreck.rising-falls-01.ride';
  try {
    const data=JSON.parse(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
    if(data && data.x===pose().x && data.z===pose().z) Object.assign(pose(),data);
  } catch {}
  document.getElementById('quality').addEventListener('change',()=>{
    const {x,y,z,ride}=pose();
    if(ride) try { sessionStorage.setItem(key,JSON.stringify({x,y,z,ride})); } catch {}
  });
}
