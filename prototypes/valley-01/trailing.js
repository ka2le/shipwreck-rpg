// Young shoots hang from the low limbs. Each swings at its own attachment point.
// A player brushes the stem at head height, so longer shoots sweep farther at the tip.
import * as THREE from 'three';
import { Geo, Rand, TAU, clamp, lerp, sweep } from './util.js';
import { closeUV } from './textures.js';
import { leafBlade, leafyTwig, twig } from './foliage.js';

const DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0);

// Shoots are grown at three natural lengths, [from, to, grown], then stretched slightly to fit.
// A long shoot therefore carries more leaves. It no longer carries bigger ones.
const LENGTHS = [[0, .98, .78], [.98, 1.52, 1.26], [1.52, Infinity, 1.98]];

function shoot(R, length, {gap, rows, sides, laden}) {
  const g = new Geo({aFx:4}), axis = [], dir = new THREE.Vector3();
  const n = Math.max(4, Math.round(length/gap)), arc = R.range(-.05,.05), coil = R.range(4.5,6.5);
  const big = Math.pow(gap/.085, .55); // sparser shoots make up for it with broader leaves
  for (let i=0; i<=n; i++) {
    const t=i/n, kink = i && i<n ? (i&1 ? .0045 : -.0045) : 0; // stems jog a little at every node
    axis.push(new THREE.Vector3(arc*Math.sin(3*t)+kink, -t*length, .03*t*Math.sin(coil*t)+kink));
  }
  twig(g, axis, .0062, .0017, sides, t=>[[0,.3,.62+.3*t,0]]);
  let yaw = R()*TAU;
  for (let k=1; k<=n; k++) {
    const t=k/n, base=axis[k], size=lerp(1,.5,t*t)*(k===1?.8:1);
    yaw += R.range(1.1,1.9);
    for (const turn of [0,Math.PI]) {
      if (R()<.06) continue; // a few are lost to caterpillars
      const a=yaw+turn+R.range(-.35,.35), tilt=R.range(.12,.95)+.35*t, l=R.range(.115,.185)*size*big;
      const cell = t>.82 ? 'leaf2' : R()<lerp(.62,.15,t) ? (R()<.28 ? 'leaf3' : 'leaf1') : 'leaf0';
      const shade=lerp(R()*.7,1,t*t*.8);
      dir.set(Math.cos(a)*Math.cos(tilt), -Math.sin(tilt), Math.sin(a)*Math.cos(tilt));
      leafBlade(g, cell, base, dir, l, l*R.range(.37,.5), rows, {droop:R.range(.15,.5), roll:R.range(-.6,.6), fold:R.range(.04,.16), wave:.04}, u=>[[u*u, shade, .52+.25*t+.23*u, 0]]);
    }
    if (!laden || k<2 || k>=n) continue;
    const a=yaw+Math.PI*.5+R.range(-.4,.4), dx=Math.cos(a), dz=Math.sin(a);
    if (k%3===2) { // side twigs give the shoot a second, finer scale
      leafyTwig(g, R, base, dir.set(dx,-.35,dz), lerp(.26,.13,t)*R.range(.8,1.2), {
        leaves:4, size:.1*size*big, rows, r:.0026, droop:.9, cells:['leaf0','leaf1','leaf2'],
        fx:(v,u,s)=>[[.22*v+.7*u*u, lerp(s*.8,1,t*.5), .56+.2*t+.22*u, 0]],
      });
    } else if (k%4===0) for (const s of [-1,1]) { // hop-like fruit tassels
      const x=dx*s, z=dz*s, drop=R.range(.05,.085);
      const pts=[base.clone(), new THREE.Vector3(base.x+x*.02,base.y-.018,base.z+z*.02), new THREE.Vector3(base.x+x*.03,base.y-.018-drop*.5,base.z+z*.03), new THREE.Vector3(base.x+x*.028,base.y-.018-drop,base.z+z*.028)];
      sweep(g, pts, v=>v<.2 ? .001 : .0085*Math.sin(Math.PI*(.22+.72*v)), 4, (v,u)=>closeUV('wood',u,v), v=>[[.5*v,1,.85,0]]);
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
  const habits=Q.name==='high'?2:1;
  const growth={gap:Q.leafGap||.11, rows:Q.leafRows||2, sides:Q.name==='high'?5:3, laden:Q.name!=='phone'};
  for(const [from,to,grown] of LENGTHS) for(let v=0;v<habits;v++) {
    const group=anchors.filter(({len})=>len>=from && len<to).filter((_,i)=>i%habits===v);
    if(!group.length) continue;
    const geometry=shoot(R,grown,growth);
    const mesh=new THREE.InstancedMesh(geometry,mats.trail,group.length);
    mesh.name='trailing-leaves'; mesh.receiveShadow=true; mesh.renderOrder=1;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Shoots move well beyond their rest bounds on contact.
    mesh.frustumCulled=false;
    const items=group.map(({p,len})=>({
      p,len, x:0,z:0,vx:0,vz:0,phase:R()*TAU,
      twist:new THREE.Quaternion().setFromAxisAngle(UP,R()*TAU),
      scale:new THREE.Vector3(Math.sqrt(len/grown),len/grown,Math.sqrt(len/grown))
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
