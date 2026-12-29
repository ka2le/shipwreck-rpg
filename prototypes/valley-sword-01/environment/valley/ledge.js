import { lerp, smooth } from '../../../valley-01/util.js';
import { LAKE } from './geography.js';
import { rockStep } from './relief.js';

const { floor, hypot }=Math;

// Leave the surveyed walk unchanged. On the closed side of its boundary,
// project resistant shelves out of the continuous ground. Never pull it away
// from tree roots. The same world coordinates feed every level of detail, and
// the feet of somebody who comes down over the edge.
export function ledge(x,z,p,room,n2,base) {
  if (p.y<LAKE+1 || p.home>0 || p.trail<5 || z>-88 || p.level>p.y-1 || p.dryBed>0) return 0;
  const closed=smooth(-.15,-3.3,room(x,z))*smooth(5,9,p.trail)*smooth(LAKE+1,LAKE+5,p.y);
  if (closed===0) return 0;
  const dip=n2(x*.078+7,z*.08), seam=n2(x*.273,z*.29);
  const bed=(p.y+.14*x-.21*z+2.7*dip+.78*seam)/4.3;
  const q=bed-floor(bed);
  const face=smooth(.04,.31,q)*smooth(1,.64,q);
  const buttress=smooth(-.48,.21,n2(x*.132,z*.113+7)+.42*dip);
  const dx=base(x-4,z)-base(x+4,z), dz=base(x,z-4)-base(x,z+4);
  const rise=hypot(dx,dz), steep=smooth(5.2,21,rise);
  const spur=smooth(-.23,.52,n2(x*.057,z*.051)+.27*dip+.18*seam);
  const scale=closed*(.30+buttress+steep*spur*.83);
  const shelves=scale*(.63+.63*face+.41*seam+.22*n2(x*.79,z*.83))+steep*closed*spur*6.4;
  if (!base.cliffMargin || p.y<80 || p.y>335 || rise<3 || p.pool<2 || p.wet<6) return shelves;

  // Only past the outer limit of a scramble, leaving even the loose
  // ground below the walk untouched. Taper away again before the peaks.
  const weight=smooth(0,-6,room.bounds(x,z))*smooth(3,8,rise)*smooth(80,125,p.y)
    *smooth(335,240,p.y)*smooth(1,5,base.cliffMargin(x,z));
  if (!weight) return shelves;

  // Look 18 m across the fall line for a hollow with two high banks.
  // Secondary channels run downhill and merge into these broad hollows.
  const u=18*dz/rise, v=-18*dx/rise;
  const hollow=(base(x-u,z-v)+base(x+u,z+v))*.5-p.y;
  const wash=smooth(-4,7,hollow);
  const bend=n2(x*.023,z*.019)+.17*dip;
  const flutes=lerp(n2(z*.043+.36*bend,x*.009),n2(x*.043-.36*bend,z*.009),dz*dz/(rise*rise));
  const bank=smooth(.02,.53,Math.abs(flutes)+.12-.32*wash);
  const lip=rockStep(x,z,p.y+6*bend+1.6*dip+4*bank,16);
  const high=.32*shelves+bank*(2.3+1.6*spur+5*lip)*(1-.32*wash);
  return lerp(shelves,high,weight);
}
