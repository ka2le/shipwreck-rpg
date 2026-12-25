import { Rand, TAU, smooth } from '../../valley-01/util.js';
import { ball, eye, hue, join, loft, tone, tube } from './clay.js';

const {sin,cos,abs,min,max,sqrt,hypot}=Math;
const mix=(rows,z)=>{
  let i=0;
  while(i<rows.length-2 && z>rows[i+1][0]) i++;
  const [a,b]=[rows[i],rows[i+1]], t=smooth(0,1,(z-a[0])/(b[0]-a[0]));
  return a.map((v,k)=>v+(b[k]-v)*t);
};

// Fish swim toward -z and are one metre long.
function fish({shape,skin,bands=()=>-1,band='#fffaf0',fin,tail=fin,gaze=.17}) {
  const [girth,high]=shape, parts=[], rings=22;
  parts.push(loft(rings,14,(u,v)=>{
    const a=v*TAU, t=-Math.cos(u*Math.PI)*.5, k=sqrt(max(0,1-(2*t)**2))**.82*(t>.12?1-.62*smooth(.12,.5,t):1);
    const y=high*k*cos(a), x=-girth*k*sin(a);
    return [x,y,t*.86,skin(t,cos(a)*k,abs(sin(a))),band,bands(t,cos(a)*k)];
  }));
  parts.push(ball([0,high*.62,.46],[.028,high*.62,.15],tail,8));
  parts.push(ball([0,-high*.5,.45],[.028,high*.55,.14],tail,8));
  parts.push(ball([0,high*.86,.02],[.03,high*.5,.24],fin,9), ball([0,-high*.86,.1],[.026,high*.36,.14],fin,8));
  for(const s of [-1,1]) {
    parts.push(ball([0,0,0],[.14,.028,.085],fin,8).rotateZ(-s*.5).rotateY(s*.5).translate(s*(girth+.07),-high*.22,-.04));
    parts.push(eye([s*girth*.78,high*.2,-.3],gaze*.62,-s*.95,0,9));
  }
  parts.push(tube([[-girth*.5,-high*.2,-.375,.014],[0,-high*.36,-.41,.017],[girth*.5,-high*.2,-.375,.014]],'#8a2440',{steps:6,sides:5,ends:1}));
  return join(parts);
}

// White bands with a dark edge on a round orange body.
export function clownfish() {
  const at=[-.17,.1,.36], wide=[.062,.058,.04];
  const inside=(z,y)=>max(...at.map((c,i)=>wide[i]+.022*(1-y*y)-abs(z-c-.03*y*y)));
  return fish({shape:[.19,.27],fin:'#ff8a1f',tail:'#ffa03a',bands:inside,
    skin:(z,y)=>tone(tone('#ff5a0a','#ffa22e',.45-.55*y),'#3a1420',smooth(-.036,-.008,inside(z,y)))});
}
export const bluefish=()=>fish({shape:[.15,.3],fin:'#ffd62e',tail:'#ffd62e',band:'#1c2c86',
  skin:(z,y)=>tone('#1f63ff','#4cc3ff',.5-.6*y),bands:(z,y)=>.055-abs(y-.42-.5*z)*.5-max(0,abs(z-.02)-.24)});
export const sunfish=()=>fish({shape:[.14,.36],fin:'#ff9d1c',tail:'#fff3c0',band:'#fffbe6',
  skin:(z,y)=>tone('#ffc91c','#ffe968',.5+.5*y),bands:z=>.035-abs(abs(z-.03)-.12)});
export const rosefish=()=>fish({shape:[.2,.25],fin:'#a45cf2',tail:'#c287ff',band:'#ffd3ea',
  skin:(z,y)=>tone('#ff4f9c','#ff94c8',.4-.6*y),bands:(z,y)=>-y-.42});

// Shell plates share pale seams. |x| past the shell is flipper, which the shader beats.
export function turtle() {
  const rows=[[0,-.17],[.55,-.18],[.9,-.12],[1.05,-.03],[1.07,.03],[1,.08],[.93,.13],[.84,.2],[.74,.265],[.63,.325],[.52,.372],[.41,.41],[.3,.437],[.18,.455],[.08,.462],[0,.464]];
  const shell=loft(rows.length,84,(u,v,i)=>{
    const a=v*TAU, [r,y]=rows[i], x=.68*r*cos(a), z=-.86*r*sin(a);
    const six=((a/TAU*6)%1+1)%1-.5, seam=y<.04?1:min(abs(r-.42),abs(r-.93),r>.42 && r<.93?r*(.5-abs(six))*1.05:1);
    const heart=r<.42?1-r/.42:max(0,1-hypot((r-.68)*3.2,six*1.9));
    return [x,y+(y>.04?.03*heart:0),z,y<.03?tone('#ffe9a6','#e8c878',y*-4):tone('#178a68','#4fd89a',heart*1.1),'#ffe79c',y<.03?-1:.028-seam];
  });
  const skin=(x,y,z,nx,ny)=>tone('#ffe7a8','#7fdc84',.55+.8*ny);
  const parts=[shell,tube([[0,.02,-.7,.17],[0,.09,-.95,.16],[0,.15,-1.12,.15]],'#8fdf86',{steps:4,sides:12,ends:1}),
    ball([0,.2,-1.24],[.25,.24,.27],(x,y,z)=>tone('#ffb79a','#86dd84',1-.75*max(0,1-hypot(abs(x)-.72,y+.3,z+.62)*2.2)),26)];
  for(const s of [-1,1]) {
    parts.push(eye([s*.135,.27,-1.4],.092,-s*.42));
    parts.push(tube([[s*.42,0,-.5,.17],[s*.85,-.02,-.52,.2],[s*1.25,-.03,-.24,.17],[s*1.52,-.02,.14,.06]],(u,v)=>tone('#6fd183','#a9efa0',u),{steps:9,sides:12}).scale(1,.34,1).translate(0,-.03,0));
    parts.push(tube([[s*.36,0,.6,.13],[s*.62,-.02,.84,.14],[s*.76,-.02,1.08,.06]],'#7fdc8c',{steps:5,sides:10}).scale(1,.36,1).translate(0,-.05,0));
    parts.push(...[[.62,-.5,.05],[.85,-.42,.06],[1.08,-.3,.05]].map(([x,z,r])=>ball([s*x,.045,z],[r,.02,r],'#3fae75',8)));
  }
  parts.push(tube([[-.085,.115,-1.475,.012],[0,.075,-1.505,.015],[.085,.115,-1.475,.012]],'#7b3340',{steps:6,sides:6,ends:2}),
    ball([0,-.02,.95],[.07,.05,.16],'#86dd84',8));
  return join(parts);
}

// A round, smiling whale, ten metres from nose to tail.
export function whale() {
  const line=[[-4.7,0,0],[-4.62,.95,0],[-4.2,1.72,0],[-3.2,2.28,.02],[-1.6,2.5,.05],[.2,2.32,.08],[1.9,1.72,.24],[3.3,1,.62],[4.4,.52,1.12],[5.1,.34,1.52],[5.3,0,1.62]];
  const R=Rand(6), freckles=Array.from({length:26},()=>[R.range(-3.6,2.6),R.range(-.9,.9),R.range(.09,.24)]);
  const lip=z=>-.16+.2*smooth(-3.1,-1.7,z)-.42*smooth(-1.6,3.6,z);
  const body=loft(60,64,(u,v)=>{
    const z=u<.12?-4.7+.5*(1-cos(u/.12*Math.PI/2)):-4.2+(u-.12)/.88*9.5, a=v*TAU, [,r,lift]=mix(line,z);
    const h=cos(a), under=lip(z)-h, fold=under>0?.05*abs(sin(a*13))*smooth(0,.12,under)*smooth(3,0,z)*min(1,r):0;
    const k=r-fold, dots=max(...freckles.map(([fz,fa,s])=>1-hypot((z-fz),(((a+Math.PI)%TAU)-Math.PI-fa)*r)/s));
    const blue=tone(tone('#1d5fd0','#3f9cf2',.35+.75*h),'#9fdcff',smooth(0,.25,dots)*.75);
    const blush=smooth(1.05,.2,hypot(z+2.45,(abs(abs(((a+Math.PI)%TAU)-Math.PI)-1.72))*r));
    return [-1.04*k*sin(a),.94*k*h+lift,z,blue,tone(tone('#fff4dc','#ffdcb8',fold*9),'#ff9fae',blush*.8),under*r];
  });
  const parts=[body], fin=(x,y,z,nx,ny)=>tone('#ffe9cd','#2f7fe2',.6+ny);
  for(const s of [-1,1]) {
    parts.push(eye([s*2.16,.62,-2.95],.44,-s*1.02));
    parts.push(tube([[s*1.95,-.95,-1.3,.62],[s*3.05,-1.45,-.7,.66],[s*4,-1.72,.35,.5],[s*4.4,-1.7,1.2,.16]],(u,v,p)=>tone('#2b78dc','#57aef5',u),{steps:12,sides:16}).scale(1,.42,1).translate(0,-.72,0));
    parts.push(tube([[0,0,4.9,.36],[s*.8,.08,5.35,.62],[s*1.75,.2,6.05,.52],[s*2.5,.32,6.95,.1]],(u)=>tone('#2b78dc','#57aef5',u),{steps:12,sides:14}).scale(1,.36,1).translate(0,1.5,0));
  }
  // The smile follows the edge of the pale belly and turns up at the cheeks.
  const smile=[-1,-.72,-.4,0,.4,.72,1].map(k=>{
    const z=-4.52+2.62*abs(k)**1.5, [,r,lift]=mix(line,z), h=lip(z)+.17*smooth(.55,1,abs(k));
    return [Math.sign(k)*1.05*r*sqrt(1-h*h),.945*r*h+lift,z-.02,.045+.02*abs(k)];
  });
  parts.push(tube(smile,'#173a86',{steps:48,sides:8}));
  parts.push(ball([0,2.42,-1.5],[.3,.1,.22],'#1a4fb0',12));
  return join(parts);
}

// A shy octopus in the wreck.
export function octopus() {
  const pink=(x,y,z,nx,ny=0)=>tone('#e2408f','#ff8cc0',.5+.5*y), parts=[ball([0,.95,0],[.62,.66,.58],(x,y,z)=>tone(tone('#d8378a','#ff86bd',.55+.5*y),'#ff5f6d',.7*max(0,1-hypot(abs(x)-.62,y+.32,z+.7)*2.4)),30)];
  for(const s of [-1,1]) parts.push(eye([s*.24,1.02,-.52],.17,-s*.3));
  parts.push(tube([[-.13,.74,-.565,.02],[0,.675,-.585,.025],[.13,.74,-.565,.02]],'#7c1b4a',{steps:6,sides:6,ends:2}));
  for(let i=0;i<7;i++) {
    const a=(i+.5)/7*TAU, c=cos(a), s=sin(a);
    parts.push(tube([[.3*c,.62,.3*s,.2],[.72*c,.2,.72*s,.17],[1.15*c,.1,1.15*s,.13],[1.45*c,.22+.12*(i%2),1.45*s,.09],[1.42*c-.16*s,.42,1.42*s+.16*c,.06]],u=>tone('#e2408f','#ffa0cb',u),{steps:12,sides:9}));
  }
  return join(parts);
}
