import { lerp, smooth } from '../../../valley-01/util.js';
import { LAKE, OLD_BENDS } from './geography.js';
import { network, polyline } from './paths.js';

const { abs, max, min }=Math;

// Keep the low gravel shoulder on the inside and the abrupt rise on
// the outside. Both profiles meet at the existing waterline. The opening
// of the stream, its centre, fords and encounter ground keep their grade.
export function bankProfile(p,y,s,shore,margin) {
  const bend=abs(s.bend)*smooth(.26,.86,s.d/s.w)*smooth(4.5,2.4,shore)
    *smooth(1.7,4.2,p.trail-p.half)*smooth(.45,3.8,margin);
  if (!bend) return y;
  if (s.bend>0) {
    p.gravel=bend*smooth(-1.5,-.35,shore)*smooth(3.2,1.5,shore);
    const bar=s.y+shore*(shore<0 ? .055 : .085+.013*shore);
    return lerp(y,bar,bend);
  }
  // Leave the channel centre alone, even at the tightest turn.
  const lip=s.y+min(1.35,1.16*shore);
  return lerp(y,shore>0 ? max(y,lip) : min(y,max(s.y-.54,lip)),bend);
}

// Grow each old arc once in the survey. Low-frequency wander and a
// variable width roughen the banks. Blend both ends back into the meadow.
export function layDryBeds(n2,plain,stream,trail,reserved) {
  const lines=[];
  for (const {id,pts} of OLD_BENDS) {
    const line=polyline(id,pts,2.3);
    for (const p of line.pts) {
      p.x+=1.4*n2(p.x*.055,p.z*.055);
      p.z+=1.4*n2(p.x*.065,p.z*.065+7);
      p.y=smooth(0,6,min(p.s,line.length-p.s));
      p.w*=1+.12*n2(p.x*.18,p.z*.18);
      p.r=2.1; // keep the central passage free of projecting shelves
    }
    // Sample along the whole former course, allowing for the space between
    // samples. Never dig across an entrance, a trail or today's river.
    if (line.pts.every(p=>{
      const {x,z}=p, r=p.w+1.6, s=stream(x,z), t=trail(x,z);
      return t.d>t.w+r+1.5 && s.d>s.w+r+4 && !reserved(x,z,r) && plain(x,z)>LAKE+1.8;
    })) lines.push(line);
  }
  const near=network(lines,5);
  const pts=lines.flatMap(line=>line.pts), xs=pts.map(p=>p.x), zs=pts.map(p=>p.z);
  const left=min(...xs)-5, right=max(...xs)+5, top=min(...zs)-5, bottom=max(...zs)+5;
  function carve(x,z,p) {
    if (x<left || x>right || z<top || z>bottom || p.level>-900) return;
    const b=near(x,z);
    if (b.d>=b.w || p.y<LAKE+1.4) return;
    const u=b.d/b.w, depth=b.y*smooth(1,.21,u)*smooth(1.4,2,p.y-LAKE);
    p.dryBed=depth;
    p.gravel=depth*smooth(.9,.38,u);
    p.y-=depth*(.84+.16*n2(x*.24,z*.24));
  }
  return {lines,carve};
}
