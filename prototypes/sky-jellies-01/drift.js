import * as THREE from 'three';
import { Rand, TAU, smooth } from '../valley-01/util.js';
import { bellVertex, bellFragment } from './bell.js';
import { trainVertex, trainFragment } from './streamers.js';

// Orbit centre, turning radius, initial bearing, metres per second,
// height above the valley datum, bell radius and the colour of the canals.
const swimmers=[
  [156,-492,146,3.62,6.8,74,77,0],
  [-282,-386,163,.86,-5.6,228,37,1],
  [-45,-976,147,-.37,5.7,196,57,2],
  [-77,-892,119,.85,5,275,19,1],
  [-292,-891,162,2.4,4.6,331,30,0],
  [252,-266,141,-.31,5.5,145,50,2],
  [-230,-244,106,2.6,-4.8,165,25,0],
  [198,-1316,152,1.4,-5.8,282,37,0],
  [435,-1134,180,4.1,6.2,229,50,1],
];
const pigments=[
  [[.15,1.55,2.44],[3.1,.64,.27],[.027,.009,.092]],
  [[2.55,.47,.23],[2.5,1.64,.52],[.081,.018,.12]],
  [[.87,.63,2.42],[.46,2.24,2.51],[.053,.019,.137]]
];

// One indexed surface per kind of tissue. All the movement is evaluated
// on the GPU, so the same three grids can be shared by the whole shoal.
function tissue(kind,light) {
  const pos=[],profiles=[],indices=[],random=Rand(721);
  const bell=kind==='bell', arms=kind==='arms';
  const rows=bell ? light?20:32 : arms ? light?60:108 : light?46:76;
  const cols=bell ? light?96:160 : arms ? light?4:8 : 1;
  const count=bell ? 1 : arms ? 8 : light?40:64;
  for(let n=0;n<count;n++){
    const a=TAU*(n+random()*.42)/count;
    const length=arms?random.range(1.42,2.18):random.range(.86,2.38);
    const width=arms?random.range(.102,.18):random.range(.006,.013)*(light?1.31:1);
    const seed=random()*TAU, hue=random();
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++){
      const index=pos.length/3, below=index+cols+1;
      pos.push(bell ? j*TAU/cols : a, i/rows, j*2/cols-1);
      if(!bell) profiles.push(length,width,seed,hue);
      if(i<rows && j<cols) indices.push(index,index+1,below,below,index+1,below+1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  if(!bell) geo.setAttribute('profile',new THREE.Float32BufferAttribute(profiles,4));
  geo.setIndex(indices);
  // Positions above are material coordinates. Bound the extended swimmer.
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(-.74,-.7,0),2.6);
  return geo;
}

function swimmer(scene,grids,shared,route,id) {
  const [x,z,r,a,pace,height,span,tint]=route;
  const [glow,heart,ink]=pigments[tint].map(p=>new THREE.Vector3(...p));
  const root=new THREE.Group();
  root.name='sky-jellyfish-'+id;
  root.scale.setScalar(span);
  scene.add(root);
  const uniforms={
    uGlow:{value:glow},uHeart:{value:heart},uInk:{value:ink},uNoise:shared.uNoise,
    uTime:{value:0},uStroke:{value:0},uLean:{value:0},uVeil:{value:1}
  };
  function add(geometry,order,vertexShader,fragmentShader,side,defines={}) {
    const mat=new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, forceSinglePass:true,
      vertexShader,fragmentShader,side,uniforms,defines
    });
    const part=new THREE.Mesh(geometry,mat);
    part.renderOrder=order;
    root.add(part);
  }
  add(grids.bell,0,bellVertex,bellFragment,THREE.BackSide);
  add(grids.arms,1,trainVertex,trainFragment,THREE.DoubleSide,{FRILL:1});
  add(grids.bell,2,bellVertex,bellFragment,THREE.FrontSide);
  add(grids.hair,3,trainVertex,trainFragment,THREE.DoubleSide);
  const rate=1.21+14/span, start=id*2.4+2.7;
  return (time,travel,eye)=>{
    // The integral of the stroke sets distance along the arc. Near the end
    // of a squeeze the jelly coasts at nearly twice its mean pace.
    const phase=time*rate+start;
    const stroke=Math.sin(phase+.06);
    const angle=a+pace/r*(travel+.83*(stroke-Math.sin(start+.06))/rate);
    root.position.set(x+r*Math.cos(angle),height+span*(.16*Math.sin(.18*time+id)+.052*stroke),z+r*Math.sin(angle));
    root.rotation.y=-angle-Math.sign(pace)*Math.PI/2;
    const distance=root.position.distanceTo(eye);
    root.renderOrder=-distance;
    uniforms.uVeil.value=1-.87*smooth(240,1100,distance);
    uniforms.uStroke.value=phase;
    uniforms.uTime.value=time;
    uniforms.uLean.value=.58+.12*Math.sin(.22*time+id*3)+.066*Math.cos(phase);
  };
}

export function shoal(scene,shared,quality) {
  const grids=light=>({
    bell:tissue('bell',light),arms:tissue('arms',light),hair:tissue('hair',light)
  });
  const far=grids(true), near=quality==='phone'?far:grids(false);
  const update=swimmers.map((route,i)=>swimmer(scene,i===0?near:far,shared,route,i));
  return (time,travel,eye)=>{ for(const swim of update) swim(time,travel,eye); };
}
