// A high sun behind the pilot's shoulder, so the friends fly towards the lit side of everything, with soft
// shadows that travel along. Sky and bounced light fill the shade until nothing in it looks murky.
import * as THREE from 'three';
import { shadowTravel } from '../valley-sword-01/environment/grove.js';

const V=THREE.Vector3;
export function daylight(scene,{renderer,shared},{from,color='#fff1d2',sun=3.3,sky='#d6efff',ground='#b9d98a',fill=2.5,shade=.55,size=1024}) {
  const light=new THREE.DirectionalLight(color,sun), dir=new V(...from).normalize();
  const middle=new V(0,0,-1), right=new V(0,1,0).cross(dir).normalize(), up=dir.clone().cross(right), p=new V(), c=light.shadow.camera;
  light.position.copy(middle).addScaledVector(dir,70);
  light.target.position.copy(middle);
  // One map, fitted to the same block of land as the valley's own.
  let l=1e9, r=-1e9, b=1e9, t=-1e9;
  for(const x of [-17,17]) for(const y of [-1,9]) for(const z of [-23,21]) {
    p.set(x,y,z).sub(light.position);
    l=Math.min(l,p.dot(right)); r=Math.max(r,p.dot(right)); b=Math.min(b,p.dot(up)); t=Math.max(t,p.dot(up));
  }
  Object.assign(c,{left:l,right:r,bottom:b,top:t,near:4,far:125});
  c.updateProjectionMatrix();
  light.castShadow=true;
  light.shadow.mapSize.set(size,size);
  light.shadow.bias=-.0008;
  light.shadow.normalBias=.06;
  light.shadow.radius=2.2;
  light.shadow.intensity=shade;
  const air=new THREE.HemisphereLight(sky,ground,fill);
  scene.add(light,light.target,air);
  const travel=shadowTravel(light,renderer,shared);
  return {light,air,dir,update:(eye,dt)=>travel.update(eye,dt)};
}
