import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

export const { sin, cos, PI, hypot, min, max } = Math;
export const clamp = (x,lo=0,hi=1)=>max(lo,min(hi,x));
export const mix = (a,b,t)=>a+(b-a)*t;
export function ease(a,b,x) {
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}

const angles=new Euler();
export function rotate(q,pitch,yaw=0,roll=0) {
  return q.setFromEuler(angles.set(pitch,yaw,roll,'YXZ'));
}

const inverse=new Quaternion(), basis=new Matrix4();
const reach=new Vector3(), bend=new Vector3(), joint=new Vector3();
const x=new Vector3(), y=new Vector3(), z=new Vector3();
const upperQ=new Quaternion(), lowerQ=new Quaternion();

function orient(bone,axis,q) {
  y.copy(bone).normalize().negate();
  z.crossVectors(axis,y).normalize();
  x.crossVectors(y,z);
  q.setFromRotationMatrix(basis.makeBasis(x,y,z));
}

// The pole sets the hinge plane. Both bones run down local Y. The kneecap
// faces the bend, whereas the outside of an arm carries the shoulder plate.
function solve(upper,lower,a,b,offset,pole,arm) {
  const d=clamp(offset.length(),Math.abs(a-b)+.001,a+b-.00005);
  const along=(a*a-b*b+d*d)/(2*d);
  const lift=Math.sqrt(max(0,a*a-along*along));
  reach.copy(offset).normalize();
  bend.copy(pole).addScaledVector(reach,-pole.dot(reach)).normalize();
  joint.copy(reach).multiplyScalar(along).addScaledVector(bend,lift);
  if(arm) x.set(1,0,0);
  else x.crossVectors(bend,reach);
  orient(joint,x,upperQ);
  if(arm) x.set(1,0,0);
  orient(reach.multiplyScalar(d).sub(joint),x,lowerQ);
  upper.quaternion.copy(upperQ);
  lower.quaternion.copy(inverse.copy(upperQ).invert()).multiply(lowerQ);
}

const target=new Vector3(), pole=new Vector3();

export function leg(pelvis,limb,ankle,sole,knee) {
  const {thigh,shin,foot}=limb;
  target.copy(ankle).sub(pelvis.position).applyQuaternion(inverse.copy(pelvis.quaternion).invert()).sub(thigh.position);
  pole.copy(knee).applyQuaternion(inverse);
  solve(thigh,shin,.44,.435,target,pole,false);
  foot.quaternion.multiplyQuaternions(pelvis.quaternion,lowerQ).invert().multiply(sole);
}

export function arm(limb,side,wrist,flare) {
  const {upperArm,forearm}=limb;
  // A reaching shoulder glides around the ribcage before the elbow locks.
  upperArm.position.set(side*.213,.365,0);
  target.copy(wrist).sub(upperArm.position);
  const extend=max(0,target.length()-.568);
  upperArm.position.addScaledVector(target,extend/(target.length()||1));
  target.copy(wrist).sub(upperArm.position);
  pole.set(side*flare,-1,-.28);
  solve(upperArm,forearm,.313,.277,target,pole,true);
}
