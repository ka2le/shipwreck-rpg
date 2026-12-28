// The face hidden from the trail is the way through. Its normal is (sin turn, cos turn).
// Forest planting, live views, footsteps, bookmarked starts and the travel study share these sites.
// Slot is the original seed for the bark and frost on each arch. Kind sets its solid trunk radius.
const { sin, cos, hypot, abs, PI }=Math;

export const PAIRS=[
  [
    { id:'ridge', pitch:.24, label:'First ridge', x:1, z:-184, turn:1.96, slot:2, known:true, form:7, kind:7, apart:2.5, trees:[[1.24,1.2,.6],[1.36,1.28,2.9]] },
    { id:'shore', pitch:.09, label:'Far lake bank', x:-19, z:-704, turn:.61, slot:4, form:1, kind:1, apart:2.45, trees:[[1.4,1.32,1.2],[1.28,1.25,4.4]] },
  ],[
    { id:'mouth', pitch:-.06, label:'River willows', x:146, z:-736, turn:2.04, slot:6, form:5, kind:5, apart:2.55, trees:[[1.19,1.16,.5],[1.32,1.17,4.7]] },
    { id:'rimefold', pitch:-.02, label:'Rimefold', x:492, z:-974, turn:2.01, slot:7, form:7, kind:7, apart:2.45, trees:[[1.36,1.22,1.9],[1.26,1.2,4.6]],snow:1 },
  ],[
    { id:'pass', pitch:-.21, label:'Snow pass', x:391, z:-1097, turn:-.98, slot:8, form:7, kind:7, apart:2.5, trees:[[1.42,1.25,.82],[1.4,1.23,3]],snow:1 },
    { id:'autumn', pitch:.16, label:'Autumn wood', x:-338, z:-530, turn:1.96, slot:1, from:5.2, form:6, kind:6, apart:2.6, trees:[[1.3,1.22,.3],[1.2,1.18,3.4]] },
  ],[
    { id:'amber', pitch:.31, label:'Amber glen', x:-329, z:-673, turn:1.55, slot:9, form:10, kind:6, apart:2.55, trees:[[1.27,1.1,.4],[1.25,1.19,2.6]] },
    { id:'river', pitch:.01, label:'River heath', x:97, z:-993, turn:4.32, slot:5, form:7, kind:7, apart:2.4, trees:[[1.4,1.25,1],[1.5,1.3,4]] },
  ],[
    { id:'springs', pitch:.37, label:'Spring cedars', x:177, z:-1074, turn:5.01, slot:10, form:7, kind:7, apart:2.55, trees:[[1.34,1.23,.7],[1.22,1.24,2.1]] },
    { id:'whiteback', pitch:.08, label:'Whiteback', x:-328, z:-1159, turn:3.34, slot:0, form:3, kind:3, apart:2.4, trees:[[1.4,1.1,2],[1.3,1.05,5]],snow:1 },
  ],[
    { id:'lantern', pitch:.41, label:'Lantern snowline', x:-377, z:-1011, turn:.58, slot:11, form:7, kind:7, apart:2.5, trees:[[1.29,1.19,1.8],[1.27,1.12,4]],snow:1 },
    { id:'meadow', pitch:-.2, label:'Beck meadows', x:142, z:-278, turn:0, slot:3, known:true, form:10, kind:6, apart:2.5, trees:[[1.2,1.15,2.1],[1.3,1.2,.4]] },
  ],
];
export const GATES=PAIRS.flatMap(pair=>pair.map((g,i)=>({ ...g, bough:4.1, partner:pair[1-i].id })));
export const gate=id=>GATES.find(g=>g.id===id);

// The bookmarked starts still show the ordinary side. The travel study starts facing the view.
export function gateApproach(id,trail=false) {
  const g=gate(id);
  if (!g) return null;
  const {x,z}=place(g,0,trail ? -(g.from ?? 6.5) : 6);
  return {x,z,yaw:g.turn+(trail ? PI : 0),pitch:trail ? -.04 : g.pitch ?? -.04};
}

// The paired face looks out, so its frame as seen through the gap is turned by half a turn.
// Keeping the same transform for the eye and the body also preserves off-centre crossings.
export function exitFrame(g,height) {
  const to=gate(g.partner);
  return { x:to.x, z:to.z, y:height(to.x,to.z), turn:to.turn+PI };
}

export function crossPose(pose,from,exit,height) {
  const {u,v}=local(from,pose.x,pose.z);
  const {x,z}=place(exit,u,Math.min(v,-.001));
  const dy=height(x,z)-height(pose.x,pose.z);
  const a=exit.turn-from.turn, angle=Math.atan2(sin(a),cos(a)), {vx,vz}=pose;
  pose.x=x; pose.z=z; pose.y+=dy; pose.yaw+=angle;
  pose.vx=vx*cos(a)+vz*sin(a); pose.vz=vz*cos(a)-vx*sin(a);
  return {angle,dy};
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
  return abs(u)<g.apart-.6 ? A.v>0 ? 1 : -1 : 0;
}
export const nearest=(x,z)=>GATES.reduce((best,g)=>{ const d=hypot(g.x-x,g.z-z); return d<best.d ? { g,d } : best; },{ g:null,d:Infinity });
