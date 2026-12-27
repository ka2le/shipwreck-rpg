import {advance, clamp} from '../../shared/walk.js';
import {TAU, smooth} from '../valley-01/util.js';

// Unroll the ring into a strip. Keep the signed distance in the ordinary
// walk pose so reset and changing quality restore the years and the view.
export const radius = 6.6;
export const circuit = TAU*radius;

export function calendar(distance) {
  const turns = distance/circuit;
  const phase = turns % 1;
  const peak = at => smooth(.206,.045,Math.abs(phase-at));
  const names = ['Spring','Summer','Autumn','Winter'];
  return {
    turns, years:40*Math.floor(turns), name:names[Math.floor(phase*4+.5)%4],
    spring:peak(0)+peak(1), summer:peak(.25), autumn:peak(.5), winter:peak(.75)
  };
}

export const path = {
  spawn:{x:0,z:0,pitch:-.035},
  height:()=>0,
  constrain:(x,z)=>({x:clamp(x,-.85,.85),z:Math.min(0,z)}),
  advance(p,world,side,forward,dt,bob) {
    // Let the player study a particular cottage while following the curve.
    const c=Math.cos(p.yaw), s=Math.sin(p.yaw);
    return advance(p,world,side*c+forward*s,forward*c-side*s,dt,bob,4.45);
  },
  positionCamera(camera,p) {
    const r=radius+p.x, yaw=-p.z/radius;
    camera.position.set(r*Math.cos(yaw),p.y+p.bob,-r*Math.sin(yaw));
    camera.rotation.set(p.pitch,p.yaw+yaw+.39,0,'YXZ');
    const zoom=clamp(camera.aspect/.99,.52,1);
    if(zoom!==camera.zoom) {
      camera.zoom=zoom;
      camera.updateProjectionMatrix();
    }
  }
};
