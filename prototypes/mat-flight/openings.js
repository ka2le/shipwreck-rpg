// The golden rings with their stars, and what the riders steer around in the valley.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Geo, Rand, TAU, place, sweep } from '../valley-01/util.js';
import { gloss, halo, ringShape, starShape, twinkles } from './shine.js';
import { ease } from './flight.js';

const { sin, exp, min, max }=Math, V=THREE.Vector3;
const RING=1.86, TUBE=.25, LINE=.05, STAR=.88, POP=.9; // the inner edge lies outside the 1.69 metres of the opening
const unlit=color=>new THREE.MeshBasicMaterial({color,toneMapped:false,side:THREE.DoubleSide});
const golden=unlit('#ffbd24'), light=unlit('#fff6a1');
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

const tints=['#ff5570','#ffc64f','#85e08b','#2ddfdd','#9381ff','#eb74e9'], shades=tints.map(unlit);
function bunting(group, ends) {
  const line=new THREE.CatmullRomCurve3(ends.map(([x,y])=>new V(x,y,0)));
  mesh(group,new THREE.TubeGeometry(line,18,.035,6),golden);
  const flag=new THREE.Shape();
  flag.moveTo(-.31,0); flag.lineTo(.31,0); flag.lineTo(0,-.9);
  const cloth=new THREE.ShapeGeometry(flag), rows=shades.map(()=>[]);
  for(let i=0;i<15;i++){
    const u=(i+.5)/15, p=line.getPointAt(u), d=line.getTangentAt(u);
    rows[i%shades.length].push(cloth.clone().rotateZ(Math.atan2(d.y,d.x)).translate(p.x,p.y,0));
  }
  rows.forEach((row,i)=>mesh(group,mergeGeometries(row),shades[i]));
}

// Bright tethered balloons over the lake. The gap is between the strings
// on a bank, above the pennants for the climb.
const silk={};
function balloons(group, side) {
  const xs=side ? [-5,-.25,5.75] : [-5,5];
  for(const x of xs) {
    const y=x===-.25 ? 1 : 4;
    mesh(group,new THREE.CylinderGeometry(.036,.036,y+6,8),light,x,y*.5-3);
    const balloon=new THREE.Group();
    group.add(balloon);
    balloon.position.set(x,y,0);
    for(const [k,color] of ['#fff1be',tints[x===-.25 ? 0 : x>0 ? 3 : 4]].entries()) {
      const stripes=Array.from({length:6},(_,j)=>new THREE.SphereGeometry(1.48,5,20,TAU*(j*2+1-k)/12,TAU/12));
      silk[color]??=new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.23});
      mesh(balloon,mergeGeometries(stripes),silk[color],0,1.83).scale.y=1.27;
    }
    mesh(balloon,new THREE.CylinderGeometry(.46,.19,.36,10),golden);
  }
  bunting(group,side ? [[-5,1.5],[-3,.6],[-.25,1.2]] : [[-5,1.55],[0,.85],[5,1.55]]);
}

// One ring with its star. Two of these take turns along a course.
let shapes;
function treasure() {
  shapes??={ring:ringShape(RING,TUBE),star:starShape(),back:starShape({face:false,rings:4})};
  const root=new THREE.Group(), rim=new THREE.Group(), star=new THREE.Group();
  const gold=gloss(), edge=gloss({puff:LINE}), shine=gloss({shine:.55,shade:'#f39a35'}), outline=gloss({puff:.055});
  rim.add(new THREE.Mesh(shapes.ring,edge),new THREE.Mesh(shapes.ring,gold));
  star.add(new THREE.Mesh(shapes.back,outline),new THREE.Mesh(shapes.star,shine));
  const glow=halo({radius:RING}), twinkle=twinkles({radius:RING});
  glow.position.z=-.3;
  glow.renderOrder=14; twinkle.renderOrder=16;
  root.add(glow,rim,star,twinkle);
  root.visible=false;
  return {root,rim,star,glow,twinkle,gold,edge,outline};
}
const bounce=k=>{ k=min(1,max(0,k))-1; return 1+2.4*k*k*k+1.4*k*k; };

export async function createOpenings(scene,env,{at,heading},turns,obstacle) {
  const rigs=[treasure(),treasure()], gates=[];
  for(const rig of rigs) scene.add(rig.root);
  for(const gate of turns) {
    const group=new THREE.Group();
    group.position.copy(at(gate.s));
    group.rotation.y=heading(gate.s);
    scene.add(group);
    let flags=null;
    if(obstacle) obstacle(group,gate);
    if(gate.kind==='tree') growTree(group,gate,env.mats.bark,env.bough);
    if(gate.kind==='mast') {
      flags=new THREE.Group();
      group.add(flags);
      bunting(flags,[[-.55,3.1],[1.2,1.7],[4.4,2.45]]);
    }
    if(gate.kind==='kites') {
      const rig=new THREE.Group();
      group.add(rig);
      if(gate.x<0) rig.scale.x=-1;
      balloons(rig,!!gate.x);
    }
    group.updateMatrixWorld();
    gates.push({gate,group,flags,caught:-1e9});
    await env.breathe();
  }
  let last=0, clock=0;
  // Returns the star the riders are heading for, or null between openings.
  return function update({distance,hidden,index},t) {
    const reveal=hidden ? 28 : 35;
    if(index===last+1 && t-clock<.5) gates[last].caught=t;
    else if(index<last) for(const g of gates) g.caught=-1e9;
    last=index; clock=t;
    let next=null;
    for(const {gate,group,flags} of gates) {
      const gap=gate.s-distance;
      group.visible=gap>-10 && (gate.kind==='ice' || gap<120);
      // Raise the flags like a curtain once the riders are through, or they would hang in front of them.
      if(flags) flags.position.y=3.4*ease((1.2-gap)/3);
    }
    rigs.forEach((rig,r)=>{
      // The next opening of this rig, unless the one before is still bursting into sparkles.
      let k=index%2===r ? index : index+1;
      if(k===index+1 && index && t-gates[index-1].caught<POP) k=index-1;
      const opening=gates[k], gap=opening ? opening.gate.s-distance : -1, age=opening ? t-opening.caught : 9, gone=k<index;
      rig.root.visible=!!opening && (gone ? age<POP : gap>-1 && gap<reveal);
      if(!rig.root.visible) return;
      const {gate,group}=opening, {root,rim,star,glow,twinkle,gold,edge,outline}=rig;
      root.position.set(gate.x,gate.y+.57,.4).applyMatrix4(group.matrixWorld);
      root.rotation.y=heading(gate.s);
      if(gone) {
        const p=age/POP, q=min(1,age/.34), out=1-(1-p)**3;
        root.scale.setScalar(1);
        rim.scale.setScalar(1+.5*out);
        gold.uniforms.uPuff.value=-TUBE*ease(p*1.35);
        edge.uniforms.uPuff.value=LINE-(TUBE+LINE)*ease(p*1.35);
        rim.visible=p<.74;
        star.scale.setScalar(STAR*(1+.5*sin(q*Math.PI))*(1-q*q*q));
        star.visible=q<1;
        star.rotation.set(0,star.rotation.y+.4,0);
        star.position.y+=.05*(1-q);
        glow.scale.setScalar(1+.8*out);
        glow.material.uniforms.uShow.value=(1+1.5*exp(-(((age-.1)/.09)**2)))*(1-ease(p*1.1));
        twinkle.material.uniforms.uPop.value=max(.001,p);
        return;
      }
      if(!next || k===index) next=star;
      // From afar everything is drawn a little larger, so that the shape reads on a small screen.
      root.scale.setScalar(bounce((reveal-gap)/6)*(1+.32*ease((gap-12)/16)));
      rim.visible=star.visible=true;
      rim.scale.setScalar(1+.012*sin(t*3));
      const far=ease((gap-10)/22);
      gold.uniforms.uPuff.value=0; edge.uniforms.uPuff.value=LINE*(1+1.3*far); outline.uniforms.uPuff.value=.055*(1+1.3*far);
      glow.scale.setScalar(1); glow.material.uniforms.uShow.value=1;
      twinkle.material.uniforms.uPop.value=0;
      // The star looks at the children, turns once around now and then, and rises above the riders' heads.
      const u=(t/5.2+k*.37)%1, twirl=ease((u-.86)/.14);
      star.position.set(0,.1*sin(2.2*t)+.55*ease((11-gap)/7),.1);
      star.rotation.set(.08*sin(1.7*t),TAU*twirl+.3*sin(1.4*t),.12*sin(2*t));
      star.scale.setScalar(STAR*(1+.05*sin(4.4*t)));
    });
    return next;
  };
}
