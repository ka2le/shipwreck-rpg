import { curve, lerp, smooth } from '../../../valley-01/util.js';
import { path, poolLevel } from '../../../sleeping-hill-02/land.js';
import { shoreline } from '../../../sleeping-hill-03/spring.js';

export const hill={x:-172,y:-82.4,z:-743};
const spine=curve([[-30,7],[-16,8.35],[-8,8.6],[-2,8.75],[3,10.96],
  [7,12.76],[10,12.9],[14,11.86],[22,7.48],[30,3.8],[36,1.3]]);

// The drawn surface laps over the coarser valley tiles, then tucks back
// underneath. Leave clearance for their largest triangles below the pools.
export const overlap=d=>.69*smooth(32,23,d)+.84*smooth(19,14,d);

function shape(x,z,p,noise) {
  const u=x-hill.x, v=z-hill.z, d=Math.hypot(u,v);
  const shoulder=Math.hypot(u*1.14,v-.7)+1.25*noise.n2(u*.083,v*.092);
  const blend=smooth(36,16,shoulder)*smooth(36,31,d);
  const turf=smooth(.6,6,path(u,v));
  let y=spine(v)+(.27+1.23*turf)*noise.fbm(u*.116,v*.105)
    +(.12+.18*turf)*noise.fbm(u*.42,v*.4);
  const shore=shoreline(u,v,noise);
  if(shore<1.66) {
    const bed=poolLevel+.92*Math.tanh((shore-1)*2.1);
    y=lerp(y,bed,smooth(1.66,1.13,shore)*smooth(.12,.95,Math.abs(u)));
  }
  p.y=lerp(p.y,hill.y+y,blend)-overlap(d);
}

export const sites=[{
  id:'sleeping-hill',label:'Sleeping hillside',...hill,r:36,shapeRadius:36,shape,
  start:{x:hill.x+2.25,z:hill.z+6.6,yaw:.19,pitch:-.42}
}];
