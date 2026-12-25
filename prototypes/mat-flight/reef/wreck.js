import { IcosahedronGeometry, TorusGeometry } from 'three';
import { Rand, TAU, smooth } from '../../valley-01/util.js';
import { ball, block, dress, eye, join, loft, tone, tube, turned } from './clay.js';

const {sin,cos,abs,min,max,sqrt,PI}=Math;
// Painted parts are the glossy half of the clay: brass, gold and gems.
const brass=()=>['#ffb91f',1];
const plank='#c07a3c';

// A little sailing boat that lost its mast. Bow toward -z.
export function boat() {
  const beam=z=>1.75*(1-abs((z+.4)/(z<-.4?4.5:5.6))**2.6), rim=z=>.95+.5*((z)/4.4)**2;
  const hull=loft(30,40,(u,v)=>{
    const z=-4.85+8.9*u, w=max(.04,beam(z)), out=v<.5, f=PI*(out?v*2:2-v*2), t=out?0:.14;
    const deep=(2+.12*z*(z<0?.6:0))*(1-.3*smooth(-2.6,-4.8,z)), k=sin(f)**.8;
    const y=rim(z)-(deep-t)*k, x=-(w-t*(w>.2))*cos(f)*(1-.12*k);
    return [x,y,z,out?tone('#8d4f2a','#cf8a47',1.05-k):tone('#7a4527','#a9683a',1-k),'#ff5a52',out?.34-(rim(z)-y):-1];
  });
  const parts=[hull];
  for(let i=0;i<9;i++) { const z=-2.7+i*.72; parts.push(block(2*beam(z)*.84,.09,.66,.03,i%2?'#d79a5b':'#c98a4c').translate(0,.42,z)); }
  for(const s of [-1,1]) parts.push(tube(Array.from({length:9},(_,i)=>{ const z=-4.8+8.8*i/8; return [s*max(.02,beam(z)-.05),rim(z)+.03,z,.1]; }),'#fff1cf',{steps:26,sides:8}));
  // A small cabin with a round brass window, home of the octopus.
  parts.push(block(1.9,1.35,1.7,.2,'#fff0d2').translate(0,1.1,2.1), block(2.3,.24,2.1,.11,'#2fb7c9').translate(0,1.86,2.1));
  for(const s of [-1,1]) {
    parts.push(dress(new TorusGeometry(.32,.075,10,28).rotateY(PI/2),'#fff',brass).translate(s*.96,1.18,2.1));
    parts.push(ball([s*.93,1.18,2.1],[.05,.3,.3],'#fff',18,()=>['#3f7fc6',1]));
  }
  parts.push(dress(new TorusGeometry(.34,.08,10,28),'#fff',brass).translate(0,1.18,1.24), ball([0,1.18,1.27],[.31,.31,.05],'#fff',18,()=>['#3f7fc6',1]));
  parts.push(block(2.5,2.1,.22,.1,'#b8713a').translate(0,.35,3.95),block(2.6,.34,.26,.1,'#fff',()=>['#ff5a52',1]).translate(0,1.2,3.96));
  parts.push(tube([[0,.3,-.6,.21],[0,1.7,-.62,.19]],'#a5642f',{steps:2,sides:12,ends:2}));
  return join(parts);
}

// The mast lies across the trail with its flags still on.
export function mast([x0,y0],[x1,y1]) {
  const parts=[tube([[x0,y0,0,.3],[(x0+x1)/2,(y0+y1)/2+.1,0,.27],[x1,y1,0,.2]],(u,v)=>tone('#9a5a2c','#d79b58',.55+.45*cos(v*TAU)),{steps:12,sides:16}),
    ball([x1,y1,0],[.33,.33,.33],'#fff',18,brass)];
  for(const k of [.16,.5,.84]) { const x=x0+(x1-x0)*k, y=y0+(y1-y0)*k+.05; parts.push(tube([[x-.16,y,0,.34],[x+.16,y,0,.34]],'#fff1cf',{steps:2,sides:18,ends:3})); }
  return join(parts);
}

// A string of pennants. They flutter in the shader, most at the tip.
export function flags([x0,y0],[x1,y1],count,colors) {
  return join(Array.from({length:count},(_,i)=>{
    const u=(i+.5)/count, x=x0+(x1-x0)*u, y=y0+(y1-y0)*u-.2*sin(PI*u);
    return loft(5,3,(t,v)=>[x+(v-.5)*.56*(1-t),y-.72*t,.0,colors[i%colors.length]],{open:true});
  }));
}

export function gold(count,[w,h,d],seed) {
  const R=Rand(seed), parts=[ball([0,0,0],[w,h,d],'#fff',22,()=>['#f7ab16',1])];
  for(let i=0;i<count;i++) {
    const a=R()*TAU, k=sqrt(R())*.98, x=w*k*cos(a), z=d*k*sin(a), y=h*sqrt(1-k*k);
    parts.push(turned([[0,-.03],[.15,-.03],[.17,0],[.15,.03],[.1,.022],[0,.022]],'#fff',{sides:14,cap:()=>[i%3?'#ffd23a':'#ffbe22',1]})
      .rotateX(R.gauss()*.9).rotateZ(R.gauss()*.9).translate(x,y+.03,z));
  }
  const gem=['#ff3d6e','#2ed18b','#3a8dff','#b05cff'];
  for(let i=0;i<7;i++) {
    const a=i*2.4+.5, k=.3+.09*i, r=.15+.03*(i%3);
    parts.push(dress(new IcosahedronGeometry(r,0),'#fff',()=>[gem[i%4],1]).rotateX(i).rotateZ(i*2).translate(w*k*cos(a),h*sqrt(1-k*k)+.07,d*k*sin(a)));
  }
  return join(parts);
}

// Three metres wide, lid thrown open, facing +z.
export function chest() {
  const parts=[block(3,1.25,1.8,.13,'#a55f2c').translate(0,.62,0),block(2.7,.16,1.5,.05,'#5f3118').translate(0,1.2,0)];
  const vault=(r,w,c,cap)=>loft(4,22,(u,v,i)=>{ const f=PI*min(1,v*21/20), x=[-w,-w*.985,w*.985,w][i], k=i===0||i===3?.94:1; return v>20.5/21?[x,0,0,c]:[x,r*k*sin(f)*.8,-r*k*cos(f),c,...(cap??[])]; });
  const lid=[vault(.9,1.5,'#b56b33'),block(2.98,.14,1.78,.05,'#8a4c24').translate(0,.02,0)];
  for(const x of [-1.28,0,1.28]) {
    parts.push(block(.26,1.32,1.9,.07,'#fff',brass).translate(x,.62,0));
    lid.push(vault(.95,.13,'#fff',['#ffb91f',1]).translate(x,0,0));
  }
  parts.push(block(3.1,.17,1.9,.07,'#fff',brass).translate(0,1.2,0),block(3.08,.17,1.88,.07,'#fff',brass).translate(0,.1,0));
  parts.push(block(.62,.62,.2,.09,'#fff',()=>['#ffd44d',1]).translate(0,1.02,.98),ball([0,1.07,1.09],[.1,.1,.04],'#5f3118',12),block(.07,.22,.05,.02,'#5f3118').translate(0,.94,1.09));
  parts.push(...lid.map(g=>g.translate(0,0,.9).rotateX(-1.12).translate(0,1.3,-.9)));
  parts.push(gold(46,[1.3,.62,.74],5).translate(0,1.2,.05));
  return join(parts);
}

// A giant clam with a pearl on its tongue. It faces +z and is as glad to see
// the riders as they are to see the pearl.
export function clam() {
  const wave=a=>cos(a*9), lobe=(a,k)=>1+.055*cos(a*9)*k;
  const half=(up,shade)=>{
    const rows=[[0,1.02],[.3,.99],[.58,.86],[.8,.62],[.93,.36],[1,.1],[.97,.02],[.8,.36],[.5,.6],[0,.7]];
    return loft(rows.length,72,(u,v,i)=>{
      const a=v*TAU, [k,h]=rows[i], z=-k*lobe(a,k)*1.75*sin(a), x=k*lobe(a,k)*2.35*cos(a), front=smooth(-1.2,1,z);
      const rib=.055*wave(a)*smooth(.2,.8,k)*(i<6?1:0), y=(h+rib)*1.05-.26*wave(a)*k**8*front*up;
      return [x,up*y,z*up,i<6?tone(shade[0],shade[1],.35+.55*k+.35*wave(a)*k):tone('#ffd9ea','#ff9ec4',k),'#fff',-1];
    });
  };
  const low=half(-1,['#8b62d9','#d6b4ff']).translate(0,1.05,0);
  const lid=join([half(1,['#7f55d6','#cfa8ff']),
    ...[-1,1].map(s=>eye([s*.72,.9,1.18],.44,PI+s*.12,-.35)),
    ...[-1,1].map(s=>ball([s*1.5,.52,1.2],[.26,.17,.12],'#ff9ec9',12))]).translate(0,0,1.7).rotateX(-.62).translate(0,1.22,-1.7);
  const lip=tube(Array.from({length:37},(_,i)=>{ const a=i/36*TAU; return [2.02*cos(a),1.2+.16*wave(a)*smooth(-1,1,sin(a)),1.45*sin(a),.17]; }),(u,v)=>tone('#2a8bff','#3fe0d4',.5+.5*sin(u*TAU*18)),{steps:110,sides:9,ends:0});
  return join([low,lid,lip,ball([0,1.1,0],[1.75,.28,1.2],'#ff86b8',22),ball([0,1.68,.45],[.5,.5,.5],'#fff',26,()=>['#fff6ee',1])]);
}

export function anchor() {
  const c='#4f6fc4', parts=[tube([[0,.55,0,.17],[0,3.2,0,.14]],c,{steps:4,sides:12}),tube([[-.75,2.75,0,.11],[.75,2.75,0,.11]],c,{steps:2,sides:10}),
    tube([[-1.35,1.35,0,.1],[-1.05,.72,0,.17],[0,.25,0,.21],[1.05,.72,0,.17],[1.35,1.35,0,.1]],c,{steps:20,sides:12}),
    dress(new TorusGeometry(.3,.085,10,26),'#fff',brass).translate(0,3.55,0)];
  for(const s of [-1,1]) parts.push(ball([s*.75,2.75,0],[.17,.17,.17],c,12),ball([0,0,0],[.36,.42,.09],c,14).rotateZ(s*.5).translate(s*1.3,1.38,0));
  return join(parts);
}
