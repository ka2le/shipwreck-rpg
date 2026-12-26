// The rock above the den has shed slabs the pack has to step round, chips that
// have worked into the soil and a bed of grit under the drip line.
import * as THREE from 'three';
import { TAU, Geo, Rand, lerp, smooth, sweep } from '../../../valley-01/util.js';
import { boulder } from './mineral.js';
import { still, weathered } from './relics.js';
import { tier } from './deadwood.js';

const V=THREE.Vector3, { abs, sin, cos, max, min, round, PI }=Math;

// x, z, width, height, depth and turn. Whole slabs are still wedged in the
// corners. Out toward the centre of the passage they break down to gravel.
const SLABS=[
  [-3.84,5.1,.94,1.05,1.12,-.2],[-3.13,5.7,.53,.44,.55,.42],[-3.05,7.15,.85,.67,.95,-.47],
  [-2.49,7.69,.55,.24,.47,.35],[-4.67,7.49,.72,.74,.98,-.25],[-5.29,6.69,.89,.67,.93,.49],
  [3.76,5.51,1.12,1.21,.93,.32],[3.3,6.52,.68,.96,.72,.66],[2.99,7.23,.61,.41,.42,.76],
  [3.76,7.64,.8,.42,.91,.26],[5.01,6.7,1.2,.7,.98,-.59],
  [-3.86,2.38,.78,.85,1.22,-.15],[-3.8,.85,.64,.44,.97,.56],[-3.62,-.52,.55,.58,.67,.29],
  [3.79,1.83,.76,1.02,1.72,.24],[3.61,.3,.67,.47,.96,.49],[3.72,-2.61,.84,.83,1.53,.1],
  [-3.49,-3.08,.7,.79,1.22,-.24],[-3.18,-4.76,.81,1.18,.92,-.45],[-2.15,-4.86,.97,.72,.77,-.27],
  [-.73,-5.27,1.24,.42,.87,.17],[.87,-5.28,1.26,.94,.71,-.32],[2.56,-4.99,1.33,.68,.86,.54],
];

export function litter({seed,Q,noise,mats},group,material,ground,probe) {
  const R=Rand(seed*71+21), {n2}=noise, bed=new Geo({aRock:4});
  const chips=new Geo({aRock:4}), count=tier(Q,64,48,32), P=[], values=[];
  // Keep the walking line level. At the edges the powder collects in small fans.
  const rise=(x,z)=>smooth(1.75,3.98,abs(x))*(.16+.1*n2(x*.85,z*.68))+.21*smooth(-3.3,-5.1,z);
  const surface=(x,z)=>ground(x,z)+.027+rise(x,z)+.022*n2(x,z);
  for (let i=0;i<=count;i++) for (let j=0;j<=count;j++) {
    const x=lerp(-4.46,4.46,j/count), z=lerp(8.15,-6.18,i/count);
    const edge=min(4.41-abs(x),6.1+z,7.35-.18*x+1.12*n2(.76*x,z*.56)-z);
    const y=surface(x,z)-.39*smooth(.55,-.35,edge);
    const sun=smooth(4.41,7.45,z), open=smooth(.03,1.6,probe(x,y+.13,z));
    let occlusion=1;
    for (const [u,v,w,,d] of SLABS) occlusion*=.22+.78*smooth(.36,1.46,((x-u)/w)**2+((z-v)/d)**2);
    P.push(x,y,z);
    values.push([.26*sun*open+.045,-1-min(2.2,max(0,edge)),occlusion*(.67+.55*open+.29*n2(x*.51,z*.3)),open*(.16+.65*smooth(-5,5,z))]);
  }
  bed.surface(count+1,count+1,P,false,()=>[0,0],(i,j)=>[values[i*(count+1)+j]]);

  function flake(x,z,rx,ry,rz,yaw,rows) {
    const y=surface(x,z)-ry*.12, start=chips.count, info=chips.x[0].a;
    boulder(chips,noise,round(R()*1e6),rows,rows*2,{x,y,z,rx,ry,rz,yaw});
    const tone=R.range(.61,1.26);
    for (let k=start;k<chips.count;k++) {
      const gap=info[k*4+1], top=info[k*4+3], depth=smooth(-6,7,chips.p[3*k+2]);
      info[k*4]=top*(.04+.63*smooth(4.1,8.4,z));
      info[k*4+1]=.17;
      info[k*4+2]=tone*(1-.63*gap);
      info[k*4+3]=top*(.12+depth)*(.34+.31*chips.n[3*k+2]);
    }
  }
  for (const slab of SLABS) flake(...slab,tier(Q,12,9,7));
  for (let k=0;k<tier(Q,530,320,165);k++) {
    const [sx,sz]=R.pick(SLABS), x=sx*.87+R.gauss()*.82, z=sz*.88+R.gauss()*.98;
    const r=R.range(.026,.265)*R.range(.38,1)*smooth(.12,2.2,abs(x));
    if (r<.018 || z>8.3 || probe(x,.23,z)<0) continue;
    flake(x,z,r,R.range(.37,.84)*r,r*R.range(.6,1.4),R()*TAU,r>.123?5:3);
  }
  return [
    still(group,bed.build(),material,'den-silt',{cast:false}),
    still(group,chips.build(),material,'den-scree'),
    still(group,remains(R,Q,surface),weathered(mats.bark,{dark:[.14,.11,.08],light:[.65,.53,.36],moss:0}),'den-bones'),
  ];
}

// Sun-bleached ribs at the threshold. Another, older meal lies in the back.
function remains(R,Q,surface) {
  const bone=new Geo({aBark:4}), seg=tier(Q,8,6,5);
  const shaft=(points,radius,light)=>sweep(bone,points,(t,a)=>radius(t)*(1+.12*cos(2*a)),seg,
    (t,u,l)=>[u*.64,l*.94],(t,a)=>[[.9,(.68+.26*cos(a))*light,0,.62]]);
  for(const [x,z,turn,scale,light] of [[-2.02,5.75,-.53,1.19,.9],[2.25,-3.45,.78,1.26,.43]]) {
    const h=surface(x,z), c=cos(turn), s=sin(turn);
    const at=(u,v,w)=>new V(x+(u*c-w*s)*scale,h+v*scale,z+(u*s+w*c)*scale);
    const spine=u=>at(u,.019+.034*cos(u*3.1),-.12+.08*sin(u*4));
    for (let i=0;i<8;i++) {
      const x0=i*.132-.45;
      shaft([0,.12,.43,.84,1].map(t=>spine(x0+.127*t)),t=>.054*(t>.9 || t<.08 ? .61 : 1),light);
      if(i===7) continue;
      const r=.31+.076*sin(i*.88);
      const start=spine(x0+.05), length=R.range(2.92,3.86)*(i===2 ? .51 : 1);
      const points=Array.from({length:11},(_,j)=>{
        const a=j/10*length;
        const p=at(.072*sin(a),r*(sin(a)+.11*(cos(a)-1)),r*(1-cos(a))*.74);
        return p.add(start).sub(at(0,0,0));
      });
      shaft(points,t=>lerp(.025,.013,t),light);
    }
  }
  for (const [x,z,angle,l] of [[-1.24,6.77,1.15,.53],[-1.42,6.52,-.22,.39],[1.8,5.71,.66,.63],[2.1,4.02,-.26,.35],[2.29,-3.86,.37,.52],[-2.36,-2.91,2.5,.58]]) {
    const points=[0,.03,.13,.31,.72,.88,.96,1].map(t=>{
      const u=x+l*cos(angle)*t,w=z+l*sin(angle)*t;
      return new V(u,surface(u,w)+.034+.016*sin(t*PI),w);
    });
    const joint=[.39,1,.86,.49,.5,.75,1,.45];
    shaft(points,t=>.047*joint[round(t*7)],z>0 ? .89 : .49);
  }
  return bone.build();
}
