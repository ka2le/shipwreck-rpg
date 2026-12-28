import { GARDEN } from '../../environment/valley/keeps.js';
import { tiny, inRoom as chamber } from '../../../root-door-02/scale.js';
import { smooth } from '../../../valley-01/util.js';

const {x,z}=GARDEN;
export const door={x,z};
export const gem={x,z:z-4.33*tiny,lift:1.56*tiny};
export const beetles=[
  [-.219,.669], [.254,1.124], [.961,.973], [-.989,1.345]
].map(([dx,dz])=>({x:x+dx,z:z+dz}));

export const inRoom=(a,b)=>chamber(a-x,b-z);
export const distance=(a,b)=>Math.hypot(a-x,b-z-.34);
// The open track skirts the outside of this ring. A walker has over
// sixty of their own metres to explore across the little meadow.
export const scaleAt=(a,b)=>tiny+(1-tiny)*smooth(2.6,9.6,distance(a,b));

// A level seedbed beneath the oak. Even a low-detail ground tile must
// be flat under the threshold, the little flagstones and the room.
function shape(a,b,p) {
  const d=Math.hypot(a-x,b-z);
  p.y=96+(p.y-96)*smooth(4.5,20,d);
}

const start=(dz,pitch)=>({x,z:z+dz,yaw:0,pitch});
export const sites=[
  {id:'root-door',label:'The shrinking garden',x,z,r:14,shape,shapeRadius:20,start:start(15,-.06)},
  {id:'beetles',label:'Root beetles',...beetles[0],r:0,start:start(2.54,-.055)},
  {id:'spring-room',label:'Spring · The root library',x:gem.x,z:gem.z,r:0,start:start(-.081,-.025)}
];
