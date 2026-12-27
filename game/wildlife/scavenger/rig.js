import {Bone,BufferGeometry,Float32BufferAttribute,Group,MathUtils,Mesh,MeshBasicMaterial,Skeleton} from 'three';
import {v,TAU,smooth,lerp} from './surfaces.js';
import {sculptFace} from './face.js';
import {sculptPelt} from './pelt.js';
import {gait} from '../gait.js';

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

// Those of a pack wear one and the same skin.
export function rig(quality,pack) {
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
  const key=part=>pack ? `badger-${part}-${quality}` : undefined;
  const animateFace=sculptFace(mask,key);
  model.updateMatrixWorld(true);
  const skeleton=new Skeleton(bones);
  spine.add(...sculptPelt(j,legs,skeleton,quality,key));
  const shade=occlusion(model), spot=v();
  let steps;

  function pose(a,dt,ctx) {
    // Short legs: it trots early and bounds along when it runs.
    steps??=gait({height:ctx.height,rate:[1.05,.4],duty:[.64,.07,.27],trotting:[.7,1.3],running:[2.6,4.2],lift:[.075,.13],
      shift:.08,far:.5,rest(h,a) { h.x=h.sign*(.197+(h.front?.058*a.warn:0)); h.z=h.front?.306:-.387; }});
    a.warn=a.state==='windup'?smooth(.0,.63,a.age):0;
    const paws=steps.step(a,dt,a.fresh), run=paws.run;
    a.fresh=false;
    a.phase=paws.phase*TAU;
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
    // A trot springs off both pairs of legs in turn, a run rocks from the hind pair to the fore pair.
    const trot=drive*cos(phase*2)*(1-.7*run), rock=drive*run*cos(phase-.77*TAU);
    const sway=drive*sin(phase)*(1-.6*run);
    const foreRise=front-floor+.011*respire+.019*trot-.055*rock+.02*run*drive-.075*a.feed
      +.052*look-.095*warn+.049*surge-.041*land+.068*pain;
    const rearRise=back-floor+.009*respire-.021*trot+.06*rock+.02*run*drive-.057*warn+.09*surge;
    const neckDrop=foreRise-.031*a.feed+.026*dig-.015*chew;
    const slope=clamp((back-front)*1.46,-.38,.38);
    model.position.set(x,floor,z);
    model.rotation.y=yaw;
    pivot.position.y=.38-.115*fall;
    pivot.rotation.z=1.48*fall*a.side;
    const chest=bones[j.chest], rump=bones[j.rump], head=bones[j.head], tail=bones[j.tail];
    chest.position.set(.019*sway,.438+foreRise,.25-.054*warn+.046*surge);
    chest.rotation.set(slope+.21*a.feed-.158*look+.14*rock,.105*sway+.103*a.turn,
      -.094*sway-.124*a.turn-.13*pain*a.side);
    rump.position.set(-.011*sway,.438+rearRise,-.29-.049*warn-.038*surge);
    rump.rotation.set(slope-.06*trot-.16*rock,-.087*sway-.092*a.turn,.053*sway);
    tail.position.set(-.019*sway,.49+rearRise,-.493-.041*warn-.037*surge);
    tail.rotation.set(slope+.23*respire+.35*trot+.69*warn,
      .26*sin(time*3.1)+.27*sway-.46*a.turn,.15*sin(time*4.1));
    head.position.set(.021*sway,.551+neckDrop,.406-.072*warn+.087*surge-.04*pain);
    head.rotation.set(slope+.025*respire-.031*trot-.07*rock-.17*look+.71*a.feed+.068*tug
      +.142*warn-.27*surge-.235*pain+.103*land-.14*a.watch,
      a.gaze+.129*a.turn+.057*dig+.108*tug-.16*pain*a.side+.21*distress,
      -.047*sway-.135*a.turn-.059*look+.026*sin(time*2.7)+.13*tug);
    animateFace(a,.34*chew+.67*warn+.88*surge+.12*distress,a.alarm,fall);
    for(const {fore,side,pad,knee,foot,lower} of legs) {
      const paw=paws.feet.find(h=>h.front===fore && h.sign===side), at=paws.local(paw,a,floor,spot);
      const lift=paw.arc, scoop=fore && side===1 ? dig*.121 : 0;
      const localX=at.x, localZ=at.z+scoop, y=at.y+paw.rise;
      const f=bones[foot], k=bones[lower];
      f.position.set(localX,pad.y+y+scoop*.48,localZ);
      // The toes hang while the paw swings and meet the slope where it stands.
      f.rotation.set(lift ? .75*lift : clamp((ground(localX,localZ)-ground(localX,localZ+.154))*5.7,-.41,.4),.06*side,-.054*lift*side);
      const bend=(fore?foreRise:rearRise);
      k.position.set(knee.x+(localX-pad.x)*.56+side*(.018*lift+.046*warn),
        knee.y+lerp(y,bend,.49)+lift*.03+scoop*.42,
        knee.z+(localZ-pad.z)*.58+(fore?-1:1)*(.059*lift+.032*warn));
      k.rotation.x=.153*lift*(fore?-1:1);
    }
    shade(legs,bones,ground,floor,fall);
  }
  return {model,mask,pose};
}
