import {BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, DoubleSide, Quaternion,
  InstancedMesh, Matrix4, OctahedronGeometry} from 'three';
import {surface, dye, v, TAU, smooth, lerp} from '../scavenger/surfaces.js';
import {Rand, clamp} from '../../../prototypes/valley-01/util.js';

const {sin,cos,min,max,exp,PI} = Math;

// The overwintering rush has a folded blade and copper sheaths. The same
// plant grows on a hummock of silt in the left cup and around the old pond.
export function rushes(geo,rng,x,y,z,size,count) {
  for (let i=0;i<count;i++) {
    const a=TAU*i/count+.17*rng(), h=size*rng.range(.63,1.14);
    const out=rng.range(.068,.49);
    const w=rng.range(.012,.023)*size, tilt=rng.range(-.36,.36);
    const colour=dye(rng.pick([0x96a139,0x6a892e,0x75963a,0xacb549]));
    geo.grid(2,5,(u,t)=>{
      const r=h*(.043+out*t**1.53);
      const b=(u*2-1)*w*(1-t*t);
      const angle=a+.71*t;
      const p=v(x+cos(a)*r+b*cos(angle),y+h*(t-.21*out*t**3),
        z+sin(a)*r-b*sin(angle)+tilt*h*t*t);
      const c=dye(0x754421).lerp(colour,smooth(.06,.68,t));
      return [p,c.multiplyScalar(.47+.83*t+.29*u)];
    },false,0,1,false);
  }
}

// A dynamic strip or polar grid. Per-vertex wet highlights are directional
// even under the canopy, where there is no reflected image of the sky.
function sheet(parent,n,rows,open=false,reverse=false) {
  const size=(n+1)*(rows+1);
  const position=new Float32BufferAttribute(new Float32Array(size*3),3);
  const color=new Float32BufferAttribute(new Float32Array(size*4),4);
  const index=[];
  for(let i=0;i<n;i++) for(let j=0;j<rows;j++) {
    const k=j*(n+1)+i, b=k+n+1;
    if (reverse) index.push(k,b,k+1,k+1,b,b+1);
    else index.push(k,k+1,b,b,k+1,b+1);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',position);
  geo.setAttribute('color',color);
  geo.setIndex(index);
  geo.computeVertexNormals(); // without any, three would link another shader first
  const mat=new MeshStandardMaterial({roughness:.165,metalness:.18,vertexColors:true,
    emissive:open ? 0x17444d : 0x0b434b,side:DoubleSide,
    transparent:open,depthWrite:!open});
  const mesh=new Mesh(geo,mat);
  mat.forceSinglePass=true;
  mesh.name=open ? 'Overflow' : 'Mineral water';
  mesh.frustumCulled=false;
  parent.add(mesh);
  return {mesh,position,color,draw(){
    position.needsUpdate=color.needsUpdate=true;
    geo.computeVertexNormals();
  }};
}

// Store ballistic slices in world space so the stream trails a moving lip.
// Interpolate births at 40 Hz and let the sheet narrow and break as it falls.
function spill(root,height) {
  const cols=11, rows=25;
  const ribbon=sheet(root,cols,rows,true);
  const {mesh,position,color}=ribbon;
  const droplets=new InstancedMesh(new OctahedronGeometry(.0068),
    new MeshStandardMaterial({color:0xbadeda,emissive:0x68858f,roughness:.12}),42);
  droplets.frustumCulled=false;
  mesh.add(droplets);
  const matrix=new Matrix4();
  const slices=Array.from({length:rows+1},()=>({p:v(),across:v(),velocity:v(),width:0}));
  const last=v(), inertia=v(), motion=v();
  let remainder=0, fresh=true, life=0;
  function reset() {
    for(const slice of slices) slice.width=0;
    remainder=life=0;
    inertia.set(0,0,0);
    fresh=true;
    mesh.visible=false;
  }
  function update(dt,time,lip,across,velocity,width) {
    life=width>0 ? .62 : max(0,life-dt);
    mesh.visible=life>0;
    if(!mesh.visible) {
      last.copy(lip);
      remainder=0;
      fresh=false;
      return;
    }
    const floor=height(lip.x,lip.z)+.037;
    if(fresh) last.copy(lip);
    motion.subVectors(lip,last).divideScalar(dt||1).clampLength(0,2.1);
    inertia.lerp(motion,1-exp(-11*dt));
    for(const q of slices) {
      if(!q.width) continue;
      q.p.addScaledVector(q.velocity,dt);
      q.velocity.y-=9.81*dt;
      if(q.p.y<floor-.08) q.width=0;
    }
    function emit(q) {
      q.p.copy(lip);
      q.velocity.copy(velocity);
      q.velocity.addScaledVector(inertia,.27);
      q.across.copy(across);
      q.width=width;
    }
    if(fresh && width>0) {
      for(let j=0;j<=rows;j++) {
        const q=slices[j], age=j*.025;
        emit(q);
        q.p.addScaledVector(velocity,age);
        q.p.y-=4.905*age*age;
        q.velocity.y-=9.81*age;
        if(q.p.y<floor-.08) q.width=0;
      }
    }
    fresh=false;
    last.copy(lip);
    remainder+=dt;
    while(remainder>=.025) {
      remainder-=.025;
      slices.unshift(slices.pop());
      emit(slices[0]);
    }
    emit(slices[0]);
    // Break the film into beads at the edges, with a second low fan of
    // splash at the point where it meets the bank.
    let active=0;
    for(let i=0;i<42;i++) {
      const u=(time*1.88+.382*i)%1;
      const q=slices[Math.round(2+u*(rows-3))];
      if(!q.width) continue;
      const r=.42+.47*sin(i*1.5+u*.88)**2;
      const dist=(i%2 ? 1 : -1)*(q.width+.045*sin(i)+.08*u);
      const splash=q.p.y-floor<.19;
      matrix.makeScale(r,splash ? r : 2.45*r,r).setPosition(
        q.p.x+q.across.x*dist+.059*sin(i*13)*u,
        splash ? floor+.16*sin(PI*u) : q.p.y-.043*sin(i*41),
        q.p.z+q.across.z*dist+.083*cos(i*27)*u);
      droplets.setMatrixAt(active++,matrix);
    }
    droplets.count=active;
    droplets.instanceMatrix.needsUpdate=true;
    for(let j=0;j<=rows;j++) {
      const q=slices[j], t=j/rows;
      if(!q.width) q.p.copy(slices[j+1]?.width ? slices[j+1].p : j===0 ? lip : slices[j-1].p);
      const end=(j && !slices[j-1].width) || !slices[j+1]?.width;
      const film=q.width*(end ? .27 : 1);
      for(let i=0;i<=cols;i++) {
        const u=(i-cols*.5)*2/cols;
        const k=j*(cols+1)+i;
        const wave=sin(i*4.44+time*16-11*t)*.39+cos(time*23-31*t+i)*.32;
        const w=film*(u*(1-.61*t+.14*wave)+wave*t*.42);
        const d=.016*wave;
        position.setXYZ(k,q.p.x+w*q.across.x-d*q.across.z,q.p.y+.048*wave*t,
          q.p.z+w*q.across.z+d*q.across.x);
        const light=.71+wave*.46+2.67*max(0,sin(i*1.76+time*18-25*t))**5;
        color.setXYZW(k,.49*light,.72*light,.82*light,film>0 ? (.59+.56*wave)*(1-t*.58)*(end ? .4 : 1) : 0);
      }
    }
    ribbon.draw();
  }
  return {mesh,update,reset};
}

function pool(ctx,root,face,geometry,s) {
  const n=ctx.quality==='phone' ? 22 : 44, rows=n===22 ? 6 : 10;
  const water=sheet(face,n,rows,false,s<0);
  const overflow=spill(root,ctx.height);
  const {position,color}=water;
  // Read the sculpted inner profile along each spoke directly from the GLB
  // (detail.py, horn). Each bowl has 25 rings plus its 26-ring root.
  const start=s<0 ? 0 : 25*89+26*34;
  const points=Array.from({length:n+1},(_,i)=>
    Array.from({length:15},(_,j)=>v().fromBufferAttribute(geometry.attributes.position,
      start+(10+j)*89+i*88/n)));
  const x=s*.93, z=1.33, tip=v(),across=v(),velocity=v(),rim=v();
  let sloshX, sloshZ;
  function reset() {
    sloshX=sloshZ=undefined;
    overflow.reset();
  }

  function update(a,dt,gravity,rotation,close) {
    const {time,down}=a;
    const k=1-exp(-11*dt);
    const gx=-gravity.x/max(.75,gravity.y), gz=-gravity.z/max(.75,gravity.y);
    sloshX=lerp(sloshX??gx,gx,k);
    sloshZ=lerp(sloshZ??gz,gz,k);
    const tx=sloshX+.019*sin(time*4.9+s)+a.turn*.094;
    const tz=sloshZ+.028*cos(time*5.7+s)-a.thrust*.17;
    const slope=p=>(p.x-x)*tx+(p.z-z)*tz;
    let low=Infinity;
    for(let i=0;i<n;i++) {
      const p=points[i][0];
      const y=p.y-slope(p);
      low=min(low,y);
    }
    // A little water clings to the lip for a few frames as the head tips.
    const level=1.218+.018*sin(time*3.1-s)+.016*a.dig+.016*a.brace-.16*down
      +s*(.026*a.dig+.09*tx);
    const depth=clamp(level-low,0,.048);
    const y=max(1.114,min(level,low+min(.016,depth)));
    water.mesh.visible=down<.8;
    if (water.mesh.visible) {
      for(let i=0;i<=n;i++) {
        const spoke=points[i];
        let last=spoke[0], h=last.y-y-slope(last);
        rim.copy(last);
        for(let j=1;h>0 && j<spoke.length;j++) {
          const p=spoke[j], next=p.y-y-slope(p);
          if(next<=0) rim.lerpVectors(last,p,min(1,h/(h-next)+.13));
          h=next;
          last=p;
        }
        for(let j=0;j<=rows;j++) {
          const r=j/rows, u=TAU*i/n, idx=j*(n+1)+i;
          const ripple=sin(21*r-6*time+.64*r*sin(u*3))+r*sin(8*u-17*r+time*4.2);
          const light=(.78+.23*ripple+.84*max(0,ripple-.56)**2)*(.99-.43*r**5);
          position.setXYZ(idx,lerp(x,rim.x,r),y+slope(rim)*r+.0041*ripple,lerp(z,rim.z,r));
          color.setXYZW(idx,.075*light,.279*light,.34*light,1);
        }
      }
      water.draw();
    }
    // Keep the stream continuous as the low point passes between spokes.
    const angle=PI*.5-clamp(s*tx*.96+.074,-.56,.64);
    const index=n*angle/TAU, i=Math.floor(index);
    tip.lerpVectors(points[i][0],points[i+1][0],index-i).applyMatrix4(face.matrixWorld);
    across.set(-s*sin(angle),0,cos(angle)).applyQuaternion(rotation);
    velocity.set(s*cos(angle)*.58,-.16,sin(angle)*.58).applyQuaternion(rotation);
    overflow.update(dt,time,tip,across,velocity,close && depth>.002 ? .016+1.57*depth : 0);
  }
  return {reset,update,get spilling(){return overflow.mesh.visible;}};
}

export function dishes(ctx,root,face,geometry) {
  const plant=surface(), rng=Rand(1819);
  rushes(plant,rng,1.037,1.146,1.224,.72,18);
  // A beard of wet roots dangles from the overflow notch.
  for(let i=0;i<11;i++) {
    const x=rng.range(.83,1.018), l=rng.range(.15,.43);
    plant.cord(3,11,t=>[v(x+.017*sin(9*t+i),1.25-l*t,1.745-.043*t+.012*sin(7*t+i)),
      (.004+.001*sin(11*t))*(1-.89*t),dye(0x59451e)]);
  }
  const tuft=plant.build('Carried rushes',{side:DoubleSide});
  face.add(tuft);
  const pivot=v(1.037,1.146,1.224);
  const up=v(), shift=v(), rotation=new Quaternion(), inverse=new Quaternion();
  const bowls=[-1,1].map(s=>pool(ctx,root,face,geometry,s));
  return {
    reset(){bowls.forEach(p=>p.reset());},
    get spilling(){return bowls.some(p=>p.spilling);},
    update(a,dt,close) {
      tuft.rotation.set(.053*sin(a.time*3.6)-.16*a.thrust,0,.038*sin(a.time*2.7)+.21*a.turn);
      tuft.position.copy(pivot).sub(shift.copy(pivot).applyQuaternion(tuft.quaternion));
      face.getWorldQuaternion(rotation);
      up.set(0,1,0).applyQuaternion(inverse.copy(rotation).invert());
      for(const bowl of bowls) bowl.update(a,dt,up,rotation,close);
    }
  };
}
