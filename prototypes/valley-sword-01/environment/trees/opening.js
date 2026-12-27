import * as THREE from 'three';
import { HEROES } from '../../../valley-01/layout.js';
import { ancients } from '../growth.js';
import { groveTrees } from './species.js';

// The first wood has a hand-cut window toward the snowy ridge. The trees
// below its lip become visible on the descent, at the same time as the land.
export function opening(art) {
  const row=()=>({x:[],y:[],z:[],a:[],s:[],h:[],tall:[],form:[],leanX:[],leanZ:[]});
  const rows=art.rows={always:row(),upper:row(),lower:row(),stand:row()};
  function put(list,k,x,y,z,yaw,s,h,lx=0,lz=0){
    list.x.push(x);list.y.push(y);list.z.push(z);list.a.push(yaw);
    list.s.push(s);list.tall.push(h);list.form.push(k);
    list.h.push(Math.abs(Math.sin(x*11+z*13)));
    list.leanX.push(lx);list.leanZ.push(lz);
  }
  function background(m,v,lower=false) {
    const e=m.elements,x=e[12],z=e[14];
    const list=lower?rows.lower:(z< -20.5 && Math.abs(x)<38)?rows.upper:rows.always;
    put(list,groveTrees[v],x,e[13],z,Math.atan2(-e[2],e[0]),Math.hypot(e[0],e[2]),e[5]);
  }
  return {
    background,
    slender(x,y,z,r,h,lx,lz) {
      put(rows.always,9,x,y,z,x*2.39+z,r/.32,h/13,lx/h,lz/h);
    },
    branch:(i,shared)=>art.branch(i,shared),
    trim:visibleBranches,
    ridge(stock){
      let outlying=false;
      return {...stock,put(name,m,v){
        if(name==='forest-trunks'){ outlying=true;background(m,v,true);return; }
        if(outlying && name==='canopy')return;
        stock.put(name,m,v);
      }};
    },
    landmarks(terrain) {
      for(const {x,z,H} of HEROES)put(rows.stand,10,x,terrain.height(x,z),z,x,1.18,H/16);
      for(const [x,z,,h] of ancients)put(rows.stand,10,x,terrain.height(x,z),z,z,1.13,h/16);
    }
  };
}

// Each old tree carries hundreds of separate hanging sprays. Most are above
// the camera. Draw only the visible subset, keep every one for sunlight.
// The lip can replace a batch on descent or return, so watch for a fresh
// source instead of assuming that it always has its initial length.
function visibleBranches(upper,lower) {
  const matrix=new THREE.Matrix4();
  const batches=[...upper.children,...lower.children].filter(m=>m.name==='canopy')
    .map(mesh=>({mesh,version:-1,full:new Float32Array(mesh.instanceMatrix.array.length),
      order:new Int32Array(mesh.instanceMatrix.count),bounds:[]}));
  return {
    // sway is how far a storm can carry a spray from where it hangs, in metres.
    update(frustum,sway=0) {
      for(const p of frustum.planes)p.constant+=sway;
      for(const b of batches) {
        const {mesh,full,order,bounds}=b, m=mesh.instanceMatrix;
        if(!mesh.parent.visible)continue;
        if(b.version!==m.version) {
          full.set(m.array);b.n=mesh.count;
          order.fill(-1);
          const g=mesh.geometry;
          if(!g.boundingSphere)g.computeBoundingSphere();
          for(let i=0;i<b.n;i++) {
            const s=bounds[i]??=new THREE.Sphere();
            s.copy(g.boundingSphere).applyMatrix4(matrix.fromArray(full,i*16));
            s.radius+=.35;
          }
        }
        let front=0,back=b.n,dirty=false;
        for(let i=0;i<b.n;i++) {
          const at=frustum.intersectsSphere(bounds[i])?front++:--back;
          if(order[at]===i)continue;
          order[at]=i;
          m.array.set(full.subarray(i*16,i*16+16),at*16);
          dirty=true;
        }
        mesh.count=front;mesh.visible=front>0;
        if(dirty)m.needsUpdate=true;
        b.version=m.version;
      }
      for(const p of frustum.planes)p.constant-=sway;
    },
    stage(hold) {
      for(const b of batches)if(b.n) {
        hold(b.mesh,'visible',true);hold(b.mesh,'count',b.n);
      }
    }
  };
}
