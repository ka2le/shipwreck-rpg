import {BufferGeometry,DoubleSide,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial} from 'three';
import {surface,v,dye,smooth,TAU} from '../scavenger/surfaces.js';
import {Rand} from '../../../prototypes/valley-01/util.js';

const {sin,cos,abs,PI}=Math;

// Curl each softened leaf around its midrib. The same shed leaves collect on
// the soil, in the shell seams, and in the fringe of the filtering mouth.
export function leaf(batch,r,p,len,angle,bone=0,drop=0,shade=1) {
  const colour=dye(r.pick([0xbd5417,0xb47426,0x793411,0xe68c2f,0x984424,0x793919]));
  const curl=r.range(-.08,.32),twist=r.range(-.28,.28);
  const c=cos(angle),s=sin(angle);
  const edge=[.008,.19,.143,.29,.206,.263,.14,.006];
  batch.grid(2,7,(u,t)=>{
    const lobe=edge[Math.round(7*t)],w=len*(2*u-1)*lobe;
    const run=len*t*(1-.76*abs(drop));
    const height=len*t*(curl*t-drop)+abs(w)*.36+w*twist+sin(t*PI)*len*.061;
    const point=v(p.x+c*w+s*run,p.y+height,p.z-s*w+c*run);
    return [point,colour.clone().multiplyScalar(shade*(.53+.66*t+(u===.5?.24:0))),bone];
  },true,.1,.23,false);
}

export function litter(site,light,map) {
  const r=Rand(site.seed),root=new Group(),bed=surface();
  const centre=site.point(.124,.175);
  function polar(u,t) {
    const a=TAU*u;
    const d=t*(2.74+.17*sin(5*a)+.105*sin(9*a)+.063*cos(13*a));
    const x=.124+sin(a)*d,z=.175+cos(a)*d;
    return site.point(x,z);
  }
  const columns=light?44:62,rows=light?13:18;
  bed.grid(columns,rows,(u,t)=>{
    const p=polar(u,t);
    p.y+=.031+.018*sin(15*TAU*u)*sin(t*23)*smooth(0,.35,t)-.082*t**9;
    const c=dye(0x51331e).lerp(dye(0x90602c),smooth(.47,1,t)*r());
    return [p,c.multiplyScalar(.29+r.range(.16,.97)*smooth(.17,.61,t))];
  },true,10,3);
  for(let i=0;i<(light?198:361);i++) {
    const t=r.range(.37,1),p=polar(r(),t);
    p.y+=r.range(.019,.046)-.013*t**8;
    leaf(bed,r,p,r.range(.147,.373),TAU*r(),0,0,smooth(.28,.65,t));
  }
  const soil=bed.build('Mantleback • leaf mould',{map,bumpMap:map,bumpScale:.004,roughness:.79,side:DoubleSide});
  const {position,uv}=soil.geometry.attributes;
  for(let i=0;i<(columns+1)*(rows+1);i++) uv.setXY(i,
    position.getX(i)-centre.x,position.getZ(i)-centre.z);
  root.add(soil);

  // The garden is heavy enough to shade the churned strip in every pose.
  // Bake terrain samples once, even on hills where a flat disc would float.
  const positions=[],rgba=[],index=[];
  for(let i=0;i<10;i++) for(let j=0;j<32;j++) {
    const a=j*TAU/32,t=i/9;
    const p=site.point(.04+sin(a)*2.12*t,.05+cos(a)*2.12*t);
    const n=positions.length/3;
    positions.push(p.x-centre.x,p.y+.065,p.z-centre.z);
    rgba.push(.012,.006,.003,.68*smooth(1,.34,t));
    if(i) {
      const next=j===31?n-31:n+1;
      index.push(n-32,n,next,next,next-32,n-32);
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('color',new Float32BufferAttribute(rgba,4));
  g.setIndex(index);
  const shade=new Mesh(g,new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
  shade.position.set(centre.x,0,centre.z);
  root.add(shade);
  return {root,detail(near) {
    soil.geometry.setDrawRange(0,near?Infinity:columns*rows*6);
  }};
}
