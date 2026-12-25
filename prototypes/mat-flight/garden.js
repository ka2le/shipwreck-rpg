// Plants by the hundred. Each kind is one drawing per level of detail and holds only what the camera can see.
import * as THREE from 'three';
import { plantView, STEP } from '../valley-sword-01/environment/vegetation.js';
import { clay } from './clay.js';

const white=new THREE.Color(1,1,1);
export function garden(parent,{thin=1}={}) {
  const kinds=[], view=plantView();
  return {
    // lods: [[geometry, how far it is used in metres], ...], near ones first. The last one sinks into the
    // ground at its far end instead of popping. Returns a function that plants one: (matrix, tint).
    kind(name,lods,{cast=false,...look}={}) {
      const all=[], levels=lods.map(([geometry,to],i)=>{
        const end=to*(cast ? 1 : thin), last=i===lods.length-1;
        if(!geometry.boundingSphere) geometry.computeBoundingSphere();
        const {center,radius}=geometry.boundingSphere;
        return {geometry,end,size:center.length()+radius,material:clay({...look,reach:last ? [end*.8,end] : [1e5,2e5]})};
      });
      kinds.push({name,cast,all,levels});
      return (matrix,tint=white)=>{ all.push({matrix,tint:tint.isColor ? tint : new THREE.Color(tint),scale:matrix.getMaxScaleOnAxis()}); };
    },
    finish() {
      for(const kind of kinds) for(const level of kind.levels) {
        const m=level.mesh=new THREE.InstancedMesh(level.geometry,level.material,Math.max(1,kind.all.length));
        m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1,kind.all.length)*3).fill(1),3);
        m.name='garden-'+kind.name;
        m.castShadow=kind.cast;
        m.receiveShadow=true;
        m.frustumCulled=m.matrixAutoUpdate=false;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.instanceColor.setUsage(THREE.DynamicDrawUsage);
        m.count=0;
        parent.add(m);
      }
      return (camera,force)=>{
        if(!view.update(camera.position,camera,force)) return;
        const {x,z}=camera.position;
        for(const {cast,all,levels} of kinds) {
          for(const {mesh} of levels) mesh.count=0;
          for(const {matrix,tint,scale} of all) {
            const e=matrix.elements, d=Math.hypot(e[12]-x,e[14]-z);
            const level=levels.find(l=>d<l.end+STEP && (l===levels.at(-1) || d<l.end));
            if(!level) continue;
            // What stands close by throws its shadow into the picture even from behind the camera.
            if(!(cast && d<26) && !view.includes(e[12],e[13],e[14],level.size*scale)) continue;
            const {mesh}=level;
            tint.toArray(mesh.instanceColor.array,mesh.count*3);
            mesh.setMatrixAt(mesh.count++,matrix);
          }
          for(const {mesh} of levels) {
            mesh.visible=mesh.count>0;
            if(!mesh.count) continue;
            for(const [a,n] of [[mesh.instanceMatrix,16],[mesh.instanceColor,3]]) { a.clearUpdateRanges(); a.addUpdateRange(0,mesh.count*n); a.needsUpdate=true; }
          }
        }
      };
    }
  };
}

export function plantBatches(group,batches) {
  for(const b of batches) {
    const m=b.mesh=new THREE.InstancedMesh(b.geometry,b.material,b.matrices.length);
    m.name='flight-'+b.name;
    m.castShadow=b.cast;
    m.receiveShadow=true;
    m.matrixAutoUpdate=false;
    m.frustumCulled=false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
  }
  const view=plantView();
  return camera=>{
    if(!view.update(camera.position,camera)) return;
    const {x,z}=camera.position;
    for(const b of batches){
      const mesh=b.mesh;
      mesh.count=0;
      for(const m of b.matrices){
        const dx=m.elements[12]-x, dz=m.elements[14]-z;
        if(dx*dx+dz*dz>(b.reach+STEP)**2) continue;
        if(!b.cast && !view.includes(m.elements[12],m.elements[13],m.elements[14],b.radius*m.getMaxScaleOnAxis()+.5)) continue;
        mesh.setMatrixAt(mesh.count++,m);
      }
      mesh.visible=mesh.count>0;
      if(mesh.count){
        const buffer=mesh.instanceMatrix;
        buffer.clearUpdateRanges();
        buffer.addUpdateRange(0,mesh.count*16);
        buffer.needsUpdate=true;
      }
    }
  };
}
