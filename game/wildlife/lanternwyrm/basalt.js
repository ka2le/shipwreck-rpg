import {Mesh,MeshBasicMaterial,Vector3,BufferGeometry,Float32BufferAttribute} from 'three';
import {Geo,Rand,smooth,TAU,lerp,clamp} from '../../../prototypes/valley-01/util.js';
import {form,paint} from './surface.js';

const {cos,sin,abs,floor,max,hypot}=Math;

function contactShadow(top) {
  const geometry=new BufferGeometry(),idx=[],rgba=[];
  const pieces=[];
  // Contact follows the actual joints, so the feet and tail still sit on
  // the slab when the grove's directional shadow map is switched off.
  function patch(bone,r,opacity) {
    pieces.push({bone,r});
    const first=rgba.length/4;
    rgba.push(.003,.002,.001,opacity);
    for(let i=0;i<9;i++){
      rgba.push(.003,.002,.001,0);
      idx.push(first,first+1+(i+1)%9,first+1+i);
    }
  }
  for(let i=2;i<32;i++)patch(i,i<13?.284:i<22?.177:.12,.42);
  for(let i=0;i<4;i++)patch(-1-i,.152,.87);
  const pos=new Float32BufferAttribute(new Float32Array(3*rgba.length/4),3);
  geometry.setAttribute('position',pos);
  geometry.setAttribute('color',new Float32BufferAttribute(rgba,4));
  geometry.setIndex(idx);
  const mesh=new Mesh(geometry,new MeshBasicMaterial({
    name:'Contact with stone',vertexColors:true,transparent:true,depthWrite:false
  }));
  mesh.frustumCulled=false;
  const circle=Array.from({length:9},(_,i)=>[cos(TAU*i/9),sin(TAU*i/9)]);
  function pose(a,links,feet){
    const c=cos(a.yaw),s=sin(a.yaw);
    let k=0;
    for(const {bone,r} of pieces){
      const p=bone<0?feet[-1-bone].position:links[bone].position;
      const x=a.x+c*p.x+s*p.z,z=a.z+c*p.z-s*p.x;
      const lift=.009;
      pos.setXYZ(k++,x,top(x,z)+lift,z);
      for(const [dx,dz] of circle) {
        const u=x+dx*r,v=z+dz*r;
        pos.setXYZ(k++,u,top(u,v)+lift,v);
      }
    }
    pos.needsUpdate=true;
  }
  return {mesh,pose};
}

export function basalt(site,skin,phone,eroded=false) {
  // Cache a small patch of terrain for planted claws and the trailing
  // tail. All measurements are site-local except the vertical axis.
  const height=[],rand=Rand(site.seed),geo=new Geo({color:3});
  const base=site.point(0,0).y;
  for(let z=0;z<33;z++)for(let x=0;x<33;x++)
    height.push(site.point((x-16)/8,(z-16)/8).y-base);
  function ground(x,z) {
    const u=clamp(x*8+16,0,31.999),v=clamp(z*8+16,0,31.999);
    const i=floor(u)+33*floor(v),s=u%1;
    return lerp(lerp(height[i],height[i+1],s),lerp(height[i+33],height[i+34],s),v%1);
  }
  function top(x,z){
    return ground(x,z)+.262-.025*(x*x+z*z)+.011*sin(9*x+3*z)*cos(3*x-7*z)
      +.006*sin(14*z-17*x)+.004*sin(39*x+14*z)*cos(17*z);
  }
  // In the Full world the wyrm runs off the ledge onto the turf. Remember
  // the ground it has crossed, a quarter of a metre at a time.
  const turf=[];
  const sod=(i,k)=>turf[i+64*k]??=site.point((i-32)/4,(k-32)/4).y-base;
  function tread(x,z) {
    const off=smooth(1.55,2,hypot(x,z));
    if(!off) return top(x,z);
    const u=clamp(x*4+32,0,62.999),v=clamp(z*4+32,0,62.999),i=floor(u),k=floor(v);
    const near=lerp(sod(i,k),sod(i+1,k),u%1),far=lerp(sod(i,k+1),sod(i+1,k+1),u%1);
    return lerp(top(x,z),lerp(near,far,v%1),off);
  }
  const under=eroded ? tread : top;

  function rock(x,z,rise,r,n,rings,main=false){
    const facets=main?10:rand.pick([5,6,7]),start=rand()*TAU;
    const points=Array.from({length:facets},(_,i)=>{
      const a=i*TAU/facets+start;
      const extent=r*(main?rand.range(.96,1.08):rand.range(.71,1.18));
      return [cos(a)*extent,sin(a)*extent];
    });
    const hue=rand(),pitch=rand.range(-.27,.27);
    const stone=paint(0x383d49,0x544e42,hue*.65);
    const patternX=.595+rand()*.31,patternY=.595+rand()*.31;
    const bed=main?0:site.point(x,z).y-base;
    form(geo,rings+4,n,(t,a,u,i)=>{
      const k=u*facets,idx=floor(k)%facets,A=points[idx],B=points[(idx+1)%facets];
      const edge=max(0,i-rings);
      const f=edge?[1.02,1.08,1.04][edge-1]:i/rings*.954+.001;
      // Fractures break the lip of the high river ledges. Keep the centre
      // plane continuous under the feet and tail as the wyrm turns.
      const chip=eroded ? smooth(.71,.99,f)*(.091*sin(5*a+start)+.057*cos(12*a-start)+
        .039*sin(24*a+start+edge*.43)) : 0;
      const dx=(f+chip)*lerp(A[0],B[0],k%1),dz=(f+chip)*lerp(A[1],B[1],k%1);
      const px=x+dx,pz=z+dz;
      let y=main?top(px,pz):bed+rise+dx*pitch-.08*abs(dz);
      if(eroded) {
        if(main) y-=smooth(.69,1,f)*(.072+.032*sin(3*a+start));
        else {
          // A broken scree fan rests on the local slope. Sink the outer
          // ring below it even when the terrain rises between samples.
          const crest=1-.46*f*f+.11*sin(5*a+start)*f-.24*edge;
          y=site.point(px,pz).y-base+rise*crest+dx*pitch-.037;
        }
      }
      const bevel=[0,.082,.48,1.95][edge]*(1-1.63*chip);
      const light=(1-.63*bevel+chip)*rand.range(.67,1.19)+.034*sin(k*231);
      const quartz=rand()<.034 && !main;
      const color=quartz?paint(0xa7885d):stone;
      const uv=main?[.75+.124*px,.75+.124*pz]:[patternX+.139*dx,patternY+.14*dz+.01*edge];
      return [px,y-rise*bevel,pz,color.map(v=>v*max(.025,light)),uv];
    });
  }
  rock(0,0,.252,1.665,phone?60:100,phone?12:21,true);
  const lit=geo.count;
  for(let i=0;i<16;i++){
    const a=TAU*(i+(eroded ? .92 : .22)*rand())/16,r=eroded ? rand.range(1.4,2.24) : rand.range(1.71,1.98);
    rock(r*sin(a),r*cos(a),rand.range(.052,.23),rand.range(.19,.42),12,2);
  }
  for(let i=0;i<(phone?48:103);i++){
    const a=rand.pick([.67,1.78,3.98,5.51])+.14*rand.gauss(),r=rand.range(1.8,2.76),size=rand.range(.025,.143);
    rock(r*sin(a),r*cos(a),size*.55,size,6,1);
  }
  const basalt=skin.clone();
  basalt.name='Rain-wet basalt';
  basalt.roughness=.355;
  basalt.normalScale.set(.72,.72);
  const mesh=new Mesh(geo.build(),basalt);
  const {color,position}=mesh.geometry.attributes;
  const neutral=color.array.slice(0,3*lit);
  const lamp=new Vector3();
  // Local diffuse spill on the rock only. Keep the existing grove light
  // count fixed while the animal enters and leaves the visible area.
  function light(a,flash) {
    const s=sin(a.yaw),c=cos(a.yaw);
    lamp.set(a.x+c*flash.x+s*flash.z,a.y+flash.y,a.z+c*flash.z-s*flash.x);
    for(let i=0;i<lit;i++){
      const x=position.getX(i),z=position.getZ(i),h=lamp.y-position.getY(i);
      const r2=(lamp.x-x)**2+(lamp.z-z)**2;
      const px=x-a.x,pz=z-a.z;
      const shade=.97-.44*smooth(.17,.016,(px*c-pz*s)**2+.236*(px*s+pz*c)**2);
      const gleam=a.heat*(.06/(.078+r2+h*h)+1.48*smooth(.32,.003,r2));
      color.setXYZ(i,shade*neutral[3*i]+gleam,shade*neutral[3*i+1]+.268*gleam,
        shade*neutral[3*i+2]+.016*gleam);
    }
    color.clearUpdateRanges();
    color.addUpdateRange(0,3*lit);
    color.needsUpdate=true;
  }
  return {mesh,top:under,base,light,shadow:contactShadow(under)};
}
