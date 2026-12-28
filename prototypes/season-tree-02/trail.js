import { createGrove as createValley } from '../valley-sword-01/environment/grove.js';
import * as trees from '../valley-sword-01/environment/trees/index.js';
import { loadTree } from '../valley-sword-01/environment/trees/assets.js';
import { clearings } from '../valley-sword-01/routes.js';
import { grounds } from '../valley-sword-01/wildlife/ranges.js';
import { createEdges } from '../valley-sword-01/edges.js';
import { floweringOak } from './oak.js';

// Open grass between the west shore and the trail. Keep the valley's planting,
// terrain, brush contact and footstep sounds. Only the new trunk needs a solid.
const root={ x:-80, z:-659 };

export async function createGrove({scene,renderer,quality,seed}) {
  const edges=renderer.getContextAttributes().antialias ? null : createEdges(renderer);
  let shared;
  const [world,oak]=await Promise.all([
    createValley({ scene, renderer, quality, seed, trees, camps:grounds(), dense:true,
      clearings:[...clearings,{...root,r:1.04}], beds:{clearings:[...clearings,{...root,r:16}]},
      populate:()=>({ update(){}, constrain:(x,z)=>({x,z}), dispose(){} }),
      onForest(forest,uniforms){ shared=uniforms; }
    }),
    loadTree('oak')
  ]);
  const spawn={x:root.x,z:root.z+14,yaw:0,pitch:.29};
  const turn=floweringOak({scene,oak,shared,root,world});
  await world.prepareTrees(spawn);
  return {
    ...world, spawn,
    constrain(x,z,ox,oz) {
      const p=world.constrain(x,z,ox,oz);
      const dx=p.x-root.x, dz=p.z-root.z, d=Math.hypot(dx,dz);
      if(d>=1) return p;
      return d>0 ? {x:root.x+dx/d,z:root.z+dz/d} : {x:root.x,z:root.z+1};
    },
    positionCamera(camera,pose) {
      turn(pose.x-root.x,pose.z-root.z);
      // Preserve the full crown in portrait without aiming for the player.
      const zoom=Math.min(1,Math.max(.5,camera.aspect));
      if(camera.zoom!==zoom) {
        camera.zoom=zoom;
        camera.updateProjectionMatrix();
      }
    },
    afterRender:edges?.draw
  };
}
