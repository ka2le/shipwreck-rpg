import {clamp} from '../../shared/walk.js';
import {EYE} from '../valley-01/layout.js';
import {INNER} from './environment/valley/land.js';
import {findGround} from './routes.js';

// Keep the camera inside the detailed valley, above the water and rock shelves.
// The stick and W fly along the view. Explicit climb and dive work even when
// looking in the opposite direction. Releasing every control leaves a hover.
export function fly(world,p,side,forward,rise,boost,dt) {
  const step=(boost?120:40)*dt/Math.max(1,Math.hypot(side,forward,rise));
  const ahead=rise?forward:forward*Math.cos(p.pitch);
  const vertical=rise || forward*Math.sin(p.pitch);
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  p.x=clamp(p.x+step*(side*c-ahead*s),INNER.x+8,-INNER.x-8);
  p.z=clamp(p.z-step*(side*s+ahead*c),INNER.z+8,30);
  const floor=Math.max(world.height(p.x,p.z),world.land.LAKE,world.land.probe(p.x,p.z).level);
  p.y=Math.max(floor+EYE,Math.min(320,p.y+step*vertical));
}

// A cliff or a closed basin may project back onto itself. Only land where
// the normal walker can take a step, falling back to the nearest open trail.
export function landingPoint(world,p) {
  const canStand=({x,z})=>[[.35,0],[-.35,0],[0,.35],[0,-.35]].some(([dx,dz])=>{
    const q=world.constrain(x+dx,z+dz,x,z);
    return Math.hypot(q.x-x,q.z-z)>.2;
  });
  return findGround(world,p.x,p.z,canStand) ?? world.spawn;
}

export function setFlight(world,p,on) {
  if(on===p.debugFlight) return;
  p.vx=p.vz=p.bob=0;
  if(on) p.y+=3;
  else {
    const {x,z}=landingPoint(world,p);
    p.x=x; p.z=z; p.y=world.height(x,z)+EYE;
  }
  p.debugFlight=on;
}
