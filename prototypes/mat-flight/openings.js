import * as THREE from 'three';
import { Geo, Rand, TAU, place, sweep } from '../valley-01/util.js';
import { at, heading, ease } from './flight.js';

const V=THREE.Vector3;
const unlit=color=>new THREE.MeshBasicMaterial({color,toneMapped:false,side:THREE.DoubleSide});
const golden=unlit('#ffbd24'), light=unlit('#fff6a1'), orange=unlit('#be4c1b');
function mesh(group,geometry,material,x=0,y=0,z=0) {
  const part=new THREE.Mesh(geometry,material);
  part.position.set(x,y,z);
  group.add(part);
  return part;
}

// The same bark and leaf sprays as the valley beyond these branches.
function growTree(group, gate, bark, bough) {
  const R=Rand(gate.s), wood=new Geo({aBark:4}), leaves=[];
  function limb(points,radius,tip=.07) {
    const line=new THREE.CatmullRomCurve3(points.map(([x,y,z=0])=>new V(x,y,z)));
    sweep(wood,line.getPoints(15),
      (t,a)=>(radius*(1-t)+tip*t)*(1+.08*Math.sin(a*5+t*9)),12,
      (t,u,length)=>[u*Math.ceil(radius*4),length/2.5],
      (t,a)=>[[.32,.82+.14*Math.cos(a),.28+.3*Math.cos(a),.47]]);
  }
  function crown(x,y,z,r) {
    for(let i=0;i<7;i++) leaves.push(place(x+R.gauss()*r*.75,y+R.gauss()*r*.37,z+R.gauss()*r*.6,R()*TAU,r*R.range(.65,1.18)));
  }
  function tree(x,z) {
    const bend=R.range(-1,1);
    limb([[x,-7,z],[x+.2,-2,z],[x,.5,z],[x+bend,4,z],[x,9,z]],.91,.26);
    for(let i=0;i<8;i++){
      const side=i%2 ? 1 : -1;
      const end=x+side*R.range(2,4.2), y=R.range(4.5,9), depth=z+R.gauss()*3;
      limb([[x+bend*.7,y-1.6,z],[(x+end)*.5,y-1.2,depth*.5],[end,y,depth]],.24);
      crown(end,y,depth,1.62);
    }
    crown(x,9.5,z,2.4);
  }
  if(gate.x){
    const sign=Math.sign(gate.x);
    tree(-.35*sign,0);
    tree(sign*5.9,-1);
    limb([[0,-.8],[-1.3*sign,.28],[-3.4*sign,.52],[-5.3*sign,2]],.49);
    limb([[0,2.85],[1.3*sign,3.8],[3.6*sign,4.45],[5.6*sign,4.6,-.8]],.35);
    crown(-3*sign,.7,.1,1.28);
    crown(2*sign,4.8,.05,1.4);
  } else {
    // Let the falls show through above the low branch on the climb.
    const far=gate.dir==='Up'?9:5, h=gate.dir==='Down'?.66:0;
    tree(-5,.6); tree(far,-.4);
    limb([[-5,1.1+h,.6],[-3,.42+h],[.4,.48+h],[3,.87+h],[far,.32+h,-.4]],.5,.28);
    for(const side of [-1,1]) {
      limb([[4*side,.6+h],[3.2*side,1.4+h],[2.5*side,1.75+h]],.28);
      crown(3.2*side,1.7+h,.1,1.15);
    }
    crown(0,.65+h,.1,.78);
  }
  const trunk=mesh(group,wood.build(),bark);
  trunk.castShadow=trunk.receiveShadow=true;
  const canopy=new THREE.InstancedMesh(bough.geometry,bough.material,leaves.length);
  leaves.forEach((m,i)=>canopy.setMatrixAt(i,m));
  canopy.castShadow=canopy.receiveShadow=true;
  group.add(canopy);
}

const tints=['#ff5570','#ffc64f','#85e08b','#2ddfdd','#9381ff','#eb74e9'];
function bunting(group, ends) {
  const line=new THREE.CatmullRomCurve3(ends.map(([x,y])=>new V(x,y,0)));
  mesh(group,new THREE.TubeGeometry(line,18,.035,6),golden);
  const flag=new THREE.Shape();
  flag.moveTo(-.31,0); flag.lineTo(.31,0); flag.lineTo(0,-.9);
  const geo=new THREE.ShapeGeometry(flag), shades=tints.map(unlit);
  for(let i=0;i<15;i++){
    const u=(i+.5)/15, p=line.getPointAt(u), d=line.getTangentAt(u);
    mesh(group,geo,shades[i%shades.length],p.x,p.y).rotation.z=Math.atan2(d.y,d.x);
  }
}

// Bright tethered balloons over the lake. The gap is between the strings
// on a bank, above the pennants for the climb.
function balloons(group, side) {
  const xs=side ? [-5,-.25,5.75] : [-5,5];
  for(const x of xs) {
    const y=x===-.25 ? 1 : 4;
    mesh(group,new THREE.CylinderGeometry(.036,.036,y+6,8),light,x,y*.5-3);
    const balloon=new THREE.Group();
    group.add(balloon);
    balloon.position.set(x,y,0);
    for(let j=0;j<12;j++){
      const c=j%2 ? '#fff1be' : tints[x===-.25 ? 0 : x>0 ? 3 : 4];
      const stripe=new THREE.SphereGeometry(1.48,5,20,TAU*j/12,TAU/12);
      mesh(balloon,stripe,new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.23}),0,1.83).scale.y=1.27;
    }
    mesh(balloon,new THREE.CylinderGeometry(.46,.19,.36,10),golden);
  }
  bunting(group,side ? [[-5,1.5],[-3,.6],[-.25,1.2]] : [[-5,1.55],[0,.85],[5,1.55]]);
}

function starShape() {
  const star=new THREE.Shape();
  for(let i=0;i<10;i++){
    const a=TAU*i/10, r=i%2 ? .37 : .68;
    star[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
  }
  star.closePath();
  const g=new THREE.ExtrudeGeometry(star,{depth:.1,bevelSegments:3,bevelThickness:.05,bevelSize:.069});
  g.center();
  return g;
}

export function createOpenings(scene,bark) {
  const bough=scene.getObjectByName('canopy'), shape=starShape();
  const built=new Map();
  function build(gate) {
    const key=gate.s+gate.kind+gate.dir;
    if(built.has(key)) return built.get(key);
    const group=new THREE.Group(), target=new THREE.Group();
    group.position.copy(at(gate.s));
    group.rotation.y=heading(gate.s);
    scene.add(group);
    if(gate.kind==='tree') growTree(group,gate,bark,bough);
    if(gate.kind==='mast') bunting(group,[[-.55,3.1],[1.2,1.7],[4.4,2.45]]);
    if(gate.kind==='kites') {
      const rig=new THREE.Group();
      group.add(rig);
      if(gate.x<0) rig.scale.x=-1;
      balloons(rig,!!gate.x);
    }
    target.position.set(gate.x,gate.y+.57,.4);
    group.add(target);
    const rim=new THREE.Group();
    target.add(rim);
    mesh(rim,new THREE.TorusGeometry(1.69,.105,8,64),orange);
    mesh(rim,new THREE.TorusGeometry(1.69,.082,8,64),golden,0,0,.063);
    mesh(rim,new THREE.TorusGeometry(1.69,.034,6,64),light,0,0,.125);
    for(let i=0;i<8;i++){
      const a=i/8*TAU;
      mesh(rim,new THREE.OctahedronGeometry(.18),light,1.69*Math.cos(a),1.69*Math.sin(a),.13);
    }
    const star=mesh(target,shape,new THREE.MeshStandardMaterial({color:0xffb523,emissive:0xffa500,emissiveIntensity:.8}));
    mesh(star,shape,orange,0,0,-.08).scale.setScalar(1.13);
    mesh(star,shape,light,0,0,.095).scale.setScalar(.78);
    const opening={gate,group,target,star,rim};
    built.set(key,opening);
    return opening;
  }
  let course, gates=[];
  return function update({distance,turns,hidden},t) {
    // Keep common trees and the ship rigging when switching levels.
    if(course!==turns) {
      for(const {group} of gates) group.visible=false;
      course=turns;
      gates=turns.map(build);
    }
    const reveal=hidden ? 28 : 35;
    for(const {gate,group,target,star,rim} of gates) {
      const gap=gate.s-distance;
      group.visible=gap>-10 && gap<120;
      target.visible=gap>0 && gap<reveal;
      if(!target.visible) continue;
      target.scale.setScalar(ease((reveal-gap)/5));
      star.position.y=.12*Math.sin(2*t);
      star.rotation.set(0,.36*Math.sin(3*t),.12*Math.sin(2*t));
      star.scale.setScalar(ease(gap/3)*(.98+.08*Math.sin(5*t)));
      rim.rotation.z=t*.46;
    }
  };
}
