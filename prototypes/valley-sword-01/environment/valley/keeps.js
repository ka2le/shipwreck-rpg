import { BROW, FALLS } from './gorge.js';
import { CLEARED, LAWN, SEAT, TRODDEN } from '../../apparition/place.js';
import { GAPS, LAWNS as GATEWAYS } from '../../portals/places.js';

// Room for what lies hidden in the valley, see finds/, apparition/ and portals/. Nothing is sown in KEEPS, and no tree stands in GLADES.

// A small whirlwind dances where the trail comes into the golden wood. It flees down the slope from place to place.
export const WHIRL=[[-241,-517],[-243.5,-533.5],[-262,-546],[-249.5,-561]].map(([x,z],i)=>({ x,z,r:i<3 ? 1.7 : 3.1,shade:.12 }));
export const KEEPS=[...WHIRL,{ ...SEAT,shade:.2 },...GAPS];
// Low growth stays low around these.
export const LAWNS=[LAWN,...TRODDEN];
export const GLADES=[...WHIRL.map(({ x,z },i)=>({ x,z,r:i<3 ? 2.4 : 5.2 })),...CLEARED,...GATEWAYS];

// Open sky over the pool above the great fall, where the river comes down and goes on up. Only while it climbs.
export const BRIM=[{ x:BROW.x,z:BROW.z,r:12.2 },{ x:FALLS.x-3,z:FALLS.z,r:9.5 }];

// Behind the standing stones on the highest summit lies a garden that never freezes. land.js takes the snow away
// there and cover.js plants it. thawed is 1 in the middle of it and 0 where the snow begins.
export const GARDEN={ x:-54,z:-1326,r:12 };
const original={ x:-52,z:-1308.6,r:4.7 }; // independent walks keep their old snow line
const edge=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
export function thawed(x,z,n2,garden=original) {
  const dx=x-garden.x, dz=z-garden.z, far=garden.r*1.6;
  if (Math.abs(dx)>far || Math.abs(dz)>far) return 0;
  return edge(garden.r*1.18,garden.r*.72,Math.hypot(dx,dz)+.95*n2(x*.45,z*.45));
}
