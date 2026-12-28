// Where the white rabbit lives, west of the shore trail, and where the stag goes: down a ride through the wood to a rock
// that stands before the cliff like a pulpit. Only numbers, because keeps.js plants the wood around them.
export const HOME={ x:-154,z:-548 };
// Spots in the glade the rabbit moves between.
export const SPOTS=[HOME,{ x:-151.6,z:-546.2 },{ x:-153.1,z:-550.4 },{ x:-156.4,z:-546.9 }];
// Three ways lead from the rabbit to the foot of the rock. They part in the glade and meet again further down, so that
// it can always leap across the view of whoever disturbs it instead of straight away.
const END=[[-211,-580.4],[-221,-588.6],[-228.6,-594.6]];
export const RIDES=[
  [[-154,-548],[-162,-553.6],[-171,-558.4],[-184,-564],[-198,-571],...END],
  [[-154,-548],[-160,-541.6],[-167.4,-536.6],[-177,-535],[-187,-539.4],[-194.4,-549],[-199.6,-560],[-204.8,-571],...END],
  [[-154,-548],[-152.4,-556.2],[-153,-564.6],[-158.4,-573.4],[-167.6,-579.4],[-179,-581.6],[-191,-581.6],[-203,-581.8],[-212.6,-584.4],...END.slice(1)],
].map(way=>way.map(([x,z])=>({ x,z })));
// Up there it lands, and there it stops to look back.
export const LANDING={ x:-239.4,z:-599 }, LEDGE={ x:-241.6,z:-600 };
// Whoever comes along the shore trail looks in between the trunks from here.
const windows=[[-119,-533],[-128.5,-501]];
// Two views through the same gap in the willows. Leave room above the ears for the leap.
export const VIEW={ id:'white-rabbit',x:-126.4,z:-536.2,yaw:1.12,pitch:.115 };
export const STAG_VIEW={ id:'white-stag',x:-130.6,z:-538,yaw:1.11,pitch:.105 };

// Only the two repeatable starts choose a form. A walk in from the shore can meet either one.
export function openingAt(p) {
  if(p.x===VIEW.x && p.z===VIEW.z) return 'rabbit';
  if(p.x===STAG_VIEW.x && p.z===STAG_VIEW.z) return 'stag';
}

const between=(a,b,step,r)=>{
  const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/step);
  return Array.from({ length:n },(_,i)=>({ x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n,r:r(i) }));
};
// No tree and no boulder stands here. The ride is an old animals' path: never quite straight and never equally wide.
export const CLEARED=[
  { ...HOME,r:9 },{ x:-161,z:-552.5,r:7 },{ x:-161,z:-541.5,r:8.4 },{ x:-154,z:-557,r:7.4 },{ x:-166,z:-547,r:6 },
  ...RIDES.flatMap((way,j)=>[{ ...way[2],r:4.6 },
    ...way.slice(1).flatMap((p,i,all)=>i ? between(all[i-1],p,2.2,k=>3.7+.4*Math.sin(2.1*k+i*1.7+j)+(p.x<-205 ? 1.6 : 0)) : [])]),
  // Before the rock the wood stands back, and whoever has come that far sees who is up there.
  { x:-226.5,z:-593.5,r:8.6 },{ x:-216.5,z:-585.5,r:7 },
  ...windows.flatMap(([x,z],i)=>between(HOME,{ x,z },2.2,k=>1.5+.25*Math.sin(1.9*k+i))),
];
// Nothing at all grows where the rabbit sits, and it keeps the glade around it short.
export const SEAT={ ...HOME,r:1.7 };
export const LAWN={ ...HOME,r:4 };
// Hooves have trodden the ways down. low is the height that is left in the middle, in metres, and slope how fast it rises.
export const TRODDEN=RIDES.flatMap(way=>way.slice(1).flatMap((p,i)=>between(way[i],p,2.6,()=>2))).map(p=>({ ...p,low:.34,slope:.17,reach:9 }));
