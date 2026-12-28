import {clamp,lerp,smooth} from '../valley-01/util.js';
import {summit} from '../walking-mountain-02/summit.js';
import {shift as slide} from '../walking-mountain-02/shift.js';
import {swap} from '../valley-sword-01/environment/valley/ground.js';
import {erodeMountains} from './erosion.js';

const west=-326,east=214,north=-1740,floor=112;
const from=slide(0),to=slide(Infinity);

export function shift(t) {
  return lerp(west,east,(slide(t)-from)/(to-from));
}

export function crossing(sky) {
  const {mountain,edge}=summit(sky);
  // The old talus ran down to -250. Seat that whole last ring exactly on
  // the snowfield. The summit is now 556 m up, beside the 500 m peaks.
  mountain.scale.setScalar(15/64);
  mountain.position.set(west,floor+250*mountain.scale.y,north);
  // Windblown snow gathers in the hollows at the foot of the scree.
  swap(mountain.children[0].material,'fragmentShader','vec3 mineral=',`
    float drift=p.y-49.*grade-112.*(ridge.r-.5)-48.*(grit.a-.5);
    snow=max(snow,1.-smoothstep(-211.,68.,drift));
    vec3 mineral=`);
  return {mountain,edge};
}

// Squash the long axis of the scree fan to measure its swept footprint.
// The rock stays inside 136 m. Leave another 32 m for the coarsest tiles
// and their transitions, then feather out to the neighbouring slopes.
export function mountains(erosion) {
  return (x,z,y,base,tree=false)=>{
    const dx=x-clamp(x,west,east),dz=z-north;
    const d=Math.hypot(.4*dx,dz);
    if(d<=168) return tree ? null : floor;
    const ground=erosion ? erodeMountains(x,z,y,base) : y;
    if(d>=248) return ground;
    const rim=232+10*Math.sin(x*.022+z*.014)+6*Math.cos(x*.054-z*.027);
    return lerp(floor,ground,smooth(168,rim,d));
  };
}
