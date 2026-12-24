import * as T from 'three';
import {Rand,TAU,smooth,lerp} from '../../../prototypes/valley-01/util.js';
import {skin} from './tissue.js';

const silk=/* glsl */`
  vec2 pore=grain(vUV*vec2(.24,.016));
  float cilium=max(0.,-vUV.y);
  float tissue=max(0.,vUV.y);
  float rim=pow(max(0.,1.-abs(dot(N,view))),3.);
  float light=dot(N,uSunDir)*.5+.5;
  float sheen=pow(max(0.,dot(reflect(-view,N),uSunDir)),28.);
  float vein=pow(.5+.5*cos(tissue*12.566),4.);
  vec3 violet=mix(vec3(.032,.009,.071),vec3(.125,.044,.16),light);
  colour=violet*(.52+.8*vUV.x+.61*pore.x+.42*vein)+vec3(.158,.072,.191)*rim;
  colour+=vec3(.56,.36,.48)*sheen;
  colour+=vec3(.12,.098,.17)*cilium;
  float pulse=exp(-19.*abs(1.-uCharge-vUV.x)) * uCharge;
  colour+=vec3(.084,.41,.8)*(pulse+.25*uCharge);
  colour+=vec3(.18,.58,1.3)*(1.+uCharge*1.7+uPulse*.24)*uLife*
    exp(-8.*distance(uCore,vWorld));
  colour*=.38+.62*uLife;
  alpha=.86-.21*vUV.x-.16*cilium;
`;

// Fine combs run down the sides of the outer stinging threads. All strands
// and their cilia share a single draw and a sliding frame along each spine.
export function fringe(quality,uniforms) {
  const rand=Rand(434),phone=quality==='phone';
  const arms=[],sides=phone?5:6,rows=phone?23:37;
  const count=phone?23:33;
  const uv=[],idx=[];
  for(let i=0;i<count;i++) {
    const conductor=i<3,inner=i<10;
    const a=conductor?(i-1)*1.12:TAU*(i-3)/(inner?7:count-10);
    const length=conductor?1.49-.062*Math.abs(i-1):rand.range(.83,1.51);
    const base=inner?rand.range(.103,.263):rand.range(.31,.433);
    const radius=conductor?.054:inner?rand.range(.079,.116):rand.range(.024,.055);
    const phase=rand()*TAU;
    const offset=uv.length/2, combs=[];
    const points=[];
    for(let j=0;j<=rows;j++) {
      const t=j/rows;
      points.push(new T.Vector3());
      for(let k=0;k<sides;k++) {
        const a=uv.length/2,b=k===sides-1?a+1-sides:a+1;
        uv.push(t,k/sides);
        if(j) idx.push(a-sides,b-sides,a,b-sides,b,a);
      }
    }
    if(!inner && !phone && i%3!==0) for(let j=8;j<rows-2;j++) {
      for(let k=0;k<6;k++) {
        const a=uv.length/2;
        const t=(j+(k>>1)/3)/rows;
        combs.push({j,k,reach:rand.range(.018,.051)*(1-t*.53),a});
        uv.push(t,-1,t,-1,t,-1);
        idx.push(a,a+1,a+2);
      }
    }
    arms.push({points,length,phase,base,radius,conductor,inner,a,combs,offset});
  }
  const geo=new T.BufferGeometry();
  const attr=()=>new T.BufferAttribute(new Float32Array(uv.length*1.5),3).setUsage(T.DynamicDrawUsage);
  const position=attr(),normal=attr();
  geo.setAttribute('position',position);
  geo.setAttribute('normal',normal);
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);
  geo.boundingSphere=new T.Sphere(new T.Vector3(-.2,-.68,0),1.85);
  const mesh=new T.Mesh(geo,skin(uniforms,silk,{
    transparent:true,side:T.DoubleSide,forceSinglePass:true
  }));
  mesh.name='Oral arms and combed filaments';
  mesh.renderOrder=2;
  const tangent=new T.Vector3(),across=new T.Vector3(),side=new T.Vector3();
  const cos=[],sin=[];
  for(let k=0;k<sides;k++) {
    cos.push(Math.cos(k*TAU/sides));
    sin.push(Math.sin(k*TAU/sides));
  }

  function sweep({points,radius,phase,inner,combs,offset},time) {
    across.set(Math.sin(phase),0,Math.cos(phase));
    let barb=0;
    for(let j=0;j<=rows;j++) {
      const t=j/rows, p=points[j];
      tangent.subVectors(points[Math.min(j+1,rows)],points[Math.max(j-1,0)]).normalize();
      across.addScaledVector(tangent,-across.dot(tangent)).normalize();
      side.crossVectors(tangent,across);
      const w=radius*Math.pow(1-t,.79)*(.96+.25*Math.sin(t*21+phase-time*3));
      const b=inner?.46:.76;
      for(let k=0;k<sides;k++) {
        const ax=cos[k]*across.x, ay=cos[k]*across.y, az=cos[k]*across.z;
        const bx=sin[k]*side.x, by=sin[k]*side.y, bz=sin[k]*side.z;
        const slot=offset+j*sides+k;
        normal.setXYZ(slot,b*ax+bx,b*ay+by,b*az+bz);
        position.setXYZ(slot,p.x+w*(ax+b*bx),p.y+w*(ay+b*by),p.z+w*(az+b*bz));
      }
      while(barb<combs.length && combs[barb].j===j) {
        const {k,a,reach}=combs[barb++];
        const d=(k%2)*2-1;
        for(let l=0;l<3;l++) {
          const s=d*(l===2?w+reach:w*.82);
          const along=(k>>1)/3+(l===2?.3:l*.11);
          const next=points[j+1];
          position.setXYZ(a+l,lerp(p.x,next.x,along)+s*across.x,
            lerp(p.y,next.y,along)+s*across.y,lerp(p.z,next.z,along)+s*across.z);
          normal.setXYZ(a+l,side.x,side.y,side.z);
        }
      }
    }
  }

  function pose({time,pulse,charge,aim,fall,lift,flinch,slopeX,slopeZ}) {
    const wind=-.94-.28*Math.sin(time*.74);
    const f=Math.sin(aim),g=Math.cos(aim);
    for(let i=0;i<count;i++) {
      const arm=arms[i],{points,length,phase,base,a,conductor}=arm;
      const x=Math.sin(a),z=Math.cos(a);
      for(let j=0;j<=rows;j++) {
        const t=j/rows,ease=smooth(0,1,t),curl=t*(.48+.52*t);
        const drift=Math.sin(phase+t*10-time*2.7),twist=Math.sin(phase+time*3.1-t*15);
        const r=base*(.81+.28*smooth(0,.27,t)+.051*pulse)+(.052*drift+.063*twist)*t+.12*ease;
        const dx=wind*curl+.132*Math.sin(t*7-time*1.64)*t-.16*flinch*ease;
        const u=x*r+dx+(.152*drift+.062*twist)*curl;
        const v=z*r+twist*.098*ease;
        let h=.041-length*t+.048*t*twist+.031*t*drift+(1.46-length)*.55*curl;
        const gather=conductor?smooth(0,.92,charge):.56*charge;
        const offset=(i-1)*.185, reach=t*(.75+.052*twist);
        const px=conductor?reach*f+g*offset+t*.029*twist:x*r+dx*.17;
        const pz=conductor?reach*g-f*offset+t*.03*drift:z*r;
        if(conductor) h=lerp(h,-.68*t-.32*Math.sin(t*Math.PI)+.04*drift*t,gather);
        const resting=fall*ease;
        const rx=lerp(u,px,gather*t)+resting*x*.43, rz=lerp(v,pz,gather*t)+resting*z*.43;
        const ground=-lift+rx*slopeX+rz*slopeZ+.028;
        points[j].set(rx,Math.max(ground,lerp(h,ground+.061*(1-t),fall)),rz);
      }
      sweep(arm,time);
    }
    position.needsUpdate=normal.needsUpdate=true;
  }
  return {mesh,pose,tips:arms.slice(0,3).map(arm=>arm.points[rows])};
}
