import * as T from 'three';
import { Geo, TAU, clamp, smooth } from '../valley-01/util.js';

const {sin,cos,hypot,abs,sign,pow}=Math;

// Cross-sections in metres from the end of the chamber, up the ramp, around
// the overhang and out to the bank. Each row gives z, half width, roof height
// above the path and the fraction in shade. The broad bank closes both sides.
const ribs=[
  [-14.35,0,1.3,1],[-14.2,1.32,3.8,1],[-13.86,2.52,5.23,1],
  [-13.48,3.26,5.96,1],[-13.06,4.27,6.35,1],[-12.42,5.36,6.8,1],
  [-11.9,5.72,7.21,1],[-11.46,6.38,7.51,1],[-10.74,7.02,7.76,1],
  [-9.78,7.45,7.83,1],[-9.15,7.68,7.89,1],[-8.37,7.37,8.04,1],
  [-7.65,7.55,7.98,1],[-6.62,7.34,7.88,1],[-5.85,7.05,7.75,1],
  [-5.16,6.33,7.49,1],[-4.82,5.67,7.28,1],[-4.46,5.19,7.08,1],
  [-4.18,4.22,6.92,1],[-3.72,3.47,6.29,1],[-3.32,2.81,5.94,1],
  [-2.96,2.42,5.12,1],[-2.65,2.23,4.63,1],[-2.35,1.81,3.82,1],
  [-2.06,1.66,3.33,1],[-1.64,1.48,2.89,1],[-1.24,1.35,2.65,1],
  [-.73,1.42,2.67,1],[-.18,1.32,2.56,1],[.39,1.34,2.6,1],
  [.76,1.25,2.6,1],[1.35,1.36,2.8,1],[1.79,1.28,2.7,.995],
  [2.26,1.31,2.82,.991],[2.65,1.42,2.91,.982],[3.14,1.37,2.84,.96],
  [3.69,1.43,2.82,.89],[4.13,1.51,3.02,.71],[4.42,1.81,3.34,.4],
  [4.67,2.12,3.69,.13],[4.73,2.74,4.22,0],[4.69,3.22,4.46,0],
  [4.52,3.86,4.91,0],[4.39,4.28,5.43,0],[4.07,4.97,5.78,0],
  [3.66,5.45,5.95,0],[3.24,5.7,6.19,0],[2.59,6.01,6.38,0],
  [2.21,6.18,6.46,0],[1.81,6.29,6.37,0],[1.45,6.45,6.27,0],
  [1.01,6.72,6.11,0],[.85,7.11,5.91,0],[.54,8.12,5.53,0],
  [.46,9.12,5.18,0],[.39,10.36,4.87,0],[.28,11.86,4.72,0],
  [.19,13.18,4.67,0],[.18,14.42,4.51,0],[.15,15.77,4.41,0],
  [.08,17.1,4.5,0],[0,19.7,4.51,0],[0,22,4.64,0]
];

function shell({scene,mats,height},noise) {
  const shape=new Geo({aStone:2}),points=[],sides=176,edges=[[],[],[],[]];
  for(const [z,r,roof,shade] of ribs) {
    const floor=shade?height(0,z):0;
    const bulge=smooth(2,5.5,r);
    const inner=smooth(-1.3,-4.7,z);
    // Include overhangs at head height, especially where the bank
    // rises underfoot. Take the nearest column in this cross-section.
    const eye=x=>{
      const rise=Math.max(.36,height(x,z)-floor+.43);
      return Math.round(Math.asin(pow(rise/Math.max(rise,roof-1.3),1/.76))*sides/TAU);
    };
    const right=sides-eye(r),left=sides/2+eye(-r);
    for(let j=0;j<sides;j++) {
      const t=-TAU*j/sides;
      const round=v=>sign(v)*pow(abs(v),.76);
      const x=r*round(cos(t)),y=(roof-1.3)*round(sin(t));
      const rough=noise.n3(x*.54,y*.58,z*.54)*.35+noise.n3(x*1.63,y*1.38,z*1.68)*.124;
      const fold=.07*sin(8*t+y*.24)+.18*sin(3*t-.13)+.14*sin(9*t+y);
      const k=(fold+rough)*Math.min(1,r*.48);
      // The vault's cross-section pinches into a low irregular roof over
      // the ramp. The outer shoulder tilts away from the top of the arch.
      const lean=(.04+.145*bulge)*y;
      const px=x+lean+(.46+.74*bulge)*k*cos(t)+.14*sin(z*.93)*Math.min(1,r);
      const py=floor+1.3+y+(.57+bulge*.85)*k*sin(t);
      const pz=z+(.4+.61*bulge)*k+.083*sin(3*t+z)*Math.min(1,r)
        -smooth(2.,6.,y)*bulge*(1-inner)*.84;
      points.push(px,py,pz);
      if(j===0||j===sides/2)edges[j===0?0:1].push([px,pz]);
      if(j===right)edges[2].push([px,pz]);
      if(j===left)edges[3].push([px,pz]);
    }
  }
  shape.surface(ribs.length,sides,points,true,()=>[0,0],i=>[
    [ribs[i][3],smooth(-2.33,-4.81,ribs[i][0])]
  ]);
  const wall=new T.Mesh(shape.build(),mats.rock);
  for(let i=0;i<=sides;i++)wall.geometry.attributes.normal.setXYZ(i,0,0,1);
  wall.castShadow=wall.receiveShadow=true;
  scene.add(wall);
  return edges;
}

// Slide along the wall sections at chest and head height. Both edges run all
// the way from their shared point at the back to beyond the walkable grove.
export function cavern(world,noise) {
  const edges=shell(world,noise),segments=[];
  for(const edge of edges)for(let i=1;i<edge.length;i++) {
    const [x,z]=edge[i-1],[u,v]=edge[i];
    const dx=u-x,dz=v-z;
    segments.push({x,z,dx,dz,lengthSq:dx*dx+dz*dz});
  }
  const radius=.49;
  return (x,z)=>{
    const limit=hypot(x,z);
    if(limit>18){ x*=18/limit;z*=18/limit; }
    for(const [u,v,r] of world.solids) {
      const dx=x-u,dz=z-v;
      if(abs(dx)>=r||abs(dz)>=r)continue;
      const d=hypot(dx,dz);
      if(d<r&&d>0){ x=u+dx*r/d;z=v+dz*r/d; }
    }
    for(const seg of segments) {
      const t=clamp(((x-seg.x)*seg.dx+(z-seg.z)*seg.dz)/seg.lengthSq,0,1);
      const dx=x-seg.x-t*seg.dx,dz=z-seg.z-t*seg.dz;
      const d2=dx*dx+dz*dz;
      if(d2>=radius*radius||!d2)continue;
      const shift=radius/Math.sqrt(d2)-1;
      x+=dx*shift;z+=dz*shift;
    }
    return {x,z};
  };
}
