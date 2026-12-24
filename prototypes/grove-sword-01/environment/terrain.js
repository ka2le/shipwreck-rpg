// Match Living Grove's paths for planting and shading. Its terrain and
// collision solver remain the single source of every playable position.
import * as THREE from 'three';
import { clamp, curve, lerp, smooth } from '../../valley-01/util.js';
import { waterY } from '../../living-grove-01/landscape/terrain.js';
export { waterY, habitats, lowerTerrain } from '../../living-grove-01/landscape/terrain.js';
import { ecology, woodFloor } from './soil.js';

const shoreTrail = [
  [2.77,-18], [2.78,-23.5], [2.42,-26.2], [3.65,-29.4], [4.25,-32],
  [5.4,-34.9], [7.6,-37.4], [8.52,-40.7], [7.97,-43.6], [6.8,-46.5],
  [4.56,-49.3], [3.75,-52.7], [1.32,-54.6], [-3.1,-54.9],
  [-7.65,-56.2], [-10,-55.65], [-14.14,-55.5], [-16.95,-57.7],
  [-17.32,-61.1], [-15.34,-64.7], [-11.4,-66.1], [-8.35,-68.5],
];
const hillTrail = [
  [2.42,-26.2], [-1.25,-28.3], [-3.76,-31.45], [-6.65,-33.5],
  [-8.2,-37.3], [-10.65,-41.3], [-9.81,-44.3], [-7.32,-47.6],
  [-6.6,-50.5], [-7.65,-56.2],
];
export const routes = [shoreTrail, hillTrail];

const floor = curve([
  [-19,.53], [-21,-.08], [-24,-1.24], [-27,-2.36], [-32,-4.25],
  [-37,-6.0], [-41,-6.62], [-46,-7.16], [-51,-7.9], [-55,-8.32],
  [-62,-8.74], [-67,-9.6], [-71,-11.1], [-82,-17], [-98,-22],
]);
export const valleyFloor = floor;

// Continue from the exact vertices of the old lip. Warp into a second dense
// grid under the walk and return to widely spaced samples on the far slopes.
export function extendGround({root,terrain,noise,Q,mats,tex}, original) {
  const old=original.geometry, p=old.attributes.position, a=old.attributes.aGround;
  const nx=Q.gx, w=nx+1;
  let row=0;
  while(p.getZ(row*w)<-19.36) row++;
  const split=row*w, seam=p.getZ(split), step=Q.name==='high'?.265:Q.name==='low'?.36:.49;
  const near=Math.ceil((74+seam)/step), nz=near+24;
  const pos=[], ground=[], floorInfo=[], index=[], soil=ecology(terrain,noise,floor);
  for(let j=0;j<=nz;j++){
    // Reach below the first ring of the moving mountains even as the last
    // overlook comes into view. The old 177 m mesh ended short of that ring.
    const z=j<=near ? lerp(seam,-74,j/near) : -74-step*(j-near)-(262-24*step)*((j-near)/24)**2.4;
    for(let i=0;i<=nx;i++) {
      const k=j*w+i, o=split+i, u=i/nx*2-1;
      if(j===0) {
        pos.push(p.getX(o),p.getY(o),seam);
        ground.push(a.getX(o),a.getY(o),a.getZ(o),a.getW(o)); floorInfo.push(9,0,0,0); continue;
      }
      const x=lerp(p.getX(o),u*29+106*u**9,smooth(0,5,seam-z));
      const y=terrain.height(x,z);
      pos.push(x,y,z);
      const {d,trunk,q,path,moist,needles,gravel,drift}=soil(x,z,y), grown=smooth(-19.6,-24,z);
      const bank=smooth(1.32,.90,q);
      const wet=.27+.16*noise.n2(x*.42,z*.4)+bank*.55+(moist-.47)*.3*grown;
      const moss=clamp(.43+.51*noise.n2(x*.14+2,z*.13-6)+.25*smooth(3,.3,trunk)-.68*path+((moist-.5)*.4-needles*.42)*grown,0,1);
      const ao=(1-.57*Math.exp(-((Math.max(0,trunk)/.85)**2)))*(1-.18*smooth(1,5,d));
      ground.push(path,wet,moss,ao); floorInfo.push(q,gravel,needles,drift);
      if(i) index.push(k-w-1,k-w,k-1,k-1,k-w,k);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('aGround',new THREE.Float32BufferAttribute(ground,4));
  geometry.setAttribute('aFloor',new THREE.Float32BufferAttribute(floorInfo,4)); // pond, gravel, needles, drifted leaves
  geometry.setIndex(index); geometry.computeVertexNormals();
  for(let i=0;i<=nx;i++) {
    const n=old.attributes.normal;
    geometry.attributes.normal.setXYZ(i,n.getX(split+i),n.getY(split+i),n.getZ(split+i));
  }
  const mesh=new THREE.Mesh(geometry,woodFloor(mats.ground,tex,waterY,Q.name!=='phone'));
  mesh.name='scree-and-shore'; mesh.receiveShadow=true; mesh.renderOrder=2;
  root.add(mesh);
  const cut=row*nx*6;
  return revealed=>old.setDrawRange(revealed?cut:0,old.index.count-(revealed?cut:0));
}
