// The roots lie on the south bank (+z). A long strip of bark tore loose
// against the rock when the tree fell. The exposed wood carries the walker.
import * as THREE from 'three';
import { TAU, Rand, Geo, clamp, lerp, place, smooth } from '../../../valley-01/util.js';
import { BRIDGE } from './gorge.js';
import { still } from './relics.js';
import { once, tier, oldTimber, furnish, settle, limb, sliver, snapped } from './deadwood.js';
import { windthrow } from './windthrow.js';

export { cave } from './den.js';
export { hollow } from './hollow.js';

const V=THREE.Vector3, UP=new V(0,1,0), { abs, cos, sin, exp, hypot, max, min, round, PI }=Math;
const bell=x=>exp(-x*x);

// Old knots (across, along, radius, length) and the flare where each bough
// grew out of the side (bank, along, spread, height).
const KNOTS=[
  [-.52,10.3,.12,.43],[.28,7.3,.10,.24],[-.34,4.2,.16,.66],[.66,1.9,.13,.39],
  [.10,-1.7,.13,.52],[-.58,-5.7,.14,.62],[.41,-8.5,.16,.49],[-.21,-11.2,.09,.26],
];
const SOCKETS=[
  [-1,11.9,1.2,.57],[1,11,1.65,.78],[-1,8.35,1.12,.34],[1,6.7,1.34,.42],
  [-1,3.8,.85,.39],[1,-.4,.85,.19],[-1,-3.15,1.24,.47],[1,-6.8,1.2,.56],[-1,-9.6,.7,.27],
];

function bole(env, bark, wood) {
  const { noise:{ n3 }, Q }=env;
  const root=z=>smooth(8.7,13.2,z);
  const flare=(s,z)=>{
    let f=0;
    for (const [side,at,w,h] of SOCKETS) if (s===side) f+=h*bell((z-at)/w);
    return f;
  };
  const extent=(s,z)=>max(1.34,1.52+.014*z+.43*root(z)+.39*flare(s,z)
    +s*(.147*sin(z*.49+.5)+.065*cos(z*.8))+.09*n3(z*.65,s,2)+.045*n3(z*1.77,s,4));
  // Map a strand of grain onto the tree. Guide the grain around the knots
  // and through the wide slow twists in the bole. It cannot fold over itself.
  function trace(a,z) {
    const s=a<0?-1:1;
    let bend=.093*sin(z*.55)+.05*n3(11,z*.8,a)+.018*n3(3,z*2,a*3);
    for (const [mid,along,r,l] of KNOTS) if (abs(z-along)<l*3) {
      const dx=a-mid;
      bend+=dx*1.27*bell(dx/r)*bell((z-along)/l);
    }
    return extent(s,z)*a+bend*(1-a*a);
  }
  function crown(x,z) {
    const s=x<0?-1:1, span=extent(s,z), a=abs(x)/span, wear=smooth(BRIDGE.width,span,abs(x));
    const bow=.038*(1-2*a*a)+.019*sin(z*1.2+x*2)+.023*n3(x*2,z*.78,3)+.009*n3(x*9,z*2.7,1);
    // Keep the entire walk strip within a boot's depth of the contact plane.
    const roll=flare(s,z)*sin(a*PI*.71)-.48*wear+.11*n3(x*3,z*1.5,8);
    const sink=smooth(12.81,14.4,abs(z)+.16*n3(x*4,5,z*.3)+.19*sin(x*5+.42*z));
    return bow+wear*roll-.28*sink-.68*smooth(13.45,14.4,abs(z));
  }
  // Some seams stay hairline. Others open into deep, tapering checks.
  // Break up the worn strip with exposed knots, callused bark and wet moss.
  const fissures=[
    [-1],[-.87,8.9,6],[-.68,-2,7],[-.46,8,3],[-.22,-4,6],[-.11,11,4],
    [.04,-10,5],[.26,4,4],[.44,-1.5,6],[.61,11,5],[.8,-7,8],[1],
  ];
  const lanes=[], samples=tier(Q,[0,.06,.24,.46,.74,.92],[0,.09,.38,.67,.91],[0,.14,.65,.88]);
  for (let i=0;i<fissures.length-1;i++) {
    for (const t of samples) lanes.push({a:lerp(fissures[i][0],fissures[i+1][0],t), crack:t===0?fissures[i]:null});
  }
  lanes.push({a:1});
  const rows=tier(Q,202,144,99), zs=Array.from({length:rows},(_,i)=>lerp(14.4,-14.4,i/(rows-1)));
  const P=[], uv=[], shade=[];
  for (const z of zs) for (const {a,crack} of lanes) {
    const x=trace(a,z), e=abs(a), bleed=.13*n3(a*2,z*.34,6)+.06*n3(a*6,.78*z,4);
    let cleft=0, knot=0, ring=0, centre=[0,0,0];
    if (crack && crack.length===3) {
      cleft=smooth(1,.37,abs(z-crack[1])/crack[2])*(.68+.32*n3(a*4,z*3,10));
    }
    for (const [mid,along,r,l] of KNOTS) if (abs(z-along)<1.12) {
      const d=hypot((a-mid)/r,(z-along)/l);
      knot=max(knot,smooth(.7,.19,d)); ring=max(ring,bell((d-.76)/.15));
      centre=[(a-mid)/r,(z-along)/l,smooth(1.12,.84,abs(z-along))];
    }
    const y=crown(x,z)-.065*cleft-.036*knot+.012*ring;
    const edge=smooth(.3,1,e);
    const bare=.77-.91*e+bleed*1.65+.31*n3(a*2+1,z*.52,18)+.15*ring;
    const ao=1-.76*cleft-.18*knot-.07*edge-.46*smooth(11.6,13.8,abs(z));
    const moss=-.09+.68*edge+.36*n3(a*3+13,z*.62,8)+.26*root(z)-.19*ring;
    P.push(x,y,z);
    uv.push([a*1.43+.06*sin(z*.41)+.071*n3(a*1.45,z*.25,1)+.018*n3(a*6,z*1.17,8),z/3.54+.19*a]);
    shade.push([[bare,clamp(ao,.045,1),moss,cleft],centre]);
  }
  wood.surface(rows,lanes.length,P,false,(i,j)=>uv[i*lanes.length+j],(i,j)=>shade[i*lanes.length+j]);

  // Turn under the tree. The first and last points in each row coincide
  // with the worn face. The ends sink separately into their respective banks.
  const flank=(t,z)=>{
    const a=PI*t, c=cos(a), s=sin(a), side=t<.5?1:-1, span=extent(side,z);
    const lumps=.125*n3(c*4,z*.48,s*2)+.075*sin(17*a+sin(z*.72))+.056*n3(c*8,z*1.5,s*6);
    const x=c*(span+s*(.54+lumps)), y=crown(side*span,z)*(1-s)+s*(-2.6-.027*z+lumps-.41*root(z));
    return new V(x,y,z);
  };
  const columns=tier(Q,45,33,21), sideP=[];
  for (const z of zs) for (let j=0;j<columns;j++) {
    const p=flank(j/(columns-1),z);
    sideP.push(p.x,p.y,p.z);
  }
  bark.surface(rows,columns,sideP,false,(i,j)=>[j/(columns-1)*7,zs[i]/2.55],(i,j)=>{
    const air=1-sin(j/(columns-1)*PI);
    return [[.14+.26*root(zs[i]),.29+.59*air,-.1+.60*air,.26]];
  });
  return { trace, crown, flank };
}

export function fallenTree(env) {
  const { Q, seed, mats, solids }=env, R=Rand(seed*103+17), group=new THREE.Group();
  group.name='fallen-giant';
  const bark=new Geo({aBark:4}), wood=new Geo({aBark:4,aKnot:3}), torn=new Geo({aBark:4});
  const { trace, crown, flank }=bole(env,bark,wood);
  const hanging=[], ferns=[], shelves=[], cushions=[], litter=[];
  const seg=tier(Q,13,9,7), forks=tier(Q,4,3,2);
  const fern=(p,size)=>ferns.push(place(p.x,p.y-.03,p.z,R()*TAU,size));
  const moss=(p,size,n=UP)=>cushions.push(place(p.x,p.y-.005,p.z,R()*TAU,size,n,1,size*.72));
  const hang=(p,len)=>hanging.push(place(p.x,p.y,p.z,R()*TAU,R.range(.86,1.37),null,0,len));
  const toBark=(a,z)=>{ const x=trace(a,z); return new V(x,crown(x,z),z); };

  // The buttress roots twisted up out of the bank with the root fan.
  const limbLine=(points,base,end,mossiness,steps=tier(Q,16,12,8))=>{
    const line=new THREE.CatmullRomCurve3(points.map(p=>new V(...p))).getPoints(steps);
    limb(bark,line,base,end,seg,{ moss:mossiness, flare:.28 });
    return line;
  };
  function broken(line,r,length) {
    const tip=line.at(-1), dir=tip.clone().sub(line.at(-2)).normalize();
    snapped(torn,R,tip,dir,r,tier(Q,13,9,7),length);
  }
  const buttresses=[
    [ .58,.25, [[1.66,-.59,8.35],[1.93,-.22,10.07],[2.14,.36,11.43],[2.14,1.24,12.27],[1.91,2.1,12.92],[2.15,2.7,13.4]] ],
    [ .42,.036,[[2.04,-.48,10.8],[2.61,.14,11.9],[3.1,.69,12.56],[3.78,.53,13.54],[4.74,.22,14.31],[5.3,-.56,14.14]] ],
    [ .51,.09, [[-1.42,-.58,9],[-1.88,-.17,10.5],[-2.08,.44,11.49],[-2.83,.98,12.69],[-3.63,1.04,13.4],[-4.47,.66,13.21]] ],
    [ .28,.018,[[-1.83,-.47,11.55],[-2.17,.23,12.85],[-2.2,.46,13.65],[-2.72,.05,14.48],[-3.77,-.32,15.14]] ],
  ];
  for (const [r,end,points] of buttresses) {
    const line=limbLine(points,r,end,.44);
    // All but the one that still reaches overhead can be climbed over.
    if (r!==.58) env.land?.holds?.limb(line.map((p,i)=>[BRIDGE.x+p.x,BRIDGE.y+p.y,BRIDGE.z+p.z,lerp(r,end,i/(line.length-1))]));
    if (end>.05) broken(line,end,.46);
    // The broken-off, finer roots hang loose where the wet soil fell away.
    for (let k=0;k<forks+1;k++) {
      const first=round((.32+.54*(k+R()*.7)/(forks+1))*(line.length-1)), p=line[first];
      const s=Math.sign(p.x), run=R.range(.61,1.54);
      const q=p.clone().add(new V(s*run*.53,R.range(-.17,.55),R.range(-.25,.4)));
      const tip=q.clone().add(new V(s*run*.57,R.range(-.69,.55),R.range(-.64,.32)));
      const arm=limbLine([p.toArray(),q.toArray(),tip.toArray()],r*.31,.027,.29,5);
      const d=new V(R.range(-.24,.24),-.49,R.range(-.3,.3));
      limb(bark,[arm[3],arm[4].clone().addScaledVector(d,.45),tip.clone().add(d)],r*.115,.006,4,{moss:.26});
    }
    for (let i=2;i<line.length-2;i+=2) {
      const p=line[i].clone(), rad=lerp(r,end,i/(line.length-1)); p.y+=rad*.86;
      if (p.y>.02 && p.y<1.6) {
        fern(p,R.range(.8,1.53)); moss(p,2.1);
        if (p.y>.65) hang(line[i],R.range(.45,1.4));
      }
    }
  }
  for (const [x,z,r] of [[2.10,11.3,.53],[2.15,12.32,.56],[2.82,12.67,.43],[3.69,13.42,.34],
    [-2.04,11.66,.44],[-2.18,12.79,.39],[-2.28,13.61,.34],[-2.97,12.72,.33],[-3.54,13.42,.18]]) {
    solids.add(BRIDGE.x+x,BRIDGE.z+z,r).hold=x<0 || x>2.5;
  }

  // The limbs were pointing away from the roots before the tree came down.
  // One lifted branch still has its elbow and a long broken fork. Others
  // sheared close to the trunk or hang over the water.
  const branches=[
    [.36,.19,[[-1.08,-.57,9],[-1.53,-.21,8.4],[-1.85,.29,8.3],[-1.98,.83,8.14],[-2.2,1.22,7.85]]],
    [.42,.17,[[1.25,-.6,7.7],[1.78,-.18,6.8],[2.09,.52,6.32],[2.93,1.08,5.75],[3.51,1.97,5.01],[3.5,2.76,4.59]]],
    [.36,.13,[[-1.13,-.68,4.22],[-1.72,-.23,3.8],[-2.51,.17,3.34],[-3.47,.26,2.34],[-4.89,-.27,1.7],[-5.37,-.43,.92]]],
    [.18,.11,[[1.22,-.42,-.05],[1.61,.01,-.4],[1.86,.46,-.53],[1.93,.74,-.78]]],
    [.32,.22,[[-.99,-.67,-2.61],[-1.7,-.15,-3.15],[-1.9,.45,-3.39],[-1.73,1.02,-3.67]]],
    [.27,.09,[[-1.01,-1.62,-3.8],[-1.89,-1.43,-4.54],[-2.79,-1.62,-4.96],[-3.52,-2.01,-5.7]]],
    [.4,.15,[[1.02,-.58,-5.95],[1.63,-.04,-6.8],[1.81,.68,-7.55],[2.15,1.16,-7.98],[2.32,1.79,-8.7]]],
    [.24,.10,[[-1.14,-.38,-9.12],[-1.6,.02,-9.76],[-2.3,.61,-10.07],[-2.82,.81,-10.76]]],
  ];
  for (const [base,end,points] of branches) {
    const line=limbLine(points,base,end,.47), s=Math.sign(line[0].x);
    broken(line,end,end*2.85);
    for (let k=0;k<forks;k++) {
      const i=round((line.length-1)*(.35+R()*.57)), p=line[i], r=lerp(base,end,i/(line.length-1));
      const q=p.clone().add(new V(s*r*.46,r*.75,0));
      moss(q,R.range(1.45,2.12));
      if (k===0 && base>.24) fern(q,R.range(.68,1.21));
      if (r>.15) hang(p,R.range(.7,1.82));
      if (points.length<5 || k>1) continue;
      const j=k===0?1:-1, L=R.range(.7,1.35);
      const elbow=p.clone().add(new V(s*L*.60,j*L*.45,-.22));
      const tip=elbow.clone().add(new V(s*L*.23,j*L*.58,-.62));
      const twig=limbLine([p.toArray(),elbow.toArray(),tip.toArray()],r*.43,.022,.28,5);
      limb(bark,[twig[2],twig[3].clone().add(new V(.2*s,.12,.1)),twig[3].clone().add(new V(.41*s,.29,-.15))],.051,.005,4);
    }
    // An uneven flight of bracket fungi follows the curve of the branch.
    if (base>.25) for (let k=0;k<4;k++) {
      const t=.42+k*.095, p=line[round((line.length-1)*t)], r=lerp(base,end,t);
      const yaw=-s*(R.range(.22,.81)+.67*sin(k*2.7)), w=R.range(.09,.21);
      shelves.push(place(p.x+sin(yaw)*r*.83,p.y+R.gauss()*.052,p.z+cos(yaw)*r*.83,yaw,w,null,0,w*.71));
    }
  }

  // Thick strips that lifted with the split. Pin the lower end along the
  // trunk and turn the splintered end out, clear of the walking surface.
  for (const [s,start,finish,height,r] of [
    [-1,8.33,12.58,1.04,.158],[1,8.45,12.13,.53,.20],[1,10.6,13.07,.42,.126],
    [1,3.98,6.45,.31,.14],[-1,6.91,8.45,.57,.13],[-1,-1.24,-3.39,.38,.16],
    [1,-3.64,-6.8,.74,.15],[-1,-6.12,-9.6,.24,.085],[1,-10.53,-12.1,.29,.12],
  ]) {
    const points=[0,.44,.74,1].map(t=>{
      const z=lerp(start,finish,t), p=toBark(s*(.79+.085*t),z);
      p.x=s*lerp(1.06,max(1.34+r,abs(p.x)),smooth(0,.52,t));
      p.y=lerp(-.47,height,t*t)+.06*sin(t*8);
      return p.toArray();
    });
    const strip=limbLine(points,r,r*.62,.32,7);
    broken(strip,r*.62,r*3.1);
    for (let k=0;k<4;k++) {
      const p=strip[k+1], q=strip.at(-1).clone();
      q.x+=R.range(-.08,.14); q.y+=R.range(-.16,.33); q.z+=R.range(-.06,.4);
      sliver(torn,p,q,new V(.45*s,1,0),r*.57,.031,{moss:.015});
    }
  }
  // Fibres of the root plate and loose strips prised up at branch scars.
  for (const [s,z,w,h] of SOCKETS) {
    for (let k=0;k<tier(Q,13,9,6);k++) {
      const a=s*R.range(.84,1), p=toBark(a,z-w*R.range(.5,1.3)), q=toBark(a,z+w*R.range(.1,.79));
      p.y-=.14; p.x=s*max(1.32,abs(p.x));
      q.x=s*max(1.33,abs(q.x)+R.range(-.05,.19)); q.y+=h*R.range(.42,1.43);
      sliver(k%3===0?torn:bark,p,q,new V(1,s*.7,0),R.range(.04,.14),R.range(.018,.056),{moss:.17});
    }
  }

  for (let i=0;i<tier(Q,33,24,17);i++) {
    const s=R.sign(), z=R.range(-12.2,12.37), a=R.range(.7,.93);
    // Small colonies share a root fissure. The far side stays relatively dry.
    for (let k=0;k<tier(Q,5,4,2);k++) {
      const p=toBark(s*min(.99,a+R.gauss()*.058),z+R.gauss()*.37);
      moss(p,R.range(1.34,2.52));
      if (k===0 || k===1 && s<0) fern(p,R.range(.68,1.41));
    }
    const p=flank(s<0?.94:.06,z);
    if (p.z<11) hang(p,R.range(.64,1.85));
  }
  for (let i=0;i<tier(Q,68,39,20);i++) {
    const a=R.range(.26,.78)*R.sign(), z=R.range(-12.9,13.2), p=toBark(a,z);
    const n=new V(crown(p.x-.09,z)-crown(p.x+.09,z),.18,crown(p.x,z-.09)-crown(p.x,z+.09)).normalize();
    litter.push(place(p.x,p.y-.003,p.z,R()*TAU,R.range(.65,1.06),n,1));
  }
  still(group,bark.build(),mats.bark,'giant-bark');
  still(group,torn.build(),oldTimber(mats),'giant-splinters');
  still(group,wood.build(),once(mats.bark,'windthrow',windthrow),'giant-floor');
  return settle(group,900,furnish(env,group,{ hanging, 'limb-ferns':ferns, fungus:shelves, 'moss-cushions':cushions, 'fallen-leaves':litter }));
}
