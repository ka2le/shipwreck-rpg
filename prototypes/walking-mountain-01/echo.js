import {smooth} from '../valley-01/util.js';
import {legs,start,finish,swing,period} from './passage.js';

// Let the rumble take the long way across the lake. Each foot reaches
// the rock just as the next one is about to lift.
export function echo(forest) {
  let rumble,breakers,gravel;
  return (t,{x,z},eye)=>{
    if(!forest.ctx || forest.muted) return;
    rumble??=forest.layer(85,0,0,-.08);
    breakers??=forest.layer(425,0,0,.13);
    gravel??=forest.layer(184,0,0,.19);
    const now=forest.ctx.currentTime;
    const distance=Math.hypot(x-eye.x,z-eye.z);
    const delay=t-distance/343;
    const cracking=smooth(2,5,delay)*smooth(18,9,delay)+smooth(finish,finish+9,delay)*smooth(finish+21,finish+16,delay);
    const flood=smooth(4,17,delay)*smooth(finish+19,finish,delay);
    let blows=0;
    for(const leg of legs) {
      const elapsed=delay-start-(leg.phase+swing)*period;
      if(elapsed<0 || elapsed>=finish-start) continue;
      const after=elapsed%period;
      blows+=smooth(0,.35,after)*Math.exp(-after*.82);
    }
    const gain=Math.min(1.24,1800/distance);
    rumble.setTargetAtTime(gain*(1.56*cracking+2.86*blows),now,.16);
    gravel.setTargetAtTime(gain*(.48*cracking+.65*blows),now,.33);
    breakers.setTargetAtTime(gain*(.11*flood+.12*cracking),now,.48);
  };
}
