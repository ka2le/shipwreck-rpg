import { TAU, lerp } from '../../../valley-01/util.js';
import { Rig, mast, brass, coral, iron, linen, rope, sea, wood } from './rig.js';

const {cos,sin,PI}=Math;
const axle=3.78, arm=1.96;

// Each grip still projects beyond the rim. Sail patches cut on the bias
// catch the wind on one side of the spoke, like the vanes of a windmill.
function wheel() {
  const rim=new Rig();
  const around=(r,z)=>(a)=>[r*cos(a),r*sin(a),z];
  for(let i=0;i<8;i++) {
    const a=TAU*i/8;
    const radial=(r,z=0)=>around(r,z)(a);
    rim.tube([radial(.19),radial(1.48)],(t)=>.056+.019*cos(PI*t),wood,9);
    const grip=[.07,.058,.045,.059,.074,.073,.035,.01];
    rim.tube(grip.map((_,k)=>radial(1.42+.044*k)),t=>grip[Math.round(t*7)],wood,10);
    for(const r of [.32,1.27,1.46,1.65]) rim.tube([radial(r),radial(r+.045)],.078,brass,10);
    rim.bead(...radial(1.37,.085),.054,.054,.03,brass);

    const patch=(u,v)=>{
      const fray=i===5 ? .095*sin(v*12)**6*u**9 : 0;
      const r=lerp(.42,1.35,u)-.065*sin(v*PI)-fray;
      const side=v*(.18+.46*u);
      const sag=sin(PI*v)*(.12+.15*u);
      return [r*cos(a+side),r*sin(a+side),.01+sag+.027*sin(u*11)*v];
    };
    rim.skin(18,9,patch,(u,v)=>{
      if(v===1 || u===0 || u===1) return rope;
      if(i===2 && u>.47 && u<.66 && v>.45) return sea;
      if(u>.71 && u<.8 || u>.35 && u<.43) return linen;
      return i%2===0 ? coral : 0xe86b23;
    });
    rim.tube(Array.from({length:10},(_,k)=>patch(k/9,1)),.013,rope,5);
    rim.tube([patch(1,1),around(1.37,0)(a+PI/4)],.012,rope,5);
  }
  rim.hoop(around(1.37,0),.098,wood,72);
  for(const r of [1.315,1.425]) rim.hoop(around(r,.072),.019,brass,72);
  rim.hoop(around(1.37,.088),.023,sea,72);
  rim.tube([[0,0,-.17],[0,0,.13]],.249,wood,28);
  rim.hoop(around(.247,.105),.047,brass);
  rim.bead(0,0,.128,.224,.224,.058,sea);
  // A compass rose hammered into the cap.
  for(let i=0;i<8;i++){
    const a=TAU*i/8, r=i%2===0 ? .207 : .145;
    rim.skin(4,4,(t,v)=>{
      const w=(v-.5)*.069*(1-t);
      return [r*t*cos(a)-w*sin(a),r*t*sin(a)+w*cos(a),.2-.038*t+.016*sin(PI*v)];
    },brass);
  }
  rim.bead(0,0,.218,.048,.048,.028,linen);
  return rim;
}

function bell() {
  const rig=new Rig();
  rig.tube([[0,0,0],[0,-.31,0]],.02,rope);
  rig.bead(0,-.25,0,.067,.088,.067,coral);
  const lip=[.01,.07,.111,.14,.151,.158,.17,.192,.24,.25,.24];
  rig.skin(10,24,(t,v)=>{
    const r=lip[Math.round((1-t)*10)];
    return [sin(TAU*v)*r,-.74+.44*t,cos(TAU*v)*r];
  },t=>t===0 || t>.27 && t<.36 ? 0x784128 : brass,true);
  for(const [y,r] of [[-.688,.244],[-.488,.146]]) rig.hoop(a=>[r*cos(a),y,r*sin(a)],.015,sea);
  rig.tube([[0,-.32,0],[0,-.79,0]],.016,iron);
  rig.bead(0,-.792,0,.055,.064,.055,iron);
  return rig;
}

const spin=t=>t*.82+.32*sin(t*1.12)+.19*sin(t*.45);

export function tidewheel(parent,material,forest,player) {
  const post=new Rig();
  mast(post,axle+.28,.166);
  post.tube([[0,axle,-.34],[0,axle,.51]],.12,iron,14);
  post.tube([[-1.42,arm,0],[1.42,arm,0]],.079,wood,11);
  for(const side of [-1,1]) {
    const at=x=>[side*x,arm,0];
    post.tube([[0,axle-.42,0],at(1.29)],.019,rope);
    post.tube([[0,arm-.7,0],at(.86)],.057,wood);
    for(const x of [.82,1.21,1.29,1.37]) post.tube([at(x),at(x+.05)],.089,x===1.37?brass:rope,10);
    const line=Array.from({length:13},(_,k)=>[side*(.14+k*.086),arm-.33*sin(k*PI/12),.027]);
    post.tube(line,.018,rope,5);
    for(const k of [2,5,8,11]) post.bead(...line[k],.064,.097,.064,k%2 ? coral : linen);
  }
  post.mesh(parent,material,true);
  const rotor=wheel().mesh(parent,material);
  rotor.position.set(0,axle,.41);
  const chimes=[-1,1].map(side=>{
    const mesh=bell().mesh(parent,material);
    mesh.position.set(side*1.27,arm,0);
    mesh.scale.setScalar(side<0?1:.78);
    return mesh;
  });
  return (time,dt)=>{
    const angle=spin(time), turn=Math.floor(angle/PI);
    rotor.rotation.z=-angle;
    chimes[0].rotation.z=.15*cos(3*angle);
    chimes[1].rotation.z=-.18*cos(4*angle);
    // Alternate clappers at the ends of the stroke. Use the same wood
    // audio bus as footsteps so pause and mute apply immediately.
    if(!dt || !forest?.ctx || forest.muted || turn===Math.floor(spin(time-dt)/PI)) return;
    const dx=parent.position.x-player.x, dz=parent.position.z-player.z, d=Math.hypot(dx,dz);
    if(d>=23) return;
    const pan=(dx*cos(player.yaw)-dz*sin(player.yaw))/Math.max(1,d);
    const hz=turn%2 ? 466 : 622, volume=.044*(1-d/23);
    forest.sound(true,pan,0,1.38,hz,hz*.995,volume);
    forest.sound(true,pan,0,.49,hz*2.7,hz*2.7,volume*.5);
    forest.sound(true,pan,0,.12,hz*4.08,hz*4.08,volume*.24);
  };
}
