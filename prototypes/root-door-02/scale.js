import { advance, clamp } from '../../shared/walk.js';
import { lerp, smooth } from '../valley-01/util.js';

const { hypot, abs, sign, sin } = Math;
export const tiny = .082;
export const spawn = {x:0,z:6.65,pitch:-.153};
export const radius = (x,z) => hypot(x,z-.34);
export const sizeAt = (x,z) => lerp(tiny,1,smooth(1.96,4.14,radius(x,z)));

// Measure distance to the worn tracks. This only influences plants and soil.
// The central track crosses a loop through the grass and a human-scale fork.
export function track(x,z) {
  const d=radius(x,z);
  const road = abs(d - 5.85 - .31*sin(3*Math.atan2(x,z-.34))) / .91;
  const stem = z < 0 ? 9 : abs(x)/(.15+.034*sin(6*z)+.61*smooth(1.9,5.9,z));
  const lane = abs(hypot(x*.77,z-1.11) - .71 - .062*sin(6*x-z*4)) / .145;
  return Math.min(road,stem,lane);
}

export const inRoom = (x,z) => abs(x)<.245 && z<0 && z>-.545;
export const opening = (x,z) => inRoom(x,z) ? 1 : smooth(.32,.134,hypot(x*1.35,z));

// The hollow behind the door is cut into the same obstacle as the tree.
// A visitor can enter only by the opening, then walk around the pedestal.
export function collision(solids) {
  return (x,z,oldX,oldZ) => {
    const limit=hypot(x,z);
    if(limit>10.2) return {x:x*10.2/limit,z:z*10.2/limit};
    const pad=.207*sizeAt(x,z);
    const jamb=.052;
    if(inRoom(oldX,oldZ)) {
      z=Math.max(-.497,z);
      if(z>-.052 && abs(x)>jamb) {
        if(abs(oldX)<=jamb) x=sign(x)*jamb;
        else z=-.052;
      }
      x=clamp(x,z>-.052?-jamb:-.147,z>-.052?jamb:.147);
      // The open door rests against the left side of the entry.
      if(x<-.048 && x>-.105 && z>-.163) {
        if(oldZ<=-.163) z=-.163;
        else x=oldX<-.08?-.105:-.048;
      }
      const d=hypot(x,z+.355);
      if(d===0) z=-.249;
      else if(d<.106) {
        x*=.106/d;
        z=(z+.355)*.106/d-.355;
      }
      return {x,z};
    }
    for(const {cx,cz,r} of solids) {
      const dx=x-cx,dz=z-cz,range=r+pad;
      if(abs(dx)>range || abs(dz)>range) continue;
      const d=hypot(dx,dz);
      if(d<range && d>0) {
        x=cx+dx*range/d;
        z=cz+dz*range/d;
      }
    }
    if(abs(x)<.26 && z>-.56 && z<.046 && abs(x)>jamb) {
      if(abs(oldX)<=jamb && oldZ<.046) x=sign(x)*jamb;
      else if(abs(oldX)>=.26 && oldZ<.046) x=sign(x)*.26;
      else z=.046;
    }
    return {x,z};
  };
}

export function walk(p,world,side,forward,dt,bob) {
  const size=sizeAt(p.x,p.z);
  const pace=lerp(4.8,3.54,smooth(tiny,1,size));
  const step=advance(p,world,side,forward,dt,false,pace*size);
  // Footfalls stay the same distance apart in the walker's frame of reference.
  p.walked += step/size-step;
  if (bob) {
    const sway=.019*size*sin(p.walked*2*Math.PI/.88);
    p.bob+=sway*clamp(step/size/(dt || 1)/3,0,1)*(1-Math.exp(-14*dt));
  }
  return step/size;
}

export function positionCamera(camera,p) {
  const size=sizeAt(p.x,p.z);
  // Only the clip plane follows the scale change. Looking around stays
  // independent of movement, even backing out or entering from the sides.
  const near=.027*size, zoom=clamp(camera.aspect/.88,.66,1);
  if (near!==camera.near || zoom!==camera.zoom) {
    camera.near=near;
    camera.zoom=zoom;
    camera.updateProjectionMatrix();
  }
}
