import {BufferAttribute,BufferGeometry,Color,DynamicDrawUsage,Mesh,MeshStandardMaterial} from 'three';
import {smoothstep as step,lerp} from './sculpt.js';

const {sin,cos,hypot,min,max}=Math;
const powder=new Color(0xd3e6f2),shadow=new Color(0x6488a0),ice=new Color(0x1f8f9f);

// Stations across each strip: offset, crest above the ground, and tint.
// The outer edges stay buried so the strips grow out of the open snow.
const furrow=[[-1.02,-.06,0],[-.68,.17,0],[-.4,.1,.5],[0,.05,1],[.4,.1,.5],[.68,.17,0],[1.02,-.06,0]];
const crack=[[-.46,-.06,0],[-.21,.12,.6],[0,.19,1],[.21,.12,.6],[.46,-.06,0]];

// Every buffer is allocated once. Stations run from front to back.
function strip(name,profile,count,tint) {
  const wide=profile.length,edge=profile[0][0],base=new Float32Array(count*wide);
  const geometry=new BufferGeometry(),index=[];
  for(const key of ['position','color','normal'])
    geometry.setAttribute(key,new BufferAttribute(new Float32Array(count*wide*3),3).setUsage(DynamicDrawUsage));
  for(let i=0;i<count-1;i++) for(let j=0;j<wide-1;j++) {
    const a=i*wide+j,c=a+wide;
    index.push(a,a+1,c,a+1,c+1,c);
  }
  geometry.setIndex(index);
  const {position,color}=geometry.attributes;
  const mesh=new Mesh(geometry,new MeshStandardMaterial({name,vertexColors:true,roughness:.93}));
  mesh.name=name;
  mesh.frustumCulled=false;
  mesh.visible=false;
  return {
    mesh,
    place(i,x,z,yaw,scale,height) {
      const rx=cos(yaw),rz=-sin(yaw);
      for(let j=0;j<wide;j++) {
        const k=i*wide+j,off=profile[j][0]*scale;
        const px=x+rx*off,pz=z+rz*off;
        position.array[k*3]=px;
        position.array[k*3+2]=pz;
        base[k]=height(px,pz);
      }
    },
    // A fading station sinks beneath the terrain instead of popping off.
    raise(i,amount,mound=0) {
      for(let j=0;j<wide;j++) {
        const k=i*wide+j,p=profile[j];
        const bulge=.27*(1-(p[0]/edge)**2)-.04;
        position.array[k*3+1]=base[k]+amount*lerp(p[1],bulge,mound)-(1-amount)*.22;
        const t=p[2]*(1-mound)*(.4+.6*amount);
        color.array[k*3]=lerp(powder.r,tint.r,t);
        color.array[k*3+1]=lerp(powder.g,tint.g,t);
        color.array[k*3+2]=lerp(powder.b,tint.b,t);
      }
    },
    shift(first) {
      position.array.copyWithin((first+1)*wide*3,first*wide*3,(count-1)*wide*3);
      base.copyWithin((first+1)*wide,first*wide,(count-1)*wide);
    },
    finish() {
      position.needsUpdate=color.needsUpdate=true;
      geometry.computeVertexNormals();
    }
  };
}

// The study's crust only covers the nest. Out on the open snow this strip
// carries the bow wave and furrow, and a second one cracks along the exact
// line of a committed breach.
export function createTrail({height,quality},root,loose) {
  const count=quality==='phone'?36:72,live=3,spacing=.45,life=7,marks=18;
  const track=strip('Snowkeel • furrow',furrow,count,shadow);
  const line=strip('Snowkeel • breach line',crack,marks,ice);
  const age=new Float32Array(count),power=new Float32Array(count),last={x:0,z:0};
  let fade=0,lit=0;
  root.add(track.mesh,line.mesh);

  function reset(body) {
    for(let i=0;i<count;i++) track.place(i,body.x,body.z,body.yaw,1,height);
    age.fill(life);
    power.fill(0);
    last.x=body.x; last.z=body.z;
    fade=lit=0;
    track.mesh.visible=line.mesh.visible=false;
  }
  function mark(a,b,yaw) {
    for(let i=0;i<marks;i++) {
      const f=1-i/(marks-1);
      line.place(i,lerp(a.x,b.x,f),lerp(a.z,b.z,f),yaw,1.15-.4*f,height);
    }
    fade=1;
    lit=0;
  }
  function plough(body,dt) {
    const {x,z,yaw}=body;
    // No furrow while airborne, or on the crust that already deforms.
    const force=body.state==='dead'?0:
      (1-step(body.depth,.04,.3))*loose(x,z)*min(1,body.speed/2.4);
    if(hypot(x-last.x,z-last.z)>=spacing) {
      track.shift(live);
      age.copyWithin(live+1,live,count-1);
      power.copyWithin(live+1,live,count-1);
      track.place(live,x,z,yaw,1,height);
      age[live]=0;
      power[live]=force;
      last.x=x; last.z=z;
    }
    let shown=force;
    for(let i=live;i<count;i++) {
      age[i]+=dt;
      shown=max(shown,power[i]*(1-step(age[i],1.2,life)));
    }
    track.mesh.visible=shown>.01;
    if(!track.mesh.visible) return;
    const sx=sin(yaw),sz=cos(yaw);
    track.place(0,x+sx*1.5,z+sz*1.5,yaw,.12,height);
    track.place(1,x+sx*.85,z+sz*.85,yaw,.62,height);
    track.place(2,x,z,yaw,.92,height);
    track.raise(0,force*.4,1);
    track.raise(1,force,1);
    track.raise(2,force);
    for(let i=live;i<count;i++)
      track.raise(i,power[i]*(1-step(age[i],1.2,life))*(1-step(i,count-9,count-1)));
    track.finish();
  }
  function warn(body,dt) {
    if(!fade) return;
    lit=min(1,lit+dt/.3);
    if(body.state!=='windup') fade=max(0,fade-dt*1.7);
    line.mesh.visible=fade>0;
    if(!fade) return;
    for(let i=0;i<marks;i++) line.raise(i,fade*step(lit*1.15-1+i/(marks-1),0,.15));
    line.finish();
  }
  return {reset,mark,update(body,dt) {plough(body,dt);warn(body,dt);}};
}
