import { smooth } from '../../../valley-01/util.js';
import { erodeMountains } from '../../../walking-mountain-03/erosion.js';
import { mountains as snowfield } from '../../../walking-mountain-03/pass.js';
import { INNER } from './land.js';
import { CEILING } from './roam.js';
import { FLOOR } from './geography.js';
import { rockStep } from './relief.js';

// Keep the moving mountain's entire track level in both views. The small
// adjustment to the skyline belongs outside the whole survey, including the
// summit garden, the spillway and the rock behind the highest paths.
const pass=snowfield(false);
const right=INNER.x+(INNER.nx-1)*INNER.step, south=INNER.z+(INNER.nz-1)*INNER.step;

function skyline(x,z,y,base,tree) {
  const outside=Math.max(INNER.x-x,x-right,INNER.z-z,z-south);
  if (outside<=0) return y;
  if (y>CEILING+20) {
    const band=smooth(0,80,outside)*smooth(2050,1600,Math.hypot(x-FLOOR.x,z-FLOOR.z));
    if (band>0) {
      // Pick out existing crests above their shoulders. An inclined plane
      // cancels out. Keep the four branching cuts shallow enough to leave the
      // snow intact on the sheltered slopes between them.
      const shoulder=.25*(base(x-56,z)+base(x+56,z)+base(x,z-56)+base(x,z+56));
      const crest=Math.max(0,base(x,z)-shoulder-4);
      const tip=Math.min(60,crest*.91)*smooth(190,335,y);
      const cut=erodeMountains(x,z,y,base)-y;
      // Expose the hard beds on the sides of each main cut. Leave the
      // channel floor and the original tips alone, even at coarse detail.
      const bank=smooth(2,10,Math.abs(cut))*smooth(24,12,Math.abs(cut))*smooth(16,0,crest);
      y+=band*(tip+.34*cut+bank*14*rockStep(x,z,y+cut*.71,48));
    }
  }
  return pass(x,z,y,base,tree);
}

skyline.highSnow=true;
export const mountains=new URLSearchParams(globalThis.location?.search).get('erosion')==='off' ? pass : skyline;
