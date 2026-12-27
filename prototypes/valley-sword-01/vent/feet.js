import { Bone, MathUtils, Matrix4, Skeleton } from 'three';

const { sin, cos, hypot, PI } = Math;
const { lerp, clamp, smoothstep } = MathUtils;

// The display skin pins all sixteen claws to one stationary joint. Give
// each pad its own copy of that bind transform, keeping the authored weights.
function splitPads(model) {
  const skins = [];
  model.traverse(o => { if (o.isSkinnedMesh) skins.push(o); });
  const rig = skins[0].skeleton;
  const fixed = rig.bones.findIndex(b => b.name === 'planted');
  const pads = Array.from({length:4}, () => new Bone());
  rig.bones[fixed].parent.add(...pads);
  const walking = new Skeleton([...rig.bones,...pads],
    [...rig.boneInverses,...pads.map(() => new Matrix4())]);
  for (const mesh of skins) {
    const {position,skinIndex} = mesh.geometry.attributes;
    for (let i=0; i<position.count; ++i) {
      const index = (position.getX(i)>0 ? 2 : 0) + (position.getZ(i)<0 ? 1 : 0);
      for (let j=0; j<4; ++j) {
        if (skinIndex.getComponent(i,j)===fixed) {
          skinIndex.setComponent(i,j,rig.bones.length+index);
        }
      }
    }
    skinIndex.needsUpdate = true;
    mesh.bind(walking,mesh.bindMatrix);
  }
  rig.dispose();
  return pads;
}

export function footholds(model) {
  const pads = splitPads(model);
  const feet = [[-1.66,1.22],[-1.54,-1.22],[.88,1.11],[.81,-1.11]].map(([x,z],i) => {
    const name = (i<2?'arm':'leg') + (z>0?'-1':'1');
    return {x,z, pad:pads[i], elbow:model.getObjectByName(name+'_elbow'),
      upper:model.getObjectByName(name), diagonal:i===0 || i===3 ? 0 : 1};
  });
  let support, phase, duration, direction, ox, oz;

  function reset(body) {
    support=phase=direction=0;
    ox=body.x; oz=body.z;
    for (const f of feet) {
      f.wx=body.x+cos(body.yaw)*f.x+sin(body.yaw)*f.z;
      f.wz=body.z-sin(body.yaw)*f.x+cos(body.yaw)*f.z;
      f.yaw=body.yaw;
      f.lift=0;
    }
  }

  function update(dt,body,drop) {
    // A diagonal pair stays planted in world space until the other lands.
    // Lead each landing into the turn so the toes don't skid at the pivot.
    const {x,z,yaw,vx,vz,turn,hop=0}=body;
    const dx=x-ox,dz=z-oz;
    ox=x; oz=z;
    if (hop) {
      // All four leave the ground with the body and come down where it does.
      phase=0;
      for (const f of feet) {
        f.wx+=dx; f.wz+=dz;
        f.lift=hop*(f.x<0 ? .2 : .07);
      }
    }
    const haste = clamp((hypot(vx,vz)+Math.abs(turn)*1.75)/2.5,0,1);
    const step = lerp(.36,.178,haste);
    const lead = step*1.35;
    const aim = yaw+turn*lead;
    let reach=0;
    for (const f of feet) {
      f.tx=x+cos(aim)*f.x+sin(aim)*f.z+vx*lead;
      f.tz=z-sin(aim)*f.x+cos(aim)*f.z+vz*lead;
      reach=Math.max(reach,hypot(f.tx-f.wx,f.tz-f.wz));
    }
    if (!phase && !hop && reach>.31 && body.target.hp>0) {
      duration=step;
      support=1-support;
      for (const f of feet) {
        if (f.diagonal===support) continue;
        f.ax=f.wx; f.az=f.wz; f.angle=f.yaw;
        const stride=hypot(f.tx-f.wx,f.tz-f.wz);
        const scale=Math.min(1,1.16/(stride || 1));
        f.bx=lerp(f.wx,f.tx,scale); f.bz=lerp(f.wz,f.tz,scale);
        f.aim=aim;
        f.rise=Math.min(.235,.08+stride*.16);
      }
      phase=.0001;
    }
    if (phase) {
      phase=Math.min(1,phase+dt/duration);
      const u=smoothstep(phase,0,1);
      for (const f of feet) {
        if (f.diagonal===support) continue;
        f.wx=lerp(f.ax,f.bx,u); f.wz=lerp(f.az,f.bz,u);
        f.yaw=lerp(f.angle,f.aim,u);
        f.lift=sin(phase*PI)*f.rise;
      }
      if (phase===1) phase=0;
    }
    direction=MathUtils.damp(direction,phase ? (support ? -1 : 1) : 0,13,dt);
    const s=sin(yaw), c=cos(yaw);
    for (const f of feet) {
      const px=c*(f.wx-x)-s*(f.wz-z);
      const pz=s*(f.wx-x)+c*(f.wz-z);
      const angle=f.yaw-yaw;
      const foot=f.pad;
      foot.rotation.set(0,angle,-f.lift*.61,'YXZ');
      foot.position.set(-f.x,0,-f.z).applyQuaternion(foot.quaternion);
      foot.position.x+=px;
      foot.position.z+=pz;
      const ground=body.height ? body.height(f.wx,f.wz)-body.y : 0;
      foot.position.y+=ground+f.lift;
      f.px=px; f.pz=pz;
      // Let the elbow fold out as weight passes over the bent wrist.
      const dx=px-f.x,dz=pz-f.z, side=Math.sign(f.z);
      f.elbow.position.set(.57*dx+.3*f.lift,.09*(1-drop)+.74*(f.lift+ground),
        .57*dz+(.34*f.lift+.085*drop)*side);
      f.upper.position.set(.22*dx,.2*(f.lift+ground),.22*dz);
    }
    return {sway:direction, heave:sin(PI*phase)};
  }
  return {feet,reset,update};
}
