import { Group, MathUtils, Matrix4, Quaternion, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three';
import { arms, rigRat } from '../../living-grove-01/motion-rat/rig.js';
import { contactShadow } from '../../living-grove-01/motion-rat/contact.js';

const { sin, cos, min, max, abs, PI } = Math;
const { damp, lerp, clamp, smoothstep } = MathUtils;
const up=new Vector3(0,1,0);

// The walker can step up .42 m. Stop taking weight on the far side of
// a higher wall or a drop and keep the ground beneath the belly instead.
function supportedRise(rise) {
  return rise*(1-smoothstep(abs(rise),.42,.64));
}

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
  const grade=new Vector3(), point=new Vector3(), inverse=new Quaternion();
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
    // Tilt the whole rig about its centre. Separate heights at the haunch,
    // chest and muzzle would pull the continuous hide apart across a ledge.
    const left=supportedRise(ground(-.31,0)), right=supportedRise(ground(.31,0));
    const back=supportedRise(ground(0,-.46)), fore=supportedRise(ground(0,.46));
    const seat=(min(0,left,right,back,fore)+max(0,left,right,back,fore))*.5*(1-airborne);
    model.position.y=lift+seat;
    grade.set((right-left)/.62,0,(fore-back)/.92).clampLength(0,.85).multiplyScalar(1-airborne);
    model.quaternion.setFromUnitVectors(up,point.set(-grade.x,1,-grade.z).normalize());
    inverse.copy(model.quaternion).invert();
    const coil = .10*rear+.066*load-.07*arc;
    const liftHips = .15 + bob + breathe*.5 - .033*load - .08*arc;
    const liftChest = .14 + bob + breathe + .038*watch + .154*rear - .028*load + .05*arc;
    hips.position.set(-.03*lean-.22*flank,liftHips,-.29-.64*coil-.042*drive);
    hips.rotation.set(-.28*arc,-.105*lean+flank,.10*lean+.46*side*fall);
    chest.position.set(.02+.042*lean+.025*kick,liftChest,.095-coil);
    chest.rotation.set(-.29*rear-.32*arc,.098*lean-flank,-.14*lean+.19*kick+.71*side*fall);
    head.position.set(.024+.03*lean+.065*kick,liftChest+.023+.055*rear-.021*bite,
      .19-1.22*coil+.04*airborne-.03*bite);
    head.rotation.set(-.39*watch-.21*rear-.09*arc-.33*airborne-.25*twitch+.10*bite-.032*sin(19*time)*(1-fall),
      .056*sin(3.9*time)*(1-fall)+.092*lean+.15*side*fall+.31*kick-1.45*flank,
      -.05*lean+.26*kick+1.12*side*fall,'YXZ');

    // Each diagonal reaches in a wave. Predict the next grip from the
    // measured speed and turn, then pin it in world space until release.
    // The thin tip peels last and cups roll outwards as the arm swings.
    for (let i=0;i<4;i++) {
      const arm=arms[i], front=i<2, sign=Math.sign(arm.grip[0]);
      const step=(cycle+arm.offset+(front ? 0 : .055))%1;
      let grip;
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
        const u=px+sign*(spread+(sign>0 ? .104 : .033)*drive)+across+sign*(front ? .06*rear : .033*fall);
        const v=pz+along+(front ? .045 : -.07)*drive+(front ? .13 : -.09)*airborne-(front ? .05*rear : .09*arc);
        let {x,z}=point.set(u,0,v).applyQuaternion(model.quaternion);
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
          const a=c*dx-s*dz, b=s*dx+c*dz;
          // A fast turn or a blocked sidestep can leave a pin behind.
          const weight=hold*(1-smoothstep(Math.hypot(a-x,b-z),.16,.36));
          x=lerp(x,a,weight);
          z=lerp(z,b,weight);
          twist=lerp(twist,seal.yaw-yaw,weight);
        }
        const y=(j ? .177 : .123)*release + (front ? (j ? .21 : .072)*rear : 0)
          + (front ? .1 : -.062)*arc + (j ? (front ? .18 : .066) : .017)*airborne;
        // Follow small stones and folds in the soil. The tip can flex a
        // little farther than the pad, but neither can span a cliff face.
        const base=grade.x*x+grade.z*z, offset=ground(x,z)*(1-airborne)-seat-base;
        if (!j) grip=clamp(offset,-.08,.08);
        const reach=j ? clamp(offset,grip-.05,grip+.05) : grip;
        bone.position.set(x,base+reach,z).applyQuaternion(inverse);
        bone.position.y+=y;
        const grasp = front ? .45*rear + (j ? 1.07 : .46)*airborne : 0;
        bone.rotation.set(-curl*cos(PI*swing)*Math.sign(pz)-.37*arc-grasp,
          twist+sign*(.39*curl+.16*airborne),sign*(curl+.62*airborne+.36*rear+.12*fall),'YXZ');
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
      let gap=0;
      for (let i=0;i<positions.count;i++) {
        const {x,y,z}=point.set(positions.getX(i),0,positions.getZ(i)).applyQuaternion(model.quaternion);
        const soil=ground(x,z);
        gap=max(gap,abs(soil-seat-y));
        positions.setXYZ(i,x,soil+.016,z);
      }
      // Fade the soft contact shadow before it spans two different levels.
      shadow.material.opacity*=1-smoothstep(gap,.18,.35);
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
