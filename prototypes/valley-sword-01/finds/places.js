import { RIDES } from '../apparition/place.js';
import { gate, place } from '../portals/places.js';
import { BRIDGE, BROW, CAVE } from '../environment/valley/gorge.js';

function from(id,where,x,z,dx,dz,pitch=-.12) {
  return {id,where,x,z,r:2.6,start:{x:x+dx,z:z+dz,yaw:Math.atan2(dx,dz),pitch}};
}
const hoof=RIDES[0].at(-1), lantern=gate('lantern');
const bloom=place(lantern,0,9.8);

// Keep the last track visible beyond the stag's own trail, the seeds just
// above the rising river, and the flower in sight through the meadow trees.
export const discoveries=[
  from('tailwind','petals across the log',BRIDGE.x,BRIDGE.z-15,0,12,-.08),
  from('hare','last hoofprint',hoof.x,hoof.z,7.6,5.8,-.08),
  from('moss','moonbell meadow',7,-342,1,-10,-.17),
  from('milkweed','rising seeds',BROW.x,BROW.z+12,-6.5,-2,-.18),
  from('hookthorn','beads on whale ribs',-163.3,-472.1,7.3,5.85,-.13),
  // The head is below the feet on the underside of the wave.
  {id:'aftershock',where:'inverted roots',x:-3.1,v:.401,start:{x:-129,z:-450.88,yaw:-1.234,pitch:-.035}},
  from('frostrose','Lantern snowline',bloom.x,bloom.z,-6*Math.sin(lantern.turn),-6*Math.cos(lantern.turn),-.52)
];
export const findClearings=[
  ...discoveries.filter(d=>d.r),
  {x:CAVE.x,z:CAVE.z+15.65,r:3.1},
];
