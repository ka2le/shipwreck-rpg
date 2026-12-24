import { MathUtils, Vector3 } from 'three';
import { makeHabitats } from '../../living-grove-01/wildlife/habitats.js';

// Set the bulb into the bank, leaving the worn centre of the trail clear.
// The open outer leaf reaches 0.556 m in the original GLB.
export const scale = 5.85;
export const clearance = .557*scale + .24;

// The same bed is replanted as we stream between distant sites. Tilt it
// to the average bank slope, then tuck the outer edge under the terrain.
export function bloomBed(pad,terrain) {
  const soil = pad.getObjectByName('bloom ground').geometry;
  soil.scale(scale/1.18, 1, scale/1.18);
  const {position:p, color}=soil.attributes;
  const rim=[], v=new Vector3(), up=new Vector3(0,1,0);
  for (let i=0; i<p.count; i++) {
    const r=Math.hypot(p.getX(i),p.getZ(i));
    const shade=.52+.48*MathUtils.smoothstep(r, .38*scale, .55*scale);
    color.setXYZ(i, color.getX(i)*shade, color.getY(i)*shade, color.getZ(i)*shade);
    if (r>.47*scale) rim.push({i,y:p.getY(i),w:MathUtils.smoothstep(r,.47*scale,clearance+.14)});
  }
  return function plant(x,z,yaw) {
    const h=terrain.height, r=scale*.5;
    const normal=new Vector3(h(x-r,z)-h(x+r,z),2*r,h(x,z-r)-h(x,z+r)).normalize();
    pad.quaternion.setFromUnitVectors(up,normal);
    pad.rotateY(yaw);
    pad.position.set(x,h(x,z)+.025,z);
    pad.updateMatrixWorld(true);
    for (const {i,y,w} of rim) {
      p.setY(i,y);
      v.fromBufferAttribute(p,i).applyMatrix4(pad.matrixWorld);
      p.setY(i,y+w*(Math.min(0,h(v.x,v.z)-v.y)-.23));
    }
    p.needsUpdate=true;
    soil.computeVertexNormals();
    soil.computeBoundingSphere();
  };
}

export function plantBloom(options) {
  const ground = makeHabitats({...options, residentPads:['bloom']});
  const pad = ground.pads.bloom;
  bloomBed(pad,options.terrain)(8.9,-31.55,2.38);
  const {x,z} = pad.position;

  function constrain(px,pz) {
    const dx=px-x, dz=pz-z, d=Math.hypot(dx,dz);
    if (d>=clearance) return {x:px,z:pz};
    if (d<1e-5) return {x:x-clearance,z};
    return {x:x+dx*clearance/d, z:z+dz*clearance/d};
  }

  return {pad, constrain, dispose:ground.dispose};
}
