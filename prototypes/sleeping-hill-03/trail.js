import { createGrove as climb } from '../sleeping-hill-02/trail.js';
import { poolRise } from '../sleeping-hill-02/land.js';
import { shoreline, spring } from './spring.js';
import { outcrop } from './stone.js';
import { waterside } from './waterside.js';

// Keep the same seed, route, collisions, audio, camera and breathing curve.
// The still shelf under both ponds also carries all their shoreline details.
function scenery(env) {
  const water=spring(env), stone=outcrop(env), fringe=waterside(env);
  return (t,eye)=>{
    water(t,eye);
    stone(t,eye);
    fringe.position.y=poolRise*t;
    fringe.visible=Math.hypot(eye.x,eye.z+6)<32;
  };
}

export function createGrove(options) {
  const detailOverrides={
    high:{step:.15,mirror:896,aniso:8},
    low:{step:.22,mirror:448,tile:512},
    phone:{step:.28}
  }[options.quality];
  return climb({...options,shoreline,scenery,detailOverrides});
}
