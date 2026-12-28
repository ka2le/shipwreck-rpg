import * as T from 'three';
import { Geo, Rand, TAU, chunked, place, smooth } from '../valley-01/util.js';
import { blade, leafBlade, twig } from '../valley-01/foliage.js';

const {sin,cos,hypot,abs,min}=Math;
const V=T.Vector3;

const pool=(x,z)=>hypot(x*.86,z+8.58);
const path=(x,z)=>abs(x+.37*sin(z*.49));

export function shore(noise) {
  return (x,z)=>{
    const d=hypot(x,z);
    const earth=.13*noise.fbm(x*.8,z*.8)+.39*noise.fbm(x*.24,z*.24);
    const field=smooth(2,7,d)*earth+smooth(10,36,d)*(1.55+6*noise.fbm(x*.096,z*.096));
    const ramp=smooth(4.6,-4.6,z)*(1-smooth(1.63,3.8,abs(x))*smooth(-3.3,.24,z));
    const basin=smooth(4.12,2.1,pool(x,z)+earth*3.8);
    const ledge=smooth(4.6,7.36,pool(x,z))*(.46+.33*noise.fbm(x*.54,z*.54));
    const trail=-3.65*ramp+earth*.62+smooth(-2,-5,z)*(ledge-basin*.6+earth*.74);
    const under=smooth(5.5,2.7,z)*(1-smooth(14,22,d));
    return field*(1-under)+under*trail;
  };
}

function surface({scene,mats,height},noise) {
  const mesh=new Geo({aGround:4}),p=[];
  const axis=Array.from({length:177},(_,i)=>{
    const t=(i-88)/88;
    return 17*t+6*t**5+167*t**17;
  });
  const zs=axis.map(t=>-t);
  for(const z of zs)for(const x of axis)p.push(x,height(x,z),z);
  mesh.surface(zs.length,axis.length,p,false,()=>[0,0],(i,j)=>{
    const x=axis[j],z=zs[i];
    const grit=noise.fbm(x*1.3,z*1.3);
    const worn=smooth(1.59,.48,path(x,z)+grit*.86);
    const damp=.054+.48*smooth(-3.42,-3.92,height(x,z));
    return [[worn,damp,.65-worn*.58+.71*grit,.83+.09*worn]];
  });
  const soil=new T.Mesh(mesh.build(),mats.ground);
  soil.receiveShadow=true;scene.add(soil);
}

function greenery({scene,height,mats,Q}) {
  const grass=new Geo({aFx:4,aCol:3}),fern=new Geo({aFx:4}),r=Rand(433);
  for(let i=0;i<7;i++) {
    blade(fern,i%2?'frondA':'frondB',{yaw:i*2.39,L:r.range(.45,1.1),W:.34,p0:r.range(1.07,1.69),
      curl:r.range(1.16,2.4),rows:5,fold:-.11,rnd:r(),twist:r.range(-.45,.42)});
  }
  for(let i=0;i<12;i++) {
    const a=TAU*r(),b=grass.count,h=r.range(.15,.43);
    const col=r.pick([[.21,.34,.058],[.31,.36,.065],[.081,.21,.03]]);
    for(const [t,w] of [[0,-.021],[0,.021],[.63,-.012],[.63,.012],[1,0]]) {
      const d=.12+t*t*h*.54;
      grass.v(cos(a)*d+sin(a)*w,h*t,sin(a)*d-cos(a)*w,-cos(a),1,-sin(a),0,0,
        [t*.57,i/12,.23+.77*t,0],col.map(c=>c*(.21+.92*t)));
    }
    grass.tri(b,b+1,b+2);grass.tri(b+1,b+2,b+3);grass.tri(b+2,b+3,b+4);
  }
  const tufts=[],fronds=[];
  for(let i=0;i<Q.blades;i++) {
    const near=i<Q.blades*.36;
    const x=r.range(-1,1)*(near?8:18);
    const z=r.range(near?3:1.6,near?13:19);
    const gap=path(x,z);
    if(gap<r.range(.49,1.4)||abs(x)<2.06&&z<4.7)continue;
    const big=r()<.17,scale=r.range(.43,1.61)*(.44+.56*smooth(.64,2,gap));
    const y=height(x,z);
    (big?fronds:tufts).push({x,z,m:place(x,y-.04*scale,z,TAU*r(),scale)});
  }
  for(const [geo,mat,items] of [[grass,mats.grass,tufts],[fern,mats.fern,fronds]]) {
    chunked(scene,geo.build(),mat,items,10,{cast:true,order:1});
  }
}

function ivy({scene,mats}) {
  const g=new Geo({aFx:4}),r=Rand(713);
  for(const side of [-1,1]) {
    for(let i=0;i<25;i++) {
      const x=side*r.range(.93,3.72),y=3.84-.18*abs(x)+r()*.57;
      const n=Math.floor(r.range(5,14)*min(abs(x),2.16));
      const points=[new V(x,y,3.84)];
      for(let j=0;j<n;j++) {
        const at=new V(x+.15*sin(j*.46+i*3),y-j*.083,4.92+.08*sin(j*.31+i));
        points.push(at);
        const dir=new V((j%2?1:-1)*.92,-.37,.62);
        const w=r.range(.11,.24);
        leafBlade(g,r.pick(['ivyA','ivyB']),at,dir,w,w,3,{droop:.46,roll:.32},t=>[[.41*t,i/15,.54+t*.46,0]]);
      }
      twig(g,points,.011,.003,4,()=>[[0,0,.7,0]]);
    }
  }
  const mesh=new T.Mesh(g.build(),mats.ivy);
  mesh.castShadow=mesh.receiveShadow=true;
  scene.add(mesh);
}

function woodland({scene,height,mats,solids},[willow,oak]) {
  const r=Rand(917);
  for(const tree of [willow,oak]) {
    const places=[];
    const put=(x,z,s)=>{
      places.push({x,z,m:place(x,height(x,z)-.13,z,r()*TAU,s)});
      solids.push([x,z,.24+s*(tree===oak?.83:.51)]);
    };
    if(tree===willow) {
      put(-8.66,5.2,.81);put(8.76,4.5,.85);put(7.82,15.8,.74);
    }
    for(let i=0;i<18;i++) {
      const a=i/18*TAU+(tree===oak?0:.18),d=r.range(13,25)+(sin(a)<0?6:0);
      const x=cos(a)*d,z=sin(a)*d;
      if(abs(x)<9&&z>0&&z<16)continue;
      put(x,z,r.range(.61,1.25));
    }
    chunked(scene,tree.wood,mats.bark,places,12,{cast:true});
    chunked(scene,tree.leaves,mats.canopy,places,12,{cast:true,order:2});
  }
}

function rocks({scene,height,mats,solids,Q},noise) {
  const r=Rand(910),chunks=[];
  const shape=new T.IcosahedronGeometry(1,1);
  const p=shape.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.32*noise.n3(3*x,3*y,3*z);
    p.setXYZ(i,x*k,y*k,z*k);
  }
  shape.computeVertexNormals();
  // Small fragments use their position on the path for light falloff.
  const stone=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++)stone[i*2]=-1;
  shape.setAttribute('aStone',new T.BufferAttribute(stone,2));
  for(let i=0;i<Q.rockCount;i++) {
    const far=i>Q.rockCount*.42;
    const x=r.range(-1,1)*(far?17:7),z=r.range(far?2:-14,far?18:8);
    if(abs(x)>1.4&&z<4.63&&z>-2.4)continue;
    const s=path(x,z)<1.48?r.range(.017,.103):.036+r()**4*(far?.61:.38);
    const h=s*r.range(.32,.82);
    chunks.push({x,z,m:place(x,height(x,z)-h*.26,z,TAU*r(),s,null,0,h,s*.88)});
  }
  // Broken shoulders under the trees and a low skirt of scree inside.
  for(const side of [-1,1]) {
    for(let i=0;i<76;i++) {
      const x=side*r.range(2.6,15.5);
      const z=5.1-3.13*smooth(3.4,8,abs(x))+r.range(-.47,.84);
      const s=r.range(.14,1.39),h=s*r.range(.43,1.01);
      chunks.push({x,z,m:place(x,height(x,z)-h*.33,z,TAU*r(),s,null,0,h,s*.76)});
      if(h>.9)solids.push([x,z,.86*s+.21]);
    }
    for(let i=0;i<88;i++) {
      const a=r.range(-1.26,1.32);
      const x=side*cos(a)*r.range(5.4,7.5),z=-8.64+sin(a)*r.range(4.35,5.63);
      const s=r.range(.12,.89);
      chunks.push({x,z,m:place(x,height(x,z)-s*.28,z,TAU*r(),s,null,0,s*.86,s*.68)});
    }
  }
  // Stagger groups of slabs against the foot of the vault. The moon
  // picks out their broken edges where the wall itself becomes sky.
  for(const [x,z,h] of [[-5.8,-6.1,2.4],[-6.62,-9.8,2],[-3.4,-12.98,2.83],
    [1.73,-13.32,1.52],[4.85,-11.57,2.42],[6.36,-7.07,2.61]]) {
    for(let i=0;i<5;i++){
      const u=x+r.range(-.56,.56),v=z+r.range(-.38,.38);
      const size=i?h*r.range(.22,.82):h,w=r.range(.27,.55);
      chunks.push({x:u,z:v,m:place(u,height(u,v),v,TAU*r(),w,null,0,size,w*.81)});
      if(size>1.16)solids.push([u,v,w+.23]);
    }
  }
  chunked(scene,shape,mats.rock,chunks,9,{cast:true});
}

export function grove(world,noise,trees) {
  surface(world,noise);
  rocks(world,noise);
  ivy(world);
  woodland(world,trees);
  greenery(world);
}
