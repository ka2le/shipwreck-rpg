import { AnimationMixer, LoopOnce, Vector3, Quaternion, Line3 } from 'three';
import { clamp, lerp, smooth } from '../../../prototypes/valley-01/util.js';

// Run the model's dive backwards to break the surface, then pause
// above the rim before letting the hands down onto the root and prize.
function emergence(t) {
  return .69-.38*smooth(0,.39,t)-.13*smooth(.28,.57,t);
}
function clipTime(m) {
  switch(m.phase) {
    case 'emerge': return emergence(m.age);
    case 'peek': return .18+.013*Math.sin(m.age*8);
    case 'reach': return .18*(1-smooth(.02,.52,m.age));
    case 'carry': return .175*smooth(.065,.49,m.age);
    case 'slash': {
      const start = m.start<.57 ? emergence(m.start) : .18*(1-smooth(.59,1.09,m.start));
      return lerp(start,.175,smooth(0,.2,m.age));
    }
    case 'burrow': {
      const start = m.start<.57 && (m.peek || m.start<=.16) ? emergence(m.start) : .175;
      return lerp(start,.75,smooth(0,.62,m.age));
    }
  }
}

// Aim a bent, two-link arm using the lengths from the GLB. The elbow
// opens up and out, the fingers sweep inwards across the locked bearing.
function slashMotion(scene) {
  const bone = name => scene.getObjectByName('Reach_'+name);
  const shoulder = bone('shoulder'), elbow = bone('elbow'), wrist = bone('wrist');
  const upper = elbow.position.length(), lower = wrist.position.length();
  const restUpper = elbow.position.clone().normalize(), restLower = wrist.position.clone().normalize();
  const axis = new Vector3(), bend = new Vector3(), delta = new Vector3(), q = new Quaternion();
  const arc = new Line3(), closest = new Vector3(), leg = new Vector3();
  let aim;
  return (t,p,contact) => {
    if(t<.16) {
      delta.set(p.x,p.y-1.22,p.z);
      scene.worldToLocal(delta).sub(shoulder.parent.position).sub(shoulder.position);
      aim = clamp(Math.atan2(delta.x,delta.z),-.62,2.1);
    }
    const draw = smooth(0,.195,t)*(1-smooth(.37,.53,t));
    const swing = smooth(.18,.435,t);
    const angle = aim+1.02-1.83*swing;
    const extend = Math.sin(Math.PI*swing);
    const reach = lerp(.135,upper+lower-.005,extend);
    axis.set(Math.sin(angle),.64-.62*swing,Math.cos(angle)).normalize();
    bend.set(.62,1,-.38);
    bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    const along = (upper*upper+reach*reach-lower*lower)/(2*reach);
    bend.multiplyScalar(Math.sqrt(Math.max(0,upper*upper-along*along))).addScaledVector(axis,along);
    delta.copy(axis).multiplyScalar(reach).sub(bend).normalize();
    shoulder.quaternion.slerp(q.setFromUnitVectors(restUpper,bend.normalize()),draw);
    q.setFromUnitVectors(restLower,delta).premultiply(shoulder.quaternion.clone().invert());
    elbow.quaternion.slerp(q,draw);
    wrist.quaternion.slerp(q.setFromAxisAngle(axis.set(1,0,0),-1.12),draw);

    // Only the moving forearm and nails can connect. Stepping through
    // or sideways during the wind-up can take the walker clear of both.
    if(t<.225 || t>.409) return;
    elbow.getWorldPosition(arc.start);
    wrist.getWorldPosition(arc.end);
    arc.end.addScaledVector(delta.subVectors(arc.end,arc.start),.51);
    leg.set(p.x,clamp(arc.end.y,p.y-1.5,p.y-.35),p.z);
    if(arc.closestPointToPoint(leg,true,closest).distanceTo(leg)<.4) contact();
  };
}

export function animateMole({scene,animations}, player) {
  const mixer = new AnimationMixer(scene);
  const dive = mixer.clipAction(animations.find(c=>c.name==='Retreat')).setLoop(LoopOnce,1).play();
  const head = scene.getObjectByName('Head'), branch = scene.getObjectByName('Root');
  const brace = scene.getObjectByName('Brace_shoulder'), reach = scene.getObjectByName('Reach_shoulder');
  const wrist = scene.getObjectByName('Reach_wrist');
  const slash = slashMotion(scene);
  const saved = [];
  // Restore sampled joints before advancing. Three skips writing
  // unchanging tracks, including during the held part of the swipe.
  scene.traverse(o=>{ if(o.isBone) saved.push([o,o.quaternion.clone()]); });
  function pose(m, carrying, contact) {
    const t = clipTime(m);
    for(const [bone,q] of saved) bone.quaternion.copy(q);
    dive.time = t;
    mixer.update(0);
    for(const [bone,q] of saved) q.copy(bone.quaternion);
    const fold = smooth(.23,.42,t)*(1-smooth(.54,.71,t));
    brace.rotateZ(-.91*fold);
    reach.rotateZ(.38*fold);
    const alert = m.phase==='peek' || m.phase==='slash';
    const look = (alert ? 1 : smooth(.02,.18,t))*(1-smooth(.33,.51,t));
    head.rotateX(-.82*look);
    head.rotateY(look*(m.phase==='peek' ? .35*Math.sin(6*m.age) : .14));
    if(carrying) {
      // The original retreat lets go. Lock the thumb and three fingers
      // around the rim instead, even as the arm draws into the tunnel.
      for(const finger of wrist.children) if(finger.isBone) finger.quaternion.identity();
    }
    if(m.phase==='slash') slash(m.age,player,contact);
    branch.position.y = -.075*(1-smooth(.03,.31,m.life));
    if(m.phase==='burrow') branch.position.y -= .075*smooth(.27,.63,m.age);
  }
  return {pose,wrist,dispose(){ mixer.stopAllAction(); mixer.uncacheRoot(scene); }};
}
