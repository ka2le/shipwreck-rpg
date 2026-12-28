import * as T from 'three';
import {clamp,lerp,smooth,TAU} from '../valley-01/util.js';

// The north pass runs just outside the walkable mountains. A stride covers
// 216 m. The plant points stay in world space even while the ridge rocks.
const first=-480, depth=-2130, stride=216, strides=10;
export const swing=.247, period=18;
export const start=15, finish=start+period*strides;
export const legs=[
  {x: 406,z: 158,phase:0},
  {x:-204,z:-214,phase:.25},
  {x: 184,z:-228,phase:.50},
  {x:-382,z: 144,phase:.75}
];

export function passage(t) {
  const phase=clamp((t-start)/period,0,strides);
  const a=phase*TAU;
  const walking=smooth(0,.27,phase)*smooth(strides,strides-.25,phase);
  const waking=smooth(3,16,t)*smooth(finish+16,finish-1,t);
  const heave=smooth(3,11,t)*smooth(16,11,t);
  const trample=(17*Math.sin(a*2-.5)+6*Math.sin(a*4-.32))*walking;
  const gather=smooth(1.7,3,t)*smooth(5,3,t);
  // Weight goes forward to stand, then rolls onto each planted pair.
  const x=first+phase*stride + 27*heave + 8*Math.sin(a*2)*walking;
  const y=380+718*waking - 19*gather + trample + 26*Math.sin(a*.12)*walking;
  const z=depth-24*Math.sin(a+.7)*walking;
  const roll=.061*heave-.017*gather+.026*Math.sin(a*2-1.6)*walking;
  const bank=.021*Math.cos(a+.28)*walking;
  return {x,y,z,roll,bank,waking,phase,walking};
}

export function foothold(leg,phase,height) {
  const side=Math.sign(leg.z);
  const x0=first+leg.x, z=depth+leg.z+side*87;
  const local=phase-leg.phase;
  const n=Math.floor(local), part=local-n;
  const at=i=>x0+stride*clamp(i+leg.phase-.5+swing/2,0,strides);
  // Start and finish on a short step instead of teleporting the feet.
  const from=n<=0 ? x0 : n===strides ? x0+stride*strides : at(n);
  const to=n<0 ? from : n>=strides-1 ? x0+stride*strides : at(n+1);
  const u=from!==to ? clamp(part/swing,0,1) : 0;
  const lift=Math.sin(u*Math.PI)**2;
  const travel=smooth(.08,.94,u);
  const x=lerp(from,to,travel);
  const y=lerp(height(from,z),height(to,z),smooth(0,1,u))+lift*179;
  return {x,y,z:z+side*25*lift,lift};
}

// Two links folded away from the ribs. The outside bend is largely in
// depth so that the knees clear one another even when the animal sits.
export function bend(hip,ankle,leg,waking) {
  const line=ankle.clone().sub(hip), length=line.length();
  const axis=line.normalize();
  const out=new T.Vector3(-Math.sign(leg.x)*.84,.04,Math.sign(leg.z));
  out.addScaledVector(axis,-axis.dot(out)).normalize();
  const radius=Math.sqrt(Math.max(0,478**2-(length*.5)**2))*.67;
  const knee=hip.clone().lerp(ankle,.5).addScaledVector(out,radius*waking);
  return knee;
}
