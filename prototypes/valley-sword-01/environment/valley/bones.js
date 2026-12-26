// What a whale leaves when it falls out of the sky and a meadow is given time. It came down on its back, so
// the ribs still stand. The trail passes under its jaw and between the spine and the ribs. The tail runs on
// toward the autumn wood.
import * as THREE from 'three';
import { TAU, Rand, curve, lerp, place, smooth, sweep } from '../../../valley-01/util.js';
import { PLACES } from './geography.js';
import { copies, weathered } from './relics.js';
import { ivory } from './patina.js';
import { Remains } from './remains.js';
import { rostrum, vertebra } from './skeleton.js';

const V=THREE.Vector3, UP=new V(0,1,0), { abs, atan2, cos, sin, exp, max, min, floor, round, sign, PI }=Math;
const MIDDLE=-2.15; // the cage lies to one side, so that its spine leaves the trail free

export function* layBones({ parent, land, solids, noise, Q, seed, root, mats }) {
  // R shapes the bones, which are solid and so the same at every detail. dress only sets what grows on them.
  const at=PLACES.bones, R=Rand(seed*73+21), dress=Rand(seed*73+22), high=Q.name==='high', phone=Q.name==='phone', y0=land.height(at.x,at.z), seg=high ? 10 : phone ? 5 : 7;
  const group=new THREE.Group(); group.name='bone-garden'; parent.add(group);
  const bone=new Remains(land), along=new V(at.dx,0,at.dz), aside=new V(-at.dz,0,at.dx);
  const painted=!!land.paint, wear=Rand(seed*21+531);
  const world=(s,q,h)=>new V(at.x+s*at.dx-q*at.dz,y0+h,at.z+s*at.dz+q*at.dx);
  const lie=(s,q,h)=>{ const p=world(s,q,0); p.y=land.height(p.x,p.z)+h; return p; };
  const guard=(p,r)=>{ const t=land.trail(p.x,p.z); if (t.d>t.w+r+.35) solids.add(p.x,p.z,r); };
  // Bones are flat ovals with a finer grain than wood. shape gives the radius along t.
  const shaft=(pts,shape,flat,tint,moss=.35,n=seg,fractured=false)=>{
    if (!painted) return sweep(bone,pts,(t,a)=>shape(t)*(1+flat*cos(2*a))*(1+.03*sin(t*23+a*3)),n,(t,u,l)=>[u*2+tint*5,l/3.4],(t,a)=>[[.9,.70+.28*cos(a),moss*(.6+.4*cos(a)),tint]]);
    // Closed, eroded joint ends and a long shallow groove down the shaft.
    const length=pts.length-1, cap=(i,j)=>pts[i].clone().addScaledVector(pts[i].clone().sub(pts[j]).normalize(),.42*shape(i/length));
    const points=[cap(0,1),...pts,cap(length,length-1)], phase=wear()*TAU;
    if (fractured) {
      const tip=pts[length], dir=tip.clone().sub(pts[length-1]).normalize();
      points.splice(-1,1,tip.clone().addScaledVector(dir,.072),tip.clone().addScaledVector(dir,-.041),tip.clone().addScaledVector(dir,-.12));
    }
    sweep(bone,points,(u,a)=>{
      if (u===0 || u===1) return 0;
      const row=round(u*(points.length-1))-1, t=min(1,row/length);
      if (row>length) return shape(1)*(.78+.18*sin(5*a+phase))*(row===length+1 ? 1 : .52);
      const flank=1+flat*cos(2*a+phase+t*.72)+.081*sin(3*a+phase+t*4);
      return shape(t)*flank*(1+.031*sin(6*t+3*a)+.025*sin(17*t+phase));
    },max(phone ? 7 : high ? 13 : 10,n),()=>[0,0],(t,a)=>{
      const pit=fractured && round(t*(points.length-1))>length+2;
      return [[.5,pit ? .22 : .87+.11*cos(a)-.24*(2*t-1)**10,moss*(.60+.25*cos(a)),tint]];
    });
  };
  const strands=[], shelves=[], bells=[], ferns=[];
  function bed(p, n, spread, size) { // moonbells take to old bone
    for (let i=0; i<n; i++) { const a=dress()*TAU, d=spread*Math.sqrt(dress()), x=p.x+cos(a)*d, z=p.z+sin(a)*d; if (land.trail(x,z).d>1.5) bells.push(place(x,land.height(x,z)-.02,z,dress()*TAU,size*dress.range(.7,1.25))); }
  }

  // ---- ribs ----
  for (let i=0; i<12; i++) for (const side of [-1,1]) {
    const f=sin(PI*(i+2.2)/15), A=lerp(5.2,6.0,f), C=lerp(3.6,6.2,f)*R.range(.94,1.05), s0=-13+i*2.05, snapped=side<0 ? i===4 : i===8, top=snapped ? R.range(.05,.3) : R.range(.98,1.14), n=high ? 20 : 10, pts=[];
    for (let k=0; k<=n; k++) { const p=lerp(-.95,top,k/n), h=C*(.52+sin(p)); pts.push(world(s0+.13*h,MIDDLE+side*A*cos(p),h)); }
    for (let k=0; k<=n; k+=n/10) { const p=pts[k]; if (p.y-y0>-.4 && p.y-y0<2.3) guard(p,.33); }
    if (painted) {
      // The rib feet stay on their surveyed positions. Higher up the cage
      // opens on the downhill side, with a run of broken ribs near the tail.
      const missing=snapped || side<0 && (i===2 || i===10) || side>0 && (i===1 || i===9 || i===11);
      const last=missing ? min(top,wear.range(.07,.55)) : top+wear.range(-.16,.11);
      const lean=wear.range(-.53,.61)+(i-5)*.35, twist=wear.range(-.54,.59);
      const count=high ? 27 : phone ? 14 : 20;
      pts.length=0;
      for (let k=0;k<=count;k++) {
        const a=lerp(-.95,last,k/count), h=C*(.52+sin(a)), lift=smooth(1.7,8.0,h);
        const rake=lift*(lean+.29*sin(4*a+i)), splay=lift*(twist+.88*sin(i*.69+side));
        pts.push(world(s0+.13*h+rake,MIDDLE+side*(A*cos(a)+splay),h+.32*lift*side*sin(i)));
      }
      const thickness=wear.range(.83,1.15)*(1-.24*smooth(8,12,i));
      shaft(pts,t=>thickness*lerp(.39,missing ? .235 : .105,t)*
        (1+.24*exp(-t*9)+.13*sin(PI*t)+.18*exp(-((t-.94)**2)/.002)),.23,R.range(.3,.85),.29,seg,missing);
    } else shaft(pts,t=>lerp(.31,.15,t)*(t>.98 ? .4 : 1)*(1+.3*exp(-t*9)),.30,R.range(.3,.85),.5);
    const last=pts.length-1;
    if (!snapped && dress()<.8) { const p=pts[last-1]; strands.push(place(p.x,p.y-.05,p.z,dress()*TAU,dress.range(1,1.7),null,0,dress.range(.7,2.6))); }
    bed(lie(s0,MIDDLE+side*A*.854,0),phone ? 2 : 5,1.1,1.45);
    if (i%2===0) { const p=pts[floor(last*.5)]; shelves.push(place(p.x,p.y,p.z,atan2(-aside.x*side,-aside.z*side)+dress.range(-.5,.5),dress.range(.14,.32))); }
  }
  { // the missing length of one rib, where it landed
    const pts=[]; for (let k=0; k<=8; k++) { const t=k/8; pts.push(lie(-6+4.4*t,-8.4-1.1*sin(t*PI),.16+.1*sin(t*5))); }
    shaft(pts,t=>lerp(.24,.13,t),.3,.6,.8);
  }
  if (painted) for (const [s,q,l] of [[-13,3.54,3.2],[3,2.8,4.4],[7,-9.6,2.8],[-11,-8.2,3.5]]) {
    const pts=[];
    for (let k=0;k<=11;k++) {
      const t=k/11;
      pts.push(lie(s+l*t,q+sign(q)*(.79*sin(PI*t)+t*.29),.032+.34*sin(t*PI)));
    }
    shaft(pts,t=>lerp(.25,.11,t),.24,.42,.55);
  }
  yield;

  // ---- the spine, and a tail that grows smaller as it goes ----
  const drum=[.06,1,.84,.84,1,.06], sides=high ? 11 : phone ? 5 : 8;
  for (let s=-15.5, k=0; s<37; k++) {
    const size=lerp(1,.24,smooth(9,38,s)), bend=max(0,s-9), c=lie(s,MIDDLE-.30-.0125*bend*bend,.10*size+R.range(-.08,.12)*size), tint=R.range(.35,.9), roll=R.range(-.35,.35);
    const go=along.clone().addScaledVector(aside,-.025*bend).normalize(), out=aside.clone().addScaledVector(go,-aside.dot(go)).normalize();
    const wing=out.clone().multiplyScalar(cos(roll)).addScaledVector(UP,sin(roll)), fin=UP.clone().multiplyScalar(cos(roll)).addScaledVector(out,-sin(roll));
    if (painted) vertebra(bone,{c,go,wing,fin,size,tint,k,phone,high});
    else {
      shaft([-1,-.94,-.4,.4,.94,1].map(u=>c.clone().addScaledVector(go,u*.42*size)),t=>.52*size*drum[round(t*5)],.04,tint,.75,sides);
      if (size>.42) for (const [d,l] of [[wing,1.18],[wing.clone().negate(),1.18],[fin,.95]]) shaft([.25,.6,1].map(u=>c.clone().addScaledVector(d,u*l*size).addScaledVector(go,-.18*u*size)),t=>size*lerp(.20,.13,t),.45,tint,.8,phone ? 3 : 5);
    }
    guard(c,.56*size);
    if (!phone && k%2===0) ferns.push(place(c.x,c.y+(painted ? .16 : .4)*size,c.z,dress()*TAU,dress.range(.9,1.8)*max(.5,size)));
    if (k%3===0) bed(c,phone ? 1 : 3,1,1.2);
    s+=lerp(1.34,.62,smooth(9,38,s));
  }
  yield;

  // ---- jaw: two long bones that lean together over the trail ----
  for (const side of [-1,1]) {
    const pts=[]; for (let k=0; k<=14; k++) { const t=k/14; pts.push(world(-25.5+side*.17*t,side*(3.1*(1-Math.pow(t,1.9))-.28*t*t)+.1,-.9+8.5*Math.pow(sin(t*PI/2),.92))); }
    for (const p of pts) if (p.y-y0<2.3) guard(p,.42);
    if (painted) {
      pts.length=0;
      const count=phone ? 20 : 32;
      for (let k=0;k<=count;k++) {
        const t=k/count, lift=smooth(.19,.89,t);
        const gap=3.1*(1-t**1.95)+.11*lift*sin(6*t)-.19*t*t;
        pts.push(world(-25.5+side*.17*t+lift*(1.9-.81*side),side*gap+.1+.41*lift,
          -.9+(8.48+.21*side)*sin(t*PI/2)**.92-.36*lift*sin(PI*t)));
      }
      shaft(pts,t=>lerp(.49,.16,t)*(1+.45*exp(-((t-.14)**2)/.014)+.13*sin(PI*t)),.24,.55+side*.12,.27);
    } else shaft(pts,t=>lerp(.37,.17,t)*(1+.35*exp(-t*11))*(t>.98 ? .5 : 1),.18,.55+side*.12,.5);
    bed(lie(-25.5,side*3.3,0),phone ? 3 : 7,1.2,1.5);
    if (!phone) {
      const p=pts[painted ? round((.69+.11*side)*pts.length) : 10];
      strands.push(place(p.x,p.y-.1,p.z,dress()*TAU,1.5,null,0,1.9));
    }
  }

  // ---- skull: broad at the back, drawn out into a long arched beak ----
  { const wide=curve([[0,.04],[.03,.95],[.08,1.7],[.18,2.05],[.30,1.45],[.46,1.0],[.72,.62],[.94,.27],[1,.05]]), tall=curve([[0,.04],[.03,.72],[.10,1.15],[.24,1.2],[.42,.78],[.7,.46],[.94,.22],[1,.04]]);
    const rows=painted ? (high ? 66 : phone ? 36 : 52) : high ? 34 : phone ? 16 : 24;
    const cols=painted ? (high ? 44 : phone ? 24 : 36) : high ? 26 : phone ? 12 : 18, P=[], deep=[], L=8.6, first=bone.count;
    for (let i=0; i<rows; i++) for (let j=0; j<cols; j++) {
      const t=i/(rows-1), a=j/cols*TAU, c=cos(a), s=sin(a), eye=exp(-(((t-.20)/.055)**2)-((abs(abs(a-PI)-PI/2-.12)/.34)**2)), vent=exp(-(((t-.34)/.10)**2)-(((a>PI ? a-TAU : a)/.34)**2));
      // a = 0 is the crown. Sockets sink into both cheeks and the nostrils into the brow.
      const orbit=painted ? smooth(.91,.42,eye)*smooth(.04,.31,eye) : 0;
      const ridge=painted ? .26*(1-.83*t)*exp(-((abs(s)-.47)**2)/.023)*max(c,0) : 0;
      const r=(1-(painted ? .83 : .46)*eye-(painted ? .67 : .30)*vent+.15*orbit+ridge)*(1+.035*noise.n3(t*9,c*2.4,s*2.4));
      deep.push(max(eye,vent));
      P.push(t*L,tall(t)*c*r*(c<0 ? .62 : 1)+.41*sin(PI*Math.pow(t,.8)),wide(t)*sign(s)*Math.pow(abs(s),.86)*r);
    }
    bone.surface(rows,cols,P,true,(i,j)=>[j/cols*6,i/(rows-1)*2.4],(i,j)=>{ const d=deep[i*cols+j%cols], c=cos(j/cols*TAU);
      if (painted) return [[.85,(.78+.22*c)*(1-.94*smooth(.12,.75,d)),.2*max(0,c)+.09,.72]];
      return [[.85,(.72+.28*c)*(1-.72*d),.42*max(0,c)+.12,.72]];
    });
    if (painted) rostrum(bone,shaft,phone);
    // It was laid out along x. Point it out of the cage, a little on its side, and settle it in the turf.
    const beak=along.clone().multiplyScalar(-.90).addScaledVector(aside,-.436).normalize(), crown=UP.clone().multiplyScalar(cos(.24)).addScaledVector(beak.clone().cross(UP).normalize(),sin(.24));
    const m=new THREE.Matrix4().makeBasis(beak,crown,beak.clone().cross(crown)).setPosition(lie(-16.6,MIDDLE-1.9,.35)), turn=new THREE.Matrix3().setFromMatrix4(m), p=new V();
    if (painted) m.elements[13]-=.16;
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

  const material=painted ? ivory(mats.rock) : weathered(mats.bark,{ dark:[.120,.102,.075], light:[.665,.605,.490], moss:.85 });
  bone.addTo(group,material,'whale-bones',y0);
  const small=[copies(root,group,'moonbell',bells),copies(root,group,'hanging',strands),copies(root,group,'fungus',shelves),copies(root,group,'limb-ferns',ferns)].filter(Boolean);
  return { group, x:at.x, z:at.z, reach:1200, near:[[small,80]] }; // the tail is 37 m from the middle
}
