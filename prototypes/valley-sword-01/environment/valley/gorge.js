// The crossing has two surfaces. The terrain mesh follows the riverbed and the
// walker stands on the timber. Both banks meet the ends of the same model.
import { lerp, smooth } from '../../../valley-01/util.js';

export const BRIDGE={ x:-68,z:-155,y:-44,half:13,width:1.15 };
export const CAVE={ x:-81,z:-199,y:-57,half:3.5,back:5,front:5.25 };
export const HOLLOW={ x:-41,z:-140,y:-38.5 };
export const FALLS={ x:-123,z:-155,top:-12,pool:-64 };

export function caveShelter(x,z) {
  return Math.abs(x-CAVE.x)<CAVE.half && z>CAVE.z-CAVE.back && z<CAVE.z+CAVE.front;
}

export const EXCURSIONS=[
  { id:'crossing', half:1, pts:[[-9,-150],[-21,-143],[-32,-140],[-41,-140],[-52,-140],
    [-62,-134],[-68,-137],[-68,-142],[-68,-155],[-68,-168],[-69,-174],[-74,-182],[-81,-186],
    [-94,-193],[-96,-207],[-82,-232]] },
  { id:'shelter',half:.92,pts:[[-81,-186],[-81,-192],[-81,-199]] },
  { id:'snow-pass', half:1.1, pts:[[186,-333],[211,-351],[235,-378],[255,-390],[286,-388],
    [316,-407],[330,-453],[322,-510],[268,-604]] },
  { id:'cedar-cut', half:1, pts:[[442,-742],[420,-786],[393,-813],[394,-842],[413,-860],
    [412,-907],[447,-980],[432,-1040]] },
];

export const SHELVES=[
  [-41,-140,5,-38.5,8], [-68,-142,6,-44,11], [-68,-155,6,-44,8], [-68,-168,6,-44,12],
  [-81,-199,10,-57,11], [163,-328,19,-90.1,17], [255,-390,19,-90,20], [413,-860,25,-18,25,.15,-.31],
  [-235,-1176,15,70,21],
];

const { abs, hypot, max, min }=Math;
export function onBridge(x,z) {
  return abs(x-BRIDGE.x)<=BRIDGE.width && abs(z-BRIDGE.z)<=BRIDGE.half;
}

// The survey grid is four metres across, too coarse for shoulders on a log.
// Keep one body's width off either edge and flare into the landings.
export function crossingRoom(x,z,room) {
  const dx=abs(x-BRIDGE.x), dz=abs(z-BRIDGE.z);
  if (dx>12 || dz>16) return room;
  const deck=BRIDGE.width+.3-dx;
  return max(min(room,max(deck,dz-11.35)),min(deck,16-dz));
}

export function gorge(x,z,y,n2) {
  if (x<-156 || x>-30 || z<-214 || z>-119) return y;
  // Flat inside a doorway, with a little of the ground's relief left underfoot.
  for (const p of [CAVE,HOLLOW]) {
    const d=hypot(x-p.x,z-p.z), r=p===CAVE?8:4;
    if (d<r+6) y=lerp(y,p.y+.065*n2(x*.26,z*.26),smooth(r+6,r,d));
  }
  const dx=x-BRIDGE.x, dz=abs(z-BRIDGE.z);
  if (dz>36) return y;
  const landing=smooth(10,4,abs(dx))*smooth(19,13,dz);
  y=lerp(y,BRIDGE.y-.035,landing);

  // The head of the gorge rises before the cut. Two shelves overhang the pool.
  const rock=1.6*n2(x*.14,z*.14)+.46*n2(x*.4,z*.4);
  const head=x-FALLS.x;
  const lip=smooth(-31,-10,head)*smooth(27,2,head)*smooth(34,12,dz+rock);
  y=lerp(y,FALLS.top+rock*.54+dz*.17,lip);
  const shoulder=smooth(-44,-54,x)*smooth(-21,1,head);
  const gap=dz+rock*(1-landing)*.74-4.1*smooth(48,24,head);
  const cut=smooth(-3,5,head+rock*.75)*smooth(-37,-57,x)*smooth(12,5,gap);
  const bed=FALLS.pool-2+rock*.5+smooth(1,7,dz)*2.6;
  return lerp(y,bed,cut*shoulder);
}
