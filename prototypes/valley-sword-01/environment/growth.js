import * as THREE from 'three';
import { TAU, Rand, place, chunked } from '../../valley-01/util.js';
import { waterY } from './terrain.js';
import { KIN } from './flora.js';
import { kin, melt } from './leaf.js';
import { stoneShape } from './valley/mineral.js';

const V = THREE.Vector3;
const reach = {
  'moss-cushions':14, 'fallen-leaves':19, grass:26, sorrel:19,
  'fern-close':19, 'shrub-close':22, 'limb-ferns':22, 'weeping-sprays':24,
  'moonbell':24, mushrooms:17, crosier:20, fungus:18, silverwort:24,
  fern:30, 'fern-far':43, shrub:44, hanging:42, 'sticks':18,
};
// Metres of water that a plant will stand in.
const wades = { horsetail:.2, sedge:.09, kingcup:.05 };

// The main forest already grew real leaves, grass, little fungi, etc. Replant
// those exact meshes, with their wind and texture uniforms, in local batches.
// Species from flora.js join them. A fern or a shrub is planted once and drawn
// by whichever of its models suits the distance. open() keeps newer trails
// clear without changing a single random draw, so all else stays in place.
export function nursery({root,terrain,noise,flex,seed,Q,open=()=>false}, source, flora={}) {
  const R=Rand(seed*71+90), batches=new Map(), up=new V();
  for(const item of source.children) {
    if(!item.isInstancedMesh) continue;
    if(!batches.has(item.name)) batches.set(item.name,[]);
    const variants=batches.get(item.name);
    if(!variants.some(it=>it.geometry===item.geometry)) {
      variants.push({geometry:item.geometry, material:item.material, items:[], cast:item.castShadow, order:item.renderOrder});
    }
  }
  const chips=batches.get('stone')[0].geometry.hasAttribute('aFault')
    ? stoneShape(noise,seed+83,5,8) : new THREE.IcosahedronGeometry(1,1);
  batches.set('gravel',[{geometry:chips,material:batches.get('stone')[0].material,items:[],cast:false,order:1}]);
  for(const [name,{cast,variants}] of Object.entries(flora)) {
    batches.set(name,variants.map(v=>({...v,items:[],cast,order:1})));
  }
  const [near,middle]=Q.name==='high'?[14,24]:Q.name==='phone'?[5.5,11]:[9.5,17], far=Q.name==='phone'?.82:1;
  const levels={ ferns:[['fern-close',near],['fern',middle],['fern-far',38*far]], shrubs:[['shrub-close',near],['shrub',44*far]] };
  // The same material with a distance of its own. Meshes that ask for the same one share it.
  const made=new Map(), relative=(base,id,make)=>{ const k=id+base.uuid; if(!made.has(k)) made.set(k,make(base)); return made.get(k); };
  for(const [name,steps] of Object.entries(levels)) { // each model keeps the whole list
    let from=0;
    for(const [model,to] of steps) {
      if(!batches.has(model)) continue; // Light has no leaflet ferns
      // The next model fills in leaf by leaf inside the last metres of this one, which lets go only when that
      // is done. range is what has to be submitted for it.
      const last=to>=38*far, limits={ fade:last?[to*.7,to-.6,1.2]:[to-1,to+.6,1.2], near:from?[from-2.6,from-1]:undefined };
      batches.set(`${name}-${model}`,batches.get(model).map(v=>({...v,items:[],material:relative(v.material,name+model,m=>kin(m,limits)),
        cast:v.cast||model==='fern-far'&&Q.name!=='phone',range:[from?from-4.4:0,last?to:to+1.1]})));
      from=to;
    }
  }
  // What has no distance of its own thins out before prune() puts its whole batch away.
  for(const [name,variants] of batches) {
    const r=(reach[name]||0)*far;
    if(name==='gravel') for(const v of variants) v.material=relative(v.material,name,m=>melt(m,[10.5,16,4]));
    else if(r && !flora[name]) for(const v of variants) {
      const key=v.material.customProgramCacheKey();
      if(key.includes('leaf-') && (name==='sticks' || !/leaf-\w+-\w+-true/.test(key))) v.material=relative(v.material,name,m=>kin(m,{fade:[r*.66,r-.5,Math.min(4,r*.18)]}));
    }
  }
  function put(name,m,variant=0) {
    const item={x:m.elements[12],z:m.elements[14],m};
    if(levels[name]) {
      for(const [model] of levels[name]) {
        const variants=batches.get(`${name}-${model}`);
        if(variants) variants[variant%variants.length].items.push(item);
      }
      return;
    }
    const variants=batches.get(name) || batches.get(KIN[name]);
    if(!variants) return; // Several small species are absent on Light.
    variants[variant%variants.length].items.push(item);
  }
  function plant(name,x,z,s,align=.45,cover=0) {
    const y=terrain.height(x,z);
    if(y<waterY-(wades[name]||.04) && terrain.pond(x,z)<1.02) return false;
    if(terrain.gap(x,z)<s*.45 || terrain.blocked(x,z,.035)) return false;
    if(name==='fern-close' && !batches.has(name)) name='fern';
    const m=place(x,y-.025*s,z,R()*TAU,s, terrain.normal(x,z,up),align,s*R.range(.85,1.14)), variant=Math.floor(R()*6);
    if(open(x,z,.05+.35*s)) return true;
    put(name,m,variant);
    if(cover) flex.addCover(x,z,s*.66,cover);
    return true;
  }
  function stone(x,z,r,h,depth=r,angle=0,base=terrain.height(x,z)) {
    const variant=Math.floor(R()*3);
    if(r>.2 && open(x,z,r+.6)) { // worn down to something a foot can rest on
      const k=.17/r;
      put('gravel',place(x,base,z,angle,.17,null,0,Math.min(h*k,.1),depth*k),variant);
      return;
    }
    put(r<.29?'gravel':'stone',place(x,base+.14*h,z,angle,r,null,0,h,depth),variant);
    if(h>.39) terrain.solid(x,z,Math.min(r,depth)*.91);
  }
  function finish() {
    for(const [name,variants] of batches) {
      const own=flora[name];
      for(const {geometry,material,items,cast,order,range} of variants) {
        if(!items.length) continue;
        const from=root.children.length;
        // One draw is cheaper than several half-empty ones while a species stays light. prune() keeps
        // the plants out of reach from being submitted at all.
        const light=own && items.length*geometry.index.count/3<70000;
        const cell=own ? own.cell*1.5 : range ? 17 : name==='valley-forest' ? 125 : reach[name] ? 15 : 22;
        chunked(root,geometry,material,light?items.map(({m})=>({m,x:0,z:0})):items,cell,{name,cast,order});
        for(const mesh of root.children.slice(from)) {
          if(own) mesh.userData.range=[0,own.reach+.9];
          else if(range) mesh.userData.range=range;
        }
      }
    }
  }
  return {put,plant,stone,finish};
}

// The first wood is planted from one random stream. A tree that stands in a newer trail is left out with
// its crown and its solid. Every other tree keeps its place. The cards that stood in for the slope below
// the overlook go as well, because that slope is real now.
export function openWay(stock, terrain, open) {
  let felled=false;
  return {
    stock:{...stock, put(name,m,variant) {
      if(name==='valley-forest') return;
      if(name==='forest-trunks') felled=open(m.elements[12],m.elements[14],1.7);
      if(!felled || name!=='forest-trunks' && name!=='canopy') stock.put(name,m,variant);
    }},
    terrain:{...terrain, solid(x,z,r,tree) { if(!felled || !tree) terrain.solid(x,z,r,tree); }},
  };
}

// Submit only what can be seen from here. Leaves come and go in the shader (leaf.js). A plant is dropped once
// the last of its leaves has gone, and one with several models is drawn by those that show at its distance.
export function prune(children,Q) {
  const factor=Q.name==='phone'?.82:1, list=[], sets=[];
  const fades={'moss-cushions':Q.fadeMoss[1],grass:Q.fadeGrass[1],sorrel:Q.fadeSmall[1],
    'fallen-leaves':Q.fadeSmall[1],gravel:16};
  for(const mesh of children) {
    if(!mesh.isInstancedMesh || !mesh.boundingSphere) continue;
    const {center,radius}=mesh.boundingSphere;
    const range=mesh.userData.range || fades[mesh.name] && [0,fades[mesh.name]+.9];
    if(range) {
      const [from,to]=range, source=mesh.instanceMatrix.array.slice(), n=source.length/16;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      sets.push({mesh,center,max:(to+radius+1)**2,source,low:from*from,high:to*to,indices:new Int32Array(n).fill(-1)});
      continue;
    }
    if(!reach[mesh.name]) continue;
    // The projected shadows are static, so small plants already faded to
    // nothing don't have to be submitted on every walk or discovery.
    list.push({mesh,center,max:(radius+reach[mesh.name]*factor)**2});
  }
  function pack(set,x,z) {
    const {mesh,center,max,source,low,high,indices}=set, target=mesh.instanceMatrix.array;
    let n=0, changed=false;
    if((x-center.x)**2+(z-center.z)**2<=max) for(let i=0;i<indices.length;i++) {
      const d=(source[i*16+12]-x)**2+(source[i*16+14]-z)**2;
      if(d<low || d>=high) continue;
      if(indices[n]!==i) {
        indices[n]=i;
        target.set(source.subarray(i*16,i*16+16),n*16);
        changed=true;
      }
      n++;
    }
    mesh.visible=n>0; mesh.count=n;
    if(changed) mesh.instanceMatrix.needsUpdate=true;
  }
  // Change models together, including during fast sideways movement.
  // The guard band keeps the next half metre ready while stationary.
  let lastX=Infinity, lastZ=Infinity;
  return eye=>{
    for(const {mesh,center,max} of list) {
      mesh.visible=(eye.x-center.x)**2+(eye.z-center.z)**2<=max;
    }
    const moved=(eye.x-lastX)**2+(eye.z-lastZ)**2;
    if(moved<.25) return;
    lastX=eye.x; lastZ=eye.z;
    for (const set of sets) pack(set,lastX,lastZ);
  };
}

// Each frame the shared swing simulation rewrites all shoot transforms.
// Check the actual moving bounds then compact only this frame's draw list.
// Every stem keeps its own spring state even when behind the player.
export function visibleShoots(root) {
  const shoots=root.children.filter(m=>m.name==='trailing-leaves');
  const matrix=new THREE.Matrix4(), bounds=new THREE.Sphere();
  return frustum=>{
    for(const mesh of shoots) {
      const {array,count}=mesh.instanceMatrix;
      let n=0;
      for(let i=0;i<count;i++) {
        matrix.fromArray(array,16*i);
        bounds.copy(mesh.geometry.boundingSphere).applyMatrix4(matrix);
        bounds.radius+=.08;
        if(!frustum.intersectsSphere(bounds)) continue;
        if(n!==i) array.copyWithin(n*16,i*16,i*16+16);
        n++;
      }
      mesh.count=n; mesh.visible=n>0;
    }
  };
}

// A second generation of trees below the lip leans out over the clearing.
// The final pair shelter a path behind the steam vents.
export const ancients = [
  [-6.6,-25.5,.87,12.0,  1.8,-28.3],
  [10.6,-26.7,.76,11.4,  3.2,-27.9],
  [-2.4,-36.4,.89,7.2,  6.7,-35.3],
  [-13.6,-38.7,1.31,18, -7.5,-39.4],
  [-4.5,-44.6,.93,11.2, -8.7,-46.5],
  [10.5,-51.8,1.18,10.7, 5.2,-47.3],
  [-12.4,-50.5,.82,13.8,-7.8,-52.4],
  [-4.35,-61.1,.94,12.4,-3.3,-55],
  [-20.5,-61.4,1.14,17, -16.3,-62.9],
];
