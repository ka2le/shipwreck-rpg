import { Group, MathUtils, Matrix4, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three';
import { arms, rigRat } from '../../living-grove-01/motion-rat/rig.js';
import { contactShadow } from '../../living-grove-01/motion-rat/contact.js';

const { sin, cos, atan, min, abs, PI } = Math;
const { damp, lerp, clamp, smoothstep } = MathUtils;

// Bind the continuous hide, hairs and pad rims just once. The loaded GLB
// instances share geometry, but every animal needs an independent skeleton.
const bindings = new WeakMap();
function bind(model) {
  const meshes = [];
  model.traverse(o=>{ if (o.isMesh) meshes.push(o); });
  const key = meshes[0].geometry, original = bindings.get(key);
  if (!original) {
    const skeleton = rigRat(model);
    bindings.set(key,skeleton);
    return skeleton;
  }
  const bones = original.bones.map(b=>b.clone());
  const skeleton = new Skeleton(bones,original.boneInverses);
  for (const mesh of meshes) {
    const skin = new SkinnedMesh(mesh.geometry,mesh.material);
    skin.name = mesh.name;
    skin.receiveShadow = mesh.receiveShadow;
    skin.bind(skeleton,new Matrix4());
    skin.boundingSphere = new Sphere(new Vector3(0,.15,0),1.15);
    mesh.parent.add(skin);
    mesh.removeFromParent();
  }
  model.add(...bones);
  return skeleton;
}

export function animateRat({height,quality}, {root,gltf,sight}, motion) {
  const model=gltf.scene, skeleton=bind(model), {bones}=skeleton;
  const [hips,chest,head]=bones, mats=[];
  const plane=new Group();
  root.add(plane);
  const shadows=contactShadow(plane,bones);
  const shadow=plane.children[0], positions=shadow.geometry.attributes.position;
  const seals=bones.slice(3).map(()=>({held:false}));
  model.traverse(o=>{
    if (!o.isSkinnedMesh) return;
    const material=o.material;
    const detail=['Gold guard hairs','Tactile whiskers'].includes(material.name);
    const far=detail ? (quality==='phone' ? 3.8 : 6) : material.name==='Suction rims' ? 10 : 19;
    mats.push({material,far:sight ? (far===19 ? Infinity : far*2) : far,emission:material.emissive.clone()});
  });
  const t=motion.target;
  let cycle, drive, sx, sz, spin, c, s;
  function ground(x,z) {
    return height(t.x + c*x + s*z,t.z + c*z - s*x)-motion.ground;
  }

  function pose(dt,distance) {
    const {time,age,yaw,lift,phase,flinch,side}=motion;
    if (!dt) cycle=drive=sx=sz=spin=0;
    c=cos(yaw); s=sin(yaw);
    const leap=t.state==='leap', dead=t.state==='dead', windup=t.state==='windup';
    const run=['charge','flank','forage','circle','alert','scout'].includes(t.state) || windup && motion.speed>1;
    const speed = run ? min(7.1,motion.speed) : 0;
    const rate = run && dt ? motion.turn/dt : 0;
    const hz = min(5.35,2.1 + speed*.46 + .15*abs(rate));
    if (dt) {
      const vx=(t.x-root.position.x)/dt, vz=(t.z-root.position.z)/dt;
      sx=damp(sx,run ? clamp(c*vx-s*vz,-5,5) : 0,38,dt);
      sz=damp(sz,run ? clamp(c*vz+s*vx,-5,7.1) : 0,38,dt);
      spin=damp(spin,rate,29,dt);
      drive=damp(drive,min(1,(speed+.42*abs(rate))*.52),26,dt);
      if (run || drive>.05) cycle=(cycle+dt*hz)%1;
    }
    root.position.set(t.x,motion.ground,t.z);
    root.rotation.y=yaw;
    model.position.y=lift;
    const fall=dead ? smoothstep(age,0,.39) : 0;
    const rear = windup ? smoothstep(age,0,.17)*(1-smoothstep(age,.29,.45)) : 0;
    const load = windup ? smoothstep(age,.26,.44) : 0;
    const airborne = leap ? sin(PI*phase) : 0;
    const arc = leap ? sin(2*PI*phase) : 0;
    const land = t.state==='recover' ? sin(PI*min(1,age/.21)) : 0;
    const watch = t.engaged && !leap ? (1-.6*drive)*(1-land) : 0;
    const bite = t.state==='feed' ? (.5-.5*cos(age*15)) : 0;
    const lean = drive*sin(cycle*2*PI);
    const rise = drive*(.051-.026*cos(4*PI*cycle));
    const breathe = (.006*sin(6.6*time)+.004*sin(3.1*time))*(1-fall);
    const flank = -.018*spin*drive;
    const twitch = flinch*sin((1-flinch)*PI*1.6);
    const kick = side*twitch;
    const bob = rise+.066*twitch-.038*land-.034*fall;
    const pitch = -atan((ground(0,.46)-ground(0,-.46))/.92)*(1-airborne);
    const roll = atan((ground(.31,0)-ground(-.31,0))/.62)*(1-airborne);
    const soil = (x,z)=>lerp(ground(x,z),0,airborne);
    const coil = .10*rear+.066*load-.07*arc;
    const liftHips = .15 + bob + breathe*.5 - .033*load - .08*arc;
    const liftChest = .14 + bob + breathe + .038*watch + .154*rear - .028*load + .05*arc;
    hips.position.set(-.03*lean-.22*flank,soil(0,-.29)+liftHips,-.29-.64*coil-.042*drive);
    hips.rotation.set(pitch-.28*arc,-.105*lean+flank,roll+.10*lean+.46*side*fall);
    chest.position.set(.02+.042*lean+.025*kick,soil(.02,.095)+liftChest,.095-coil);
    chest.rotation.set(pitch-.29*rear-.32*arc,.098*lean-flank,roll-.14*lean+.19*kick+.71*side*fall);
    head.position.set(.024+.03*lean+.065*kick,soil(.024,.19)+liftChest+.023+.055*rear-.021*bite,
      .19-1.22*coil+.04*airborne-.03*bite);
    head.rotation.set(pitch-.39*watch-.21*rear-.09*arc-.33*airborne-.25*twitch+.10*bite-.032*sin(19*time)*(1-fall),
      .056*sin(3.9*time)*(1-fall)+.092*lean+.15*side*fall+.31*kick-1.45*flank,
      roll-.05*lean+.26*kick+1.12*side*fall,'YXZ');

    // Each diagonal reaches in a wave. Predict the next grip from the
    // measured speed and turn, then pin it in world space until release.
    // The thin tip peels last and cups roll outwards as the arm swings.
    for (let i=0;i<4;i++) {
      const arm=arms[i], front=i<2, sign=Math.sign(arm.grip[0]);
      const step=(cycle+arm.offset+(front ? 0 : .055))%1;
      for (let j=0;j<2;j++) {
        const [px,pz]=j ? arm.tip : arm.grip;
        const bone=bones[3+i*2+j];
        // The short left arm folds forwards underneath the haunch. Release
        // it earlier to avoid trapping its tip under the left forelimb.
        const support=.52-(i===2 ? .295 : .185)*min(1,speed/6);
        const swing=smoothstep(step,support+j*.061,.94+j*.06);
        const release=sin(PI*swing)*drive;
        const delta=(support*.5-step+swing)/hz;
        const along=clamp(delta*(sz-spin*px),-.26,i===2 ? .17 : .26);
        const across=sign*clamp(sign*delta*(sx+spin*pz),-.08,.15);
        const curl=release*(j ? .65 : .26);
        const spread=(j ? .108 : .072)*release + (front ? .14 : .055)*airborne + .055*land;
        let x=px+sign*(spread+(sign>0 ? .104 : .033)*drive)+across+sign*(front ? .06*rear : .033*fall);
        let z=pz+along+(front ? .045 : -.07)*drive+(front ? .13 : -.09)*airborne-(front ? .05*rear : .09*arc);
        const seal=seals[i*2+j];
        let twist=delta*spin;
        const hold=run && dt && drive>.02 ? 1-smoothstep(release,.012,.34) : 0;
        if (!hold) seal.held=false;
        else if (!seal.held && hold===1) {
          seal.x=t.x+c*x+s*z; seal.z=t.z+c*z-s*x;
          seal.yaw=yaw+twist;
          seal.held=true;
        }
        if (seal.held) {
          const dx=seal.x-t.x, dz=seal.z-t.z;
          x=lerp(x,c*dx-s*dz,hold);
          z=lerp(z,s*dx+c*dz,hold);
          twist=lerp(twist,seal.yaw-yaw,hold);
        }
        const y=(j ? .177 : .123)*release + (front ? (j ? .21 : .072)*rear : 0)
          + (front ? .1 : -.062)*arc + (j ? (front ? .18 : .066) : .017)*airborne;
        bone.position.set(x,soil(x,z)+y,z);
        const grasp = front ? .45*rear + (j ? 1.07 : .46)*airborne : 0;
        bone.rotation.set(pitch-curl*cos(PI*swing)*Math.sign(pz)-.37*arc-grasp,
          twist+sign*(.39*curl+.16*airborne),roll+sign*(curl+.62*airborne+.36*rear+.12*fall),'YXZ');
      }
    }

    for (const {material,far,emission} of mats) {
      material.visible=distance<far;
      material.emissive.copy(emission);
      material.emissive.r+=.16*flinch**3;
      material.emissive.g+=.022*flinch**3;
    }
    shadows(distance);
    if (shadow.visible) {
      shadow.material.opacity /= 1+lift*6;
      for (let i=0;i<positions.count;i++) {
        positions.setY(i,ground(positions.getX(i),positions.getZ(i))+.016);
      }
    }
  }

  function dispose() {
    skeleton.dispose();
    shadow.geometry.dispose();
    shadow.material.dispose();
    plane.removeFromParent();
  }

  return {pose,dispose};
}
