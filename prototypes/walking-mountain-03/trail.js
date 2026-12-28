import {createGrove as createValley} from '../valley-sword-01/environment/grove.js';
import * as trees from '../valley-sword-01/environment/trees/index.js';
import {createFooting} from '../valley-sword-01/footing.js';
import {createEdges} from '../valley-sword-01/edges.js';
import {Group} from 'three';
import {crossing,shift,mountains} from './pass.js';
import {shadeMountains} from './erosion.js';
import {weather} from '../walking-mountain-01/weather.js';
import {falls} from './falls.js';
import {flock} from '../walking-mountain-01/flock.js';
import {rumble} from '../walking-mountain-02/shift.js';

const spawn={x:156,z:-449,yaw:.206,pitch:.3};

export async function createGrove({scene,renderer,quality,seed,forest}) {
  const clearings=[{...spawn,r:8}];
  const erosion=new URLSearchParams(location.search).get('erosion')!=='off';
  const terrain=mountains(erosion);
  let sky;
  const valley=await createValley({
    scene,renderer,quality,seed,trees,dense:true,clearings,beds:{clearings},
    mountains:terrain,
    populate({shared,tex}){
      sky={shared,tex,quality};
      return {update(){},dispose(){},constrain:(x,z)=>({x,z})};
    }
  });
  if(erosion) await shadeMountains(scene,valley.land,terrain);
  await valley.prepareTrees(spawn);
  const feet=createFooting({world:valley,targets:[],obstacles:[],bruise(){}});
  const edges=renderer.getContextAttributes().antialias ? null : createEdges(renderer);
  const {mountain,edge}=crossing(sky);
  const mist=new Group(),birds=new Group();
  scene.add(mountain,mist,birds);
  // Bring the banks and the two waves of birds down to this lower pass.
  mist.scale.set(1,.4,.65);
  mist.position.set(0,40,-478);
  const air=weather({add:m=>mist.add(m),getObjectByName:name=>scene.getObjectByName(name)},sky);
  for(const cloud of mist.children) {
    // The soft edges are shaded in world metres.
    const bank=cloud.material.uniforms.uBank.value;
    bank.x=bank.x*mist.scale.y+mist.position.y;
    bank.y*=mist.scale.y;
  }
  birds.scale.set(.6,.55,.8);
  birds.position.set(spawn.x*.4,-93*.45,spawn.z*.2);
  const fly=flock(birds),water=falls(mountain,edge,sky),resound=rumble(forest);
  valley.look({exposure:.79,sky:2.1,sun:6.25});

  // The shift only runs during play. R and Start over both replace the pose.
  let walker,last;
  const returnKey='shipwreck.walking-mountain-03.crossing';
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
      const fov=Math.max(58,Math.min(100,48/camera.aspect));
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
      mountain.position.x=shift(t);
      fly(t);
      resound(t,mountain.position,camera.position);
      water(t);
    }
  };
}
