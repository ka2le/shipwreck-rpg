// Who lives where. s is metres along the trail and side metres to the pilot's right, so left is negative.
// An animal is a single model that moves on to its next home once the riders have passed.
// room keeps the plants away, turn is how far the animal looks past the trail (radians).
const trail={
  forest:[
    {who:'barkjaw',s:8,side:-4.2,room:2.1},
    {who:'bird',s:25,side:-3.6,room:1.6,perch:[.8,1]},
    {who:'seedlings',s:49,side:3.8,room:2.8},
    {who:'mantleback',s:62,side:-5.1,room:3.1},
    {who:'stormbell',s:85,side:-3.6,room:2.2},
    {who:'little stormbell',s:89,side:-4.5},
    {who:'slug',s:97,side:-4,room:2},
    {who:'singlewing',s:103,side:3.6,room:2.7},
    {who:'badger',s:121,side:3.3,room:1.6},
    {who:'stag',s:165,side:4.4,room:2.6,far:34},
    {who:'cuphorn',s:195,side:-4.6,room:2.6},
    {who:'singlewing',s:212,side:3.8},
    {who:'badger',s:243,side:2.5,room:1.5},
    {who:'barkjaw',s:274,side:-4.4,room:2.4},
    {who:'stormbell',s:285,side:3.65},
    {who:'little stormbell',s:291,side:4.35},
    {who:'mantleback',s:328,side:5.5,swims:true},
    {who:'singlewing',s:360,side:-3.8},
    {who:'stormbell',s:391,side:-3.7,lift:-.6},
    {who:'little stormbell',s:393,side:3.5,lift:-.9},
    {who:'mantleback',s:404,side:-6.5,swims:true},
  ],
  // In the low grove big and small ones often share a clearing.
  weave:[
    ...[[12,-4.35],[55,4.7],[88,-5],[130,4.6],[171,-4.6],[215,4.6],[268,-4.7],[310,5],[374,-4.85]].map(([s,side])=>({who:'barkjaw',s,side,room:2.24})),
    ...[[15,3.8],[60,-3.6],[95,3.9],[139,-4],[186,4.2],[231,-3.9],[274,3.9],[314,-4],[378,3.85]].map(([s,side])=>({who:'seedlings',s,side,room:2.24})),
    ...[[22,4],[78,-4.3],[123,-3.8],[179,4.3],[229,4.5],[280,-4],[341,-3.8]].map(([s,side])=>({who:'stormbell',s,side})),
    ...[[25,4.6],[82,-4.8],[118,-4.6],[174,4.7],[225,4.7],[285,-4.9],[337,-4.2]].map(([s,side])=>({who:'little stormbell',s,side})),
    ...[[17,-4],[51,-4],[108,4],[144,4],[211,-3.6],[256,-4],[303,4],[368,4]].map(([s,side])=>({who:'singlewing',s,side})),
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
    {who:'second snowkeel',shelf:2,at:[-2.8,.9],round:[1.7,2.8],face:-.5,rise:12},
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
    {who:'second snowkeel',shelf:6,at:[2.8,.9],round:[1.7,2.8],face:.5},
    {who:'badger',shelf:7,at:[-2.4,1.2],turn:.7},
    {who:'singlewing',s:319,side:-4},
    {who:'snowkeel',shelf:8,at:[-2.8,.9],round:[1.7,2.6],face:-.5},
    {who:'second snowkeel',shelf:9,at:[2.8,.8],round:[1.7,2.4],face:.42},
    {who:'stag',shelf:10,at:[-1.7,1.2],turn:.55},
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
];
export const plan=trail;

// Clearings for the plants of each course: metres along, metres to the right, radius.
export const rooms=level=>plan[level].filter(h=>h.room).map(({s,side,room})=>[s,side,room]);
