// The crossing has two surfaces. The terrain mesh follows the riverbed and the
// walker stands on the timber. Both banks meet the ends of the same model.
import { lerp, smooth } from '../../../valley-01/util.js';

export const BRIDGE={ x:-68,z:-155,y:-44,half:13,width:1.15 };
export const CAVE={ x:-81,z:-199,y:-57,half:3.5,back:5,front:5.25 };
export const HOLLOW={ x:-41,z:-140,y:-38.5 };
export const FALLS={ x:-123,z:-155,top:-12,pool:-64 };
// Where the river climbs the cliff instead of falling from it (see rising.js), the head of the gorge is broader
// and holds the pool that it comes down in. level is its water, deep how far down the bed lies in the middle.
export const BROW={ x:FALLS.x-12.6,z:FALLS.z,rx:7.8,rz:8.8,level:-11.8,deep:2.3 };
export const browShore=(x,z,n2)=>Math.hypot((x-BROW.x)/BROW.rx,(z-BROW.z)/BROW.rz)+.075*n2(x*.21+3,z*.21)+.03*n2(x*.6,z*.6);
// Where the gorge ends, its bank has come down. From the river the slide climbs back into the wood, the way
// out on foot for whoever went over the edge.
export const SLIDE={ foot:-54,head:-21,rise:.9 };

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
export const slideAt=x=>{ const d=x-SLIDE.foot; return SLIDE.rise*(d>2 ? d : d>-2 ? (d+2)**2/8 : 0); };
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

// The slide is as narrow as a trail and just as open.
export function slideRoom(x,z,room) {
  if (x<SLIDE.foot || x>SLIDE.head+3) return room;
  return max(room,min(2.5-abs(z-FALLS.z),x-SLIDE.foot-1.5));
}
export const inGorge=(x,z)=>x>FALLS.x-8 && x<SLIDE.foot+6 && abs(z-FALLS.z)<13;

export function gorge(x,z,y,n2,rising=false) {
  if (x<(rising ? -168 : -156) || x>SLIDE.head+3 || z<-214 || z>-119) return y;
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
  const lip=(rising ? smooth(-45,-23,head+rock) : smooth(-31,-10,head))*smooth(27,2,head)*smooth(34,12,dz+rock);
  y=lerp(y,FALLS.top+rock*.54+dz*.17,lip);
  if (rising && head<0) {
    const q=browShore(x,z,n2);
    if (q<1.7) y=q<1 ? BROW.level-BROW.deep*(1-q*q) : lerp(BROW.level+.34*smooth(1,1.12,q),y,smooth(1.1,1.7,q));
  }
  const gap=dz+rock*(1-landing)*.74-4.1*smooth(48,24,head), climb=slideAt(x);
  // Deep from wall to wall, so that the river catches whoever steps off the trunk above it.
  const bed=FALLS.pool-2+(rock*.5+smooth(3.5,8,dz)*2.6)*smooth(8,0,climb)+climb+(climb>0 ? smooth(0,2,climb)*(.3*n2(x*.61,z*.61)+.11*n2(x*1.7,z*1.7)) : 0);
  if (bed>=y) return y;
  // Between the walls the cut is as wide as the river. Before they end it closes to a cleft, which opens again
  // the higher it comes.
  const k=smooth(-57,-46,x), inner=lerp(5,2.4,k), outer=inner+lerp(7,1.2+.36*(y-bed),k);
  return lerp(y,bed,smooth(-3,5,head+rock*.75)*smooth(-21,1,head)*smooth(outer,inner,gap));
}
