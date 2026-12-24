import {CatmullRomCurve3,DoubleSide} from 'three';
import {Rand,TAU} from '../../../prototypes/valley-01/util.js';
import {surface,v,dye} from '../scavenger/surfaces.js';

const {sin,cos,abs,PI}=Math;

// Two low thickets leave a gap for the pounce. Their fallen leaves are
// pressed to the local ground on both the clearing and valley slopes.
export function brambles(ctx,site,root) {
  const sticks=surface(), foliage=surface(), random=Rand(site.seed);
  const phone=ctx.quality==='phone';
  const position=(x,z)=>{
    const p=site.point(x,z);
    return v(p.x,p.y,p.z);
  };
  function leaf(base,angle,scale,dip,fallen) {
    const d=v(sin(angle),0,cos(angle)), side=v(-d.z,0,d.x);
    const color=dye(fallen?random.pick([0xbd6e29,0x985420,0x885225,0xb3903f,0x68502c]):
      random.pick([0x626e2a,0x465736,0x3e5629,0x81843b]));
    const twist=random.range(-.28,.28);
    foliage.grid(2,phone?3:5,(u,t)=>{
      const x=u*2-1;
      const span=.286*sin(PI*t)**.73*(1+.139*cos(17*t))+.006;
      const p=base.clone().addScaledVector(d,scale*t).addScaledVector(side,x*scale*span);
      if(fallen) p.y=ctx.height(p.x,p.z)+.018;
      p.y+=scale*(dip*t+(fallen?.046:.216)*sin(t*PI)+span*(twist*x-.34*abs(x)));
      const c=color.clone().multiplyScalar((.48+.56*t)*(1.36-.47*abs(x)));
      if(t>.85) c.lerp(dye(0xb58639),.25);
      return [p,c];
    },false,1,1,false);
  }
  function cane(start,heading,length,height) {
    const keys=[];
    const d=v(sin(heading),0,cos(heading)), side=v(-d.z,0,d.x);
    const phase=random()*TAU;
    for(let i=0;i<7;i++) {
      const t=i/6;
      const p=start.clone().addScaledVector(d,t*length)
        .addScaledVector(side,.163*sin(t*9+phase));
      p.y=ctx.height(p.x,p.z)+height*(sin(PI*t*.91)+.06*t)-.099;
      keys.push(p);
    }
    const stem=new CatmullRomCurve3(keys);
    const bark=dye(random.pick([0x582e1d,0x503329,0x743c26]));
    sticks.cord(phone?4:6,14,t=>[stem.getPoint(t),.033*(1-.954*t),bark.clone()
      .multiplyScalar(.58+.44*t+.19*cos(18*t))]);
    const n=phone?7:12;
    for(let j=1;j<=n;j++) {
      const t=j/(n+1), p=stem.getPoint(t);
      const axis=stem.getTangent(t), out=side.clone().multiplyScalar(cos(j*2.7));
      out.y=sin(j*2.7);
      const h=random.range(.103,.182)*(1-.42*t);
      sticks.cord(4,3,u=>[p.clone().addScaledVector(out,h*u).addScaledVector(axis,-h*u*u*.65),
        .035*(1-.42*t)*(1.01-u)**1.68,bark.clone().lerp(dye(0xd78d5a),u*u)]);
      if(j%3===0) {
        const angle=heading+j*1.72;
        for(let i=-1;i<=1;i++) {
          leaf(p,angle+.87*i,random.range(.129,.235),random.range(-.51,.62),false);
        }
      }
    }
  }
  for(const s of [-1,1]) {
    const count=phone?4:7;
    for(let j=0;j<count;j++) {
      const p=position(s*random.range(1.48,2.38),random.range(-1.85,-.54));
      cane(p,site.yaw-s*random.range(-.23,.38),random.range(1.27,2.16),
        .8+random.range(-.35,.49));
    }
  }
  for(let i=0;i<(phone?60:137);i++) {
    const a=TAU*random(), r=2.75*random()**.49;
    leaf(position(sin(a)*r,cos(a)*r),TAU*random(),random.range(.084,.24),.03,true);
  }
  const wood=sticks.build('Rusted canes',{roughness:.71});
  const leaves=foliage.build('Holly and fallen leaves',{roughness:.82,side:DoubleSide});
  root.add(wood,leaves);
  return map=>{
    if(!map) return;
    leaves.material.map=leaves.material.bumpMap=map;
    leaves.material.bumpScale=.29;
    leaves.material.needsUpdate=true;
  };
}
