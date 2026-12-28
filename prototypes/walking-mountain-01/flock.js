import * as T from 'three';
import {Rand,TAU,smooth} from '../valley-01/util.js';

// Two colonies hear it at different times. The distant birds climb out
// above the rim. A few seconds later the water birds break off the lake.
export function flock(scene) {
  const birds=[],R=Rand(420);
  function scatter(count,x,y,z,delay,side,far) {
    for(let i=0;i<count;i++) {
      const dx=R.gauss(),dz=R.gauss();
      const size=far ? 8.3 : 1.44;
      const vx=side*R.range(.61,1.3)*(far?31:11),vz=R.range(.3,1.25)*(far?27:8);
      birds.push({
        x:x+dx*size*11,y:y+R()*size*5,z:z+dz*size*9,
        vx,vz,vy:(far?54:7)*R.range(.73,1.32),
        when:delay+R.range(0,2.1),phase:R()*TAU,
        span:size*R.range(.81,1.32),rate:R.range(.68,1.15)*(far?1.1:2.6),
        far
      });
    }
  }
  scatter(27,-829,593,-1790,2.5,-1,true);
  scatter(18,-212,552,-1770,4.2,1,true);
  scatter(12,21,-86,-591,5.9,1,false);
  scatter(9,201,-87,-622,6.6,-1,false);

  const shape=new T.BufferGeometry(),indices=[];
  const xyz=new T.BufferAttribute(new Float32Array(birds.length*16*3),3);
  xyz.setUsage(T.DynamicDrawUsage);
  shape.setAttribute('position',xyz);
  for(let i=0;i<birds.length;i++) {
    const k=i*16;
    indices.push(k,k+1,k+2,k,k+2,k+3);
    for(const j of [k+4,k+10]) for(let m=j;m<j+4;m+=2)
      indices.push(m,m+1,m+2,m+1,m+3,m+2);
  }
  shape.setIndex(indices);
  const crows=new T.Mesh(shape,new T.MeshBasicMaterial({side:T.DoubleSide,color:0x233440}));
  crows.frustumCulled=false;
  scene.add(crows);
  return t=>{
    crows.visible=t>=2.5 && t<73;
    if(!crows.visible) return;
    let k=0;
    for(const b of birds) {
      const s=t-b.when, a=Math.max(0,s),q=a*.31+b.phase;
      const x=b.x+b.vx*(a+Math.sin(q)*.7);
      const z=b.z+b.vz*(a+Math.sin(q*1.3)*.95);
      const y=b.y+b.vy*(a*.26+5.9*(1-Math.exp(-a*.157)))+b.span*Math.sin(q*2);
      const heading=Math.atan2(b.vx,b.vz)+.21*Math.sin(q);
      const size=b.span*smooth(0,.63,s)*smooth(64,46,s);
      const right=Math.cos(heading)*size,forward=Math.sin(heading)*size;
      const p=(u,v,w)=>xyz.setXYZ(k++,x+right*u+forward*w,y+v*size,z-forward*u+right*w);
      p(0,.06,.36); p(.103,0,0); p(0,0,-.52); p(-.103,0,0);
      // The wrist leads the outer feathers. Alternate bursts with glides.
      const beat=a*b.rate*TAU+b.phase,force=1-.92*smooth(.37,.86,Math.cos(q));
      for(const d of [-1,1]) {
        const elbow=.21+force*.23*Math.sin(beat)+d*.088*Math.sin(q);
        const tip=elbow-.05+force*.48*Math.sin(beat-.91)+d*.12*Math.sin(q);
        const length=d*(1-.24*tip*tip);
        p(0,0,.12); p(0,0,-.20);
        p(d*.46,elbow,.19); p(d*.46,elbow,-.09);
        p(length,tip,-.19); p(length*.91,tip,-.27);
      }
    }
    xyz.needsUpdate=true;
  };
}
