import { Quaternion, Vector3 } from 'three';
import { clamp, ease, leg, PI, rotate, sin } from './joints.js';

const axis=new Quaternion(), body=new Quaternion(), q=new Quaternion(), socket=new Quaternion();
const base=new Vector3(), ankle=new Vector3(), knee=new Vector3(), point=new Vector3();
const sole=new Quaternion(), wrist=new Vector3();

function snapshot(rig,state,e) {
  // Start exactly where a burst interrupted the stride or magazine change.
  const {pelvis,chest,head,weapon,magazine}=rig;
  const chestQ=pelvis.quaternion.clone().multiply(chest.quaternion);
  const chestPos=chest.position.clone().applyQuaternion(pelvis.quaternion).add(pelvis.position);
  const stock=weapon.position.clone().applyQuaternion(chestQ).add(chestPos);
  const barrel=chestQ.clone().multiply(weapon.quaternion);
  const limb=(side,i)=>({
    ankle:state.feet[i].ankle.clone(), knee:state.feet[i].knee.clone(), sole:state.feet[i].sole.clone(),
    arm:side.upperArm.quaternion.clone(), elbow:side.forearm.quaternion.clone(),
    hand:side.grip.quaternion.clone(), shoulder:side.upperArm.position.clone()
  });
  return {
    hip:pelvis.position.clone(), waist:pelvis.quaternion.clone(), spine:chestQ,
    head:chestQ.clone().multiply(head.quaternion),
    stock,barrel,
    loose:e.reload>.24 && e.reload<.764,
    magPos:magazine.position.clone().applyQuaternion(barrel).add(stock),
    magQ:barrel.clone().multiply(magazine.quaternion),
    left:limb(rig.left,0), right:limb(rig.right,1),
    side:e.index%2?-1:1, crouch:state.low,
    momentum:clamp(state.vx*.052,-.21,.21)
  };
}

function dropLeg(rig,limb,initial,s,sign,fall) {
  const tucked=sign===s;
  ankle.set(s*(tucked?.305:.185),.095,tucked?.667:.814).applyQuaternion(axis).add(base);
  ankle.lerp(initial.ankle,1-fall);
  ankle.y+=sin(fall*PI)*(tucked?.102:.034);
  rotate(sole,-1.34,s*.55,s*.17).premultiply(axis).slerp(initial.sole,1-fall);
  knee.set(s*(tucked?.71:.31),1,.09).applyQuaternion(axis).lerp(initial.knee,1-fall);
  leg(rig.pelvis,limb,ankle,sole,knee);
}

function releaseArm(limb,weapon,initial,s,sign,open,scout) {
  const {upperArm,forearm,grip}=limb;
  const wide=sign===s;
  upperArm.position.copy(initial.shoulder).lerp(point.set(s*.213,.365,0),open);
  rotate(q,(wide?.745:.57)-(scout?.115:0),s*.15,s*(wide?1.03:.55));
  upperArm.quaternion.copy(initial.arm).slerp(q,open);
  rotate(q,-.3,0,s*(wide?.04:.17));
  forearm.quaternion.copy(initial.elbow).slerp(q,open);
  // When the rifle leaves the grasp, drive the glove from the cuff instead.
  wrist.set(0,-.277,0).applyQuaternion(forearm.quaternion).add(forearm.position)
    .applyQuaternion(upperArm.quaternion).add(upperArm.position);
  q.copy(weapon.quaternion).invert();
  grip.position.copy(wrist).sub(weapon.position).applyQuaternion(q);
  q.multiply(upperArm.quaternion).multiply(forearm.quaternion).multiply(rotate(socket,PI/2,s*.2));
  grip.quaternion.copy(initial.hand).slerp(q,open);
}

// Hip buckles first. Shoulder blades land next, followed by loose limbs and
// the helmet. The settled frame is tangent to the hillside beneath the body.
export function collapse(rig,state,e,slope) {
  const f=state.fall??=snapshot(rig,state,e);
  if(f.rest) return;
  const {pelvis,chest,head,weapon,magazine}=rig;
  const {side}=f;
  const t=e.dead*(e.role==='heavy'?.91:1)*(1+.18*f.crouch);
  const kick=sin(PI*ease(0,.29,t));
  const buckle=ease(.042,.488,t);
  const land=ease(.14,.684,t);
  const neck=ease(.19,.769,t);
  const rebound=sin(PI*ease(.673,.92,t));
  const scout=e.role==='scout';
  const height=scout?.153:.198;
  rotate(axis,0,(.33+.13*sin(e.index*2))*side+f.momentum).premultiply(slope);
  base.set(-f.momentum,0,-.42).applyQuaternion(axis);

  point.set(0,height,-.03).applyQuaternion(axis).add(base);
  pelvis.position.copy(f.hip).lerp(point,buckle);
  pelvis.position.y+=.022*kick;
  rotate(q,-1.09*buckle,.12*side*buckle,.05*side*buckle).premultiply(axis);
  pelvis.quaternion.copy(f.waist).slerp(q,buckle);
  rotate(q,(scout?-1.534:-1.59)+.111*rebound,-.055*side,.17*side).premultiply(axis);
  body.copy(f.spine).slerp(q,land).multiply(rotate(socket,-.29*kick,.25*side*kick,.08*side*kick));
  chest.quaternion.copy(pelvis.quaternion).invert().multiply(body);
  rotate(q,-2.14+.23*rebound,.55*side,.02*side).premultiply(axis);
  head.quaternion.copy(f.head).slerp(q,neck).multiply(rotate(socket,-.32*kick))
    .premultiply(socket.copy(body).invert());

  dropLeg(rig,rig.left,f.left,1,side,ease(.114,.68,t));
  dropLeg(rig,rig.right,f.right,-1,side,ease(.14,.795,t));
  const drop=ease(.048,.64,t);
  const bounce=sin(PI*ease(.641,.838,t));
  point.set(-.65,.083+.054*bounce,-.8).applyQuaternion(axis).add(base);
  weapon.position.copy(f.stock).lerp(point,drop);
  weapon.position.y+=sin(PI*drop)*.102;
  rotate(q,.025-.12*bounce,-.39-.23*side,PI*.5).premultiply(axis);
  weapon.quaternion.copy(f.barrel).slerp(q,drop);
  if(f.loose) {
    // A round interrupted the reload. The loose magazine lands separately.
    const spill=ease(.03,.49,t);
    point.set(.34,.027,.33).applyQuaternion(axis).add(base);
    q.copy(weapon.quaternion).invert();
    magazine.position.copy(f.magPos).lerp(point,spill).sub(weapon.position).applyQuaternion(q);
    rotate(socket,0,.6,-PI*.5).premultiply(axis);
    magazine.quaternion.copy(f.magQ).slerp(socket,spill).premultiply(q);
  }
  point.copy(chest.position).applyQuaternion(pelvis.quaternion).add(pelvis.position);
  weapon.position.sub(point).applyQuaternion(socket.copy(body).invert());
  weapon.quaternion.premultiply(socket);
  releaseArm(rig.left,weapon,f.left,1,side,ease(.056,.804,t),scout);
  releaseArm(rig.right,weapon,f.right,-1,side,ease(.04,.693,t),scout);
  f.rest=t>=.93;
}
