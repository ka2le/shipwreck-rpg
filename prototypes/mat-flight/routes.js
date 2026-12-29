import { Vector3 } from 'three';
import { clamp, curve, smooth } from '../valley-01/util.js';
import { at, heading, length, levels } from './flight.js';

export const fullLength=length*2;

// Each valley runs north. Measure along the curve so a pilot gets the same
// time to react in a hairpin as on a straight stretch of the flight.
function course(courseX,altitude,end=fullLength,start=0) {
  const point=z=>new Vector3(courseX(z),altitude(z),-z-start);
  const metres=[[0,0]];
  let prev=point(0), distance=0;
  for(let z=1;distance<end;z++) {
    const p=point(z);
    distance+=prev.distanceTo(p);
    metres.push([distance,z]);
    prev=p;
  }
  const north=curve(metres);
  const at=s=>point(north(clamp(s,0,end)));
  const heading=s=>{
    s=clamp(s,0,end);
    const v=at(s+2).sub(at(s-2));
    return Math.atan2(-v.x,-v.z);
  };
  return {at,heading,courseX};
}

// Pick up the original valley flight at its last tangent. Cross the lake
// and skirt the far shore before following the river up the valley.
const shore=course(
  curve([[0,53],[20,48],[47,56],[82,86],[113,88],[142,106],[174,116],[207,116],
    [246,139],[277,148],[314,144],[351,149],[387,158],[430,167]]),
  curve([[0,-87],[16,-86],[42,-87.5],[82,-89],[115,-88.5],[143,-88],[174,-87.5],
    [205,-84.7],[243,-82],[277,-80],[315,-78.3],[352,-76.3],[397,-70]]),
  length,-at(length).z);
const forest={
  at:s=>s<=length?at(s):shore.at(s-length),
  heading:s=>s<=length?heading(s):shore.heading(s-length),
};

const bends=curve([[-20,4],[0,0],[24,-3],[55,10],[80,6],[110,-14],[137,-18],
  [162,-7],[202,20],[227,19],[256,-3],[279,-8],[310,7],[337,3],[365,-7],[412,9],
  [440,16],[470,9],[499,-10],[530,-16],[561,-3],[586,0],[624,-19],[663,-9],[692,12],[722,14],[764,-4]]);
const floor=z=>1.24*Math.sin(z*.063)+2.31*Math.sin(z*.028+.5);
const low=course(bends,z=>floor(z)+1.94);
const dives=levels.find(l=>l.id==='weave').longTurns.filter(g=>g.dir==='Down').map(g=>low.at(g.s).z);
// Dip the ground under each root arch. Use the same height for the path,
// the animals' feet and the trees, including on the banks of each hollow.
low.height=(x,z)=>{
  const d=Math.abs(x-bends(-z));
  const hollow=dives.reduce((depth,gate)=>depth+1-smooth(5,16,Math.abs(z-gate)),0);
  const bank=smooth(4.5,18,d);
  return floor(-z)-1.12*hollow+bank*(2.5+1.15*Math.sin(x*.43+z*.16)+.61*Math.sin(z*.52));
};

const skyline=curve([[-30,4],[0,0],[42,8],[82,31],[117,35],[169,8],
  [217,-7],[250,2],[283,30],[312,37],[345,23],[395,8],
  [432,-4],[466,1],[508,27],[542,31],[578,16],[613,-10],[651,-18],[690,5],[722,12],[765,3]]);
const summit=curve([[-30,110],[0,119],[41,127],[85,139],[120,146],[152,144],
  [203,126],[234,123],[275,130],[305,140],[347,154],[385,157],
  [415,159],[465,137],[497,135],[540,154],[575,161],[618,141],[648,146],[690,174],[730,177],[775,178]]);

// Somewhere to duck. A hollow under each low arch, in metres north.
const hollows=(id,route)=>{
  const dips=levels.find(l=>l.id===id).longTurns.filter(g=>g.dir==='Down').map(g=>-route.at(g.s).z);
  return north=>dips.reduce((depth,dip)=>depth+1-smooth(5,15,Math.abs(north-dip)),0);
};

// The reef. A sandy channel winds between the corals, out along a wall above
// the deep where the whale lives, past a wreck and home across the shallows.
const channel=curve([[-40,0],[0,0],[36,8],[73,-4],[108,-12],[144,-4],[182,9],[218,12],[254,2],[290,-9],[326,-5],[362,3],[420,7],
  [456,-4],[500,-15],[534,-7],[576,9],[608,11],[642,-1],[684,-14],[730,-5],[780,2]]);
const bed=curve([[-40,.4],[0,0],[36,.7],[73,-.9],[108,.5],[144,-3.4],[182,-4.7],[218,-4.2],[254,-3],[290,-.8],[326,.4],[362,1.4],[420,2.2],
  [463,-1],[497,-5.7],[530,-6.4],[574,-2.1],[611,-.4],[657,-2.5],[701,.2],[741,2.5],[780,1.1]]);
const reef=course(channel,z=>bed(z)+2.5+.22*Math.sin(z*.12));
const arches=hollows('reef',reef);
reef.deep=north=>smooth(108,130,north)*(1-smooth(163,184,north))+smooth(482,510,north)*(1-smooth(563,593,north));
reef.height=(x,z)=>{
  const north=-z, d=x-channel(north), side=Math.abs(d), deep=reef.deep(north);
  const bank=smooth(4.6,17,side)*(2.6+.8*Math.sin(x*.29+z*.17)+.5*Math.sin(z*.43-x*.21))+smooth(20,60,side)*3;
  const wall=smooth(6,12,-d)*3.6, drop=smooth(-8.6,-4.9,d)*4.2+smooth(-2,12,d)*9;
  return bed(north)-1.05*arches(north)+bank*(1-deep*smooth(0,9,d))+deep*(wall-drop);
};

// The candy hills. Up over the ice cream, down a long slope to the gingerbread
// village, with a chocolate river winding from side to side under the mat.
const ribbon=curve([[-40,0],[0,0],[34,-8],[70,5],[106,14],[142,5],[178,-10],[214,-16],[250,-5],[286,8],[322,3],[362,-5],[420,-7],
  [459,7],[498,11],[538,2],[574,-13],[610,-15],[651,-3],[690,13],[727,12],[764,4],[830,0]]);
const hills=curve([[-40,.8],[0,0],[34,1],[64,-.6],[92,2],[110,4.8],[132,4.4],[172,-.2],[210,-1.6],[236,.4],[254,1.4],[286,-1],[322,.5],[362,1.7],[420,2.4],
  [472,-1.8],[510,.1],[555,1.7],[590,5.6],[615,4.9],[656,-.8],[684,-.9],[725,2],[767,2.4],[822,2.5]]);
const candy=course(ribbon,z=>hills(z)+2.5);
const bridges=hollows('candy',candy);
const stream=curve([[-40,18],[-6,16.5],[8,13.5],[20,8.4],[30,6.4],[38,7.4],[52,0],[68,-7.6],[88,-9],[112,-10.5],[130,-5],[142,0],[154,3],[178,-7.6],[196,-3],[214,7.6],[232,3],[252,-9],[272,-4],[284,0],[296,3],[322,-8],[344,-3],[358,4],[372,10],[390,13.5],[420,14.5],
  [440,11],[473,0],[490,-7],[513,-8],[547,5],[567,7],[590,-3],[615,-7],[636,0],[661,9],[695,-5],[716,-9],[743,-5],[764,7],[800,16]]);
candy.stream=north=>ribbon(north)+stream(north);
const icing=(x,north)=>{
  const side=Math.abs(x-ribbon(north));
  return hills(north)+smooth(5,19,side)*(1.7+.7*Math.sin(x*.21+north*.13))+smooth(17,62,side)*(6.5+3*Math.sin(x*.07-north*.045));
};
candy.river=north=>icing(candy.stream(north),north)-.95*bridges(north)-.42;
candy.height=(x,z)=>{
  const north=-z;
  return icing(x,north)-.95*bridges(north)-1.25*(1-smooth(2,3.5,Math.abs(x-candy.stream(north))));
};

export const routes={forest,weave:low,rush:course(skyline,summit),reef,candy};
