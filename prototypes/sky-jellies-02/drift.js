import * as THREE from 'three';
import { Rand, TAU, smooth } from '../valley-01/util.js';
import { bellVertex, bellFragment, lightVertex, lightFragment, petalVertex, petalFragment } from './bell.js';
import { trainVertex, trainFragment } from './streamers.js';

// Orbit centre, turning radius, initial bearing, cruise speed, altitude,
// radius of the relaxed bell (all lengths in metres) and pigment.
const swimmers=[
  [64,-544,298,3.8,14.2,577,195,0],
  [-598,-156,131,2.52,10.6,1011,130,1],
  [-1050,187,154,4.34,8.5,964,72,0],
  [-191,-1679,232,1.21,10.9,675,119,2],
  [-76,-1489,233,1.35,7.6,1055,63,1],
  [447,-356,308,3.3,12.1,1175,158,2],
  [830,-1100,170,.81,9.8,715,103,1],
  [-899,-1312,226,4.62,8.4,974,81,0],
  [920,-358,160,5.18,11.3,596,118,0]
];
const pigments=[
  [[.052,1.37,2.88],[3.6,.59,.22],[.022,.009,.084]],
  [[2.68,.37,.21],[3.22,1.94,.51],[.11,.009,.047]],
  [[1.12,.51,2.65],[.16,2.24,2.58],[.034,.009,.12]]
];

// Vertices store angles and distances along the animal. Two shared sets
// of surfaces keep the number of folds and threads proportional to size.
function tissue(kind,detail) {
  const pos=[],profiles=[],indices=[],random=Rand(721);
  const bell=kind==='bell', arms=kind==='arms', petal=kind==='petals';
  const [rows,cols,count]={
    bell:detail?[40,192,1]:[20,96,1],
    arms:detail?[136,12,6]:[64,5,6],
    petals:detail?[26,12,8]:[12,6,8],
    hair:detail?[88,1,64]:[44,1,32]
  }[kind];
  for(let n=0;n<count;n++){
    // Longer fishing threads hang from the centre of each scallop.
    const rib=n%16, strand=Math.floor(n/16);
    const a=arms||petal ? TAU*n/count : TAU/16*(rib+.25*strand-.08*random());
    const length=arms?random.range(1.75,2.59):random.range(2.4,3.16)*(1.-.145*strand);
    const width=arms?random.range(.136,.214):random.range(.009,.015)*(strand===0?1:.56);
    const seed=random()*TAU, hue=random();
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++){
      const index=pos.length/3, below=index+cols+1;
      pos.push(bell ? j*TAU/cols : a, i/rows, j*2/cols-1);
      if(!bell && !petal) profiles.push(length,width,seed,hue);
      if(i<rows && j<cols) indices.push(index,index+1,below,below,index+1,below+1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  if(profiles.length) geo.setAttribute('profile',new THREE.Float32BufferAttribute(profiles,4));
  geo.setIndex(indices);
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(-.92,-.6,0),2.95);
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
    uTime:{value:0},uStroke:{value:0},uLean:{value:0},uVeil:{value:1},uPixel:{value:0}
  };
  function add(geometry,order,vertexShader,fragmentShader,side,defines={}) {
    const mat=new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, forceSinglePass:true,
      vertexShader,fragmentShader,side,uniforms,defines
    });
    const part=new THREE.Mesh(geometry,mat);
    part.renderOrder=order;
    root.add(part);
    return mat;
  }
  add(grids.halo,0,lightVertex,lightFragment,THREE.FrontSide).blending=THREE.AdditiveBlending;
  add(grids.bell,1,bellVertex,bellFragment,THREE.BackSide);
  add(grids.petals,2,petalVertex,petalFragment,THREE.DoubleSide);
  add(grids.arms,3,trainVertex,trainFragment,THREE.DoubleSide,{FRILL:1});
  add(grids.hair,4,trainVertex,trainFragment,THREE.DoubleSide);
  add(grids.bell,5,bellVertex,bellFragment,THREE.FrontSide);
  const rate=.77+23/span, start=id*2.4+3.45, lean=[.962,.752,.82][tint];
  return (time,travel,eye,pixel)=>{
    const phase=time*rate+start;
    // The margin closes last. Peak forward speed follows that contraction,
    // with a long coast while the bell opens again.
    const thrust=Math.sin(phase-.91);
    const angle=a+pace/r*(travel+.89*(thrust-Math.sin(start-.91))/rate);
    root.position.set(x+r*Math.cos(angle),height+span*(.103*Math.sin(.126*time+id)+.04*thrust),z+r*Math.sin(angle));
    root.rotation.y=-angle-Math.PI/2;
    const distance=root.position.distanceTo(eye);
    root.renderOrder=-distance;
    uniforms.uVeil.value=1-.86*smooth(940,2160,distance);
    uniforms.uPixel.value=pixel*distance/span;
    uniforms.uStroke.value=phase;
    uniforms.uTime.value=time;
    uniforms.uLean.value=lean+.095*Math.sin(.19*time+id*3)+.039*Math.cos(phase);
  };
}

export function shoal(scene,shared,quality) {
  const halo=new THREE.PlaneGeometry(3.55,3.55);
  const grids=detail=>({
    halo,bell:tissue('bell',detail),arms:tissue('arms',detail),hair:tissue('hair',detail),
    petals:tissue('petals',detail)
  });
  const far=grids(false), near=quality==='phone'?far:grids(true);
  const update=swimmers.map((route,i)=>swimmer(scene,i===0?near:far,shared,route,i));
  return (time,travel,camera,pixels)=>{
    const pixel=2/(pixels*camera.projectionMatrix.elements[5]);
    for(const swim of update) swim(time,travel,camera.position,pixel);
  };
}
