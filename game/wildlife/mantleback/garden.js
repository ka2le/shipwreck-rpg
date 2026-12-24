import {v,dye,smooth,loft,TAU} from '../scavenger/surfaces.js';
import {leaf} from './litter.js';

const {sin,cos,abs,min,max,PI}=Math;

// Polar growth lines fan out over the back. The lower lip flares, rising
// over the base of the neck to leave a vault for the withdrawn head.
function shell(a,d,h=0) {
  const x=sin(a),z=cos(a);
  const height=1.854-.71*d*d-.291*d**5+.293*max(z,0)**5*d**4;
  return v(1.511*x*d*(1-.056*z),height+h+.024*d*sin(5*a),1.66*z*d-.08);
}

function plates({horn,body,r,light}) {
  horn.grid(56,13,(u,t)=>[shell(TAU*u,t*.974,-.035),dye(0x452a17),body],true,7,2);
  horn.grid(56,4,(u,t)=>[shell(TAU*u,.974-.217*t,-.035-.71*t),dye(0x50331e),body],true,7,.35);
  // Overlapping rows with an abraded raised rim, broken growth ridges and
  // a narrow return under the free edge. A darker dome backs every joint.
  for(const [count,start,end,offset] of [[7,0,.485,0],[13,.34,.867,.3],[18,.758,1.019,.5]]) {
    for(let i=0;i<count;i++) {
      const centre=(i+offset)*TAU/count;
      const spin=r.range(-.087,.087),chip=r.range(.2,.8),warmth=r();
      const depth=r.range(-.019,.02);
      const base=dye(0x965934).lerp(dye(0xce8d4c),warmth);
      const rows=light?7:10;
      horn.grid(light?8:12,rows,(u,t)=>{
        const k=t*rows;
        const arc=min(1,k/(rows-2)),turn=max(0,k-rows+2);
        const edge=abs(u*2-1),corner=edge**4*arc**4;
        const a=centre+TAU/count*((u-.5)*(1.038-.062*corner)+spin*(1-arc)+.016*sin(arc*6+i));
        const notch=abs(u-chip)<.04?.009:.001;
        const wear=.006*sin(u*21+i)+depth-.023*edge**6-notch;
        const d=start+(end-start)*arc+(wear-.017*corner)*arc**3-.014*turn**2;
        const ridge=.014*sin(arc*23+u*2+edge*2);
        const height=count===13?.161:.092;
        const h=.013+height*arc+.069*sin(arc*PI)*(1-edge**3)+wear+ridge-.127*turn;
        const c=base.clone().multiplyScalar((.29+.97*arc+.17*sin(arc*24+edge))*
          (1-.75*edge**7)*(1-.39*turn)*r.range(.72,1.26));
        return [shell(a,d,h),c,body];
      },true,.74,.72,false);
    }
  }
}

function cushion({moss,body,r,light},a,d,scale) {
  const p=shell(a,d,.13);
  const colour=dye(r.pick([0x71801e,0x65761d,0x455821,0x56661a,0x949125]));
  function tuft(u,t) {
    const b=u*TAU,wide=sin(PI*t)*scale*(1+.16*cos(5*b+d*27));
    const dx=cos(b)*wide,dz=-sin(b)*wide;
    const fall=(dx*sin(a)+dz*cos(a))*(.92*d+.778*d**4);
    const y=scale*(-.56*cos(t*PI)+.182*sin(8*b+t*12)*sin(PI*t))-fall;
    const c=colour.clone().multiplyScalar(.14+1.32*t+.18*cos(b*7));
    return [v(p.x+dx,p.y+y,p.z+dz),c,body];
  }
  moss.grid(light?6:8,light?4:5,tuft,false,.51,.28);
  moss.guard(tuft,light?7:29,r,(_,t)=>t>.42?.068:0,-.8);
}

// A few longer streamers rooted in wet joints, just brushing the shoulder.
function beard({moss,body,r,light},a) {
  for(let i=0;i<(light?13:24);i++) {
    const b=a+r.range(-.054,.054);
    const len=r.range(.13,.39),wave=r()*TAU;
    const c=dye(r.pick([0x546921,0x667322,0x637b1a]));
    moss.grid(1,9,(u,t)=>{
      const w=.014*(1-.93*t)*(.9+.42*sin(t*31+wave));
      const p=shell(b+(u-.5)*w+.015*sin(t*9+wave),
        .912+.118*smooth(0,.58,t),.212-.105*t);
      p.y-=len*t**1.6;
      return [p,c.clone().multiplyScalar(r.range(.38,1.6)),body];
    },true,.16,.53,false);
  }
}

function fungus({stems,caps,light,r,distant},p,scale,tilt,bone) {
  const phase=r()*TAU, hue=r();
  const segments=distant?8:scale>.32?(light?22:36):(light?9:14);
  const stalk=loft([[-.19,.15],[.06,.185],[.25,.157],[.46,.126],[.68,.138],[.73,.19]]);
  const point=(x,y,z)=>v(p.x+scale*(1.105*x+tilt*y*y),p.y+scale*y*.893,p.z+scale*1.105*z);
  stems.grid(distant?5:light?9:14,distant?4:8,(u,t)=>{
    const a=TAU*u,[y,w]=stalk(t);
    const width=w*(1+.05*sin(5*a+y));
    const q=point(cos(a)*width,y,-sin(a)*width);
    q.y-=.107*(1-smooth(0,.46,t));
    return [q,dye(0xffdeb1).multiplyScalar(
      (.19+.75*sin(PI*t))*(.79+.16*sin(16*a))),bone];
  },false,1,1);
  // The gills reach into the lip underneath the glossy, slightly rolled cap.
  stems.grid(distant?8:segments*2,distant?1:4,(u,t)=>{
    const a=u*TAU,rad=.106+t*.429;
    const h=.72-.051*sin(t*PI)+.036*t+.039*sin(a*segments*.5+PI*.5)*sin(t*PI);
    const c=dye(0xfaba6a).multiplyScalar((.28+.47*t)*(.88+.32*cos(a*segments*.5)));
    return [point(cos(a)*rad,h,-sin(a)*rad),c,bone];
  },false,1,.43);
  const profile=loft([[.695,.43],[.717,.529],[.749,.555],[.81,.518],
    [.907,.391],[.981,.224],[1.028,.105],[1.036,0]]);
  caps.grid(segments,distant?5:light?7:12,(u,t)=>{
    const a=u*TAU,[y,w]=profile(t);
    const radius=w*(1+.046*cos(3*a+phase)+.014*sin(a*9+phase));
    const h=y+w*(.057*cos(4*a+phase)+.06*sin(a));
    const c=dye(0xff8230).lerp(dye(0xb72d04),smooth(.19,.62,t)*(.97-.19*hue));
    c.multiplyScalar((.61+.56*smooth(0,.31,t))*(.94+.08*cos(12*a+phase)));
    return [point(cos(a)*radius,h,-sin(a)*radius),c,bone];
  },false,1,.55);
}

function anemone({stems,body,r},p,size) {
  const q=p.clone().add(v(r.range(-.053,.053),.232,r.range(-.044,.05)));
  stems.cord(5,3,t=>[p.clone().lerp(q,t),.004,dye(0x748731)],body);
  for(let j=0;j<6;j++) {
    const a=j*TAU/6;
    stems.grid(2,4,(u,t)=>{
      const l=size*t,b=size*(u-.5)*.82*sin(PI*t)**.54;
      const y=.32*l+.4*abs(b)-.4*l*cos(a);
      return [v(q.x+cos(a)*l+sin(a)*b,q.y+y,q.z+sin(a)*l-cos(a)*b),
        dye(t<.1?0xf9cd3a:0xfffdf4),body];
    },false,.07,.07,false);
  }
  stems.oval(q,.015,.022,.015,dye(0xffb41f),body,7,4);
  for(let i=0;i<5;i++) {
    const a=TAU*i/5;
    stems.grid(2,5,(u,t)=>{
      const w=size*(u-.5)*sin(t*PI)**.53,l=1.41*size*t;
      const h=.139+.028*sin(PI*t)+abs(w)*.29+.014*t;
      return [v(p.x+l*cos(a)-w*sin(a),p.y+h,p.z+l*sin(a)+w*cos(a)),
        dye(0x658231).multiplyScalar(.42+.66*t+.27*sin(u*PI)),body];
    },false,.16,.18,false);
  }
}

// Under the overhang a small banded detritivore shelters from the light.
function woodlouse({carry,body}) {
  const centre=shell(-.959,.954,-.128);
  const point=(x,y,z)=>v(centre.x+.575*x-.818*z,centre.y+y,centre.z+.818*x+.575*z);
  carry.grid(10,26,(u,t)=>{
    const k=sin(t*PI)**.58;
    const ridge=.85+.15*cos(t*26*PI);
    const p=point((t-.5)*.216,.036*k*ridge*sin(TAU*u),.054*k*ridge*cos(TAU*u));
    return [p,dye(ridge>.8?0x473527:0xc2a676),body];
  },false,.46,.39);
  for(const side of [-1,1]) {
    carry.cord(4,4,t=>[point(.091+.047*t,.023*t*t,.046*side*t),.003-.002*t,dye(0x4b341a)],body);
    for(let i=0;i<6;i++) carry.cord(3,3,t=>[
      point(.026*i-.068-.017*t,-.029*t,.067*side*t),.004-.003*t,dye(0x815432)],body);
  }
}

export function garden(parts) {
  const {body,carry,r,light,bone}=parts;
  plates(parts);
  if(!light) woodlouse(parts);
  for(let n=0;n<(light?59:89);n++) {
    const a=n*2.4,d=r.range(.1,.77);
    cushion(parts,a,d,r.range(.13,.245));
  }
  for(const a of [-2.49,-1.7,-.99,-.42,.79,1.61,2.24,3.05]) {
    const count=r.pick([3,5,6,6]);
    for(let i=0;i<count;i++) cushion(parts,a+r.range(-.04,.04),.72+i*.052,r.range(.068,.131));
    if(count>4) beard(parts,a);
  }
  for(let i=0;i<(light?14:31);i++) {
    const a=TAU*r(),d=r.range(.22,.71);
    leaf(carry,r,shell(a,d,.148),r.range(.152,.291),a+r.range(-1.52,1.52),body,.24,.73);
  }
  for(const [a,d] of [[-1.11,.63],[-1.27,.62],[-1.19,.67],[.29,.71],[.38,.68],[2.67,.65]])
    anemone(parts,shell(a,d,.098),r.range(.056,.085));

  // One old fruiting body, satellites and a patch of new buttons.
  const family=[[-.78,.42,.702,-.11],[.065,.6,.422,.14],[-.27,.57,.289,-.39],
    [-1.76,.51,.421,.1],[-2.2,.73,.265,-.18],[1.69,.55,.49,.21],[1.95,.49,.278,-.18],
    [2.83,.24,.292,.11],[-1.95,.7,.13,.17],[.31,.76,.213,.26],[-.52,.71,.131,-.11],
    [-.59,.66,.16,.31],[-1.36,.71,.192,-.12],[-1.49,.72,.126,-.08],[2.29,.73,.17,.23]];
  const caps=[];
  for(const [a,d,size,tilt] of family) {
    const p=shell(a,d,.193);
    cushion(parts,a,d,.128);
    const id=size>.27?bone('Stipe',p,body):body;
    if(id!==body) caps.push({id,size,p,tilt});
    fungus(parts,p,size,tilt,id);
  }
  return caps;
}

// Past sword range keep a continuous canopy and the six mature fruiting
// bodies. Both distances share the very same joints and motion.
export function distantGarden(parts,caps) {
  parts.horn.grid(48,13,(u,t)=>{
    const a=TAU*u,k=.5+.5*cos(a*16);
    const moss=smooth(.82,.66,t+.054*sin(a*7));
    const p=shell(a,t,.078+.055*k+.092*moss);
    const c=dye(0xab7541).lerp(dye(0x576619),moss).multiplyScalar(.64+.46*k);
    return [p,c,parts.body];
  },true,8,2);
  for(const {id,size,p,tilt} of caps) fungus(parts,p,size,tilt,id);
}
