// Six pairs of old trees with a grown-together bough between them. Whoever has walked through one from the trail and
// looks back sees a moonlit hollow full of snow where the wood should be. All six lead into that same hollow, so
// from there each of them leads out to another part of the valley. See docs/vision/progression.md.
//
// x, z is the middle of the gap. turn is the way somebody walks through it from the trail, in the terms of a yaw plus
// half a turn: along (sin turn, cos turn). Behind it, on that side, the gap opens. trees stand apart metres to either
// side: the shape of the model, its size, height and yaw. kind is the collision family of forest.js. slot counts from
// the left along the row in the hollow. Those that are known lie open to everybody; the others only to somebody who
// has found them out in the valley. from is how far before the gap ?start=gate-... sets somebody down. day is the light that falls into the hollow, soil the ground it thaws and litter
// what the wind has carried in from there.
const { sin, cos, hypot, abs, PI }=Math;

export const GATES=[
  { id:'ridge', x:1, z:-184, turn:1.96, slot:2, known:true, form:7, kind:7, apart:2.5, bough:4.1, trees:[[1.24,1.2,.6],[1.36,1.28,2.9]],
    day:[.62,.80,.42],soil:[.085,.068,.040],litter:[[.13,.17,.05],[.20,.13,.06]] },
  { id:'meadow', x:142, z:-278, turn:0, slot:3, known:true, form:10, kind:6, apart:2.5, bough:4.1, trees:[[1.2,1.15,2.1],[1.3,1.2,.4]],
    day:[.80,.98,.46],soil:[.070,.090,.030],litter:[[.24,.36,.07],[.62,.30,.40]] },
  { id:'shore', x:9, z:-727, turn:3.93, slot:4, form:1, kind:1, apart:2.45, bough:4.1, trees:[[1.4,1.32,1.2],[1.28,1.25,4.4]],
    day:[.62,.92,.66],soil:[.075,.070,.038],litter:[[.20,.34,.10],[.33,.36,.10]] },
  { id:'autumn', x:-338, z:-530, turn:1.96, slot:1, from:5.2, form:6, kind:6, apart:2.6, bough:4.1, trees:[[1.3,1.22,.3],[1.2,1.18,3.4]],
    day:[1.25,.70,.24],soil:[.130,.060,.022],litter:[[.75,.22,.03],[.72,.42,.05]] },
  { id:'river', x:97, z:-993, turn:4.32, slot:5, form:2, kind:2, apart:2.4, bough:4.1, trees:[[1.4,1.25,1],[1.5,1.3,4]],
    day:[.86,.80,.62],soil:[.080,.060,.040],litter:[[.42,.18,.42],[.18,.15,.06]] },
  { id:'whiteback', x:-346, z:-1117, turn:3.93, slot:0, form:3, kind:3, apart:2.4, bough:4.1, trees:[[1.4,1.1,2],[1.3,1.05,5]],snow:1,
    day:[.80,.98,1.22],soil:[.30,.36,.44],litter:[[.16,.18,.13],[.11,.09,.07]] },
];
export const gate=id=>GATES.find(g=>g.id===id);

// The hollow has a small map of its own around its pond. For everybody who asks where the walker is, that map lies
// this far beyond the valley's.
export const AWAY=9000;
export const inHollow=x=>x>AWAY-1000;

// The six gaps stand in a bow around the pond and look across it towards the moon, which hangs low over +z.
const BOW=21, FAN=1.12;
for (const g of GATES) {
  const a=(g.slot/(GATES.length-1)*2-1)*FAN;
  // turn points out of the hollow, as it points away from the trail outside.
  g.home={ x:BOW*sin(a),z:-BOW*cos(a),turn:PI-a*.86 };
}

// Where something is, seen from a gap: u along it and v through it, positive on the open side out in the valley.
export function local(at,x,z,to={}) {
  const s=sin(at.turn), c=cos(at.turn), dx=x-at.x, dz=z-at.z;
  to.u=dx*c-dz*s; to.v=dx*s+dz*c;
  return to;
}
export function place(at,u,v,to={}) {
  const s=sin(at.turn), c=cos(at.turn);
  to.x=at.x+u*c+v*s; to.z=at.z-u*s+v*c;
  return to;
}

// Nothing is sown in the gap and right behind it, no tree or stone stands in the way in or before the picture.
export const GAPS=GATES.flatMap(g=>[[-1.55,0,1.5],[0,0,1.5],[1.55,0,1.5],[0,2.3,2],[-1.5,1.6,1.4],[1.5,1.6,1.4],[0,4.6,1.7],[0,-1.9,1.3]]
  .map(([u,v,r])=>({ ...place(g,u,v),r,shade:0 })));
export const LAWNS=GATES.flatMap(g=>[[0,0,3.6],[0,4.5,4],[0,9,3],[0,-4.5,2.6]].map(([u,v,r])=>({ ...place(g,u,v),r })));

// The two trees of every gate as rows for forest.js.
export function* gateTrees() {
  for (const g of GATES) for (const side of [0,1]) {
    const [s,tall,a]=g.trees[side];
    yield { ...place(g,side ? g.apart : -g.apart,0),s,tall,a,kind:g.kind,form:g.form };
  }
}

// Has a step from o to p led through the gap, from its open side (+1) or towards it (-1)? 0 if it has not.
const A={}, B={};
export function crossed(g,at,ox,oz,x,z) {
  local(at,ox,oz,A); local(at,x,z,B);
  if (A.v>0===B.v>0) return 0;
  const u=A.u+(B.u-A.u)*A.v/(A.v-B.v);
  return abs(u)<g.apart ? A.v>0 ? 1 : -1 : 0;
}
export const nearest=(x,z)=>GATES.reduce((best,g)=>{ const d=hypot(g.x-x,g.z-z); return d<best.d ? { g,d } : best; },{ g:null,d:Infinity });
