import {
  AdditiveBlending, BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  Mesh, MeshBasicMaterial, Sphere
} from 'three';
import {Rand, smooth, lerp} from '../../../prototypes/valley-01/util.js';
import {v} from '../scavenger/surfaces.js';

const {sin,cos,min,abs,PI}=Math;

// The threads are narrow crossed strips. Both have real depth and the
// substrate remains visible through the gaps between consecutive threads.
function strips(root,name,count,steps,alpha,color) {
  const idx=[], colors=[];
  for(let i=0;i<count;i++) {
    for(let j=0;j<=steps;j++) {
      const row=(i*(steps+1)+j)*2;
      if(j) idx.push(row-2,row-1,row,row-1,row+1,row);
      colors.push(1,1,1,alpha(i,j/steps),1,1,1,alpha(i+1,j/steps));
    }
  }
  const geo=new BufferGeometry();
  const pos=new Float32BufferAttribute(new Float32Array(colors.length/4*3),3);
  pos.setUsage(DynamicDrawUsage);
  geo.setAttribute('position',pos);
  geo.setAttribute('color',new Float32BufferAttribute(colors,4));
  geo.setIndex(idx);
  geo.boundingSphere=new Sphere(v(),3.66);
  const mesh=new Mesh(geo,new MeshBasicMaterial({
    vertexColors:true,color,side:DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true
  }));
  mesh.name=name;
  mesh.renderOrder=2;
  root.add(mesh);
  return {mesh,pos,row:(i,j)=>2*(i*(steps+1)+j)};
}

export function silk(root,floor,body,phone) {
  const r=Rand(72), count=phone?39:73, steps=phone?15:23;
  const ribbons=Array.from({length:count},(_,i)=>{
    const stray=i>=count-8;
    const spread=stray?r.sign()*r.range(.374,.451):r.range(-.36,.357);
    return {spread, x:r.range(-2.542,-1.842), wave:r.range(.011,.037), phase:17*r(),
      radius:stray?.0017:r.range(.0011,.0058), bulb:r.range(.026,.079),
      broken:r.range(-.583,-.229),
      source:body.bones[stray?r.pick([7,9,10]):r.pick([3,5,6,7])],
      side:spread<0?1:-1,stray};
  });
  const mat=strips(root,'Silk extrusion',count*2,steps,
    (i,t)=>(.17+.54*r())*smooth(0,.143,t)*smooth(1,.911,t),0xe5eaff);
  const drool=strips(root,'Stretching adhesive',13,9,()=>r.range(.27,.741),0xf3fffe);
  const shade=strips(root,'Contact under the sole',9,22,
    (i,t)=>.746*sin(PI*t)**.48*sin(PI*i/9)**.994,0x0d0515);
  shade.mesh.renderOrder=1;
  const glimmer=strips(root,'Light under the feelers',12,7,
    (i,t)=>.53*sin(PI*(i%6)/6)**2*sin(PI*t)**2,0x24c7bd);
  glimmer.mesh.material.blending=AdditiveBlending;
  const gleam=glimmer.mesh.geometry.attributes.color;
  const strength=gleam.clone();
  const end=v();
  function shine(a) {
    glimmer.mesh.visible=a.distance<7&&a.down<.99&&a.drive<.134&&a.charge<.823;
    if(!glimmer.mesh.visible) return;
    glimmer.mesh.material.opacity=(1-a.down)*smooth(.134,0,a.drive)*smooth(.823,0,a.charge);
    for(let i=0;i<12;i++) {
      const tip=body.feelers[Math.floor(i/6)].position;
      for(let j=0;j<=7;j++) for(let k=0;k<2;k++) {
        const x=tip.x+((i%6+k)/6-.5)*.623, z=tip.z+(j/7-.5)*.497;
        const edge=smooth(2.132,1.887,x)*smooth(.964,.721,abs(z))*smooth(-.48,-.184,x);
        const index=glimmer.row(i,j)+k;
        gleam.setW(index,strength.getW(index)*edge);
        glimmer.pos.setXYZ(index,x,floor(x,z)+.014,z);
      }
    }
    gleam.needsUpdate=glimmer.pos.needsUpdate=true;
  }
  function draw(a) {
    const {bones,jaw}=body;
    const drawOut=smooth(.22,.91,sin(a.yaw));
    const range=a.range ?? a.distance, near=range<(phone?9:16);
    shine(a);
    shade.mesh.visible=near;
    if(near) {
      for(let j=0;j<=22;j++) {
        const b=bones[j], p=b.position;
        const w=.567*sin(PI*j/22)**.43*b.scale.x;
        for(let i=0;i<9;i++) for(let k=0;k<2;k++) {
          const off=w*(2*(i+k)/9-1);
          const x=p.x+off*cos(a.yaw), z=p.z-off*sin(a.yaw);
          const offLedge=smooth(1.034,1.336,abs(z));
          shade.pos.setXYZ(shade.row(i,j)+k,x,floor(x,z)+.015-.853*offLedge,z);
        }
      }
      shade.pos.needsUpdate=true;
    }
    mat.mesh.visible=range<23;
    mat.mesh.material.opacity=smooth(23,9,range);
    for(let i=0;i<count&&mat.mesh.visible;i++) {
      const {x:x0,spread,wave,phase,radius,bulb,source,side,stray}=ribbons[i];
      end.set(stray?side*.371:-spread*.879,stray?.201:.027,0).multiply(source.scale)
        .applyQuaternion(source.quaternion).add(source.position);
      const x1=lerp(ribbons[i].broken,end.x,drawOut), z1=lerp(spread,end.z,drawOut);
      const lift=drawOut*(end.y-floor(x1,z1));
      for(let j=0;j<=steps;j++) {
        const t=j/steps, arch=4*t*(1-t);
        const x=lerp(x0,x1,t);
        const z=lerp(spread-.116,z1,t)+wave*arch*sin(9*t+phase);
        const y=floor(x,z)+.019+lift*t**3+arch*(.019*sin(11*t+phase)+(stray?bulb:0));
        const w=radius*(.924+.24*cos(22*t+phase)+.17*arch);
        const a=mat.row(i*2,j), b=mat.row(i*2+1,j);
        mat.pos.setXYZ(a,x,y,z-w).setXYZ(a+1,x,y,z+w);
        mat.pos.setXYZ(b,x,y-w,z).setXYZ(b+1,x,y+w,z);
      }
    }
    mat.pos.needsUpdate=mat.mesh.visible;
    const amount=min(1,a.charge+a.drive);
    drool.mesh.visible=amount>.064;
    if(!drool.mesh.visible) return;
    drool.mesh.geometry.boundingSphere.radius=3.66+a.run*a.drive;
    drool.mesh.material.opacity=amount;
    for(let i=0;i<13;i++) {
      const side=(i-6)/6;
      for(let j=0;j<=9;j++) {
        const t=j/9, thread=drool.row(i,j);
        const w=(.006+.004*sin(23*i))*(.36+3*(t-.5)**2);
        const run=lerp(.984+.117*cos(6*i),.851+.15*side,t)*(1-t);
        const tip=.024+.033*sin(t*PI);
        const x=a.x*(1-t)+jaw.x*t+sin(a.yaw)*(run+tip);
        const z=a.z* (1-t)+jaw.z*t+cos(a.yaw)*(run+tip);
        const y=lerp(floor(x,z)+.015,jaw.y-.018,t)-.052*sin(t*PI);
        const lateral=lerp(side*.327+.094*sin(4*i),side*.072,t)+.024*sin(t*PI)*sin(13*i);
        for(let k=0;k<2;k++) {
          const off=lateral+(2*k-1)*w;
          drool.pos.setXYZ(thread+k,x+cos(a.yaw)*off,y+w*k,z-sin(a.yaw)*off);
        }
      }
    }
    drool.pos.needsUpdate=true;
  }
  return draw;
}
