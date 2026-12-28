import {DataTexture,DynamicDrawUsage,Float32BufferAttribute,LinearFilter,LinearMipmapLinearFilter,
  MeshBasicMaterial,RepeatWrapping} from 'three';
import {Noise,Rand,clamp} from '../../../prototypes/valley-01/util.js';
import {surface,v,dye,smooth,TAU} from '../scavenger/surfaces.js';

const {cos,sin,abs,min,hypot,PI}=Math;

let kept;
function limestone(noise) {
  if(kept) return kept;
  const size=128, bytes=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const u=x/size, w=y/size;
    const strata=noise.tfbm(u,w,5,4);
    const fleck=noise.tile(u*54,w*54,54,54);
    const mineral=smooth(.337,.557,strata+fleck*.44);
    const value=clamp(123+86*strata+41*fleck+131*mineral,22,255);
    const k=4*(y*size+x);
    bytes[k]=bytes[k+1]=bytes[k+2]=value;
    bytes[k+3]=255;
  }
  const map=new DataTexture(bytes,size,size);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=LinearMipmapLinearFilter;
  map.magFilter=LinearFilter;
  map.needsUpdate=true;
  return kept=map;
}

function dressing(root,site,phone,map) {
  const r=Rand(site.seed), crags=surface(), fibres=surface(), noise=Noise(2121);
  function rock(x,z,w,h,d) {
    const center=site.point(x,z);
    const top=v(center.x,center.y+h,center.z);
    const lean=r.range(-.29,.29), twist=r()*6;
    const c=dye(r.pick([0x867664,0x716859,0x675c51,0x7d766c]));
    const n=w>.31?(phone?13:22):(phone?7:10);
    crags.grid(n,Math.ceil(n*.7),(u,t)=>{
      const a=TAU*u+twist;
      const fissure=sin(7*a+.32*sin(17*t)+twist);
      const rib=cos(4*a+twist+t*2);
      const strata=cos(21*t+.591*sin(a*3+twist));
      const elevation=(t-.32)*PI/1.36;
      const k=(1+.16*rib+.073*fissure+.086*strata)*abs(cos(elevation))**.81;
      const y=sin(elevation)+k*(.06*fissure+.072*sin(a)+.065*cos(3*a));
      const p=v(center.x+w*(cos(a)*k+lean*(1-t)),
        center.y+h*y,center.z-d*k*sin(a));
      const grit=noise.n3(p.x*11,p.y*21,p.z*13);
      const lichen=smooth(.19,.72,grit+.18*fissure+.23*rib);
      return [p,c.clone().lerp(dye(0x8c973f),lichen*.7)
        .multiplyScalar((.72+.73*t+.178*rib+.18*strata+.39*grit)*(.34+.66*smooth(-.21,.36,y)))];
    },false,1.7,.58*h);
    return top;
  }
  const anchors=[rock(-2.268,1.699,.425,.649,.317),rock(2.281,1.673,.351,.574,.364)];
  const rear=[rock(1.108,-2.681,.398,1.235,.411),rock(2.495,-1.683,.381,.834,.371)];
  for(const [x,z,n] of [[-2.27,1.69,8],[2.28,1.67,7],[1.436,-2.513,12],[-1.38,-2.509,6],[-2.628,-.077,7]]) {
    for(let i=0;i<n;i++) {
      const w=r.range(.067,.276);
      rock(x+r.range(-.574,.493),z+r.range(-.241,.369),w,w*r.range(.39,1.22),w*r.range(.5,1.4));
    }
  }
  const mineral=limestone(noise);
  const rocks=crags.build('Damp limestone',{roughness:.83,map:mineral,bumpMap:mineral,bumpScale:.011});
  const {position,uv}=rocks.geometry.attributes;
  for(let i=0;i<position.count;i++) {
    const y=position.getY(i);
    uv.setXY(i,position.getX(i)-y*.41,position.getZ(i)+y*.71);
  }
  rocks.castShadow=!phone;
  root.add(rocks);

  const hub=rear[0].clone().lerp(rear[1],.54);
  hub.y-=.107;
  for(const tip of rear) {
    for(let i=0;i<5;i++) {
      fibres.cord(3,5,t=>{
        const p=hub.clone().lerp(tip,t);
        p.y-=.046*sin(PI*t)+.06*i*t;
        p.x+=.028*i*t;
        return [p,i?.0025:.005,dye(0xdcd9bc)];
      });
    }
  }
  // An old meal hangs between the two rear stones. Individual threads
  // wrap across the swollen end, tapering into a twisted neck.
  function pod(u,t) {
    const a=TAU*u, k=sin(PI*t)**.81*(.246-.16*t+.016*sin(7*a+4*t));
    const p=v(hub.x+k*cos(a)-.069*(1-t),hub.y-.797*(1-t),hub.z-k*sin(a));
    const c=dye(0x605349).lerp(dye(0xb3a38b),.44+.19*sin(17*t-9*a)+.17*cos(31*t+a));
    return [p,c];
  }
  fibres.grid(phone?11:19,phone?9:15,pod,false,1,1);
  for(let i=0;i<(phone?14:38);i++) {
    const twist=r.range(-1.6,1.6);
    fibres.cord(3,14,t=>{
      const [p]=pod(twist*t+i*.38,t);
      return [p,.0052,dye(0xe4ddca)];
    });
  }
  root.add(fibres.build('Suspended cocoon',{roughness:.53,map}));
  return {anchors,obstacles:rear.map(({x,z})=>({x,z,bodyRadius:.353}))};
}

export function den(root,site,phone,map) {
  const {anchors:[left,right],obstacles}=dressing(root,site,phone,map);
  const mark=site.point(-.387,2.126);
  const knot=v(mark.x,mark.y+.295,mark.z);
  const split=.414, silk=surface(), r=Rand(site.seed+31);
  const tip=v(), direction=right.clone().sub(left).setY(0);
  const along=direction.clone().multiplyScalar(1/direction.lengthSq());
  function path(t) {
    return t<split?left.clone().lerp(knot,t/split):right.clone().lerp(knot,(1-t)/(1-split));
  }
  // Where the line splits it fans out and attaches deep in the crevices.
  for(const [i,point] of [left,right].entries()) {
    for(let j=0;j<11;j++) {
      const start=path(i+(i?-1:1)*r.range(.051,.134));
      const end=point.clone().add(v(r.range(-.134,.136),-r.range(.219,.463),r.range(-.19,.194)));
      const sag=r.range(.023,.081);
      silk.cord(3,5,t=>{
        const p=start.clone().lerp(end,t);
        p.y-=sag*sin(PI*t);
        return [p,.0038,dye(0x958465)];
      });
    }
  }
  for(const [from,to] of [[0,split],[split,1]]) {
    silk.cord(5,25,t=>[path(from+(to-from)*t),.0076,dye(0xb7bacb)]);
    // Narrow strands bow under the dew between points where they fuse.
    for(const s of [-1,1]) {
      silk.cord(3,32,t=>{
        const p=path(from+(to-from)*t);
        const bow=sin(PI*t)*sin(2*PI*t+.38)**2;
        p.y-=bow*(s===1?.087:.043);
        p.x+=s*.018*bow;
        return [p,.0036,dye(0xcddef5)];
      });
    }
  }
  for(let i=0;i<(phone?37:63);i++) {
    const t=i===0?split:r.range(.022,.981);
    const size=i===0?.041:.007+.026*r()**2;
    const p=path(t);
    p.y-=size*.61;
    silk.grid(phone?5:7,phone?4:6,(u,w)=>{
      const a=TAU*u,h=PI*w, width=sin(h)*size*(1-.28*w**4);
      const pt=v(p.x+width*cos(a),p.y-size*1.14*cos(h),p.z-width*sin(a));
      const c=dye(0x223442).lerp(dye(0xffe6af),smooth(.41,.21,w))
        .lerp(dye(0xc3e6fb),smooth(.53,.87,w))
        .multiplyScalar(1+1.6*smooth(.31,.17,w)+1.9*smooth(.71,.86,w));
      return [pt,c];
    });
  }
  const line=silk.build('Listening silk',{roughness:.161,emissive:0x8d99bc,emissiveIntensity:.24});
  root.add(line);
  const pos=line.geometry.attributes.position, rest=pos.clone();
  pos.setUsage(DynamicDrawUsage);
  const stations=Float32Array.from({length:pos.count},(_,i)=>
    clamp(v().fromBufferAttribute(pos,i).sub(left).dot(along),0,1));
  const cross=v(), toward=v(sin(site.yaw),0,cos(site.yaw));
  const lift=new Float32Array(65), push=new Float32Array(65);
  let impulse,source,pressed,rise,draw;

  return {
    obstacles,
    reset() {impulse=0; source=split; pressed=false; rise=draw=0},
    tension:()=>impulse,
    update(a,player,near) {
      line.visible=near;
      if(!near) return {tip:knot,tripped:false};
      const off=cross.set(player.x-left.x,0,player.z-left.z).dot(along);
      const at=path(clamp(off,0,1));
      const tripped=hypot(player.x-at.x,player.z-at.z)<.369;
      impulse*=Math.exp(-a.dt*2.99);
      if(tripped&&!pressed) {
        impulse=1;
        source=off;
      }
      pressed=tripped;
      const pluck=a.state==='listen'?.063*sin(a.time*17)*smooth(.39,1,sin(a.time*2.6)):0;
      const holding=a.state==='listen'||a.state==='windup'&&a.age<.12;
      const amplitude=impulse*.159;
      const phase=36*a.time;
      function shake(t) {
        return sin(PI*t)*(amplitude*sin(phase-abs(t-source)*16)+pluck);
      }
      // Recover upwards under tension when the foreclaw lets go.
      const blend=1-Math.exp(-a.dt*21);
      rise+=((holding?0:.132)-rise)*blend;
      draw+=((tripped?.147:0)-draw)*blend;
      tip.copy(knot);
      tip.y+=shake(split)+rise;
      const pull=draw+impulse*.062*sin(phase);
      tip.addScaledVector(toward,-pull*sin(PI*split));
      for(let i=0;i<=64;i++) {
        const t=i/64;
        push[i]=sin(PI*t)*pull;
        lift[i]=rise*min(t/split,(1-t)/(1-split))+shake(t);
      }
      for(let i=0;i<pos.count;i++) {
        const t=stations[i]*64, j=min(Math.floor(t),63), w=t-j;
        const k=push[j]*(1-w)+push[j+1]*w;
        pos.setXYZ(i,rest.getX(i)-toward.x*k,rest.getY(i)+lift[j]*(1-w)+lift[j+1]*w,rest.getZ(i)-toward.z*k);
      }
      pos.needsUpdate=true;
      return {tripped,tip};
    }
  };
}

// A soft footprint on the actual slope, including when shadows are off.
export function shade(root,ctx,feet) {
  const disc=surface();
  disc.grid(16,4,(u,t)=>[v(t*1.18*cos(u*TAU),0,t*1.66*sin(u*TAU)),dye(0x130f16)]);
  const belly=17*5;
  for(let i=0;i<feet.length;i++) disc.grid(8,2,(u,t)=>[v(t*.154*cos(u*TAU),0,t*.154*sin(u*TAU)),dye(0x130f16)]);
  const mesh=disc.build('Belly shade');
  mesh.material.dispose();
  mesh.material=new MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1});
  root.add(mesh);
  const g=mesh.geometry, p=g.attributes.position, coords=p.clone();
  p.setUsage(DynamicDrawUsage);
  const rgba=[];
  for(let i=0;i<p.count;i++) rgba.push(.012,.009,.017,.67*smooth(1,.08,Math.floor(i/17)/4));
  g.setAttribute('color',new Float32BufferAttribute(rgba,4));
  let old=Infinity;
  const toes=feet.map(()=>v(Infinity,0,0));
  const colour=g.attributes.color;
  return (a,near)=>{
    mesh.visible=near;
    if(!near) return;
    mesh.material.opacity=1-.5*a.flight;
    const c=cos(a.yaw), s=sin(a.yaw);
    const x=a.x-s*.475,z=a.z-c*.475;
    const shifted=hypot(mesh.position.x-x,mesh.position.z-z)+abs(a.yaw-old)>.045;
    if(shifted) {
      old=a.yaw;
      mesh.position.set(x,a.y+.018,z);
      for(let i=0;i<belly;i++) {
        const u=coords.getX(i),w=coords.getZ(i);
        const dx=c*u+s*w,dz=c*w-s*u;
        p.setXYZ(i,dx,ctx.height(x+dx,z+dz)-a.y,dz);
      }
    }
    let dirty=shifted;
    for(let j=0;j<feet.length;j++) {
      const {x:u,y:h,z:w}=feet[j];
      const fx=a.x+c*u+s*w,fz=a.z-s*u+c*w;
      const prev=toes[j];
      if(!shifted&&hypot(prev.x-fx,prev.y-h,prev.z-fz)<.019) continue;
      prev.set(fx,h,fz);
      dirty=true;
      // The short contact patches only need the local ground plane.
      const base=ctx.height(fx,fz);
      const slopeX=(ctx.height(fx+.14,fz)-base)/.14;
      const slopeZ=(ctx.height(fx,fz+.14)-base)/.14;
      const alpha=.62*smooth(.32,.021,a.y+h-base);
      for(let k=0;k<27;k++) {
        const i=belly+27*j+k;
        const dx=coords.getX(i),dz=coords.getZ(i);
        const y=base+slopeX*dx+slopeZ*dz-mesh.position.y+.018;
        p.setXYZ(i,fx+dx-mesh.position.x,y,fz+dz-mesh.position.z);
        colour.setW(i,alpha*(1-Math.floor(k/9)*.5)**2);
      }
    }
    if(dirty) p.needsUpdate=colour.needsUpdate=true;
  };
}
