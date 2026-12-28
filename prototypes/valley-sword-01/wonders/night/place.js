import { smooth } from '../../../valley-01/util.js';

// Only the mouth needs a cut in the valley floor. Trees can grow over
// the buried room, and a walker in those woods stays in broad daylight.
const x=54, z=-776;
export const foot=-84;
function shape(a,b,p) {
  const u=a-x, v=b-z;
  const cut=smooth(2.94,1.67,Math.abs(u))*smooth(-3.9,-1.7,v);
  const ramp=3.86*smooth(5.1,-2,v)*cut;
  p.y=foot+(p.y-foot)*smooth(6,11,Math.hypot(u,v))-ramp;
}

export const sites=[{
  id:'night-rock', label:'Night inside a rock', x,z, r:6.5,
  start:{x,z:z+11.6,yaw:0,pitch:.017}, shape, shapeRadius:11
}];
