import { advance, clamp } from '../../shared/walk.js';
import { lerp, smooth } from '../valley-01/util.js';

// All distances are in metres. Only the walker changes size. The last stretch
// is level so a beetle, the arch and a human stride can be compared up close.
export const tiny = .082;
export const spawn = {x:0,z:6.25,pitch:-.23};
export const sizeAt = (x,z) => lerp(tiny,1,smooth(1.05,5.8,Math.hypot(x,z)));
export const doorAngle = z => 1.65*smooth(3.9,1.26,z/tiny);

export function constrain(x,z) {
  // Follow the narrowing gap between the roots through the open doorway.
  z = clamp(z,-2.14*tiny,8);
  const width = .49*tiny + .052*smooth(.13,.74,z) + .186*smooth(.86,1.49,z)
    + 2.4*smooth(1.3,6.1,z);
  return {x:clamp(x,-width,width),z};
}

export function walk(p,world,side,forward,dt,bob) {
  const size = sizeAt(p.x,p.z);
  const moved = advance(p,world,side,forward,dt,false,3.1*size);
  // Footfalls and sway still occur once per stride, even for tiny steps.
  p.walked += moved/size-moved;
  if (bob) {
    const stride = Math.sin(p.walked*2*Math.PI/.88);
    p.bob += .021*size*stride*clamp(moved/size/(dt || 1)/2.5,0,1)*(1-Math.exp(-14*dt));
  }
  return moved/size;
}

export function positionCamera(camera,p) {
  const size = sizeAt(p.x,p.z);
  p.y = 1.62*size;
  camera.position.y = p.y+p.bob;
  // Ease the initial downward glance towards the horizon under the leaves.
  camera.rotation.x = clamp(p.pitch+.155*smooth(3.6,.89,p.z),-1.42,1.44);
  const near = .028*size, zoom = clamp(camera.aspect/.88,.66,1);
  if (near!==camera.near || zoom!==camera.zoom) {
    camera.near=near;
    camera.zoom=zoom;
    camera.updateProjectionMatrix();
  }
}
