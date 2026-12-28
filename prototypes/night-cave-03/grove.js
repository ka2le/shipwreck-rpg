import * as T from 'three';
import { Geo, Rand, TAU, chunked, place, smooth, sweep } from '../valley-01/util.js';
import { blade, leafBlade, twig } from '../valley-01/foliage.js';

const {sin,cos,hypot,abs,min}=Math;
const V=T.Vector3;

const pool=(x,z)=>hypot(x+.82*sin(z*.43),.78*(z+18.47)+.56*sin(x*.69));
const path=(x,z)=>min(abs(x+.37*sin(z*.49)),abs(pool(x,z)-10.36));

export function shore(noise) {
  return (x,z)=>{
    const d=hypot(x,z);
    const earth=.13*noise.fbm(x*.8,z*.8)+.39*noise.fbm(x*.24,z*.24);
    const field=smooth(2,7,d)*earth+smooth(10,36,d)*(1.55+6*noise.fbm(x*.096,z*.096));
    const ramp=smooth(4.6,-5.7,z)*(1-smooth(1.63,3.8,abs(x))*smooth(-3.3,.24,z));
    const shore=pool(x,z);
    const basin=smooth(8.86,6.45,shore+earth*4.4);
    // An amber islet on the right, a spit curving in from the left and
    // higher shelves above the two paths around the lake.
    const islet=smooth(3.41,1.26,hypot(x-4.53,z+17.51)+earth*2.35);
    const spit=smooth(4.83,1.44,hypot((x+7.86)*.63,z+22.18)+earth*2.49);
    const ledge=smooth(9.6,16.3,shore)*(.83+1.14*noise.fbm(x*.19,z*.19));
    const trail=-4.5*ramp+earth*.62+smooth(-4.6,-8,z)*(ledge+islet*1.14+spit*.87-basin*.87+earth*.81);
    const under=smooth(5.5,2.7,z)*(1-smooth(41,49,d));
    return field*(1-under)+under*trail;
  };
}

function surface({scene,mats,height},noise) {
  const mesh=new Geo({aGround:4}),p=[];
  const axis=Array.from({length:205},(_,i)=>{
    const t=(i-102)/102;
    return 21*t+6*t**5+163*t**23;
  });
  const zs=Array.from({length:255},(_,i)=>{
    const t=(i-127)/127;
    return -10-30*t-7*t**5-153*t**25;
  });
  for(const z of zs)for(const x of axis)p.push(x,height(x,z),z);
  mesh.surface(zs.length,axis.length,p,false,()=>[0,0],(i,j)=>{
    const x=axis[j],z=zs[i];
    const grit=noise.fbm(x*1.3,z*1.3);
    const worn=smooth(1.59,.48,path(x,z)+grit*.86);
    const damp=.054+.48*smooth(-4.35,-4.86,height(x,z));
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
      const x=side*r.range(.91,2.96),y=3.76-.21*abs(x)+r()*.39;
      const n=Math.floor(r.range(5,14)*min(abs(x),2.16)*(side<0?.74:1.04));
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
      put(-7.3,4.7,.79);put(7.82,4.1,.84);put(9.82,17.8,.74);
    }
    for(let i=0;i<18;i++) {
      const a=i/18*TAU+(tree===oak?0:.18),d=r.range(13,25)+(sin(a)<0?6:0);
      const x=cos(a)*d,z=sin(a)*d;
      if(abs(x)<9&&z>0&&z<16)continue;
      put(x,z<0?z-37:z,r.range(.61,1.25));
    }
    if(tree===oak) {
      put(-9.92,1.2,.95);put(10.21,1.5,.87);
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
  const scatter=Rand(721);
  for(let i=0;i<Q.rockCount*1.65;i++) {
    const far=i%3===0;
    const x=scatter.range(-1,1)*(far?17:20),z=scatter.range(far?2:-39,far?18:6);
    if(abs(x)>1.4&&z<4.63&&z>-2.4)continue;
    const s=path(x,z)<1.48?scatter.range(.017,.103):.036+scatter()**4*(far?.61:.48);
    const h=s*scatter.range(.32,.82);
    chunks.push({x,z,m:place(x,height(x,z)-h*.26,z,TAU*scatter(),s,null,0,h,s*.88)});
  }
  // Broken shoulders under the trees and a low skirt of scree inside.
  for(const side of [-1,1]) {
    for(let i=0;i<76;i++) {
      const x=side*r.range(2.6,15.5);
      const z=4.8-3.32*smooth(2.57,5.5,abs(x))+r.range(-.47,.84);
      const s=r.range(.14,1.39),h=s*r.range(.43,1.01);
      chunks.push({x,z,m:place(x,height(x,z)-h*.33,z,TAU*r(),s,null,0,h,s*.76)});
      if(h>.9)solids.push([x,z,.86*s+.21]);
    }
    for(let i=0;i<182;i++) {
      const a=r.range(-1.55,1.32);
      const x=side*cos(a)*r.range(15.91,20.31),z=-22.14+sin(a)*r.range(13.88,17.73);
      const s=r.range(.12,1.21);
      if(abs(x)<1.85)continue;
      chunks.push({x,z,m:place(x,height(x,z)-s*.28,z,TAU*r(),s,null,0,s*.86,s*.68)});
    }
  }
  chunked(scene,shape,mats.rock,chunks,9,{cast:true});
}

function outcrops({scene,height,mats,solids}) {
  const geo=new Geo({aStone:2}),r=Rand(919);
  for(const [x,z,h] of [[-5.8,-6.1,2.4],[-11.62,-9.8,2],[-15.4,-12.98,2.83],
    [6.36,-7.07,2.61],[13.2,-11.75,2.05],[17.31,-16.13,3.84],
    [17.36,-23.41,3.3],[13.42,-31.79,4.33],[8.71,-35.28,1.5],[1.81,-36,3.49],
    [-7.34,-35,2.78],[-14.64,-30.41,3.48],[-17.63,-24.19,3.27]]) {
    for(let i=0;i<5;i++){
      const u=x+r.range(-.56,.56),v=z+r.range(-.38,.38);
      const size=i?h*r.range(.22,.82):h,w=r.range(.27,.55);
      const tilt=r.range(-.21,.21),angle=r()*TAU,base=height(u,v);
      const line=Array.from({length:11},(_,j)=>{
        const t=j/10;
        return new V(u+t*tilt,base+(size+.52)*t-.52,v+.06*sin(angle+t*6));
      });
      sweep(geo,line,(t,a)=>
        w*(1-t**4)*(.95+.17*sin(a*5+angle+t*2)+.18*cos(a*3+angle+t*3)),11,()=>[0,0],()=>[[-1,0]]);
      if(size>1.16)solids.push([u,v,w+.25]);
    }
  }
  for(const [x,z,s,yaw] of [[-11.35,-18.3,2.64,-1.23],[8.95,-26.92,2.71,.56]]) {
    const curve=[[-1,-.68],[-1.09,.52],[-.81,1.41],[-.23,1.76],[.46,1.61],[.89,1.21],[1,.55],[1,-.68]];
    const points=curve.map(([k,h])=>new V(x+k*s*cos(yaw),height(x,z)+s*h,z+k*s*sin(yaw)));
    sweep(geo,new T.CatmullRomCurve3(points).getPoints(42),(t,a)=>
      s*(.166+.27*abs(2*t-1)**2)*(.91+.15*sin(5*a+11*t)+.09*cos(7*a-14*t)+.08*sin(41*t)),
      21,()=>[0,0],()=>[[-1,0]]);
    for(const i of [1,6])solids.push([points[i].x,points[i].z,.46*s+.24]);
  }
  scene.add(new T.Mesh(geo.build(),mats.rock));
}

export function grove(world,noise,trees) {
  surface(world,noise);
  rocks(world,noise);
  outcrops(world);
  ivy(world);
  woodland(world,trees);
  greenery(world);
}
