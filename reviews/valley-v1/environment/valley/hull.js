// A hull that came down in the flooded meadow long ago. The trail walks in at one broken end and out at the
// other. Toward the lake and the sun only the frames still stand. The other side kept most of its planks.
// The bow broke off and lies past the far end with its stem in the air.
import * as THREE from 'three';
import { TAU, Rand, Geo, clamp, lerp, place, smooth, sweep } from '../../../../prototypes/valley-01/util.js';
import { PLACES } from './geography.js';
import { copies, still, weathered } from './relics.js';

const V=THREE.Vector3, UP=new V(0,1,0), { abs, acos, atan2, cos, sin, max, min, floor, PI }=Math;
const BEAM=5.2, DEPTH=8.4, KEEL=1.9, HEEL=.10, BAY=1.9, WIDEST=1.309; // the keel lies KEEL metres under the meadow

// Squared or round timber along a line. The last hand's breadth is a splintered end.
function spar(geo, pts, r0, r1, seg, tint, moss=.3, square=true) {
  sweep(geo,pts,(t,a)=>lerp(r0,r1,t)*(square ? seg>4 ? min(1.28,1/max(abs(cos(a)),abs(sin(a)))) : 1.2 : 1)*(t>.97 ? .5 : 1)*(1+.06*sin(t*31+r0*90)),seg,
    (t,u,l)=>[u*1.6+tint,l/5],(t,a)=>[[.8,.64+.34*cos(a),moss*(.5+.5*cos(a)),tint]]);
}
// A board: a thin box bent along its line. Each entry has a middle, the way across it and the way out of it.
function board(geo, line, wide, thick, tint, moss) {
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
  const wood=new Geo({aBark:4}), along=new V(at.dx,0,at.dz), aside=new V(-at.dz,0,at.dx), tone=()=>R.range(.15,.95);
  const world=(s,q,h)=>new V(at.x+s*at.dx-q*at.dz,y0+h,at.z+s*at.dz+q*at.dx);
  // Solid only where the trail stays wide enough to walk.
  const guard=(x,z,r)=>{ const t=land.trail(x,z); if (t.d>t.w+r+.35) solids.add(x,z,r); };

  // The side of the ship at s metres along it. The angle runs from the keel up to the rail.
  const depth=s=>DEPTH*(1+.10*(s/25)**2);
  const skin=(s,side,f)=>{ const q=side*BEAM*(1-.30*Math.pow(abs(s)/25,3))*Math.pow(sin(f),.75), h=depth(s)*(1-cos(f))/WIDEST-KEEL; return world(s,q-h*HEEL,h+q*HEEL); };
  const turn=(s,h)=>acos(clamp(1-(h+KEEL)*WIDEST/depth(s),-.31,1));

  for (let i=-12; i<=12; i++) for (const side of [-1,1]) {
    const s=i*BAY+R.range(-.14,.14), broken=R()<(side>0 ? .12 : .28), top=broken ? R.range(1.0,1.4) : side>0 ? R.range(1.66,1.885) : R.range(1.45,1.86), n=high ? 13 : 8, pts=[];
    for (let k=0; k<=n; k++) pts.push(skin(s,side,lerp(.42,top,k/n)));
    spar(wood,pts,.20,.125,seg,tone(),.42);
    for (const h of [.1,.9,1.7]) { const p=skin(s,side,turn(s,h)); guard(p.x,p.z,.22); }
  }
  yield;

  // ---- planks ----
  const strakes=[]; for (let f=.60; f<1.86;) { strakes.push(f); f+=.0042/skin(0,1,f).distanceTo(skin(0,1,f+.01)); }
  for (const side of [-1,1]) strakes.forEach(f=>{
    for (let i=-13; i<13;) {
      const n=min(13-i,2+floor(R()*3)), s0=i*BAY+.02, s1=(i+n)*BAY-.02, mid=(s0+s1)/2, up=(f-.6)/1.26, h=depth(mid)*(1-cos(f))/WIDEST-KEEL, r=R(), loose=R()<.3 ? R.range(.1,.42) : 0, end=R()<.5, tint=tone();
      i+=n;
      // Two breaches reach the ground on the planked side. The mast took the rail with it where it fell.
      const breach=abs(mid+9.5)<2.6 || abs(mid-14.5)<3, mast=f>1.36 && mid>-1.5 && mid<6.5;
      const keep=side<0 ? .60-2.3*up : mast ? 0 : h<2.1 ? (breach ? 0 : 1) : 1.08-.7*up*up-1.2*max(0,noise.n2(mid*.11+9,f*2.3+3))-.5*smooth(17,25,abs(mid));
      if (r>keep) continue;
      const line=[];
      for (let k=0; k<=n; k++) {
        const t=k/n, s=lerp(s0,s1,t), p=skin(s,side,f), across=skin(s,side,f+.02).sub(p).normalize(), out=along.clone().cross(across).normalize();
        if (out.dot(aside)*side<0) out.negate();
        line.push({ p:p.addScaledVector(out,.235+loose*Math.pow(end ? t : 1-t,3)), up:across, out });
      }
      board(wood,line,.40,.065,tint,.10+.34*(1-up));
      if (h>.1 && h<1.8) for (let d=0; d<=n*BAY; d+=.7) { const p=skin(s0+d,side,f); guard(p.x,p.z,.3); }
    }
  });
  yield;

  // ---- deck beams, what is left of the deck, and boards on the ground ----
  const strands=[], ferns=[], shelves=[], bells=[];
  for (const [i,whole] of [[-10,1],[-8,1],[-6,0],[-4,1],[-1,0],[4,1],[6,0],[8,1],[11,0]]) {
    const s=i*BAY, a=skin(s,1,turn(s,4.5)), b=skin(s,-1,turn(s,4.1)), span=whole ? 1 : R.range(.36,.6), pts=[];
    for (let k=0; k<=8; k++) { const t=k/8*span, p=a.clone().lerp(b,t); p.y+=.22*sin(PI*t)-(whole ? 0 : 1.1*(k/8)**3); pts.push(p); }
    spar(wood,pts,.17,whole ? .16 : .11,seg,tone(),.75);
    for (let k=0; k<(phone ? 1 : 4); k++) { const p=pts[1+floor(R()*7)], l=min(R.range(.5,2.2),p.y-y0-2.3); if (l>.25) strands.push(place(p.x,p.y-.08,p.z,R()*TAU,R.range(.9,1.6),null,0,l)); ferns.push(place(p.x,p.y+.14,p.z,R()*TAU,R.range(.8,1.6))); }
  }
  for (let q=1.15; q<4.4; q+=.35) {
    const s0=R.pick([-19,-19,-15.2]), s1=R.pick([-7.6,-7.6,-11.4]), tint=tone(); if (R()<.22) continue;
    const h=4.72+R.range(0,.03); board(wood,[0,.5,1].map(t=>({ p:world(lerp(s0,s1,t),q-h*HEEL,h+q*HEEL-.12*sin(PI*t)), up:aside, out:UP })),.32,.06,tint,.45);
  }
  for (let i=0; i<(phone ? 5 : 11); i++) {
    const s=R.range(-21,21), q=R.sign()*R.range(2.3,3.3), a=R.range(-.5,.5), L=R.range(1.2,2.6), up=aside.clone().applyAxisAngle(UP,a), go=along.clone().applyAxisAngle(UP,a), tint=tone();
    board(wood,[-1,0,1].map(t=>{ const p=world(s,q,0).addScaledVector(go,t*L); p.y=land.height(p.x,p.z)+.03+.05*t; return { p, up, out:UP }; }),.34,.06,tint,.6);
  }

  // ---- the mast, its yard and what hangs from them ----
  const foot=world(4.2,2.75,-.6), lean=along.clone().multiplyScalar(-.30).addScaledVector(aside,.34).addScaledVector(UP,.89).normalize(), mast=[];
  for (let k=0; k<=12; k++) mast.push(foot.clone().addScaledVector(lean,k*1.8).addScaledVector(along,.25*sin(k*.5)));
  spar(wood,mast,.36,.17,high ? 12 : 6,.55,.35,false);
  guard(foot.x,foot.z,.5); { const p=mast[1]; guard(p.x,p.z,.45); }
  const cross=mast[9], yard=[]; for (let k=0; k<=8; k++) { const t=k/4-1; yard.push(cross.clone().addScaledVector(along,t*5.2).addScaledVector(UP,-1.5*t-.22*t*t).addScaledVector(aside,-.36)); }
  spar(wood,yard,.15,.08,high ? 8 : 5,.7,.2,false);
  const rope=(a,b,sag)=>{ const pts=[]; for (let k=0; k<=9; k++) { const t=k/9, p=a.clone().lerp(b,t); p.y-=sag*4*t*(1-t); pts.push(p); } sweep(wood,pts,()=>.027,3,(t,u,l)=>[u,l],()=>[[1,.8,.2,.3]]); };
  for (const [s,sag] of [[-5.7,1.0],[-1.9,.7],[9.5,1.3],[13.3,1.9]]) rope(mast[10],skin(s,1,1.62),sag);
  rope(yard[0],yard[0].clone().add(new V(.2,-4.8,.1)),0); rope(yard[8],yard[8].clone().add(new V(-.3,-3.1,.2)),0);
  for (let k=0; k<(phone ? 3 : 10); k++) { const p=yard[floor(R()*9)]; strands.push(place(p.x,p.y-.05,p.z,R()*TAU,R.range(1.2,2.2),null,0,R.range(1.4,3.6))); }

  const timber=weathered(mats.bark,{ dark:[.034,.029,.024], light:[.345,.312,.262], moss:.9 });
  still(group,wood.build(),timber,'hull-nave'); yield;

  // ---- the bow, in its own frame: x along it, y up, z across ----
  const piece=new Geo({aBark:4}), Z=new V(0,0,1);
  const cheek=(w,side,f)=>new V(w,DEPTH*(1+.014*w)*(1-cos(f))/WIDEST-KEEL+.02*w*w,side*4.4*(1-Math.pow(max(0,w)/10.6,1.7))*Math.pow(sin(f),max(.6,.75+.05*w)));
  for (let i=0; i<6; i++) for (const side of [-1,1]) { const top=R.range(1.7,1.88), pts=[]; for (let k=0; k<=9; k++) pts.push(cheek(i*1.7,side,lerp(.2,top,k/9))); spar(piece,pts,.19,.12,seg,tone(),.4); }
  for (const side of [-1,1]) for (const f of strakes) {
    for (let w=-.6; w<9.6;) {
      const L=min(9.7-w,R.range(3,5.4)), keep=R()<1.02-.5*((f-.6)/1.26)**2, tint=tone(), line=[];
      if (keep) for (let k=0; k<=4; k++) {
        const u=w+L*k/4, p=cheek(u,side,f), across=cheek(u,side,f+.02).sub(p).normalize(), out=cheek(u+.05,side,f).sub(p).cross(across).normalize();
        if (out.dot(Z)*side<0) out.negate(); line.push({ p:p.addScaledVector(out,.22), up:across, out });
      }
      if (keep) board(piece,line,.41,.065,tint,.2); w+=L+.03;
    }
  }
  { const stem=[], sprit=[]; for (let k=0; k<=10; k++) { const t=k/10; stem.push(new V(8.9+4.1*t*t+.3*t,-2+11.4*t,0)); sprit.push(new V(8.2+10.5*t,7+4.6*t,.05*sin(t*6))); } spar(piece,stem,.30,.24,seg,.5,.3); spar(piece,sprit,.21,.09,high ? 9 : 5,.6,.2,false); }
  const px=92.5, pz=-423.5, place3=new THREE.Matrix4().makeTranslation(px,land.height(px,pz)+.1,pz).multiply(new THREE.Matrix4().makeRotationY(-.38)).multiply(new THREE.Matrix4().makeRotationZ(.36)).multiply(new THREE.Matrix4().makeRotationX(-.62));
  const bow=piece.build(); bow.applyMatrix4(place3); bow.computeBoundingSphere(); still(group,bow,timber,'hull-bow');
  for (let w=0; w<11; w+=1.3) { const p=new V(w,0,0).applyMatrix4(place3); guard(p.x,p.z,lerp(3.7,1.2,w/11)); }

  // ---- what has moved in ----
  for (let i=0; i<(phone ? 10 : 34); i++) {
    const s=R.range(-20,20), side=R()<.7 ? 1 : -1, h=R.range(.3,3), p=skin(s,side,turn(s,h));
    shelves.push(place(p.x,p.y,p.z,atan2(-aside.x*side,-aside.z*side)+R.range(-.3,.3),R.range(.10,.30)));
  }
  for (let i=0; i<(phone ? 10 : 30); i++) { const s=R.range(-21,21), q=R.sign()*R.range(2.6,3.7), p=world(s,q,0); if (land.trail(p.x,p.z).d>1.6) bells.push(place(p.x,land.height(p.x,p.z)-.02,p.z,R()*TAU,R.range(.8,1.3))); }
  const small=[copies(root,group,'hanging',strands),copies(root,group,'limb-ferns',ferns),copies(root,group,'fungus',shelves),copies(root,group,'moonbell',bells)].filter(Boolean);
  return { group, x:at.x, z:at.z, reach:1500, near:[[small,72]] };
}
