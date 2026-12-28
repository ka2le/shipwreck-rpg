import { createGrove as createValley } from '../valley-sword-01/environment/grove.js';
import * as trees from '../valley-sword-01/environment/trees/index.js';
import { clearings } from '../valley-sword-01/routes.js';
import { grounds } from '../valley-sword-01/wildlife/ranges.js';
import { createEdges } from '../valley-sword-01/edges.js';
import { dusk } from './dusk.js';
import { shoal } from './drift.js';

const spawn={x:217,z:-468,yaw:1.16,pitch:.608};

export async function createGrove({scene,renderer,quality,seed}) {
  const edges=renderer.getContextAttributes().antialias ? null : createEdges(renderer);
  let shared;
  const world=await createValley({
    scene,renderer,quality,seed,trees,camps:grounds(),dense:true,clearings,beds:{clearings},
    populate:()=>({ update(){}, constrain:(x,z)=>({x,z}), dispose(){} }),
    onForest(forest,uniforms){ shared=uniforms; }
  });
  await world.prepareTrees(spawn);
  const drawAir=dusk(scene,world,shared), swim=shoal(scene,shared,quality);
  let walking=false,clock=0,travel=0,previous=0;
  return {
    ...world, spawn,
    update(time,dt,camera) {
      world.update(time,dt,camera);
      drawAir();
      // Keep the shoal in sight until the walker sets out.
      if(time<previous) clock=travel=0;
      else if(walking) { clock+=dt; travel+=dt; }
      else if(!travel) clock+=dt*.42;
      previous=time;
      swim(clock,travel,camera,renderer.domElement.height);
    },
    positionCamera(camera,pose,active) {
      walking=active;
      // Keep the entire leading bell in the sky in portrait orientation.
      const zoom=Math.min(.84,Math.max(.555,camera.aspect*1.25));
      if(camera.zoom!==zoom) {
        camera.zoom=zoom;
        camera.updateProjectionMatrix();
      }
    },
    afterRender:edges?.draw
  };
}
