import { smooth } from '../../../valley-01/util.js';

// Blend back into the original planting on the outer slopes, near the
// opening walk and around the reviewed willows and ashes beside Lake Trail.
export function regrowth(x,z) {
  const margin=Math.min(562-Math.abs(x),z+1400,-90-z);
  const lake=(x-16)**2+(z+695)**2;
  return smooth(0,24,margin)*smooth(26*26,36*36,lake);
}

// One footprint for the glade in the canopy, its light on the ground and the
// grass below. Most of the valley retains the full density of the local wood.
export function createForestPattern(n2,gaps=[]) {
  return (x,z)=>{
    const broad=n2(x*.017+2,z*.018+54);
    let wood=1;
    if (broad<.25) {
      const edge=broad+.30*n2(x*.041+11,z*.046+6)+.13*n2(x*.096+3,z*.104+9);
      wood=1-regrowth(x,z)*smooth(-.24,-.49,edge);
    }
    // The break left by a fallen tree has its own outline and a short fringe.
    for (const gap of gaps) {
      const dx=x-gap.x, dz=z-gap.z, r=gap.r;
      if (Math.abs(dx)<r+3 && Math.abs(dz)<r+3)
        wood=Math.min(wood,smooth(r,r+3,Math.hypot(dx,dz)));
    }
    return wood;
  };
}
