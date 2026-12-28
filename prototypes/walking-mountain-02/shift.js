import {clamp,smooth} from '../valley-01/util.js';

const start=1.5, duration=36, ramp=4;

// Integrate a smooth rise in speed at either end of a long constant slide.
// The whole ridge moves together, from the buried scree to the snow line.
export function shift(t) {
  const elapsed=clamp(t-start,0,duration);
  const u=Math.min(elapsed,duration-elapsed,ramp)/ramp;
  const lead=ramp*u*u*u*(1-.5*u);
  const seconds=elapsed<ramp ? lead : elapsed>duration-ramp ? duration-ramp-lead : elapsed-ramp/2;
  return -480+26*seconds;
}

// A continuous grind, heard across the lake a few seconds after the rock slips.
export function rumble(forest) {
  let bass,gravel;
  return (t,mountain,eye)=>{
    if(!forest.ctx || forest.muted) return;
    bass??=forest.layer(82,0,0,-.08);
    gravel??=forest.layer(252,0,0,.14);
    const distance=Math.hypot(mountain.x-eye.x,mountain.z-eye.z);
    const s=t-start-distance/343;
    const gain=Math.min(1.25,1800/distance)*smooth(0,ramp,s)*smooth(duration,duration-ramp,s);
    const pressure=.83+.12*Math.sin(s*.82)+.05*Math.cos(s*1.77);
    const now=forest.ctx.currentTime;
    bass.setTargetAtTime(gain*pressure*1.62,now,.18);
    gravel.setTargetAtTime(gain*pressure*.22,now,.29);
  };
}
