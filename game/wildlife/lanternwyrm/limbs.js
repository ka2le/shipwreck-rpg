import {Vector3,Quaternion} from 'three';
import {curve,smooth} from '../../../prototypes/valley-01/util.js';
import {paint,form,hideUV} from './surface.js';

const {sin,cos,sqrt,PI,min,max}=Math;
const muscle=curve([[0,.067],[.16,.077],[.32,.067],[.49,.051],[.65,.057],
  [.82,.043],[.92,.032],[1,.034]]);
const segment=.25;
const forward=new Vector3(0,0,1);

function digits(g,ankle,side) {
  // A low palm and four independent knuckle ridges. Each talon leaves
  // the pad almost horizontally and then hooks down against the slab.
  form(g,11,12,(t,a,u)=>{
    const r=sin(.01+t*3.12);
    return [-.055*r*sin(a),.032*r*cos(a),-.042+.151*t,
      paint(0x54443b),hideUV(u*.21,.65+.17*t),ankle];
  });
  for(let i=0;i<4;i++){
    const theta=side*(i-1.6)*.52;
    const dx=sin(theta),dz=cos(theta),l=.119+.029*sin(i*.88);
    const path=[[.011,.005,.025],[.039,.005,.022],[.059,0,.018],[l*.56,.002,.016],
      [l*.68,.007,.015],[l*.76,.008,.016],[l*.83,.007,.014],[l*.94,.003,.011],[l,.001,.012]];
    const strand=nodes=>nodes.map(([d,h,w])=>[dx*d,h,.041+dz*d,w]);
    g.strand(ankle,strand(path),t=>paint(0x4f413d,0x76604a,t),g.phone?5:8,
      (t,u)=>hideUV(.127+.127*u,.124+.256*t));
    g.strand(ankle,strand([[l-.006,.002,.011],[l+.008,.001,.01],
      [l+.017,-.004,.008],[l+.024,-.011,.006],[l+.03,-.034,.0004]]),t=>paint(0x6d3920,0xd4a551,t),6);
  }
}

function limb(g,link,side,front) {
  const first=g.bones.length;
  for(let i=0;i<7;i++) g.joint(front?'Arm':'Haunch',segment*2*i/6);
  const ankle=g.joint('Digits');
  form(g,g.phone?15:23,g.phone?10:16,(t,a,u)=>{
    const h=cos(a),r=muscle(t)*(front?1:(1.36-.36*t));
    const ruffle=.98+.021*sin(t*92)+.014*h;
    return [-sin(a)*r*ruffle,r*h,.5*t,paint(0x635049,0x3e3939,t*.5+.26+.18*sin(12*t)),
      hideUV(.12+u*.36,.52*t),first+6*t];
  });
  digits(g,ankle,side);
  const foot=g.bones[ankle];
  const grip=new Vector3(),from=new Vector3(),goal=new Vector3();
  const hip=new Vector3(),paw=new Vector3(),axis=new Vector3(),bend=new Vector3(),knee=new Vector3();
  const tangent=new Vector3(),last=new Vector3(),frame=new Quaternion(),arc=new Quaternion();
  const phase=side*(front?1:-1);
  let progress=1,yaw=0;
  function pose(a,dt,floor,reset){
    const c=cos(a.yaw),s=sin(a.yaw);
    hip.copy(link.position);
    hip.x+=side*(front?.106:.093);
    hip.y-=.021;
    const reach=side*((front?.375:.404)+.041*a.charge);
    const stride=front?.275:-.358;
    goal.set(a.x+c*reach+s*stride,0,a.z+c*stride-s*reach);
    goal.y=floor(goal.x,goal.z)+.032;
    if(reset){
      grip.copy(goal);
      progress=1;
      yaw=a.yaw;
    }
    const error=grip.distanceTo(goal);
    if(progress===1 && !a.dead && (error>.157||error>.045 && phase*a.stepWave>0)) {
      progress=0;
      from.copy(grip);
    }
    if(progress<1){
      progress=min(1,progress+dt*7.9);
      const t=smooth(0,1,progress);
      grip.lerpVectors(from,goal,t);
      grip.y+=.058*sin(PI*t);
      yaw+=(a.yaw-yaw)*t;
    }
    const x=grip.x-a.x,z=grip.z-a.z;
    paw.set(c*x-s*z,grip.y-a.y,s*x+c*z);
    foot.position.copy(paw);
    foot.rotation.set(.052*a.charge,yaw-a.yaw+side*(front?.37:1.04),0,'YXZ');
    // Equal-length segments meet on a circle perpendicular to the
    // shoulder-to-foot vector. Elbows fold back, knees fold forward.
    axis.subVectors(paw,hip);
    const span=axis.length();
    axis.normalize();
    bend.set(side*.55,.18,front?-1:1);
    bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    const out=sqrt(max(0,segment**2-.25*span*span));
    knee.lerpVectors(hip,paw,.5).addScaledVector(bend,out);
    for(let i=0;i<7;i++) {
      const bone=g.bones[first+i];
      if(i<3)bone.position.lerpVectors(hip,knee,i/3);
      else bone.position.lerpVectors(knee,paw,(i-3)/3);
      if(i<3)tangent.subVectors(knee,hip);
      else if(i===3)tangent.copy(axis);
      else tangent.subVectors(paw,knee);
      tangent.normalize();
      if(i===0)frame.setFromUnitVectors(forward,tangent);
      else frame.premultiply(arc.setFromUnitVectors(last,tangent));
      bone.quaternion.copy(frame);
      last.copy(tangent);
    }
  }
  return pose;
}

export function legs(g,links) {
  const poses=[];
  for(const s of [-1,1]) {
    poses.push(limb(g,links[3],s,true),limb(g,links[8],s,false));
  }
  return (...args)=>poses.forEach(pose=>pose(...args));
}
