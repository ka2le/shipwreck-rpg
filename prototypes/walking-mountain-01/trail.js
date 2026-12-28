import {createGrove as createValley} from '../valley-sword-01/environment/grove.js';
import * as trees from '../valley-sword-01/environment/trees/index.js';
import {createFooting} from '../valley-sword-01/footing.js';
import {createEdges} from '../valley-sword-01/edges.js';
import {summit} from './summit.js';
import {stride} from './stride.js';
import {weather} from './weather.js';
import {falls} from './falls.js';
import {flock} from './flock.js';
import {echo} from './echo.js';
import {passage} from './passage.js';

const spawn={x:156,z:-449,yaw:.237,pitch:.371};

export async function createGrove({scene,renderer,quality,seed,forest}) {
  const clearings=[{...spawn,r:8}];
  let sky;
  const valley=await createValley({
    scene,renderer,quality,seed,trees,dense:true,clearings,beds:{clearings},
    populate({shared,tex}){
      sky={shared,tex,quality};
      return {update(){},dispose(){},constrain:(x,z)=>({x,z})};
    }
  });
  await valley.prepareTrees(spawn);
  const feet=createFooting({world:valley,targets:[],obstacles:[],bruise(){}});
  const edges=renderer.getContextAttributes().antialias ? null : createEdges(renderer);
  const {mountain,limb,edge}=summit(sky);
  scene.add(mountain);
  const stand=stride(scene,mountain,limb,valley.height);
  const air=weather(scene,sky),water=falls(mountain,edge,sky);
  const birds=flock(scene),resound=echo(forest);
  valley.look({exposure:.79,sky:2.1,sun:6.25});

  // Keep the mountain asleep through the title screen, and stop the
  // crossing on pause. R and Start over both give us a new walker.
  let walker,last;
  const returnKey='shipwreck.walking-mountain-01.crossing';
  return {
    ...valley,spawn,afterRender:edges?.draw,
    ready() {
      // The detail switch reloads the scene at the same viewpoint.
      try {
        const resume=JSON.parse(sessionStorage.getItem(returnKey));
        sessionStorage.removeItem(returnKey);
        if(resume && resume.x===walker.x && resume.z===walker.z && Number.isFinite(resume.t))
          walker.crossing=resume.t;
      } catch {}
      document.getElementById('quality').addEventListener('change',()=>{
        const {x,z,crossing:t}=walker;
        try { sessionStorage.setItem(returnKey,JSON.stringify({x,z,t})); } catch {}
      });
    },
    advance:(p,_,side,forward,dt,bob)=>feet.move(p,side,forward,dt,false,bob),
    positionCamera(camera,p,active) {
      if(walker!==p) { walker=p; last=undefined; p.crossing=0; }
      const now=performance.now();
      if(active && last!==undefined) p.crossing+=Math.min(.5,(now-last)*.001);
      last=active ? now : undefined;
      const fov=Math.max(65,Math.min(105,54/camera.aspect));
      if(camera.fov!==fov || camera.far!==6800) {
        camera.fov=fov;
        camera.far=6800;
        camera.updateProjectionMatrix();
      }
    },
    update(time,dt,camera) {
      const t=walker.crossing;
      air(t,valley,camera.position);
      valley.update(time,dt,camera);
      const state=passage(t);
      stand(state);
      birds(t);
      resound(t,state,camera.position);
      water(t);
    }
  };
}
