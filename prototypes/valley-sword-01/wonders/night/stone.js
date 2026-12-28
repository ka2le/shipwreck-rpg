import * as T from 'three';
import { Geo, Rand, TAU, place, smooth, sweep } from '../../../valley-01/util.js';
import { leafBlade, twig } from '../../../valley-01/foliage.js';
import { cavern } from '../../../night-cave-03/cavern.js';

const {abs,cos,sin,hypot,min}=Math;
const V=T.Vector3;

// Test 3 has one continuous mesh from the back wall out to the daylight
// lip, then a long bank that runs out of the study. In open country the
// bank curves around to close the back of the boulder instead.
export function boulder(world,noise) {
  const constrain=cavern(world,noise);
  const wall=world.scene.children.at(-1), g=wall.geometry;
  const {position:p,aStone}=g.attributes;
  const width=g.index.getX(2), rows=p.count/width;
  const rowLength=(width-1)*6;
  let lip=0;
  while(aStone.getX(lip*width)>0) lip++;
  const shoulder=lip+7;
  for(let i=shoulder+1;i<rows;i++) {
    const t=(i-shoulder)/(rows-1-shoulder);
    const k=cos(t*TAU*.25), back=sin(t*TAU*.25);
    for(let j=0;j<width;j++) {
      const a=shoulder*width+j, b=i*width+j;
      const x=p.getX(a)*k, y=(p.getY(a)-.61)*k+.61;
      const z=2.59-(2.59+4.22)*back;
      const rough=k*(.41*noise.n3(x*.63,y*.56,z*.55)+.13*noise.n3(x*2,y*2,z*2))*smooth(0,.27,t);
      p.setXYZ(b,x+rough*cos(j*TAU/(width-1)),y+rough,z+(p.getZ(a)-2.59)*k**4-rough);
    }
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();

  // From outside only the first turns of the black tunnel are visible.
  // Keep the entire section shared on both sides of the walker's eye.
  const throat=lip-14;
  const end=new T.BufferGeometry(), faces=[];
  end.setAttribute('position',p);
  const first=throat*width;
  for(let i=1;i<width-2;i++) faces.push(first,first+i+1,first+i);
  end.setIndex(faces);
  const dark=new T.Mesh(end,new T.MeshBasicMaterial({color:0,side:T.DoubleSide}));
  world.scene.add(dark);
  function under(inside) {
    dark.visible=wall.castShadow=!inside;
    g.setDrawRange(inside ? 0 : throat*rowLength,inside ? (lip+1)*rowLength : Infinity);
  }
  under(false);
  return {constrain,under};
}

// A narrow patch of ground joins the forest under the overhang. Beyond
// the throat it opens into the two paths around the island.
export function floor({scene,mats,height,Q},noise) {
  const mesh=new Geo({aGround:4}),p=[], c=Q.name==='phone' ? 100 : 156;
  const cols=c+1,rows=c+33;
  for(let j=0;j<rows;j++) {
    const z=5.56-47.6*j/(rows-1);
    const w=2.04+19.7*smooth(-.2,-11,z);
    for(let i=0;i<cols;i++) {
      const x=w*(2*i/c-1);
      const y=height(x,z);
      p.push(x,y-(y+.046)*smooth(4.6,5.56,z),z);
    }
  }
  mesh.surface(rows,cols,p,false,()=>[0,0],(i,j)=>{
    const n=(i*cols+j)*3,x=p[n],z=p[n+2],h=p[n+1];
    const grit=noise.fbm(x*1.3,z*1.3);
    const shore=hypot(x+.82*sin(z*.43),.78*(z+18.47)+.56*sin(x*.69));
    const worn=smooth(1.59,.48,min(abs(x+.37*sin(z*.49)),abs(shore-10.36))+grit*.86);
    return [[worn,.054+.48*smooth(-4.35,-4.86,h),.65-worn*.58+.71*grit,.83+.09*worn]];
  });
  const soil=new T.Mesh(mesh.build(),mats.ground);
  soil.receiveShadow=true;
  scene.add(soil);
  const apron=Math.ceil(8*(rows-1)/47.6)*6*c;
  return inside=>soil.geometry.setDrawRange(0,inside ? Infinity : apron);
}

export function scree({scene,mats,height,Q},noise,bank,daylight) {
  const r=Rand(721),shape=new T.IcosahedronGeometry(1,1);
  const p=shape.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.32*noise.n3(3*x,3*y,3*z);
    p.setXYZ(i,x*k,y*k,z*k);
  }
  shape.computeVertexNormals();
  const stone=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++)stone[i*2]=-1;
  shape.setAttribute('aStone',new T.BufferAttribute(stone,2));
  const count=Q.name==='phone' ? 830 : Q.name==='low' ? 1660 : 2680;
  const stones=new T.InstancedMesh(shape,mats.rock,count);
  for(let i=0;i<count;i++) {
    const a=TAU*r(),rim=i%4===0;
    const x=rim ? 17.6*cos(a) : r.range(-18,18);
    const z=rim ? -22+16*sin(a) : r.range(-39,-4.2);
    const s=.027+r()**4*(rim ? 1.06 : .37);
    stones.setMatrixAt(i,place(x,height(x,z)-s*.25,z,TAU*r(),s,null,0,s*r.range(.43,.88),.86*s));
  }
  scene.add(stones);
  // Shale under the ivy catches leaf shadows. A few chips continue down
  // the ramp, getting smaller towards the middle of the tread.
  const skirt=new T.InstancedMesh(shape,daylight,155);
  const chips=new T.InstancedMesh(shape,mats.rock,103);
  for(let i=0;i<skirt.count;i++) {
    const a=TAU*r(),z=sin(a)*r.range(4.63,5.12)+.34;
    let x=cos(a)*r.range(4.04,5.32);
    if(abs(x)<1.9 && z>0) x=Math.sign(x)*2.22;
    const s=.068+r()**3*.62;
    skirt.setMatrixAt(i,place(x,-s*.19,z,TAU*r(),s,null,0,s*r.range(.31,.77),s*.83));
  }
  for(let i=0;i<chips.count;i++) {
    const z=r.range(.6,5.25), x=r.range(-1.35,1.35);
    const s=.012+r()**3*(.052+.18*smooth(.44,1.2,abs(x)));
    chips.setMatrixAt(i,place(x,height(x,z)-s*.19,z,TAU*r(),s,null,0,s*r.range(.31,.77),s*.83));
  }
  chips.receiveShadow=true;
  skirt.castShadow=skirt.receiveShadow=true;
  bank.add(skirt,chips);
}

// The two familiar arches and the hanging vines at the entrance from Test 3.
export function ivy({scene,mats}) {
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

export function outcrops({scene,height,mats,solids}) {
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
