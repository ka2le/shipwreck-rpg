import { Vector3 as V } from 'three';
import { Rand, TAU, smooth } from '../../valley-01/util.js';
import { ball, dress, dye, eye, fast, join, loft, tone, tube, turned } from './clay.js';

const {sin,cos,abs,min,max,sqrt,PI}=Math;

// Stubby antlers with pale growing tips.
export function antlers(seed,{forks=[4,2],sides=7,steps=3,ends=2}={}) {
  const R=Rand(seed), parts=[];
  (function grow(p,d,r,length,level) {
    const q=p.clone().addScaledVector(d,length), top=level===forks.length;
    const m=p.clone().lerp(q,.5).add(new V(R.gauss(),.3,R.gauss()).multiplyScalar(length*.13));
    parts.push(tube([[...p,r],[...m,r*.9],[...q,r*(top?.92:.8)]],
      u=>dye(.5+.5*(level+u)/(forks.length+1),top?.7*smooth(.5,1,u):0),{steps,sides,ends}));
    if(top) return;
    const turn=R()*TAU, count=forks[level]+(R()<.35);
    for(let i=0;i<count;i++) {
      const a=turn+i/count*TAU+R.gauss()*.3, e=d.clone().multiplyScalar(.85).add(new V(cos(a)*R.range(.6,.95),0,sin(a)*R.range(.6,.95)));
      e.y=max(e.y,.4);
      grow(p.clone().lerp(q,R.range(.62,1)),e.normalize(),r*.76,length*R.range(.7,.95),level+1);
    }
  })(new V(0,-.2,0),new V(0,1,0),.21,.7,0);
  return join(parts);
}

// A scalloped sea fan. Its ribs spread from the foot.
export function fan(sides=72) {
  const all=[[0,.05],[.3,.07],[.55,.07],[.78,.06],[.93,.05],[1,0],[.93,-.05],[.78,-.06],[.55,-.07],[.3,-.07],[0,-.05]];
  const rows=sides>40?all:all.filter((_,i)=>i%5===0 || i===3 || i===7);
  const leaf=loft(rows.length,sides,(u,v,i)=>{
    const a=v*TAU, [k,z]=rows[i], lobe=1+.05*cos(a*12)*k;
    const x=k*lobe*1.08*cos(a), y=1.17-k*lobe*.98*sin(a);
    const rib=cos(Math.atan2(x,y+.16)*24)*smooth(.1,.4,k);
    return [x,y,z*(1+.42*rib)+.2*x*x-.06*y,dye(.54+.36*k+.13*rib,.62*smooth(.8,1,k))];
  });
  return join([leaf,tube([[0,-.4,0,.17],[.03,.1,0,.12],[0,.6,-.03,.09]],dye(.5),{steps:4,sides:8,ends:1})]);
}

// Deep winding grooves over a round cushion.
export function brain(noise,rings=32,sides=52) {
  return loft(rings,sides,(u,v)=>{
    const a=v*TAU, e=-.5+u*(PI/2+.5), x=cos(e)*cos(a), y=sin(e), z=-cos(e)*sin(a);
    const fold=abs(sin(noise.n3(x*2.1+9,y*2.1+4,z*2.1+7)*9)), r=.93+.09*sqrt(fold);
    return [x*r,y*r*.8,z*r,dye(.42+.55*sqrt(fold)*(.72+.28*max(y,0)),.3*fold*max(y,0))];
  });
}

// Organ pipes with rolled lips.
export function pipes(seed,sides=15) {
  const R=Rand(seed), parts=[];
  for(let i=0;i<7;i++) {
    const a=i*2.4+R(), d=i?R.range(.3,.5):0, h=R.range(.7,1.35)*(i?1:1.35), r=R.range(.19,.27), t=i?R.range(.1,.28):0;
    const wall=[[r*.66,-.35],[r*.74,h*.25],[r*.92,h*.7],[r*1.16,h*.93],[r*1.22,h],[r*1.08,h*1.035],[r*.84,h],[r*.64,h*.86],[r*.5,h*.62],[0,h*.56]];
    parts.push(turned(wall,(x,y,z,u)=>u<.6?dye(.48+.5*max(y,0)/h,.55*smooth(.84,1,y/h)):dye(.2+.6*smooth(.7,1,y/h),.3*smooth(.9,1,y/h)),{sides})
      .rotateZ(-t*cos(a)).rotateX(-t*sin(a)).translate(d*cos(a),0,-d*sin(a)));
  }
  return join(parts);
}

// Wavy shelves, each a little smaller than the one below.
export function shelves(seed,sides=34) {
  const R=Rand(seed), parts=[tube([[0,-.4,0,.26],[.05,.7,0,.18],[0,1.35,.03,.14]],dye(.45),{steps:4,sides:9,ends:1})];
  for(let i=0;i<4;i++) {
    const w=[1.2,.98,.74,.46][i], f=R()*TAU;
    parts.push(turned([[.1,-.22],[w*.42,-.1],[w*.86,.02],[w,.09],[w*.97,.15],[w*.82,.16],[w*.4,.1],[0,.08]],
      (x,y,z,u)=>u<.36?dye(.4+.25*u):dye(.74+.26*Math.hypot(x,z)/w,.6*smooth(.8,1,Math.hypot(x,z)/w)),
      {sides,shape:(r,y,a)=>[r*(1+.07*sin(a*5+f)+.03*sin(a*11)),y+.09*r*sin(a*3+f)]})
      .translate(R.gauss()*.12,.3+i*.35,R.gauss()*.12));
  }
  return join(parts);
}

// Soft fingers with bright beads. They wave in the shader.
export function anemone(count=42,look={steps:4,sides:6,ends:2}) {
  const parts=[turned([[.5,-.3],[.6,.1],[.56,.34],[.3,.42],[0,.43]],dye(.5),{sides:18})];
  for(let i=0;i<count;i++) {
    const k=sqrt((i+.5)/count), a=i*2.4, c=cos(a), s=sin(a), h=.62+.26*(1-k)+.1*sin(i*1.7);
    parts.push(tube([[.52*k*c,.3,.52*k*s,.07],[.72*k*c,.3+h*.55,.72*k*s,.06],[1.02*k*c,.3+h,1.02*k*s,.085]],
      u=>dye(.55+.45*u,.85*smooth(.74,.94,u)),look));
  }
  return join(parts);
}

// Ribbons of weed in a tuft. Open strips, drawn from both sides.
export function weed(seed,count=8) {
  const R=Rand(seed), parts=[];
  for(let i=0;i<count;i++) {
    const a=i*2.4+R(), d=R.range(.04,.34), h=R.range(.8,1.75), w=R.range(.09,.15), t=R()*TAU, lean=R.range(.1,.42);
    parts.push(loft(9,3,(u,v)=>{
      const side=(v-.5)*2*w*sin(PI*min(1,.16+u*.84))**.7, turn=t+.9*sin(u*4+i), out=d+lean*u*u+.09*sin(u*7+i);
      return [out*cos(a)+side*cos(turn),u*h-.12,out*sin(a)+side*sin(turn),dye(.42+.62*u,.12*u+(v===.5?.1:0))];
    },{open:true}));
  }
  return join(parts);
}

// Tall kelp with bobbing floats. Foot at zero, crown near nine metres.
export function kelp(seed) {
  const R=Rand(seed), parts=[], wave=y=>[.22*sin(y*.8+seed),y,.22*cos(y*.63+seed)];
  parts.push(tube([0,1.5,3,4.5,6,7.5,9].map(y=>[...wave(y-.4),.085-.005*y]),u=>dye(.5+.4*u),{steps:18,sides:6,ends:1}));
  for(let i=0;i<22;i++) {
    const y=.7+i*.385, a=i*2.4+R.gauss()*.4, [x0,,z0]=wave(y), l=R.range(1.1,1.7)*(1-.03*i), c=cos(a), s=sin(a);
    parts.push(ball([x0+c*.15,y,z0+s*.15],[.1,.13,.1],dye(.95,.25),7));
    parts.push(loft(7,3,(u,v)=>{
      const w=(v-.5)*.5*sin(PI*min(1,.12+u*.88))**.8, out=.18+l*u*.86, dip=.5*u-.85*u*u;
      return [x0+c*out-s*w,y+dip+.07*sin(u*9+i)*(v-.5)*2,z0+s*out+c*w,dye(.62+.45*u,.1*u+(v===.5?.12:0))];
    },{open:true}));
  }
  return join(parts);
}

export function starfish(face,sides=60) {
  const star=loft(8,sides,(u,v)=>{
    const a=v*TAU, arm=.4+.6*(.5+.5*cos(a*5))**1.25, k=1-u**1.4;
    const dome=.05+.22*sqrt(max(0,1-k*k))*(.6+.4*(1-k)), r=arm*k*(u?1:.96);
    return [r*sin(a),u?dome:-.03,r*cos(a),dye(.72+.3*u+.12*cos(a*5)*k,.16*u)];
  });
  if(!face) return star;
  const parts=[star], dot=()=>['#fff3d6',1];
  for(let i=0;i<5;i++) for(const [d,r] of [[.38,.05],[.56,.043],[.72,.033]]) {
    const a=i/5*TAU;
    parts.push(ball([d*sin(a),.235-.2*d,d*cos(a)],[r,r*.7,r],dye(1),7,dot));
  }
  for(const s of [-1,1]) parts.push(fast(eye([0,0,0],.095,0,0,10).rotateX(PI/2).translate(.105*s,.25,-.03)));
  parts.push(fast(tube([[-.08,.262,.1,.013],[0,.262,.145,.016],[.08,.262,.1,.013]],'#8c2b45',{steps:6,sides:6,ends:2})));
  return join(parts);
}

export function cockle() {
  const rows=[[0,.0],[.35,.24],[.7,.3],[.92,.18],[1,0],[.9,-.02],[0,-.02]];
  return loft(rows.length,40,(u,v,i)=>{
    const a=v*TAU, [k,h]=rows[i], lobe=1+.05*cos(a*14)*k, x=k*lobe*.5*cos(a), y=-k*lobe*.46*sin(a);
    const rib=cos(Math.atan2(x,y+.62)*26);
    return [x,h*.5*(1+.14*rib)+.02,y,dye(.78+.16*rib,.25+.35*k)];
  }).scale(1,1,-1).rotateY(PI);
}

export function conch() {
  const n=40, knots=Array.from({length:n},(_,i)=>{
    const t=i/(n-1), a=t*TAU*3.1, r=.02+.3*t**1.4;
    return [r*cos(a),.62-.6*t**.9,r*sin(a),.03+.17*t**1.3];
  });
  return tube(knots,(u,v)=>dye(.72+.3*cos(v*TAU),.2+.4*(sin(u*60)>.3?1:0)),{steps:70,sides:8,ends:3}).rotateZ(1.25).translate(0,.2,0);
}

// Press lumps into a shape and paint it like sunlit coral rock.
export function stone(g,noise,amp=.18,freq=.8,[deep,mid,top]=['#4b3f52','#8a767f','#bfa98f']) {
  const p=g.attributes.position, n=g.attributes.normal, push=[];
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const k=amp*(noise.n3(x*freq+31,y*freq+7,z*freq+3)+.2*noise.n3(x*freq*2.2,y*freq*2.2+5,z*freq*2.2));
    push.push(k/amp);
    p.setXYZ(i,x+n.getX(i)*k,y+n.getY(i)*k,z+n.getZ(i)*k);
  }
  g.computeVertexNormals();
  let i=0;
  return dress(g,(x,y,z,nx,ny)=>{ const k=push[i++]; return tone(tone(deep,mid,.62+.5*ny+.42*k),top,smooth(.15,1,ny+.35*k)); });
}

export const boulder=(noise,seed,amp=.32,rings=20,sides=30)=>stone(loft(rings,sides,(u,v)=>{
  const a=v*TAU, e=-.7+u*(PI/2+.7);
  return [cos(e)*cos(a)+seed*20,sin(e)*.86,-cos(e)*sin(a)];
}),noise,amp,1.1).translate(-seed*20,0,0);
