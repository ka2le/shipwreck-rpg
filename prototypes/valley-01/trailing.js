// Young shoots hang from the low limbs. Each swings at its own attachment point.
// A player brushes the stem at head height, so longer shoots sweep farther at the tip.
import * as THREE from 'three';
import { Geo, Rand, TAU, clamp, sweep } from './util.js';
import { cellUV } from './textures.js';

const DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0);

function shoot(R, pairs, rows) {
  const g = new Geo({aFx:4});
  const axis = [], arc = R.range(-.055,.055);
  for (let i=0; i<=pairs; i++) {
    const t=i/pairs;
    axis.push(new THREE.Vector3(arc*Math.sin(3*t), -t, .023*Math.sin(7*t)));
  }
  sweep(g,axis,t=>.0058-.004*t,4,()=>cellUV('twig',.5,.5),t=>[[0,.5,.75+.22*t,0]]);
  let yaw = R()*TAU;
  for (let k=1; k<=pairs; k++) {
    const t=k/pairs, base=axis[k];
    yaw+=R.range(.36,.98);
    for (const sign of [-1,1]) {
      const a=yaw+sign*R.range(1.05,1.66);
      const dx=Math.cos(a), dz=Math.sin(a);
      const l=R.range(.16,.27)*(1-.45*t*t), w=l*R.range(.14,.26);
      const tilt=R.range(-.18,.85)+.32*t, roll=R.range(-.75,.75);
      const shade=R(), cell=R()<.52?'leafA':'leafB', start=g.count;
      for(let j=0; j<=rows; j++) {
        const u=j/rows, pitch=tilt+.96*u, reach=l*u*Math.cos(tilt+.48*u);
        for(const side of [-1,0,1]) {
          const fold=side*(roll+.19*u)+Math.abs(side)*.26;
          const across=side*w*Math.cos(roll);
          const x=base.x+reach*dx-dz*across, z=base.z+reach*dz+dx*across;
          const y=base.y-l*u*Math.sin(tilt+.48*u)+fold*w;
          const normal=new THREE.Vector3(dx*Math.sin(pitch)+dz*fold,Math.cos(pitch)+.24,dz*Math.sin(pitch)-dx*fold).normalize();
          g.v(x,y,z,normal.x,normal.y,normal.z,...cellUV(cell,(side+1)/2,u),[u*u, shade, .52+.25*t+.23*u, 0]);
        }
      }
      for(let j=0; j<rows; j++) for(let c=0; c<2; c++) {
        const n=start+j*3+c;
        g.tri(n,n+1,n+3); g.tri(n+1,n+4,n+3);
      }
    }
  }
  return g.build();
}

// The displacement is the horizontal component of a unit vector pointing down the stem.
// A damped spring returns it to vertical once it slips past the shoulder.
export function swing(s,dt,eye) {
  const dx=s.p.x-eye.x, dz=s.p.z-eye.z, dist=Math.hypot(dx,dz);
  const height=s.p.y-eye.y, reach=clamp(height-.13,.22,s.len);
  let impact=0;
  const count=Math.ceil(dt*90);
  for (let i=0; i<count; i++) {
    const h=dt/count;
    s.vx-=(s.x*32+s.vx*4.8)*h;
    s.vz-=(s.z*32+s.vz*4.8)*h;
    s.x+=s.vx*h; s.z+=s.vz*h;
    if (height>0 && height<s.len+.23 && dist<reach+.6) {
      // Allow the point of contact to slide along the branch as it lifts.
      const drop=Math.sqrt(Math.max(.12,1-s.x*s.x-s.z*s.z));
      const arm=Math.min(s.len,reach/drop);
      const x=dx+s.x*arm, z=dz+s.z*arm;
      const d=Math.hypot(x,z), gap=.45-d;
      if(gap>0 && height-s.len*drop<.23) {
        const nx=d>.001?x/d:1, nz=d>.001?z/d:0;
        const push=Math.min(gap/arm,4*h);
        s.x+=nx*push; s.z+=nz*push;
        const impulse=clamp(push/h-(s.vx*nx+s.vz*nz),0,3.8);
        s.vx+=nx*impulse; s.vz+=nz*impulse;
        impact=Math.max(impact,push/h);
      }
    }
    const offset=Math.hypot(s.x,s.z);
    if(offset>.85) {
      s.x*=.85/offset; s.z*=.85/offset;
      s.vx*=.55; s.vz*=.55;
    }
  }
  return Math.min(impact*.4,1);
}

export function buildTrails({root,seed,Q,mats},anchors) {
  const R=Rand(seed+650), batches=[], states=[];
  const transform=new THREE.Matrix4(), rotation=new THREE.Quaternion(), dir=new THREE.Vector3();
  const variants=Q.name==='phone'?2:3;
  for(let v=0;v<variants;v++) {
    const group=anchors.filter((_,i)=>i%variants===v);
    if(!group.length) continue;
    const geometry=shoot(R,Q.leafPairs+v,Q.name==='high'?3:2);
    const mesh=new THREE.InstancedMesh(geometry,mats.trail,group.length);
    mesh.name='trailing-leaves'; mesh.receiveShadow=true; mesh.renderOrder=1;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Shoots move well beyond their rest bounds on contact.
    mesh.frustumCulled=false;
    const items=group.map(({p,len})=>({
      p,len, x:0,z:0,vx:0,vz:0,phase:R()*TAU,
      twist:new THREE.Quaternion().setFromAxisAngle(UP,R()*TAU),
      scale:new THREE.Vector3(Math.sqrt(len),len,Math.sqrt(len))
    }));
    states.push(...items);
    batches.push({mesh,items});
    root.add(mesh);
  }
  return {
    states,contact:0,
    update(time,dt,eye) {
      let contact=0;
      for(const {mesh,items} of batches) {
        for(let i=0;i<items.length;i++) {
          const s=items[i];
          contact=Math.max(contact,swing(s,dt,eye));
          const gust=.041*Math.sin(time*1.14+s.p.x*.8+s.p.z*.34)+.018*Math.cos(time*2.7+s.phase);
          dir.set(s.x+gust,0,s.z+.62*gust);
          dir.y=-Math.sqrt(1-dir.lengthSq());
          rotation.setFromUnitVectors(DOWN,dir).multiply(s.twist);
          mesh.setMatrixAt(i,transform.compose(s.p,rotation,s.scale));
        }
        mesh.instanceMatrix.needsUpdate=true;
      }
      this.contact=Math.max(contact,this.contact*Math.exp(-dt*6));
    }
  };
}
