// What a whale leaves when it falls out of the sky and a meadow is given time. It came down on its back, so
// the ribs still stand. The trail passes under its jaw and between the spine and the ribs. The tail runs on
// toward the autumn wood.
import * as THREE from 'three';
import { TAU, Rand, Geo, curve, lerp, place, smooth, sweep } from '../../../valley-01/util.js';
import { PLACES } from './geography.js';
import { copies, still, weathered } from './relics.js';

const V=THREE.Vector3, UP=new V(0,1,0), { abs, atan2, cos, sin, exp, max, min, floor, round, sign, PI }=Math;
const MIDDLE=-2.15; // the cage lies to one side, so that its spine leaves the trail free

export function* layBones({ parent, land, solids, noise, Q, seed, root, mats }) {
  // R shapes the bones, which are solid and so the same at every detail. dress only sets what grows on them.
  const at=PLACES.bones, R=Rand(seed*73+21), dress=Rand(seed*73+22), high=Q.name==='high', phone=Q.name==='phone', y0=land.height(at.x,at.z), seg=high ? 10 : phone ? 5 : 7;
  const group=new THREE.Group(); group.name='bone-garden'; parent.add(group);
  const bone=new Geo({aBark:4}), along=new V(at.dx,0,at.dz), aside=new V(-at.dz,0,at.dx);
  const world=(s,q,h)=>new V(at.x+s*at.dx-q*at.dz,y0+h,at.z+s*at.dz+q*at.dx);
  const lie=(s,q,h)=>{ const p=world(s,q,0); p.y=land.height(p.x,p.z)+h; return p; };
  const guard=(p,r)=>{ const t=land.trail(p.x,p.z); if (t.d>t.w+r+.35) solids.add(p.x,p.z,r); };
  // Bones are flat ovals with a finer grain than wood. shape gives the radius along t.
  const shaft=(pts,shape,flat,tint,moss=.35,n=seg)=>sweep(bone,pts,(t,a)=>shape(t)*(1+flat*cos(2*a))*(1+.03*sin(t*23+a*3)),n,(t,u,l)=>[u*2+tint*5,l/3.4],(t,a)=>[[.9,.70+.28*cos(a),moss*(.6+.4*cos(a)),tint]]);
  const strands=[], shelves=[], bells=[], ferns=[];
  function bed(p, n, spread, size) { // moonbells take to old bone
    for (let i=0; i<n; i++) { const a=dress()*TAU, d=spread*Math.sqrt(dress()), x=p.x+cos(a)*d, z=p.z+sin(a)*d; if (land.trail(x,z).d>1.5) bells.push(place(x,land.height(x,z)-.02,z,dress()*TAU,size*dress.range(.7,1.25))); }
  }

  // ---- ribs ----
  for (let i=0; i<12; i++) for (const side of [-1,1]) {
    const f=sin(PI*(i+2.2)/15), A=lerp(5.2,6.0,f), C=lerp(3.6,6.2,f)*R.range(.94,1.05), s0=-13+i*2.05, snapped=side<0 ? i===4 : i===8, top=snapped ? R.range(.05,.3) : R.range(.98,1.14), n=high ? 20 : 10, pts=[];
    for (let k=0; k<=n; k++) { const p=lerp(-.95,top,k/n), h=C*(.52+sin(p)); pts.push(world(s0+.13*h,MIDDLE+side*A*cos(p),h)); }
    shaft(pts,t=>lerp(.31,.15,t)*(t>.98 ? .4 : 1)*(1+.3*exp(-t*9)),.30,R.range(.3,.85),.5);
    for (let k=0; k<=n; k+=n/10) { const p=pts[k]; if (p.y-y0>-.4 && p.y-y0<2.3) guard(p,.33); }
    if (!snapped && dress()<.8) { const p=pts[n-1]; strands.push(place(p.x,p.y-.05,p.z,dress()*TAU,dress.range(1,1.7),null,0,dress.range(.7,2.6))); }
    bed(lie(s0,MIDDLE+side*A*.854,0),phone ? 2 : 5,1.1,1.45);
    if (i%2===0) { const p=pts[floor(n*.5)]; shelves.push(place(p.x,p.y,p.z,atan2(-aside.x*side,-aside.z*side)+dress.range(-.5,.5),dress.range(.14,.32))); }
  }
  { // the missing length of one rib, where it landed
    const pts=[]; for (let k=0; k<=8; k++) { const t=k/8; pts.push(lie(-6+4.4*t,-8.4-1.1*sin(t*PI),.16+.1*sin(t*5))); }
    shaft(pts,t=>lerp(.24,.13,t),.3,.6,.8);
  }
  yield;

  // ---- the spine, and a tail that grows smaller as it goes ----
  const drum=[.06,1,.84,.84,1,.06], sides=high ? 11 : phone ? 5 : 8;
  for (let s=-15.5, k=0; s<37; k++) {
    const size=lerp(1,.24,smooth(9,38,s)), bend=max(0,s-9), c=lie(s,MIDDLE-.30-.0125*bend*bend,.10*size+R.range(-.08,.12)*size), tint=R.range(.35,.9), roll=R.range(-.35,.35);
    const go=along.clone().addScaledVector(aside,-.025*bend).normalize(), out=aside.clone().addScaledVector(go,-aside.dot(go)).normalize();
    const wing=out.clone().multiplyScalar(cos(roll)).addScaledVector(UP,sin(roll)), fin=UP.clone().multiplyScalar(cos(roll)).addScaledVector(out,-sin(roll));
    shaft([-1,-.94,-.4,.4,.94,1].map(u=>c.clone().addScaledVector(go,u*.42*size)),t=>.52*size*drum[round(t*5)],.04,tint,.75,sides);
    if (size>.42) for (const [d,l] of [[wing,1.18],[wing.clone().negate(),1.18],[fin,.95]]) shaft([.25,.6,1].map(u=>c.clone().addScaledVector(d,u*l*size).addScaledVector(go,-.18*u*size)),t=>size*lerp(.20,.13,t),.45,tint,.8,phone ? 3 : 5);
    guard(c,.56*size);
    if (!phone && k%2===0) ferns.push(place(c.x,c.y+.4*size,c.z,dress()*TAU,dress.range(.9,1.8)*max(.5,size)));
    if (k%3===0) bed(c,phone ? 1 : 3,1,1.2);
    s+=lerp(1.34,.62,smooth(9,38,s));
  }
  yield;

  // ---- jaw: two long bones that lean together over the trail ----
  for (const side of [-1,1]) {
    const pts=[]; for (let k=0; k<=14; k++) { const t=k/14; pts.push(world(-25.5+side*.17*t,side*(3.1*(1-Math.pow(t,1.9))-.28*t*t)+.1,-.9+8.5*Math.pow(sin(t*PI/2),.92))); }
    shaft(pts,t=>lerp(.37,.17,t)*(1+.35*exp(-t*11))*(t>.98 ? .5 : 1),.18,.55+side*.12,.5);
    for (const p of pts) if (p.y-y0<2.3) guard(p,.42);
    bed(lie(-25.5,side*3.3,0),phone ? 3 : 7,1.2,1.5);
    if (!phone) strands.push(place(pts[10].x,pts[10].y-.1,pts[10].z,dress()*TAU,1.5,null,0,1.9));
  }

  // ---- skull: broad at the back, drawn out into a long arched beak ----
  { const wide=curve([[0,.04],[.03,.95],[.08,1.7],[.18,2.05],[.30,1.45],[.46,1.0],[.72,.62],[.94,.27],[1,.05]]), tall=curve([[0,.04],[.03,.72],[.10,1.15],[.24,1.2],[.42,.78],[.7,.46],[.94,.22],[1,.04]]);
    const rows=high ? 34 : phone ? 16 : 24, cols=high ? 26 : phone ? 12 : 18, P=[], deep=[], L=8.6, first=bone.count;
    for (let i=0; i<rows; i++) for (let j=0; j<cols; j++) {
      const t=i/(rows-1), a=j/cols*TAU, c=cos(a), s=sin(a), eye=exp(-(((t-.20)/.055)**2)-((abs(abs(a-PI)-PI/2-.12)/.34)**2)), vent=exp(-(((t-.34)/.10)**2)-(((a>PI ? a-TAU : a)/.34)**2));
      // a = 0 is the crown. Sockets sink into both cheeks and the nostrils into the brow.
      const r=(1-.46*eye-.30*vent)*(1+.035*noise.n3(t*9,c*2.4,s*2.4)); deep.push(max(eye,vent));
      P.push(t*L,tall(t)*c*r*(c<0 ? .62 : 1)+.41*sin(PI*Math.pow(t,.8)),wide(t)*sign(s)*Math.pow(abs(s),.86)*r);
    }
    bone.surface(rows,cols,P,true,(i,j)=>[j/cols*6,i/(rows-1)*2.4],(i,j)=>{ const d=deep[i*cols+j%cols], c=cos(j/cols*TAU); return [[.85,(.72+.28*c)*(1-.72*d),.42*max(0,c)+.12,.72]]; });
    // It was laid out along x. Point it out of the cage, a little on its side, and settle it in the turf.
    const beak=along.clone().multiplyScalar(-.90).addScaledVector(aside,-.436).normalize(), crown=UP.clone().multiplyScalar(cos(.24)).addScaledVector(beak.clone().cross(UP).normalize(),sin(.24));
    const m=new THREE.Matrix4().makeBasis(beak,crown,beak.clone().cross(crown)).setPosition(lie(-16.6,MIDDLE-1.9,.35)), turn=new THREE.Matrix3().setFromMatrix4(m), p=new V();
    for (let i=first; i<bone.count; i++) { p.fromArray(bone.p,i*3).applyMatrix4(m).toArray(bone.p,i*3); p.fromArray(bone.n,i*3).applyMatrix3(turn).toArray(bone.n,i*3); }
    for (const [x,r] of [[1.2,1.75],[3,1.4],[4.7,1],[6.2,.72],[7.6,.45]]) guard(p.set(x,0,0).applyMatrix4(m),r);
    bed(p.set(3,0,1.8).applyMatrix4(m),phone ? 3 : 8,1.3,1.6);
    p.set(2.4,1.0,0).applyMatrix4(m); if (!phone) for (let i=0; i<5; i++) ferns.push(place(p.x+dress.gauss()*.6,p.y-.05,p.z+dress.gauss()*.6,dress()*TAU,dress.range(1.1,1.9)));
  }
  yield;

  // ---- a flipper: four fingers in the grass, longer than a person ----
  for (let f=0; f<4; f++) for (let j=0, d=1.7; j<6-abs(f-1.4)*1.1; j++) {
    const a=-.62+f*.27, L=lerp(1.25,.46,j/5), ds=cos(a), dq=-sin(a-.75), r=lerp(.19,.09,j/5), p=lie(-9.5+ds*d,4.1+dq*d,.05), g=lie(-9.5+ds*(d+L),4.1+dq*(d+L)+.06*sin(j*3+f),.05);
    shaft([0,.12,.5,.88,1].map(u=>p.clone().lerp(g,u)),t=>r*(t<.05 || t>.95 ? .5 : abs(t-.5)<.2 ? .72 : 1.12),.12,R.range(.4,.9),.8,phone ? 4 : 6);
    d+=L+.10;
  }
  // ---- a shoulder blade, standing where it sank ----
  { const rows=7, cols=high ? 16 : 10, P=[], c=lie(-10.6,5.9,-.5), across=along.clone().multiplyScalar(.86).addScaledVector(aside,.5).normalize(), out=UP.clone().cross(across);
    for (let i=0; i<rows; i++) for (let j=0; j<cols; j++) {
      const t=min(1,i/(rows-2)), a=j/cols*TAU, shut=i===rows-1 ? .05 : 1, w=(.34+1.25*Math.pow(t,.8))*shut, th=lerp(.17,.075,t)*shut, y=2.6*t+(1-Math.pow(abs(cos(a)),2.4))*.42*t;
      P.push(c.x+across.x*cos(a)*w+out.x*(sin(a)*th+.35*t*t),c.y+y,c.z+across.z*cos(a)*w+out.z*(sin(a)*th+.35*t*t));
    }
    bone.surface(rows,cols,P,true,(i,j)=>[j/cols*3,i*.16],i=>[[.9,.6+.06*i,.5-.05*i,.6]]); guard(c,.6);
  }

  still(group,bone.build(),weathered(mats.bark,{ dark:[.120,.102,.075], light:[.665,.605,.490], moss:.85 }),'whale-bones');
  const small=[copies(root,group,'moonbell',bells),copies(root,group,'hanging',strands),copies(root,group,'fungus',shelves),copies(root,group,'limb-ferns',ferns)].filter(Boolean);
  return { group, x:at.x, z:at.z, reach:1200, near:[[small,80]] }; // the tail is 37 m from the middle
}
