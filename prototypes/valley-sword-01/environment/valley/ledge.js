import { smooth } from '../../../valley-01/util.js';
import { LAKE } from './geography.js';

const { floor, hypot }=Math;

// Leave the surveyed walk unchanged. On the closed side of its boundary,
// project resistant shelves out of the continuous ground. Never pull it away
// from tree roots. The same world coordinates feed every level of detail, and
// the feet of somebody who comes down over the edge.
export function ledge(x,z,p,room,n2,base) {
  if (p.y<LAKE+1 || p.home>0 || p.trail<5 || z>-88 || p.level>p.y-1) return 0;
  const closed=smooth(-.15,-3.3,room(x,z))*smooth(5,9,p.trail)*smooth(LAKE+1,LAKE+5,p.y);
  if (closed===0) return 0;
  const dip=n2(x*.078+7,z*.08), seam=n2(x*.273,z*.29);
  const bed=(p.y+.14*x-.21*z+2.7*dip+.78*seam)/4.3;
  const q=bed-floor(bed);
  const face=smooth(.04,.31,q)*smooth(1,.64,q);
  const buttress=smooth(-.48,.21,n2(x*.132,z*.113+7)+.42*dip);
  const steep=smooth(5.2,21,hypot(base(x-4,z)-base(x+4,z),base(x,z-4)-base(x,z+4)));
  const spur=smooth(-.23,.52,n2(x*.057,z*.051)+.27*dip+.18*seam);
  const scale=closed*(.30+buttress+steep*spur*.83);
  return scale*(.63+.63*face+.41*seam+.22*n2(x*.79,z*.83))+steep*closed*spur*6.4;
}
