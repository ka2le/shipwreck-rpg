import { Group, MathUtils, Vector3 } from 'three';
import { makePouch } from './pouch.js';

const {lerp,smoothstep}=MathUtils;
const {atan2,cos,sin,hypot}=Math;
const delta=a=>atan2(sin(a),cos(a));

// Keep the fixed leaves planted. The bill and its two rails share one
// hinge, while the moving leaves play the original Brace morphs.
export function bloomRig(gltf,pad,{bites,quality,reduced}) {
  const model=gltf.scene, jaw=new Group(), morphs=[], dew=[];
  const brace=gltf.animations.find(a=>a.name==='Brace').tracks[0].createInterpolant();
  const bill=model.getObjectByName('Bill'), sack=model.getObjectByName('Pouch');
  const pocket=makePouch(sack.material.map,quality==='phone');
  const pivot=.10;
  jaw.name='Pelican hinge';
  jaw.position.y=pivot;
  model.add(jaw);
  jaw.add(bill,sack,pocket.root);
  bill.position.y=sack.position.y=-pivot;
  model.traverse(o=>{
    if (o.material?.name==='Dew' && o.morphTargetInfluences) dew.push(o);
    if (o.morphTargetInfluences && o!==bill && o!==sack) morphs.push(o);
  });
  const view=new Vector3(),target=new Vector3(),local=new Vector3(),launch=new Vector3();
  let time=0, angle=0, slope=0, yaw=0, pitch=0, roll=0;
  let startTurn,startTilt,startReach,startWidth,startHeight;
  const shake=reduced?.12:1;

  function fold(leaves,beak) {
    const weights=brace.evaluate(leaves);
    for (const mesh of morphs) mesh.morphTargetInfluences.splice(0,weights.length,...weights);
    const w=brace.evaluate(beak);
    for (const mesh of [bill,sack]) mesh.morphTargetInfluences.splice(0,w.length,...w);
  }
  function hinge(turn,tilt,reach,width,flare,rise=flare) {
    // The receptacle rises above the leaves to present the open pouch.
    // Relax the upper whorls outwards; the ground ring stays planted.
    jaw.position.y=pivot+.045*rise;
    for (const mesh of morphs) mesh.scale.y=1-(mesh.material.name==='Florets'?.35:.63)*rise;
    jaw.rotation.set(0,turn,tilt,'YXZ');
    jaw.scale.set(reach,1,width);
    // The tiny beads in the authored clip don't follow the new hinge.
    for (const m of dew) m.visible=flare<.1;
    sack.material.emissiveIntensity=1+flare*2.7;
    bill.material.emissive.setRGB(.42*flare,.065*flare,.004*flare);
  }
  function idle(dt) {
    time+=dt;
    const dip=.3+.235*(1-cos(2.1*time+.28*sin(1.7*time)));
    fold(dip,dip);
  }
  function reset() {
    pocket.root.visible=false;
    hinge(0,0,1,1,0);
    time=angle=slope=0;
    idle(0);
  }
  function aim(player) {
    pad.worldToLocal(local.set(player.x,player.y,player.z));
    angle+=delta(atan2(-local.z,local.x)-angle);
    slope=MathUtils.clamp(atan2(local.y-pivot*model.scale.x,hypot(local.x,local.z))-.58,-.34,.1);
  }
  function remember() {
    startTurn=jaw.rotation.y;
    startTilt=jaw.rotation.z;
    startReach=jaw.scale.x;
    startWidth=jaw.scale.z;
    startHeight=(jaw.position.y-pivot)/.045;
  }
  function look() {
    yaw=atan2(view.x-target.x,view.z-target.z);
    pitch=atan2(target.y-view.y,hypot(view.x-target.x,view.z-target.z));
  }
  function carried(depth,t) {
    // The camera is a point inside the moving jaw, in the same frame
    // as the folding membrane and the hooked tip passing over the eye.
    const mouth=pocket.root;
    mouth.localToWorld(view.set(-depth,.004*shake*sin(7*t),.002*shake*sin(5*t)));
    mouth.localToWorld(target.set(-.435,.005,0));
    look();
    roll=.044*shake*sin(6*t);
  }
  const rig={
    origin:pad.position,
    place(id) {
      rig.id=id;
      reset();
      bites.add(rig);
    },
    leave(){bites.remove(rig);},
    reset,
    state:()=>bites.motion(rig),
    update(dt){if (rig.state()==='Feeding') idle(dt);},
    focus(p){angle=0; aim(p);},
    warn(p,t) {
      aim(p);
      const snap=smoothstep(t,.5,1);
      hinge(angle*t, (slope+.025)*t+.12*sin(Math.PI*t), 1-.14*t, 1+.8*t,t);
      fold(lerp(.5,1.05,t),lerp(.64,.3,snap));
      remember();
    },
    grab(from,progress) {
      const t=Math.min(1,progress), rush=smoothstep(t,0,.39), pull=smoothstep(t,.22,1);
      hinge(angle,slope+.025*(1-rush)+.3*pull,.86+.345*rush-.2*pull,1.8+.41*rush,1-pull*.7,1);
      fold(1.05+1.25*pull,.3);
      pocket.update(t*.82,0,smoothstep(t,.14,.4));
      carried(-.11+.17*pull,t);
      const lock=smoothstep(t,0,.34), lift=smoothstep(t,.19,.53);
      yaw=from.yaw+delta(yaw-from.yaw)*lock;
      pitch=lerp(from.pitch,pitch,lock);
      view.lerp(local.set(from.x,from.y+from.bob,from.z),1-lift);
    },
    swallow(t) {
      t=Math.min(t,1);
      const squeeze=.88*Math.exp(-((t-.49)**2)/.024)+.34*Math.exp(-((t-.87)**2)/.008);
      hinge(angle,slope+.3+.055*shake*sin(t*8),1.005-.1*squeeze,2.21-.36*squeeze,.3,1);
      fold(2.3+.36*sin(Math.PI*t),.3);
      pocket.update(.82+1.65*t,squeeze,1);
      carried(.06+.06*sin(t*Math.PI)-.017*squeeze,1+1.65*t);
    },
    spit(exit,t) {
      const open=smoothstep(t,0,.36), fly=MathUtils.clamp((t-.23)/.77,0,1);
      hinge(angle,slope+.3-.28*open,1.005+.12*open,2.21,.3+.44*open,1);
      fold(2.3-1.6*open,.3);
      pocket.update(2.47+t,0,1-smoothstep(t,.24,.49));
      carried(.06-.136*smoothstep(t,0,.23),2.65+t);
      if (fly>0) {
        if (launch.lengthSq()===0) launch.copy(view);
        const k=1-(1-fly)**1.4;
        view.copy(launch).lerp(local.set(exit.x,exit.y,exit.z),k);
        view.y+=(reduced?.46:1.55)*4*fly*(1-fly);
        target.lerp(rig.origin,smoothstep(fly,0,.54));
        target.y+=1.75*smoothstep(fly,0,.54);
        look();
        roll=.072*shake*sin(fly*Math.PI*2);
      } else launch.setScalar(0);
      remember();
    },
    recover(t) {
      const k=1-t;
      hinge(startTurn*k,startTilt*k,lerp(1,startReach,k),lerp(1,startWidth,k),.72*k,startHeight*k);
      fold(.3+.59*k,.3+.48*sin(Math.PI*t));
      pocket.root.visible=false;
    },
    get pitch(){return pitch;},
    view(camera) {
      camera.position.copy(view);
      camera.rotation.set(pitch,yaw,roll,'YXZ');
    }
  };
  return rig;
}
