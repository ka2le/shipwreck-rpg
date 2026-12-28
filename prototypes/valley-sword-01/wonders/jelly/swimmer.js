import * as T from 'three';
import { Rand, TAU } from '../../../valley-01/util.js';
import { bellVertex, bellFragment, petalVertex, petalFragment, lightVertex, lightFragment } from '../../../sky-jellies-02/bell.js';
import { trainVertex, trainFragment } from '../../../sky-jellies-02/streamers.js';

// Follow the bend of the current with a delay. Keep the lip of the bell
// and the attachment of every thread exactly as they are in Test 2.
const trailing='uniform float uBend;\n'+trainVertex.replace('project(p);',`
  float lengthBack=max(0.,-p.x-.85);
  float angle=max(.0001,uBend*lengthBack);
  p.x+=lengthBack*(1.-sin(angle)/angle);
  p.z+=lengthBack*(1.-cos(angle))/angle;
  project(p);`);

// The shaders take an angle, distance along the animal and distance across
// the fold. All animals of one detail share these four parametric surfaces.
function grid(count,rows,cols,kind) {
  const random=Rand(721), pos=[], profile=[], faces=[];
  const arm=kind==='arms', thread=kind==='threads';
  for(let n=0;n<count;n++) {
    const strand=Math.floor(n/16);
    const angle=thread ? TAU/16*(n%16+.25*strand-.08*random()) : n*TAU/count;
    const length=arm ? random.range(1.75,2.59) : random.range(2.4,3.16)*(1.-.145*strand);
    const width=arm ? random.range(.136,.214) : random.range(.009,.015)*(strand ? .56 : 1);
    const phase=random()*TAU, hue=random();
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++) {
      const a=pos.length/3, b=a+cols+1;
      pos.push(kind==='bell' ? TAU*j/cols : angle,i/rows,2*j/cols-1);
      if(arm || thread) profile.push(length,width,phase,hue);
      if(i<rows && j<cols) faces.push(a,a+1,b,b,a+1,b+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  if(profile.length) geometry.setAttribute('profile',new T.Float32BufferAttribute(profile,4));
  geometry.setIndex(faces);
  geometry.boundingSphere=arm || thread
    ? new T.Sphere(new T.Vector3(-1,-.6,.25),2.85)
    : new T.Sphere(new T.Vector3(),1.28);
  return geometry;
}

export function surfaces(fine) {
  return {
    bell:grid(1,fine ? 40 : 20,fine ? 192 : 96,'bell'),
    petals:grid(8,fine ? 26 : 12,fine ? 12 : 6,'petals'),
    arms:grid(6,fine ? 136 : 64,fine ? 12 : 5,'arms'),
    threads:grid(fine ? 64 : 32,fine ? 88 : 44,1,'threads'),
    halo:new T.PlaneGeometry(3.55,3.55)
  };
}

const colours={
  blue:[[.052,1.37,2.88],[3.6,.59,.22],[.022,.009,.084]],
  coral:[[2.68,.37,.21],[3.22,1.94,.51],[.11,.009,.047]],
  violet:[[1.12,.51,2.65],[.16,2.24,2.58],[.034,.009,.12]]
};

export function swimmer(mesh,{tint,size,radius},uNoise) {
  const group=new T.Group();
  group.name='sky-jellyfish-'+tint;
  group.scale.setScalar(size);
  const [uGlow,uHeart,uInk]=colours[tint].map(rgb=>({value:new T.Vector3(...rgb)}));
  const uniforms={
    uNoise,uGlow,uHeart,uInk,uBend:{value:.86*size/radius},
    uTime:{value:0},uStroke:{value:0},uLean:{value:0},uVeil:{value:1},uPixel:{value:0}
  };
  function add(geometry,vertexShader,fragmentShader,side=T.DoubleSide,defines={}) {
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,forceSinglePass:true,
      vertexShader,fragmentShader,side,uniforms,defines
    });
    const part=new T.Mesh(geometry,material);
    part.renderOrder=group.children.length;
    group.add(part);
    return material;
  }
  add(mesh.halo,lightVertex,lightFragment,T.FrontSide).blending=T.AdditiveBlending;
  add(mesh.bell,bellVertex,bellFragment,T.BackSide);
  add(mesh.petals,petalVertex,petalFragment);
  add(mesh.arms,trailing,trainFragment,T.DoubleSide,{FRILL:1});
  add(mesh.threads,trailing,trainFragment);
  add(mesh.bell,bellVertex,bellFragment,T.FrontSide);
  return {group,uniforms};
}
