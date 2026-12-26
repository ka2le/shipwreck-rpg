import { Vector3 } from 'three';
import { Rand, lerp, TAU, sweep } from '../../../valley-01/util.js';

const { sin, cos, abs, round, PI }=Math;
const V=Vector3;

// Local axes follow the animal. The larger vertebrae retain an arch for the
// spinal cord, a crest and two thin processes. The last few lose all three.
export function vertebra(g,{ c,go,wing,fin,size,tint,k,phone,high }) {
  const R=Rand(7021+827*k);
  const tilt=R.range(-.29,.34), twist=R.range(-.23,.23), phase=R()*TAU;
  const center=c.clone().addScaledVector(wing,R.gauss()*.13*size)
    .addScaledVector(fin,size*(.12*sin(k*.85)-.13-.41*R()**3));
  const axis=go.clone().addScaledVector(fin,tilt).addScaledVector(wing,twist).normalize();
  const top=axis.clone().cross(wing).negate().normalize(), side=axis.clone().cross(top);
  const at=(s,w,h)=>center.clone().addScaledVector(axis,s*size).addScaledVector(side,w*size).addScaledVector(top,h*size);
  const ring=phone ? 7 : high ? 13 : 10, girth=R.range(.84,1.14);
  const profile=[
    [-.41,0,.25],[-.475,.39,.61],[-.455,.51,.89],[-.30,.48,.96],[-.06,.40,.77],
    [.26,.44,.88],[.46,.51,.97],[.48,.35,.68],[.415,0,.25],
  ];
  const P=[];
  for (const [s,r] of profile) for (let j=0;j<ring;j++) {
    const a=TAU*j/ring, v=girth*r*(.98+.077*sin(3*a+phase)+.05*cos(6*a+s*8));
    P.push(...at(s+.17*v*cos(2*a+phase),v*sin(a)*1.12,v*cos(a)).toArray());
  }
  g.surface(profile.length,ring,P,true,()=>[0,0],i=>[[.5,profile[i][2],.34,tint]]);
  if (size<.4) return;

  // Low and broken off on the buried side, broad and swept back on the other.
  for (const d of [-1,1]) {
    const length=R.range(.67,1.17), slope=R.range(-.37,.46);
    const bend=R.range(-.32,.19), wingPts=[];
    for (const u of [.22,.42,.68,.91,.98,1]) {
      wingPts.push(at(bend*u-.09,u*d*length,.05+slope*u+.17*sin(PI*u)));
    }
    const width=[.17,.18,.11,.125,.095,0];
    sweep(g,wingPts,(t,a)=>size*width[round(t*5)]*(1-.41*cos(2*a)),phone ? 5 : 7,
      ()=>[0,0],(t,a)=>[[.5,.76+.18*cos(a),.24+.12*cos(a),tint]]);
  }
  if (size<.58 || R()<.12) return;
  const arch=[], crest=R.range(.50,.96), steps=phone ? 6 : 9;
  for (let j=0;j<=steps;j++) {
    const a=j*PI/steps;
    arch.push(at(.04-.17*sin(a),.33*cos(a),.19+crest*.64*sin(a)));
  }
  sweep(g,arch,(t,a)=>size*(.15+.03*cos(2*a+phase)),phone ? 5 : 7,
    ()=>[0,0],(t,a)=>[[.5,.79+.14*cos(a),.26,tint]]);
  if (R()<.28) return;
  const length=R.range(.23,.66), ridge=[];
  for (const u of [0,.28,.67,.91,1]) ridge.push(at(-.13-.20*u,.08*sin(u*3),.19+crest*.64+length*u));
  const width=[.21,.17,.13,.12,0];
  sweep(g,ridge,(t,a)=>size*width[round(t*4)]*(1+.29*sin(2*a+phase)),phone ? 5 : 7,
    ()=>[0,0],(t,a)=>[[.5,.82+.12*t,.17,tint]]);
}

// A fallen rostrum is a pair of narrowing bony plates. The broken mouth
// reveals the dark seam and the remnants of teeth below the upper plate.
// This part is laid out in skull coordinates and tipped over with the skull.
export function rostrum(g,shaft,phone) {
  const R=Rand(527), n=phone ? 10 : 18;
  for (const d of [-1,1]) {
    const jaw=[], cheek=[];
    for (let j=0;j<=n;j++) {
      const t=j/n;
      jaw.push(new V(1.76+6.84*t,-.26+.26*t*t-.074*sin(t*PI),d*(.84-.74*t+.23*sin(t*PI))));
      cheek.push(new V(.76+2.6*t,.23-.21*t+.48*sin(PI*t),d*(1.42+.63*sin(PI*t)-.58*t)));
    }
    shaft(jaw,t=>lerp(.30,.068,t)*(1+.20*sin(PI*t)),.18,.55,.31);
    shaft(cheek,t=>.16+.18*(2*t-1)**2,.16,.71,.22);
    // Keep a few groups of teeth along the lifted edge of the bill.
    for (let j=0;j<16;j++) {
      if (R()<.51) continue;
      const t=.28+j*.041, x=1.76+6.84*t, w=d*(.84-.74*t+.23*sin(t*PI));
      const y=-.26+.26*t*t-.074*sin(t*PI), l=R.range(.22,.39);
      const tooth=[0,.34,.8,1].map(u=>new V(x-.074*u,y+l*u,w+d*.029*sin(u*PI)));
      sweep(g,tooth,(t,a)=>.076*(1-t*t)*(1+.12*cos(3*a)),6,()=>[0,0],
        t=>[[.5,.52+.47*t,.16-.15*t,.95]]);
    }
  }
}
