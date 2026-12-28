import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Geo, lerp, sweep } from '../valley-01/util.js';

export const V=T.Vector3;
export const material=(color,options={})=>new T.MeshStandardMaterial({color,...options});
export function group(parent,x=0,y=0,z=0) {
  const part=new T.Group();
  parent.add(part);
  part.position.set(x,y,z);
  return part;
}
export function mesh(parent,mat,geometry,x=0,y=0,z=0) {
  const part=new T.Mesh(geometry,mat);
  parent.add(part);
  part.position.set(x,y,z);
  part.receiveShadow=part.castShadow=!mat.transparent;
  return part;
}
const round=new T.SphereGeometry(1,16,10),small=new T.SphereGeometry(1,9,6);
export function oval(parent,mat,x,y,z,w,h,d,fine=false) {
  const part=mesh(parent,mat,fine?round:small,x,y,z);
  part.scale.set(w,h,d);
  return part;
}
export function stem(parent,mat,points,r0,r1,steps=12,sides=8) {
  const path=new T.CatmullRomCurve3(points.map(p=>new V(...p))).getPoints(steps);
  const g=new Geo();
  sweep(g,path,t=>lerp(r0,r1,t),sides,(t,u)=>[u,t],()=>[]);
  return mesh(parent,mat,g.build());
}

// Only direct children are joined so hinges, feelers and heads can still move.
export function join(parent) {
  const batches=new Map();
  for(const part of parent.children) {
    if(!part.isMesh || part.material.transparent) continue;
    if(!batches.has(part.material)) batches.set(part.material,[]);
    batches.get(part.material).push(part);
  }
  for(const [mat,parts] of batches) {
    if(parts.length<2) continue;
    const buffered=parts.map(part=>{
      part.updateMatrix();
      const g=part.geometry.clone();
      if(!g.index) g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
      return g.applyMatrix4(part.matrix);
    });
    parent.remove(...parts);
    mesh(parent,mat,mergeGeometries(buffered));
  }
}

function softDisc() {
  const texture=document.createElement('canvas'), ctx=texture.getContext('2d');
  texture.width=texture.height=128;
  const g=ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#ffffffcd');g.addColorStop(.21,'#ffffff68');
  g.addColorStop(.5,'#ffffff1d');g.addColorStop(1,'#ffffff00');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  return new T.CanvasTexture(texture);
}
const fade=softDisc();
const shadow=new T.MeshBasicMaterial({map:fade,color:0x100503,transparent:true,depthWrite:false});
export function shade(parent,x,y,z,w,d) {
  mesh(parent,shadow,new T.PlaneGeometry(w,d),x,y,z).rotation.x=-Math.PI/2;
}
export function halo(parent,x,y,z,size,color,opacity=.6) {
  const sprite=new T.Sprite(new T.SpriteMaterial({map:fade,color,opacity,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  sprite.position.set(x,y,z);
  sprite.scale.setScalar(size);
  parent.add(sprite);
  return sprite;
}
