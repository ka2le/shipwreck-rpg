import * as T from 'three';
import { Geo, TAU, clamp, smooth } from '../valley-01/util.js';

const {sin,cos,hypot,abs,sign,pow}=Math;

// Cross-sections in metres from the end of the chamber, up the ramp, around
// the overhang and out to the bank. Each row gives z, half width, roof height
// above the path and the fraction in shade. The broad bank closes both sides.
const ribs=[
  [-39.8,0,1.3,1],[-39.7,2.32,4.53,1],[-39.54,4.51,5.24,1],
  [-39.1,5.94,5.56,1],[-38.6,7.73,5.98,1],[-37.8,9.21,6.33,1],
  [-37.1,10.48,6.46,1],[-36.2,11.81,6.47,1],[-35.5,13.55,6.53,1],
  [-34.6,14.74,6.66,1],[-33.2,15.87,6.64,1],[-32.4,16.18,6.57,1],
  [-30.7,16.06,6.58,1],[-29.3,16.97,6.68,1],[-28.3,17.78,6.71,1],
  [-27.1,18.79,6.61,1],[-26.1,19.65,6.61,1],[-24.4,20.36,6.55,1],
  [-22.6,20.46,6.39,1],[-21.4,20.27,6.38,1],[-19.8,19.46,6.45,1],
  [-18.1,19.34,6.45,1],[-16.4,19.57,6.48,1],[-15.1,19.86,6.41,1],
  [-13.7,19.18,6.34,1],[-12.5,17.65,6.28,1],[-11.2,16.33,6.35,1],
  [-10.4,15.56,6.21,1],[-9.8,14.27,6.18,1],[-9.4,12.85,6.1,1],
  [-8.9,11.58,6.26,1],[-8.1,9.48,6.22,1],[-7.4,8.65,6.23,1],
  [-6.6,7.65,6.11,1],[-5.6,6.62,5.94,1],[-5,5.53,5.74,1],
  [-4.63,4.18,5.51,1],[-4.17,3.38,5.31,1],[-3.67,2.81,4.91,1],
  [-3.23,2.42,4.68,1],[-2.85,2.13,4.53,1],[-2.41,1.81,4.08,1],
  [-2.06,1.66,3.82,1],[-1.64,1.48,3.48,1],[-1.24,1.35,3.21,1],
  [-.73,1.42,3.04,1],[-.18,1.32,2.82,1],[.39,1.34,2.72,1],
  [.76,1.25,2.6,1],[1.35,1.36,2.8,1],[1.79,1.28,2.7,.995],
  [2.26,1.31,2.82,.991],[2.65,1.42,2.91,.982],[3.14,1.37,2.84,.96],
  [3.69,1.43,2.82,.89],[4.13,1.51,3.02,.71],[4.42,1.81,3.34,.4],
  [4.67,2.12,3.69,.13],[4.73,2.41,3.88,0],[4.69,2.69,4.03,0],
  [4.52,3.08,4.36,0],[4.39,3.36,4.52,0],[4.07,3.63,4.61,0],
  [3.66,3.86,4.69,0],[3.24,4.08,4.72,0],[2.59,4.23,4.58,0],
  [2.21,4.29,4.46,0],[1.81,4.38,4.14,0],[1.45,4.45,3.8,0],
  [1.01,4.61,3.47,0],[.85,5.14,3.25,0],[.54,6.43,3.04,0],
  [.46,7.12,3.13,0],[.39,8.36,3.06,0],[.28,10.86,2.99,0],
  [.19,12.18,3.09,0],[.18,14.42,3.07,0],[.15,15.77,2.99,0],
  [.08,17.1,3.12,0],[0,19.7,3.11,0],[0,22,3.24,0]
];

function shell({scene,mats,height},noise) {
  const shape=new Geo({aStone:2}),points=[],sides=176,edges=[[],[],[],[]];
  for(const [z,r,roof,shade] of ribs) {
    const floor=z<-4.6?-4.5:shade?height(0,z):0;
    const bulge=smooth(2,4.2,r);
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
      const lean=(.04+.145*bulge*(1-inner))*y;
      const px=x+lean+(.46+.74*bulge)*k*cos(t)+.14*sin(z*.93)*Math.min(1,r);
      // Extend the underside below the sloping path. Even the widest bank
      // wraps under the centre of the passage as it leads into the grove.
      const burial=smooth(-.32,-1.24,y)*(1-inner)*(1+2.7*bulge);
      const crown=bulge*(1-inner)*smooth(1.3,3.4,y)*(1-smooth(4,6,r));
      const py=floor+1.3+y+(.57+bulge*.72*(1-inner)-.59*crown)*k*sin(t)
        +crown*(.18-.08*x+.49*smooth(1.95,0,abs(x+.73)))-burial;
      const pz=z+(.4+.61*bulge)*k+.083*sin(3*t+z)*Math.min(1,r)
        -smooth(2.,6.,y)*bulge*(1-inner)*.84;
      points.push(px,py,pz);
      if(j===0||j===sides/2)edges[j===0?0:1].push([px,pz]);
      if(j===right)edges[2].push([px,pz]);
      if(j===left)edges[3].push([px,pz]);
    }
  }
  shape.surface(ribs.length,sides,points,true,()=>[0,0],i=>[
    [ribs[i][3],smooth(-2.33,-5.7,ribs[i][0])]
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
    if(z>0&&limit>18){ x*=18/limit;z*=18/limit; }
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
