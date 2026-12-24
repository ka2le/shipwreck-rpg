import {Bone,BufferGeometry,Float32BufferAttribute,Group,MathUtils,Mesh,MeshBasicMaterial,Skeleton} from 'three';
import {v,TAU,smooth,lerp} from './surfaces.js';
import {sculptFace} from './face.js';
import {sculptPelt} from './pelt.js';

const {sin,cos,min,max,PI}=Math;
const {clamp}=MathUtils;

// Soft occlusion under the belly and each weight-bearing foot. All five
// patches share one draw, including on detail settings without shadows.
function occlusion(model) {
  const g=new BufferGeometry(), indices=[], rgba=[], points=[];
  const n=6;
  for(let k=0;k<5;k++) for(let y=0;y<=n;y++) for(let x=0;x<=n;x++) {
    const u=2*x/n-1,t=2*y/n-1;
    const i=points.length;
    points.push({u,t,k});
    rgba.push(.012,.006,.003,smooth(1,0,u*u+t*t)*(k?.73:.51));
    if(x&&y) indices.push(i-n-2,i-1,i,i-n-2,i,i-n-1);
  }
  const attr=new Float32BufferAttribute(new Float32Array(points.length*3),3);
  g.setAttribute('position',attr);
  g.setAttribute('color',new Float32BufferAttribute(rgba,4));
  g.setIndex(indices);
  const shadow=new Mesh(g,new MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }));
  shadow.frustumCulled=false;
  model.add(shadow);
  return (legs,bones,ground,floor,fall)=>{
    for(let i=0;i<points.length;i++){
      const {u,t,k}=points[i];
      const paw=k?bones[legs[k-1].foot].position:null;
      const x=k?paw.x+u*.16:u*.519, z=k?paw.z+.06+t*.229:t*.94+.025;
      attr.setXYZ(i,x,ground(x,z)-floor+.023,z);
    }
    shadow.material.opacity=1-.5*fall;
    attr.needsUpdate=true;
  };
}

export function rig(quality) {
  const model=new Group();
  model.name='Boundary Scavenger';
  const pivot=new Group(), spine=new Group();
  pivot.position.y=.38;
  spine.position.y=-.38;
  pivot.add(spine);
  model.add(pivot);
  // All joint anchors are expressed in the same rest frame. This lets a
  // planted palm stay in place as the shoulder turns independently above it.
  const bones=[];
  function joint(name,p) {
    const b=new Bone();
    b.name=name;
    b.position.copy(p);
    spine.add(b);
    return bones.push(b)-1;
  }
  const j={
    rump:joint('Rump',v(0,.438,-.29)),
    chest:joint('Shoulders',v(0,.438,.25)),
    head:joint('Mask',v(0,.551,.406)),
    tail:joint('Brush',v(0,.49,-.493))
  };
  const legs=[];
  for(const side of [-1,1]) for(const fore of [true,false]) {
    const name=(fore?'Fore':'Hind')+(side===1?' L':' R');
    const base=v(.15*side,.44,fore?.256:-.361);
    const knee=v(.17*side,.252,fore?.194:-.289);
    const pad=v(.197*side,.073,fore?.306:-.387);
    legs.push({side,fore,base,knee,pad,upper:fore?j.chest:j.rump,
      lower:joint(name+' bend',knee),foot:joint(name+' paw',pad)});
  }
  const mask=new Group();
  mask.position.copy(bones[j.head].position).negate();
  bones[j.head].add(mask);
  const animateFace=sculptFace(mask);
  model.updateMatrixWorld(true);
  const skeleton=new Skeleton(bones);
  spine.add(...sculptPelt(j,legs,skeleton,quality));
  const shade=occlusion(model);

  function pose(a,dt,ctx) {
    const {x,z,yaw,phase,drive,time,age,state}=a;
    const c=cos(yaw),s=sin(yaw);
    const ground=(u,w)=>ctx.height(x+u*c+w*s,z-u*s+w*c);
    const front=ground(0,.32), back=ground(0,-.35);
    const floor=(front+back)*.5;
    const fall=state==='dead'?smooth(.0,.68,age):0;
    const pain=state==='flinch'?sin(PI*min(1,age/.41)):0;
    const warn=state==='windup'?smooth(.0,.63,age):0;
    const surge=state==='lunge'?sin(PI*min(1,age/.36)):0;
    const land=state==='recover'?sin(PI*min(1,age/.45)):0;
    const distress=state==='pace'?sin(age*8):0;
    const tug=state==='fish'?sin(age*14):0;
    const dig=state==='fungi'?max(0,sin(age*9)):0;
    const chew=a.feed*(.5+.5*sin(age*17));
    const look=state==='sniff'?.53:0;
    const respire=sin(time*4.86)*(1-fall);
    const trot=drive*cos(phase*2);
    const sway=drive*sin(phase);
    const foreRise=front-floor+.011*respire+.019*trot-.075*a.feed
      +.052*look-.095*warn+.049*surge-.041*land+.068*pain;
    const rearRise=back-floor+.009*respire-.021*trot-.057*warn+.09*surge;
    const neckDrop=foreRise-.031*a.feed+.026*dig-.015*chew;
    const slope=clamp((back-front)*1.46,-.38,.38);
    model.position.set(x,floor,z);
    model.rotation.y=yaw;
    pivot.position.y=.38-.115*fall;
    pivot.rotation.z=1.48*fall*a.side;
    const chest=bones[j.chest], rump=bones[j.rump], head=bones[j.head], tail=bones[j.tail];
    chest.position.set(.019*sway,.438+foreRise,.25-.054*warn+.046*surge);
    chest.rotation.set(slope+.21*a.feed-.158*look,.105*sway+.103*a.turn,
      -.094*sway-.124*a.turn-.13*pain*a.side);
    rump.position.set(-.011*sway,.438+rearRise,-.29-.049*warn-.038*surge);
    rump.rotation.set(slope-.06*trot,-.087*sway-.092*a.turn,.053*sway);
    tail.position.set(-.019*sway,.49+rearRise,-.493-.041*warn-.037*surge);
    tail.rotation.set(slope+.23*respire+.35*trot+.69*warn,
      .26*sin(time*3.1)+.27*sway-.46*a.turn,.15*sin(time*4.1));
    head.position.set(.021*sway,.551+neckDrop,.406-.072*warn+.087*surge-.04*pain);
    head.rotation.set(slope+.025*respire-.031*trot-.17*look+.71*a.feed+.068*tug
      +.142*warn-.27*surge-.235*pain+.103*land-.14*a.watch,
      a.gaze+.129*a.turn+.057*dig+.108*tug-.16*pain*a.side+.21*distress,
      -.047*sway-.135*a.turn-.059*look+.026*sin(time*2.7)+.13*tug);
    animateFace(a,.34*chew+.67*warn+.88*surge+.12*distress,a.alarm,fall);
    // Opposite diagonals support the body. Stance travel equals the actual
    // distance advanced over the ground. Fast runs shorten the stance.
    for(const {fore,side,pad,knee,foot,lower} of legs) {
      const t=(phase/TAU+((side===1)===fore?0:.5)+(fore?0:.074))%1;
      const swing=max(0,(t-.5)*2);
      const step=swing ? -.25*cos(PI*swing) : .25-t;
      const lift=sin(PI*swing)*drive;
      const reach=step*.65;
      const scoop=fore && side===1 ? dig*.121 : 0;
      const spread=fore?warn*.058:0;
      const localX=pad.x+reach*a.turn*pad.z/.39+spread*side;
      const localZ=pad.z+reach*(a.walk-a.turn*pad.x/.39)+scoop;
      const f=bones[foot], k=bones[lower];
      const y=ground(localX,localZ)-floor;
      f.position.set(localX,pad.y+y+.112*lift+scoop*.48,localZ);
      f.rotation.set(clamp((floor+y-ground(localX,localZ+.154))*5.7,-.41,.4)+.39*lift*cos(PI*swing),
        .06*side+reach*a.turn*1.35,-.054*lift*side);
      const bend=(fore?foreRise:rearRise);
      k.position.set(knee.x+(localX-pad.x)*.56+side*(.018*lift+.046*warn),
        knee.y+lerp(y,bend,.49)+lift*.094+scoop*.42,
        knee.z+(localZ-pad.z)*.58+(fore?-1:1)*(.059*lift+.032*warn));
      k.rotation.x=.153*lift*(fore?-1:1);
    }
    shade(legs,bones,ground,floor,fall);
  }
  return {model,mask,pose};
}
