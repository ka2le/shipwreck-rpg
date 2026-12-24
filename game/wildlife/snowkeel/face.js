import {vec,section,smoothstep as step,lerp,tau} from './sculpt.js';

const {sin,cos,abs,pow}=Math;
const nose=[
  [1.124,.049,.485,.57],[1.154,.075,.476,.58],[1.18,.072,.479,.577],
  [1.195,.049,.488,.57],[1.199,.023,.494,.557],[1.2,.001,.529,.531]
];

export function face({paint,grid,cord,random},{head,jaw},joint,surface) {
  grid(34,18,(u,v)=>{
    const a=u*tau,[z,r,low,high]=section(nose,v);
    const x=r*sin(a)*(1+.245*cos(a));
    const y=lerp(low,high,.5+.5*cos(a));
    const c=paint(0x563433).lerp(paint(0xbd7e72),.47+.4*cos(a)+.11*sin(a*7));
    return [vec(x,y,z),c,[head],u*.42,v*.22];
  });
  const split=paint(0x362221);
  cord(6,9,t=>[surface(Math.PI,17.33+1.39*t),.0024+.0015*t,split],[jaw]);

  for(const s of [-1,1]) {
    const center=surface(s*1.01,12.97);
    const axis=surface(s*1.01,13.053).sub(center).cross(surface(s*1.034,12.97).sub(center)).normalize().multiplyScalar(s);
    const across=vec(s*axis.z,0,-s*axis.x).normalize();
    const up=axis.clone().cross(across).multiplyScalar(s);
    center.addScaledVector(axis,-.007);
    const eye=joint('eye'+s,head,center.x,center.y,center.z);
    const at=(x,y,z)=>center.clone().addScaledVector(across,x).addScaledVector(up,y).addScaledVector(axis,z);
    // Outer lid, lash line, brown iris and pupil in one lenticular surface.
    grid(36,21,(u,v)=>{
      const a=u*tau,r=1-v;
      const x=sin(a)*.045*r;
      const y=cos(a)*.032*r*(1-.18*abs(sin(a)))+.063*x;
      const z=.016-.014*r*r-.017*step(r,.772,1)+.004*step(r,.55,.72);
      const c=paint(0x110e14).lerp(paint(0x704739),
        (.57-.33*cos(a)+.13*sin(21*a))*step(r,.288,.39)*(1-step(r,.47,.56)))
        .lerp(paint(0x342525),step(r,.60,.709)).lerp(paint(0xc5ac93),step(r,.707,.97));
      return [at(x,y,z),c,[eye]];
    },s<0);
    for(const dir of [-1,1]) {
      const spot=at(.01*dir,.003+.005*dir,.0141);
      cord(9,6,t=>[spot.clone().addScaledVector(axis,.009*t-.004),(.0032+.0013*dir)*sin(t*Math.PI),
        paint(dir>0?0xfbffff:0xabc4de).multiplyScalar(1.7)],[eye]);
    }
    // The nostril curls up under the outer fold of the nose.
    cord(9,11,t=>[vec(s*(.012+.043*t),.505+.044*t+.007*sin(t*tau),1.2-.014*t*t),
      .001+.008*pow(sin(Math.PI*t),.68),paint(0x301b1c)],[head]);
    cord(6,11,t=>[vec(s*(.017+.043*t),.505+.044*t+.007*sin(t*tau),1.197-.014*t*t),
      .005*sin(Math.PI*t),paint(0xae6759)],[head]);

    function lip(t) {
      const a=lerp(Math.PI,1.936,pow(t,.78));
      const v=17.33-3.515*pow(t,1.49);
      return [a,v];
    }
    cord(7,24,t=>{
      const [a,v]=lip(t);
      return [surface(s*a,v),.002+.0037*sin(Math.PI*t),paint(0x413331)];
    },t=>{
      const [a,v]=lip(t);
      return [head,jaw,step(surface(s*a,v).z,.89,1.13)*step(-cos(a),.34,.64)];
    });
    // Follicles in three staggered rows. Longer vibrissae sweep back
    // and down, while those near the nose reach forwards into the snow.
    for(let i=0;i<24;i++) {
      const row=i%3, k=(i+random())/24;
      const base=surface(s*(1.79-.225*row+random()*.063),16.978-2.83*k);
      cord(6,3,t=>[base.clone().addScaledVector(axis,.016*t-.011),.0057*sin(Math.PI*t),split],[head]);
      const run=.202+.18*k+random()*.068;
      const drop=.13-.062*row+.042*k+random()*.049;
      const angle=.125-.381*k+random()*.046;
      const hair=paint(i%4?0xf9eddc:0x958276);
      cord(4,8,t=>[base.clone().add(vec(s*(t*run-.002),.066*t-(.066+drop)*t*t,angle*t-.051*t*t)),
        .0019*pow(1-t,.77)+.00014,hair],[head]);
    }
    for(let i=0;i<4;i++) {
      cord(3,6,t=>[at(.019+i*.009+.104*t,.035+.07*t-.049*t*t,-.014+.039*t),
        .0014*(1-t),paint(0xece3d6)],[head]);
    }
  }
}
