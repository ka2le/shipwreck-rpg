import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { finishes } from './outpost/surfaces.js';
import { cargoCase } from './outpost/case.js';
import { relay } from './outpost/relay.js';

// Keep reflections local to issued equipment. The valley illuminates its own
// trees, water and landmarks, including the second view through a portal.
export function arsenal(renderer) {
  const gen=new T.PMREMGenerator(renderer), room=new RoomEnvironment();
  const map=gen.fromScene(room,.03);
  gen.dispose();
  room.dispose();
  function polish(root) {
    root.traverse(o=>{
      for(const m of Array.isArray(o.material)?o.material:[o.material]) {
        if(!m?.isMeshStandardMaterial || m.envMap) continue;
        m.envMap=map.texture;
        m.envMapIntensity=.43;
      }
    });
  }
  // Shared across all nearby squads and retained when a kit is recycled.
  const surfaces=finishes(), long=cargoCase(true), short=cargoCase(false), mast=relay();
  const batches=[];
  function batch({surface,geometry},capacity) {
    const mesh=new T.InstancedMesh(geometry,surfaces.materials[surface],capacity);
    mesh.castShadow=mesh.receiveShadow=surface!=='lens';
    mesh.count=0;
    batches.push(mesh);
    return {surface,mesh};
  }
  function dispose() {
    for(const mesh of batches) mesh.dispose();
    for(const part of [...long.parts,...short.parts,...mast]) part.geometry.dispose();
    surfaces.dispose();
    map.dispose();
  }
  return {polish,batch,long,short,mast,dispose};
}

// Salt-bleached oak, oil-dark walnut and amber timber. The same colours of
// enamel and brass carry across from the chest fittings to the signal cage.
const liveries=[
  {plank:0xba9069,paint:0x397d82},
  {plank:0x9d694b,paint:0x607786},
  {plank:0xa8ac9b,paint:0x904635},
  {plank:0x9f7753,paint:0x4c6768}
];

export function buildPost(scene,finish) {
  const group=new T.Group();
  group.name='stormline-cover';
  scene.add(group);
  const object=new T.Object3D(),color=new T.Color();
  const lod=new T.LOD(),near=new T.Group(),far=new T.Group(),meshes=[];
  lod.addLevel(near,0).addLevel(far,38,.1);
  group.add(lod);
  function batches(parts,capacity,parent=near) {
    return parts.map(part=>{
      const batch=finish.batch(part,capacity);
      (part.distant?far:parent).add(batch.mesh);
      meshes.push(batch.mesh);
      return batch;
    });
  }
  // At most nine footprints and two cases per stack in the assault plans.
  const long=batches(finish.long.parts,18), short=batches(finish.short.parts,18);
  const mast=batches(finish.mast,2,group), light=mast.find(b=>b.surface==='lens').mesh;
  finish.polish(group);

  function instance(parts,colors) {
    object.updateMatrix();
    for(const {mesh,surface} of parts) {
      mesh.setMatrixAt(mesh.count,object.matrix);
      if(colors?.[surface]) mesh.setColorAt(mesh.count,color.setHex(colors[surface]));
      mesh.count++;
    }
  }
  function crate({x,y,z,w,h,d},index) {
    const width=Math.max(w,d), depth=Math.min(w,d);
    const wide=width>depth*1.72;
    const model=wide?finish.long:finish.short, parts=wide?long:short;
    const stack=h>1.6&&!wide ? 2:1, rise=h/stack;
    object.scale.set(width/model.w,rise/model.h,depth/model.d);
    for(let i=0;i<stack;i++) {
      object.position.set(x,y+rise*i,z);
      object.rotation.y=(d>w?Math.PI*.5:0)+((index+i)%3===1?Math.PI:0);
      instance(parts,liveries[(index+i*2)%liveries.length]);
    }
  }
  return {
    place(cover) {
      for(const mesh of meshes) mesh.count=0;
      // Keep the distance test local to this post. Instance transforms
      // stay in world space, just like the ballistic cover footprints.
      if(cover.length) {
        lod.position.copy(cover[2]??cover[0]);
        near.position.copy(lod.position).negate();
        far.position.copy(near.position);
      }
      cover.forEach(crate);
      const posts=cover.slice(2).filter(b=>b.h>1.75);
      object.scale.setScalar(1);
      posts.slice(0,2).forEach(({x,y,z,w,d,h},i)=>{
        object.position.set(x,y+h,z);
        object.rotation.y=(d>w?Math.PI*.5:0)+(i?0:Math.PI);
        instance(mast);
      });
      for(const mesh of meshes) {
        mesh.instanceMatrix.needsUpdate=true;
        if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
        mesh.computeBoundingSphere();
      }
    },
    signal(clear) {
      color.setHex(clear?0x56ffdc:0xff5420);
      for(let i=0;i<light.count;i++) light.setColorAt(i,color);
      if(light.instanceColor) light.instanceColor.needsUpdate=true;
    }
  };
}
