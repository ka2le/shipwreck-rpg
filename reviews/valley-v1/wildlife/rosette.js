import { MathUtils } from 'three';
import { makeHabitats } from '../../../prototypes/living-grove-01/wildlife/habitats.js';

// Set the bulb into the bank, leaving the worn centre of the trail clear.
// The open outer leaf reaches 0.556 m in the original GLB.
export const scale = 4.05;
export const clearance = .557*scale + .24;

export function plantBloom(options) {
  const ground = makeHabitats({...options, residentPads:['bloom']});
  const pad = ground.pads.bloom;
  pad.position.x += 1.1;
  pad.position.z += .15;
  pad.rotation.y = 2.45; // bill in profile against the falls, clear of the sword
  const {x,y,z} = pad.position;

  // Hold a level bed under the nine fixed leaves. Bury its ragged edge
  // in the downslope so the soil never overhangs the bank.
  const soil = pad.getObjectByName('bloom ground').geometry;
  soil.scale(scale/1.18, 1, scale/1.18);
  const {position:p, color} = soil.attributes;
  const c = Math.cos(pad.rotation.y), s = Math.sin(pad.rotation.y);
  for (let i=0; i<p.count; i++) {
    const u=p.getX(i), v=p.getZ(i);
    const r=Math.hypot(u,v);
    // The rosette shades the ground even when the bill is folded away.
    const shade=.52+.48*MathUtils.smoothstep(r, .38*scale, .55*scale);
    color.setXYZ(i, color.getX(i)*shade, color.getY(i)*shade, color.getZ(i)*shade);
    if (r<.51*scale) continue;
    const edge=.52*scale+.19*options.noise.n2(3.1*u,3.1*v);
    const rim=MathUtils.smoothstep(r, edge, edge+.52);
    if (!rim) continue;
    const slope=options.terrain.height(x+c*u+s*v, z+c*v-s*u)-y;
    p.setY(i, p.getY(i) + rim*(Math.min(0,slope)-.12));
  }
  soil.computeVertexNormals();
  pad.updateMatrixWorld(true);

  function constrain(px,pz) {
    const dx=px-x, dz=pz-z, d=Math.hypot(dx,dz);
    if (d>=clearance) return {x:px,z:pz};
    if (d<1e-5) return {x:x-clearance,z};
    return {x:x+dx*clearance/d, z:z+dz*clearance/d};
  }

  return {pad, constrain, dispose:ground.dispose};
}
