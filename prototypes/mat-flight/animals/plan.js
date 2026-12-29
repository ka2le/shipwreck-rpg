import { LAKE } from '../../valley-sword-01/environment/valley/geography.js';
import { clamp, smooth } from '../../valley-01/util.js';

// Who lives where. s is metres along the trail and side metres to the pilot's right, so left is negative.
// An animal is a single model that moves on to its next home once the riders have passed.
// room keeps the plants away, turn is how far the animal looks past the trail (radians).
const trail={
  forest:[
    {who:'barkjaw',s:8,side:-4.2,room:2.1},
    {who:'bird',s:25,side:-3.6,room:1.6,perch:[.8,1],turn:1.3},
    {who:'seedlings',s:49,side:3.8,room:2.8},
    {who:'mantleback',s:62,side:-4.7,room:3.1},
    {who:'stormbell',s:94,side:-3.5,room:2.2},
    {who:'little stormbell',s:98,side:-4.4},
    {who:'badger',s:121,side:3.3,room:1.6},
    {who:'singlewing',s:134,side:2.3,lift:1.5}, // in the hollow tree
    {who:'stag',s:165,side:4.4,room:2.6,far:34},
    {who:'cuphorn',s:205,side:-5.6,room:2.6,far:40},
    {who:'singlewing',s:212,side:3.8},
    {who:'badger',s:243,side:2.5,room:1.5},
    {who:'barkjaw',s:274,side:-4.4,room:2.4},
    {who:'stormbell',s:285,side:3.65},
    {who:'little stormbell',s:291,side:4.35},
    {who:'mantleback',s:328,side:5.5,swims:LAKE},
    {who:'singlewing',s:360,side:-3.8},
    {who:'stormbell',s:392,side:-3.1,lift:-.5},
    {who:'little stormbell',s:394,side:3,lift:-.8},
    {who:'mantleback',s:403,side:-8.5,swims:LAKE},
    {who:'singlewing',s:425,side:3.2,lift:1.2},
    {who:'stormbell',s:461,side:-4,lift:-.6},
    {who:'little stormbell',s:464,side:4,lift:-1},
    {who:'mantleback',s:484,side:4.7,swims:LAKE},
    {who:'singlewing',s:518,side:-3.6},
    {who:'stormbell',s:553,side:3.8},
    {who:'stag',s:575,side:6.4,room:2.6},
    {who:'barkjaw',s:611,side:-4.6,room:2.4},
    {who:'seedlings',s:629,side:3.5,room:2.7},
    {who:'cuphorn',s:664,side:-5,room:2.5},
    {who:'little stormbell',s:673,side:3.8},
    {who:'singlewing',s:706,side:3.7},
    {who:'stag',s:724,side:-6.6,room:2.6},
    {who:'stormbell',s:753,side:4},
    {who:'little stormbell',s:759,side:-3.7},
    {who:'singlewing',s:778,side:-3.2,lift:1},
  ],
  // In the low grove big and small ones often share a clearing.
  weave:[
    ...[[24,-4.7],[55,4.7],[88,-5],[130,4.6],[171,-4.6],[215,4.6],[268,-4.7],[310,5],[374,-4.85]].map(([s,side])=>({who:'barkjaw',s,side,room:2.7})),
    ...[[11,4],[60,-3.6],[95,3.9],[139,-4],[186,4.2],[231,-3.9],[274,3.9],[317,-4],[378,3.85]].map(([s,side])=>({who:'seedlings',s,side,room:2.24})),
    ...[[9.5,-4.3],[114,4.8],[240,-4.7],[345,4.8],[391.5,-3.7]].map(([s,side])=>({who:'mantleback',s,side,room:3.2})),
    ...[[42,3.6],[204,3.6],[332,-3.5]].map(([s,side])=>({who:'badger',s,side,room:1.9})),
    // On the second largest mushroom of a colony, see monster-grove.js.
    ...[[6,6],[77,7],[147,7],[262,7],[339,7],[381,7]].map(([s,side])=>({who:'bird',s:s-2,side:side-2*Math.sign(side),cap:[s,side],turn:1.3})),
    ...[[162,4.6],[307,-4.6]].map(([s,side])=>({who:'cuphorn',s,side,room:2.8})),
    ...[[222,-3.7]].map(([s,side])=>({who:'slug',s,side,room:2.4})),
    ...[[22,4],[78,-4.3],[123,-3.8],[179,4.3],[229,4.5],[280,-4],[341,-3.8],[392,3.1]].map(([s,side])=>({who:'stormbell',s,side})),
    ...[[25,4.6],[82,-4.8],[118,-4.6],[174,4.7],[225,4.7],[285,-4.9],[337,-4.2],[395,2.2]].map(([s,side])=>({who:'little stormbell',s,side})),
    ...[[17,-4],[51,-4],[108,4],[144,4],[211,-3.6],[256,-4],[303,4],[368,4]].map(([s,side])=>({who:'singlewing',s,side})),
    ...[[426,-4.5],[555,4.7],[636,-4.5],[725,4.7]].map(([s,side])=>({who:'barkjaw',s,side,room:2.7})),
    ...[[432,4],[476,-4],[596,4],[681,-4],[763,-4]].map(([s,side])=>({who:'seedlings',s,side,room:2.4})),
    ...[[468,4.6],[518,-4.5],[612,4.8],[719,-4.8],[777,4.5]].map(([s,side])=>({who:'mantleback',s,side,room:3.2})),
    ...[[440,-3.8],[506,3.8],[561,-4],[670,4],[735,-3.7]].map(([s,side])=>({who:'stormbell',s,side})),
    ...[[414,-4],[485,4],[545,-4],[605,-4],[650,4],[711,4],[765,3.5]].map(([s,side])=>({who:'singlewing',s,side})),
    ...[[498,7],[587,-7],[696,7],[751,7]].map(([s,side])=>({who:'bird',s:s-2,side:side-2*Math.sign(side),cap:[s,side],turn:1.3})),
    {who:'badger',s:536,side:-3.7,room:1.9},
    {who:'cuphorn',s:571,side:-4.8,room:2.7},
    {who:'slug',s:647,side:3.6,room:2.3},
    {who:'cuphorn',s:709,side:-4.8,room:2.7},
  ],
  // The jellyfish and the pearly slug fit under water as well. The reef has its own turtle, whale and fish.
  reef:[
    ...[[50,3.8],[96,3.7],[212,-4.3],[248,-3.8],[287,3.8],[326,-3.9]].map(([s,side])=>({who:'stormbell',s,side})),
    ...[[54,4.5],[100,4.5],[217,-5],[253,-4.5],[292,4.5],[331,-4.6]].map(([s,side])=>({who:'little stormbell',s,side})),
    ...[[64,-3.3],[106,-3.4],[203,3.4],[280,-3.4],[320,3.4],[362,3.4]].map(([s,side])=>({who:'slug',s,side})),
    ...[[419,-3.7],[476,4],[538,-3.8],[592,3.8],[674,-3.9],[723,3.7]].map(([s,side])=>({who:'stormbell',s,side})),
    ...[[425,-4.6],[482,4.5],[542,-4.4],[598,4.4],[678,-4.4],[729,4.5]].map(([s,side])=>({who:'little stormbell',s,side})),
    ...[[438,3.4],[506,-3.5],[582,-3.6],[623,-3.3],[692,3.5],[750,-3.4]].map(([s,side])=>({who:'slug',s,side})),
  ],
  // Few and light, because the sweets already take most of the drawing. Nobody lies in the chocolate river.
  candy:[
    ...[[13,-3.9],[62,3.7],[128,3.8],[216,-4],[280,3.7],[328,3.8],[386.5,-4.6]].map(([s,side])=>({who:'slug',s,side})),
    ...[[11,3.6],[52,-4.2],[92,-4],[131,-4.2],[168,4],[206,-4],[246,4],[318,-4],[356,-4],[391,3.2]].map(([s,side])=>({who:'stormbell',s,side})),
    ...[[436,-4],[523,4],[583,-4],[679,-4],[739,4]].map(([s,side])=>({who:'slug',s,side})),
    ...[[466,4],[545,-4],[594,4],[641,-4],[692,4],[764,-4]].map(([s,side])=>({who:'stormbell',s,side})),
  ],
  // The snow animals need snow. shelf is a ledge of it, and at is a place on it: metres to the right and
  // back along the trail from its middle.
  rush:[
    {who:'snowkeel',shelf:0,at:[2.9,.6],round:[1.7,2.4],face:.42},
    {who:'stormbell',s:10,side:4.6},
    {who:'little stormbell',s:14,side:5.6},
    {who:'singlewing',s:28,side:4},
    {who:'stag',shelf:1,at:[1.5,.6],turn:.8},
    {who:'stormbell',s:58,side:4.6},
    {who:'little stormbell',s:62,side:5.4},
    {who:'snowkeel',shelf:2,at:[-2.8,.9],round:[1.7,2.8],face:-.5,rise:12},
    {who:'singlewing',s:106,side:-3.8},
    {who:'badger',shelf:3,at:[-2.5,1.4],turn:.7},
    {who:'stag',shelf:3,at:[.4,-2.6],turn:.6},
    {who:'stormbell',s:165,side:4.6},
    {who:'little stormbell',s:161,side:5.3},
    {who:'snowkeel',shelf:4,at:[2.8,.9],round:[1.7,2.6],face:.5},
    {who:'singlewing',s:186,side:2.6,lift:3.2},
    {who:'singlewing',s:223,side:-2.6,lift:3.2},
    {who:'stormbell',s:204,side:-4.3},
    {who:'little stormbell',s:208,side:-5},
    {who:'stag',shelf:5,at:[1.5,.4],turn:.8},
    {who:'stormbell',s:281,side:5},
    {who:'little stormbell',s:277,side:5.7},
    {who:'snowkeel',shelf:6,at:[2.8,.9],round:[1.7,2.8],face:.5},
    {who:'badger',shelf:7,at:[-2.4,1.2],turn:.7},
    {who:'singlewing',s:319,side:-4},
    {who:'snowkeel',shelf:8,at:[-2.8,.9],round:[1.7,2.6],face:-.5},
    {who:'snowkeel',shelf:9,at:[2.8,.8],round:[1.7,2.4],face:.42,far:38},
    {who:'stag',shelf:10,at:[-1,1.2],turn:.55},
    {who:'snowkeel',shelf:11,at:[-2.8,.9],round:[1.7,2.4],face:-.5},
    {who:'stag',shelf:12,at:[1.4,.4],turn:.8},
    {who:'snowkeel',shelf:13,at:[2.8,.8],round:[1.7,2.5],face:.42,rise:11},
    {who:'badger',shelf:14,at:[-2.4,1.2],turn:.7},
    {who:'stag',shelf:15,at:[-1.6,.6],turn:.6},
    {who:'snowkeel',shelf:16,at:[2.8,.9],round:[1.7,2.8],face:.5},
    {who:'snowkeel',shelf:17,at:[-2.8,.8],round:[1.7,2.4],face:-.5,far:38},
    {who:'stag',shelf:18,at:[1,1.2],turn:.55},
    ...[[420,3.8],[507,-4],[575,4],[626,-4],[712,4],[758,-4]].map(([s,side])=>({who:'singlewing',s,side})),
    ...[[466,4],[527,-4],[588,-4],[648,4],[730,-4]].map(([s,side])=>({who:'stormbell',s,side})),
  ],
};
export const shelves=[
  {s:7.8,side:-6.1,long:6.2,wide:4.7,drop:1.25,needles:6},
  {s:52,side:-6,long:5.4,wide:4.2,drop:2.3},
  {s:88,side:6.3,long:6.4,wide:4.7,drop:2.3},
  {s:124,side:6.2,long:6.6,wide:4.6,drop:2.3,needles:6},
  {s:166,side:-6.3,long:6,wide:4.7,drop:2.7},
  {s:241,side:-6,long:5.4,wide:4.2,drop:2.4},
  {s:279,side:-6.3,long:6.2,wide:4.7,drop:2.3},
  {s:314,side:5.6,long:4.6,wide:3.7,drop:2.2},
  {s:347,side:6.3,long:6,wide:4.7,drop:2.4},
  {s:392,side:-6,long:6.2,wide:4.7,drop:.35,needles:6},
  {s:395,side:5.2,long:4.6,wide:3.6,drop:.7,needles:4},
  {s:432,side:6.3,long:6,wide:4.7,drop:2.4},
  {s:470,side:-6,long:5.4,wide:4.2,drop:2.3},
  {s:540,side:-6.3,long:6,wide:4.7,drop:2.7},
  {s:582,side:5.8,long:4.6,wide:3.7,drop:2.2},
  {s:616,side:6.3,long:5.8,wide:4.6,drop:2.5},
  {s:687,side:-6.3,long:6.2,wide:4.7,drop:2.3},
  {s:776,side:6,long:6.2,wide:4.7,drop:.35,needles:6},
  {s:779,side:-5.2,long:4.6,wide:3.6,drop:.7,needles:4},
];
export const plan=trail;

// How far a narrow screen may look aside for the animals near s, in radians to the left.
const views=Object.fromEntries(Object.entries(trail).map(([level,homes])=>[level,homes.filter(h=>!/^little|singlewing/.test(h.who)).map(h=>{
  const ledge=shelves[h.shelf], s=ledge ? ledge.s-h.at[1] : h.s, side=ledge ? ledge.side+h.at[0] : h.side;
  return [s-6.5,-Math.sign(side)*.36];
})]));
export function glance(level,s) {
  let a=0;
  for(const [at,reach] of views[level] ?? []) a+=reach*smooth(at-8,at,s)*smooth(at+8,at,s);
  // Not before the start and after the finish: there the friends and the animals beside them are composed.
  return clamp(a,-.38,.38)*smooth(2,9,s)*(smooth(376,364,s)+smooth(403,416,s))*smooth(760,748,s);
}

// Clearings for the plants of each course: metres along, metres to the right, radius.
export const rooms=level=>plan[level].filter(h=>h.room).map(({s,side,room})=>[s,side,room]);
// The same as a list of points for the grove, which keeps its plants 2.2 metres away from each of them.
// The riders see an animal over what grows in front of it, so that is left out as well.
export const spots=level=>rooms(level).flatMap(([s,side,room])=>[[s,side],[s-2.6,side*.86],[s-5.2,side*.72],
  ...room>2.3 ? [0,1,2,3,4,5].map(i=>[s+(room-2.2)*Math.cos(i*Math.PI/3),side+(room-2.2)*Math.sin(i*Math.PI/3)]) : []]);
