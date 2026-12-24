import {Bone, Group, Skeleton, SkinnedMesh, Sphere} from 'three';
import {heart, hook, palm, sculpt, sides} from './anatomy.js';
import {v,smooth} from '../scavenger/surfaces.js';

const {sin,cos,min,max,PI} = Math;

export const warning=.84, leap=.42;

// The burl and arms turn over ground-space feet. Soft skin weights in
// the upper roots let the ankles stay fixed as the shoulders roll.
export function rig(quality, shared, size) {
  const model=new Group(), bones=[];
  model.name='Briar Seedling';
  function bone(name,p,parent) {
    const b=new Bone();
    b.name=name;
    b.position.copy(p);
    (parent===undefined ? model : bones[parent]).add(b);
    return bones.push(b)-1;
  }
  const core=bone('Burl',v(0,heart,0));
  const eyes=bone('Amber',v(0,.044,.225),core);
  const crown=sides.map(s=>bone('Spray',v(.03*s,.24,0),core));
  const limbs=sides.map(side=>{
    const shoulder=v(side*.268,.49,.01);
    const arm=bone('Branch',shoulder.clone().sub(v(0,heart,0)),core);
    const hand=bone('Fork',palm(side).sub(shoulder),arm);
    const foot=bone('Root',v(side*.158,.062,.015));
    const dirt=bone('Soil',v(side*.158,.015,.015));
    return {side,arm,hand,foot,dirt,tip:hook(side).sub(palm(side)),edge:[v(),v()],shed:0};
  });
  model.updateMatrixWorld(true);
  const skeleton=new Skeleton(bones);
  if (!shared.meshes) {
    shared.meshes=sculpt({core,eyes,crown,limbs},quality,skeleton);
    model.add(...shared.meshes);
  } else for(const {geometry,material,name} of shared.meshes) {
    const mesh=new SkinnedMesh(geometry,material);
    mesh.name=name;
    mesh.boundingSphere=new Sphere(v(0,.45,0),1.35);
    mesh.bind(skeleton);
    model.add(mesh);
  }
  model.scale.setScalar(size);
  const trunk=bones[core], eye=bones[eyes];

  function pose(a,ctx,dt) {
    const {x,z,yaw,state,age,time}=a;
    const c=cos(yaw), s=sin(yaw);
    const floor=ctx.height(x,z);
    const ground=(u,w)=>(ctx.height(x+size*(c*u+s*w),z+size*(c*w-s*u))-floor)/size;
    const dead=state==='dead';
    const fall=dead?smooth(0,.53,age):0;
    const pain=state==='flinch'?sin(PI*min(1,age/.48)):0;
    const flight=state==='lunge'?min(1,age/leap):0;
    const charge=state==='windup'?smooth(.05,.69,age):0;
    const extend=smooth(.15,.55,flight)*(1-smooth(.79,1,flight));
    const raise=charge+(state==='lunge'?1-smooth(.06,.52,flight):0);
    const jump=sin(PI*flight);
    const land=state==='recover'?sin(PI*min(1,age/.39)):0;
    const rest=1-max(a.alarm,fall,pain,land);
    const beat=(time%5.8)/2.9;
    const tug=rest*smooth(.06,.34,beat%1)*(1-smooth(.42,.79,beat%1));
    const pluck=tug*(beat<1?-1:1);
    const plant=rest*sin(PI*smooth(.75,.95,beat%1));
    const rocking=rest*sin(time*2.166);
    const sway=-pluck+.72*a.drive*sin(a.phase);
    const push=jump*.425+.051*pain+.024*rocking+.035*tug-.116*charge
      -.093*land-.033*plant-.196*fall;
    model.position.set(x,floor,z);
    model.rotation.y=yaw;
    trunk.position.set(.079*sway,heart+push,.013*rocking-.091*charge+.067*jump-.069*pain);
    trunk.rotation.set(-a.look+.057*rocking+.26*plant-.21*pain+.26*land-1.12*fall,
      .127*rocking-.16*pluck+.15*a.side*pain,
      -.23*sway+.044*sin(time*4)+.04*raise*sin(age*34)-.28*pain*a.side+1.57*fall*a.side);
    eye.scale.y=max(.001,1-fall-(1-a.alarm)*smooth(.958,1,cos(time*1.53))-.77*pain);
    eye.scale.x=eye.scale.z=1+.09*raise;
    for(const [i,l] of limbs.entries()) {
      const {arm,hand,foot,side,dirt}=l;
      const armLift=.12*sin(time*3.1+side)+side*(.21*sway+.1*rocking);
      const high=1.16*raise+.39*jump*(1-extend);
      bones[arm].position.z=.01+.11*extend;
      bones[arm].rotation.set(.08*side,side*(-.15-1.74*extend-.44*raise),
        side*(high+armLift-.6*land-.67*fall-.32*pain+.093*extend),'YXZ');
      bones[hand].rotation.set(-.18*raise,-side*.22*raise,side*(.23*rocking+.76*raise+.79*extend-.28*land));
      const spring=.084*sin(time*4+side)+.049*sin(time*8)-.25*jump+.36*land-.19*pain;
      bones[crown[i]].rotation.set(spring,.08*sin(time*3+i),side*(.16*raise+spring*.7-.73*fall));

      // The deep digging step is slower than the return steps after a leap.
      const lift=max(0,side*pluck);
      const step=side*sin(a.phase)*a.drive;
      const u=side*(.158+.116*lift+.04*jump);
      const w=.015+.104*lift+.11*a.drive*cos(a.phase)*side*a.stride+.11*jump*side;
      const h=ground(u,w)+.188*lift+.11*max(0,step)+.31*jump;
      const ankle=bones[foot];
      ankle.position.set(u,.062+h,w-.16*fall);
      ankle.rotation.set(.27*lift+.6*jump-.95*fall,.23*side,
        -.46*side*lift+.11*step);
      if (!dt) l.shed=0;
      else l.shed=h>.051?min(.46,l.shed+dt):0;
      const scatter=l.shed;
      bones[dirt].position.set(u+side*.37*scatter,
        .015+h-4.1*scatter*scatter,w+.24*scatter);
      bones[dirt].rotation.z=side*scatter*3.7;
    }
    if(flight>0) {
      // Both endpoints are rest-pose landmarks on the actual curved digit.
      for(const {hand,tip,edge} of limbs) {
        bones[hand].getWorldPosition(edge[0]);
        bones[hand].localToWorld(edge[1].copy(tip));
      }
    }
    return floor+size*trunk.position.y;
  }
  return {model,pose,limbs};
}
