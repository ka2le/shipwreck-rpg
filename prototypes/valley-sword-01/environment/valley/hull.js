// A hull that came down in the flooded meadow long ago. The trail walks in at one broken end and out at the
// other. Toward the lake and the sun only the frames still stand. The other side kept most of its planks.
// The bow broke off and lies past the far end with its stem in the air.
import * as THREE from 'three';
import { TAU, Rand, clamp, lerp, place, smooth, sweep } from '../../../valley-01/util.js';
import { PLACES } from './geography.js';
import { copies, weathered } from './relics.js';
import { shipwright } from './shipwright.js';
import { driftwood } from './patina.js';
import { Remains } from './remains.js';

const V=THREE.Vector3, UP=new V(0,1,0), { abs, acos, atan2, cos, sin, max, min, floor, PI }=Math;
const BEAM=5.2, DEPTH=8.4, KEEL=1.9, HEEL=.10, BAY=1.9, WIDEST=1.309; // the keel lies KEEL metres under the meadow

// The bow lies on its side with its nose in the air. Whoever walks in at the broken end can climb its planks as far
// as the stem. BOW is where it lies, cheek a point of its skin: w metres toward the stem, f up from the keel.
export const BOW={ x:92.5,z:-423.5 };
export const bowMatrix=y=>new THREE.Matrix4().makeTranslation(BOW.x,y+.1,BOW.z).multiply(new THREE.Matrix4().makeRotationY(-.38)).multiply(new THREE.Matrix4().makeRotationZ(.36)).multiply(new THREE.Matrix4().makeRotationX(-.62));
export const cheek=(w,side,f)=>new V(w,DEPTH*(1+.014*w)*(1-cos(f))/WIDEST-KEEL+.02*w*w,side*4.4*(1-Math.pow(max(0,w)/10.6,1.7))*Math.pow(sin(f),max(.6,.75+.05*w)));
// The lower side of it as one surface, in metres of the world. out is how far outside the ribs it runs.
export function bowFloor(matrix,{ out=0,from=-.6,to=9.7,low=1.85,high=.7,rows=36,cols=26 }={}) {
  const pos=[], index=[], at=(w,u)=>cheek(w,u<0 ? -1 : 1,abs(u)), p=new V(), n=new V();
  for (let i=0; i<=rows; i++) for (let j=0; j<=cols; j++) {
    const w=lerp(from,to,i/rows), u=lerp(-low,high,j/cols), e=.03;
    p.copy(at(w,u));
    if (out) { n.copy(at(w,u+e)).sub(at(w,u-e)).cross(at(w+e,u).sub(at(w-e,u))).normalize(); p.addScaledVector(n,-out); }
    p.applyMatrix4(matrix); pos.push(p.x,p.y,p.z);
    if (i && j) { const o=i*(cols+1)+j; index.push(o-cols-2,o-1,o-cols-1,o-cols-1,o-1,o); }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(index);
  return g;
}

// Squared or round timber along a line. The last hand's breadth is a splintered end.
function flightSpar(geo, pts, r0, r1, seg, tint, moss=.3, square=true) {
  sweep(geo,pts,(t,a)=>lerp(r0,r1,t)*(square ? seg>4 ? min(1.28,1/max(abs(cos(a)),abs(sin(a)))) : 1.2 : 1)*(t>.97 ? .5 : 1)*(1+.06*sin(t*31+r0*90)),seg,
    (t,u,l)=>[u*1.6+tint,l/5],(t,a)=>[[.8,.64+.34*cos(a),moss*(.5+.5*cos(a)),tint]]);
}
// A board: a thin box bent along its line. Each entry has a middle, the way across it and the way out of it.
function flightBoard(geo, line, wide, thick, tint, moss) {
  const n=line.length, corner=(e,[u,v])=>e.p.clone().addScaledVector(e.up,u*wide/2).addScaledVector(e.out,v*thick/2), dir=line[n-1].p.clone().sub(line[0].p), len=dir.length();
  const face=(rows,want,uv)=>{ // rows of two corners, turned so that they face the wanted way
    const [[a,b],[c]]=rows; if (b.clone().sub(a).cross(c.clone().sub(a)).dot(want)<0) for (const r of rows) r.reverse();
    geo.surface(rows.length,2,rows.flat().flatMap(p=>[p.x,p.y,p.z]),false,uv,()=>[[1,.86,moss,tint]]);
  };
  for (const [a,b,axis,s] of [[[-1,1],[1,1],'out',1],[[-1,-1],[1,-1],'out',-1],[[1,-1],[1,1],'up',1],[[-1,-1],[-1,1],'up',-1]])
    face(line.map(e=>[corner(e,a),corner(e,b)]),line[0][axis].clone().multiplyScalar(s),(i,j)=>[tint*7+j*(axis==='out' ? wide : thick)*.95,tint*3+i/(n-1)*len/7]);
  for (const [e,s] of [[line[0],-1],[line[n-1],1]]) face([[corner(e,[-1,-1]),corner(e,[1,-1])],[corner(e,[-1,1]),corner(e,[1,1])]],dir.clone().multiplyScalar(s),(i,j)=>[j*.2,i*.02]);
}

export function* layHull({ parent, land, solids, noise, Q, seed, root, mats }) {
  const at=PLACES.hull, R=Rand(seed*67+9), high=Q.name==='high', phone=Q.name==='phone', y0=land.height(at.x,at.z), seg=high ? 8 : 4;
  const group=new THREE.Group(); group.name='meadow-hull'; parent.add(group);
  const wood=new Remains(land), along=new V(at.dx,0,at.dz), aside=new V(-at.dz,0,at.dx), tone=()=>R.range(.15,.95);
  const painted=!!land.paint, frames=new Map(), F=Rand(seed*31+583);
  const { spar, board, collar }=painted ? shipwright(seed,phone,high) : { spar:flightSpar, board:flightBoard };
  const world=(s,q,h)=>new V(at.x+s*at.dx-q*at.dz,y0+h,at.z+s*at.dz+q*at.dx);
  // Solid only where the trail stays wide enough to walk.
  const guard=(x,z,r)=>{ const t=land.trail(x,z); if (t.d>t.w+r+.35) solids.add(x,z,r); };

  // The side of the ship at s metres along it. The angle runs from the keel up to the rail.
  const depth=s=>DEPTH*(1+.10*(s/25)**2);
  const skin=(s,side,f,settle=painted)=>{
    const q=side*BEAM*(1-.30*Math.pow(abs(s)/25,3))*Math.pow(sin(f),.75), h=depth(s)*(1-cos(f))/WIDEST-KEEL;
    const p=world(s,q-h*HEEL,h+q*HEEL);
    if (settle && h>2) {
      // Above the waterlogged foot each run of frames has settled together.
      const slump=smooth(2,7,h), fold=noise.n2(s*.13+side*7,f*.4);
      p.addScaledVector(aside,slump*(1.9*fold+.21*sin(s*.56)));
      p.y-=slump*(.31+.83*fold);
    }
    return p;
  };
  const turn=(s,h)=>acos(clamp(1-(h+KEEL)*WIDEST/depth(s),-.31,1));

  const beams=[[-10,1],[-8,1],[-6,0],[-4,1],[-1,0],[4,1],[6,0],[8,1],[11,0]];
  const frame=(i,side)=>frames.get(2*i+(side>0?1:0));
  for (let i=-12; i<=12; i++) for (const side of [-1,1]) {
    const s=i*BAY+R.range(-.14,.14), broken=R()<(side>0 ? .12 : .28), top=broken ? R.range(1.0,1.4) : side>0 ? R.range(1.66,1.885) : R.range(1.45,1.86), n=high ? 13 : 8, pts=[];
    const support=beams.some(([bay,whole])=>i===bay && (side>0 || whole));
    const split=side<0 && !support && F()<.54;
    const tip=painted ? (support ? max(1.59,top) : split ? F.range(.97,1.37) : top) : top;
    for (let k=0; k<=n; k++) {
      const p=skin(s,side,lerp(.42,tip,k/n));
      if (painted && side<0 && !support) {
        const sway=smooth(1.8,5.6,p.y-y0);
        p.addScaledVector(along,sway*sin(i*1.16)*.79).addScaledVector(aside,-sway*.46);
      }
      pts.push(p);
    }
    frames.set(2*i+(side>0?1:0),{s,tip,pts});
    spar(wood,pts,painted ? F.range(.21,.30) : .20,painted ? F.range(.145,.21) : .125,seg,tone(),.42);
    for (const h of [.1,.9,1.7]) { const p=skin(s,side,turn(s,h)); guard(p.x,p.z,.22); }
  }
  yield;

  // ---- planks ----
  const strakes=[]; for (let f=.60; f<1.86;) { strakes.push(f); f+=.0042/skin(0,1,f,false).distanceTo(skin(0,1,f+.01,false)); }
  for (const side of [-1,1]) strakes.forEach(f=>{
    for (let i=-13; i<13;) {
      const n=min(13-i,2+floor(R()*3)), s0=i*BAY+.02, s1=(i+n)*BAY-.02, mid=(s0+s1)/2, up=(f-.6)/1.26, h=depth(mid)*(1-cos(f))/WIDEST-KEEL, r=R(), loose=R()<.3 ? R.range(.1,.42) : 0, end=R()<.5, tint=tone();
      i+=n;
      // Two breaches reach the ground on the planked side. The mast took the rail with it where it fell.
      const breach=abs(mid+9.5)<2.6 || abs(mid-14.5)<3, mast=f>1.36 && mid>-1.5 && mid<6.5;
      const keep=side<0 ? .60-2.3*up : mast ? 0 : h<2.1 ? (breach ? 0 : 1) : 1.08-.7*up*up-1.2*max(0,noise.n2(mid*.11+9,f*2.3+3))-.5*smooth(17,25,abs(mid));
      if (r>keep) continue;
      const bays=Array.from({length:n+1},(_,k)=>frame(i-n+k,side));
      if (painted && h>2.1 && !bays.some(b=>b && b.tip>=f)) continue;
      const torn=painted && (loose || abs(mid)>18 || breach || F()<.31);
      const line=[];
      for (let k=0; k<=n; k++) {
        const t=k/n, s=lerp(s0,s1,t), p=skin(s,side,f), across=skin(s,side,f+.02).sub(p).normalize(), out=along.clone().cross(across).normalize();
        if (out.dot(aside)*side<0) out.negate();
        const curl=loose*Math.pow(end ? t : 1-t,3);
        if (painted) p.addScaledVector(across,-curl*(.44+up*2.9)+.035*sin(s*.64+f*7));
        line.push({ p:p.addScaledVector(out,(painted ? .175 : .235)+curl), up:across, out });
      }
      board(wood,line,.40,painted ? .104 : .065,tint,.10+.34*(1-up),torn);
      if (h>.1 && h<1.8) for (let d=0; d<=n*BAY; d+=.7) { const p=skin(s0+d,side,f); guard(p.x,p.z,.3); }
    }
  });
  yield;

  // ---- deck beams, what is left of the deck, and boards on the ground ----
  const strands=[], ferns=[], shelves=[], bells=[];
  for (const [i,whole] of beams) {
    const s=i*BAY, a=skin(s,1,turn(s,4.5)), b=skin(s,-1,turn(s,4.1)), span=whole ? 1 : R.range(.36,.6), pts=[];
    for (let k=0; k<=8; k++) { const t=k/8*span, p=a.clone().lerp(b,t); p.y+=.22*sin(PI*t)-(whole ? 0 : 1.1*(k/8)**3); pts.push(p); }
    spar(wood,pts,painted ? .24 : .17,whole ? .16 : .11,seg,tone(),.75,true,!whole);
    if (painted) {
      // Curved knees, still bolted through the stronger beams.
      for (const side of [1,-1]) {
        if (side<0 && !whole) continue;
        const f=frame(i,side), heel=skin(f.s,side,turn(f.s,side>0 ? 2.61 : 3.04));
        const joint=side>0 ? a : b, toe=pts[side>0 ? (whole?1:2) : 7];
        const knee=new THREE.QuadraticBezierCurve3(heel,joint.clone().lerp(toe,.08),toe);
        spar(wood,knee.getPoints(5),.16,.135,seg,F(),.35,true,false);
        if (F()<.7) collar(wood,pts,side>0 ? 1 : 7,side>0 ? .252 : .19,true);
      }
    }
    for (let k=0; k<(phone ? 1 : 4); k++) { const p=pts[1+floor(R()*7)], l=min(R.range(.5,2.2),p.y-y0-2.3); if (l>.25) strands.push(place(p.x,p.y-.08,p.z,R()*TAU,R.range(.9,1.6),null,0,l)); ferns.push(place(p.x,p.y+.14,p.z,R()*TAU,R.range(.8,1.6))); }
  }
  for (let q=1.15; q<4.4; q+=.35) {
    const s0=R.pick([-19,-19,-15.2]), s1=R.pick([-7.6,-7.6,-11.4]), tint=tone(); if (R()<.22) continue;
    const h=4.72+R.range(0,.03); board(wood,[0,.5,1].map(t=>({ p:world(lerp(s0,s1,t),q-h*HEEL,h+q*HEEL-.12*sin(PI*t)), up:aside, out:UP })),.32,.06,tint,.45,painted);
  }
  for (let i=0; i<(phone ? 5 : 11); i++) {
    const s=R.range(-21,21), q=R.sign()*R.range(2.3,3.3), a=R.range(-.5,.5), L=R.range(1.2,2.6), up=aside.clone().applyAxisAngle(UP,a), go=along.clone().applyAxisAngle(UP,a), tint=tone();
    const steps=painted ? [-1,-.5,0,.5,1] : [-1,0,1];
    board(wood,steps.map(t=>{ const p=world(s,q,0).addScaledVector(go,t*L); p.y=land.height(p.x,p.z)+.03+.05*t; return { p, up, out:UP }; }),.34,painted ? .12 : .06,tint,.6,painted);
  }

  // ---- the mast, its yard and what hangs from them ----
  const foot=world(4.2,2.75,-.6), lean=along.clone().multiplyScalar(-.30).addScaledVector(aside,.34).addScaledVector(UP,.89).normalize(), mast=[];
  for (let k=0; k<=12; k++) mast.push(foot.clone().addScaledVector(lean,k*1.8).addScaledVector(along,.25*sin(k*.5)));
  spar(wood,mast,.36,.17,high ? 12 : 6,.55,.35,false);
  if (painted) for (const k of [1,3,8,10]) collar(wood,mast,k,lerp(.39,.21,k/12),false);
  guard(foot.x,foot.z,.5); { const p=mast[1]; guard(p.x,p.z,.45); }
  const cross=mast[9], yard=[]; for (let k=0; k<=8; k++) { const t=k/4-1; yard.push(cross.clone().addScaledVector(along,t*5.2).addScaledVector(UP,-1.5*t-.22*t*t).addScaledVector(aside,-.36)); }
  spar(wood,yard,.15,.08,high ? 8 : 5,.7,.2,false);
  const rope=(a,b,sag)=>{ const pts=[]; for (let k=0; k<=9; k++) { const t=k/9, p=a.clone().lerp(b,t); p.y-=sag*4*t*(1-t); pts.push(p); } sweep(wood,pts,()=>.027,3,(t,u,l)=>[u,l],()=>[[1,.8,.2,.3]]); };
  for (const [s,sag] of [[-5.7,1.0],[-1.9,.7],[9.5,1.3],[13.3,1.9]]) {
    const f=frame(Math.round(s/BAY),1);
    rope(mast[10],painted ? f.pts.at(-2) : skin(s,1,1.62),sag);
  }
  if (painted) {
    // The thin shrouds on the open side have lost most of their tension.
    for (const [i,j,k,sag] of [[-12,-10,2,.61],[-10,-8,2,1.2],[-8,-4,2,1.36],[4,8,1,1.7]]) {
      rope(frame(i,-1).pts.at(-k),frame(j,-1).pts.at(-k),sag);
    }
    rope(mast[9],frame(-4,-1).pts.at(-2),1.2);
    rope(mast[10],frame(8,-1).pts.at(-2),1.9);
  }
  rope(yard[0],yard[0].clone().add(new V(.2,-4.8,.1)),0); rope(yard[8],yard[8].clone().add(new V(-.3,-3.1,.2)),0);
  for (let k=0; k<(phone ? 3 : 10); k++) { const p=yard[floor(R()*9)]; strands.push(place(p.x,p.y-.05,p.z,R()*TAU,R.range(1.2,2.2),null,0,R.range(1.4,3.6))); }

  const timber=painted ? driftwood(mats.bark) : weathered(mats.bark,{ dark:[.034,.029,.024], light:[.345,.312,.262], moss:.9 });
  wood.addTo(group,timber,'hull-nave',y0); yield;

  // ---- the bow, in its own frame: x along it, y up, z across ----
  const piece=new Remains(land), Z=new V(0,0,1);
  for (let i=0; i<6; i++) for (const side of [-1,1]) { const top=R.range(1.7,1.88), pts=[]; for (let k=0; k<=9; k++) pts.push(cheek(i*1.7,side,lerp(.2,top,k/9))); spar(piece,pts,.19,.12,seg,tone(),.4); }
  for (const side of [-1,1]) for (const f of strakes) {
    for (let w=-.6; w<9.6;) {
      const L=min(9.7-w,R.range(3,5.4)), keep=R()<1.02-.5*((f-.6)/1.26)**2, tint=tone(), line=[];
      if (keep) for (let k=0; k<=4; k++) {
        const u=w+L*k/4, p=cheek(u,side,f), across=cheek(u,side,f+.02).sub(p).normalize(), out=cheek(u+.05,side,f).sub(p).cross(across).normalize();
        if (out.dot(Z)*side<0) out.negate(); line.push({ p:p.addScaledVector(out,.22), up:across, out });
      }
      if (keep && (!painted || L>.48)) board(piece,line,.41,painted ? .108 : .065,tint,.2,painted && w<0); w+=L+.03;
    }
  }
  { const stem=[], sprit=[]; for (let k=0; k<=10; k++) { const t=k/10; stem.push(new V(8.9+4.1*t*t+.3*t,-2+11.4*t,0)); sprit.push(new V(8.2+10.5*t,7+4.6*t,.05*sin(t*6))); } spar(piece,stem,.30,.24,seg,.5,.3); spar(piece,sprit,.21,.09,high ? 9 : 5,.6,.2,false); }
  const place3=bowMatrix(land.height(BOW.x,BOW.z));
  piece.addTo(group,timber,'hull-bow',y0,place3);
  for (let w=0; w<11; w+=1.3) { const p=new V(w,0,0).applyMatrix4(place3); guard(p.x,p.z,lerp(3.7,1.2,w/11)); }
  if (painted) land.holds?.shell(bowFloor(place3,{ out:.12 }),.4);

  // ---- what has moved in ----
  for (let i=0; i<(phone ? 10 : 34); i++) {
    const s=R.range(-20,20), side=R()<.7 ? 1 : -1, h=R.range(.3,3), p=skin(s,side,turn(s,h));
    if (painted) {
      const f=frame(Math.round(s/BAY),side);
      p.copy(skin(f.s,side,min(f.tip-.13,turn(f.s,h))));
    }
    shelves.push(place(p.x,p.y,p.z,atan2(-aside.x*side,-aside.z*side)+R.range(-.3,.3),R.range(.10,.30)));
  }
  for (let i=0; i<(phone ? 10 : 30); i++) { const s=R.range(-21,21), q=R.sign()*R.range(2.6,3.7), p=world(s,q,0); if (land.trail(p.x,p.z).d>1.6) bells.push(place(p.x,land.height(p.x,p.z)-.02,p.z,R()*TAU,R.range(.8,1.3))); }
  const small=[copies(root,group,'hanging',strands),copies(root,group,'limb-ferns',ferns),copies(root,group,'fungus',shelves),copies(root,group,'moonbell',bells)].filter(Boolean);
  return { group, x:at.x, z:at.z, reach:1500, near:[[small,72]] };
}
