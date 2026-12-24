import { Vector3 } from 'three';
import { clamp, curve, smooth } from '../valley-01/util.js';
import { at, heading, length, levels } from './flight.js';

// Each valley runs north. Measure along the curve so a pilot gets the same
// time to react in a hairpin as on a straight stretch of the flight.
function course(courseX,altitude) {
  const point=z=>new Vector3(courseX(z),altitude(z),-z);
  const metres=[[0,0]];
  let prev=point(0), distance=0;
  for(let z=1;distance<length;z++) {
    const p=point(z);
    distance+=prev.distanceTo(p);
    metres.push([distance,z]);
    prev=p;
  }
  const north=curve(metres);
  const at=s=>point(north(clamp(s,0,length)));
  const heading=s=>{
    s=clamp(s,0,length);
    const v=at(s+2).sub(at(s-2));
    return Math.atan2(-v.x,-v.z);
  };
  return {at,heading,courseX};
}

const bends=curve([[-20,4],[0,0],[24,-3],[55,10],[80,6],[110,-14],[137,-18],
  [162,-7],[202,20],[227,19],[256,-3],[279,-8],[310,7],[337,3],[365,-10],[412,9]]);
const floor=z=>1.24*Math.sin(z*.063)+2.31*Math.sin(z*.028+.5);
const low=course(bends,z=>floor(z)+1.94);
const dives=levels.find(l=>l.id==='weave').turns.filter(g=>g.dir==='Down').map(g=>low.at(g.s).z);
// Dip the ground under each root arch. Use the same height for the path,
// the animals' feet and the trees, including on the banks of each hollow.
low.height=(x,z)=>{
  const d=Math.abs(x-bends(-z));
  const hollow=dives.reduce((depth,gate)=>depth+1-smooth(5,16,Math.abs(z-gate)),0);
  const bank=smooth(4.5,18,d);
  return floor(-z)-1.12*hollow+bank*(2.5+1.15*Math.sin(x*.43+z*.16)+.61*Math.sin(z*.52));
};

const skyline=curve([[-30,4],[0,0],[42,8],[82,31],[117,35],[169,8],
  [217,-7],[250,2],[283,30],[312,37],[345,23],[395,8]]);
const summit=curve([[-30,110],[0,119],[41,127],[85,139],[120,146],[152,144],
  [203,126],[234,123],[275,130],[305,140],[347,154],[385,157]]);
export const routes={forest:{at,heading},weave:low,rush:course(skyline,summit)};
