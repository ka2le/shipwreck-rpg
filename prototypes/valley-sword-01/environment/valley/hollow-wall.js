// A split has run up the lean of the trunk on the east side. On the west
// a much lower pocket has rotted through. The two sides of each break meet
// along the grain. Every torn edge uses the actual vertices of both shells.
import * as THREE from 'three';
import { TAU, clamp, curve, lerp, smooth, wrapPi } from '../../../valley-01/util.js';
import { tier, sliver } from './deadwood.js';

const V=THREE.Vector3, { abs, asin, cos, sin, exp, hypot, max, min, round, PI }=Math;
const bell=u=>exp(-u*u);
const FRONT=5.38, BACK=4.02;
const splits=[
  { tip:FRONT, x:-.98,
    right:curve([[-.7,2.1],[.5,1.66],[1.28,1.75],[2.05,1.56],[2.63,1.41],[3.18,1.16],[3.42,.51],[3.89,.23],[4.18,-.36],[4.77,-.61],[FRONT,-.98]]),
    left:curve([[-.7,-1.92],[.42,-1.58],[1.43,-1.76],[2.01,-1.61],[2.83,-1.81],[3.46,-1.63],[3.69,-1.42],[4.47,-1.34],[4.65,-1.06],[FRONT,-.98]]) },
  { tip:BACK, x:.63,
    right:curve([[-.7,2.02],[.5,1.73],[1.1,1.58],[2.2,1.8],[2.54,1.64],[3.1,1.58],[3.29,1.24],[3.79,1.02],[BACK,.63]]),
    left:curve([[-.7,-2.14],[.5,-1.68],[1.38,-1.6],[2.17,-1.71],[2.52,-1.28],[2.76,-.81],[3.12,-.54],[3.43,.21],[BACK,.63]]) },
];

// Burls on the flanks, and a rot pocket below the arm on the east face.
// Angle around the stump, height, width, length and depth.
const scars=[[2.59,3.8,.47,.77,.39],[.53,2.23,.38,.46,.25],[-.65,4.24,.64,.85,.39],
  [3.51,2.61,.64,1.57,.26],[1.07,5.04,.46,.66,.28],[2.33,1.17,.23,.38,.14]];

function join(a,p,q,b=a) {
  const normal=new V().fromArray(a.n,3*p).add(new V().fromArray(b.n,3*q)).normalize();
  normal.toArray(a.n,3*p); normal.toArray(b.n,3*q);
}

export function husk({noise:{n3},Q},bark,wood,R) {
  const cols=tier(Q,75,52,32), rear=tier(Q,29,21,15), front=rear+tier(Q,8,6,4);
  const rows=front+tier(Q,19,14,9), last=cols-1;
  const level=i=>i<=rear ? lerp(-.67,BACK,i/rear) : lerp(BACK,FRONT,(i-rear)/(front-rear));
  const edge=(side,face,h,inside)=>{
    const {tip,x,right,left}=splits[face], fade=smooth(tip,tip-.75,h), s=face?-1:1;
    const cheek=side>0?right(h):left(h);
    const breakage=.083*n3(side*3,h*1.52,s*4)+.035*n3(s,h*3.1,side+(inside?5:12));
    const r=inside?2.54:3.47, worn=inside?-.06:.17+.16*smooth(1.7,-.1,h);
    // Keep a single angle on the seam above each opening, even as the
    // exposed heartwood recedes farther into the gap below.
    const u=(cheek+side*fade*(worn+breakage))/r + (1-fade)*x*(1/3.47-1/r);
    return s*(PI/2-asin(clamp(u,-.91,.91)));
  };
  function crown(a) {
    const c=cos(a), s=sin(a);
    const split=(q,w)=>bell(wrapPi(a-q)/w);
    return max(5.96,7.36+1.23*c+.63*sin(a*3-.4)+.67*n3(c*4,2,s*4)
      +1.94*split(.68,.21)+1.22*split(-.8,.18)+1.76*split(2.84,.23)
      -2.41*split(1.36,.16)-1.44*split(.08,.14)-1.55*split(-1.32,.12)+.37*n3(c*17,4,s*17));
  }
  function growth(a,h,inside,rim,top) {
    const c=cos(a), s=sin(a), foot=smooth(2.6,-.3,h), lift=max(0,h-2.1);
    // Flutes start wide at the foot and twist into the grain. Carry both
    // the height of the ridges and their occlusion in the same coordinates.
    const grain=a-.063*h+.092*sin(h*.71+a*2)+.061*n3(c*3,h*.54,s*3);
    const ripple=.081*n3(c*9,h*1.65,s*9)+.04*n3(c*17,h*3.1,s*17);
    const fold=cos(grain*12+sin(a*5+h*.3)), check=smooth(.52,1,cos(grain*21+1.1*fold));
    const ribs=.12*fold-.118*check+.16*n3(c*3,h*.42,s*3);
    const flare=smooth(-.55,1,cos(grain*6+.87*sin(a*3)));
    let burl=0, scar=0, bend=0;
    for (const [q,y,w,l,d] of scars) {
      if (abs(h-y)>l*2) continue;
      const dx=wrapPi(a-q)*3.34/w, dy=(h-y)/l;
      if (abs(dx)>2) continue;
      const distance=hypot(dx+.2*dy,dy)+ripple;
      burl+=d*(bell((distance-1)*1.6)-.62*bell(distance*1.9));
      scar=max(scar,1-smooth(.36,1.18,distance));
      bend+=dx*w*.64*bell(distance*.86);
    }
    const trunk=3.31-.092*lift+.37*foot+.49*flare*foot;
    const outside=trunk+ribs+ripple+burl+.14*rim;
    const core=2.52-.081*lift-.15*foot-.98*ribs+.82*ripple+.10*sin(a*7-h*.6);
    const radial=inside ? lerp(min(core,outside-.45),2.51-.081*lift,.7*rim) : lerp(outside,trunk+.14,.71*rim);
    const r=inside ? max(radial,2.38-.105*lift) : radial;
    const p=new V(c*r+.021*lift*lift,h,s*r-.115*lift);
    const u=grain+(inside?0:bend*.32);
    const uv=[u*(inside?14:16)/TAU+.044*n3(c*4,h*.3,s*4),h/2.5+.108*sin(a*4+h*.38)];
    const wet=n3(c*3+1,h*.5,s*3), moss=.18+foot*.56+.33*wet+.13*fold;
    const light=inside?.63+.29*smooth(2,7,h)+.19*rim:1;
    const shade=clamp(light*(1-.39*check-.45*scar)*lerp(.24,1,smooth(-.06,.64,h)),.09,1);
    const bare=inside?.85+.19*wet:.13+.15*wet+.59*rim+.71*scar+.6*top;
    return {p,uv,paint:[bare,shade,moss-(inside?.26:0)-.26*top,check*.46+.72*scar+.18*wet]};
  }

  // The near and far cuts have different outlines on the inner and outer
  // face. Their endpoints are also the anchors for fungus and ivy.
  function shell(geo,inside) {
    const sides=[1,-1].map(side=>{
      const P=[], values=[], base=geo.count;
      for (let i=0;i<rows;i++) {
        const h0=level(min(i,front)), f=edge(side,0,h0,inside), b=edge(side,1,h0,inside)+(side<0?TAU:0);
        for (let j=0;j<cols;j++) {
          const t=(side<0)!==inside?1-j/last:j/last;
          const a=lerp(f,b,t), top=crown(a)-(inside?.34+.18*sin(15*a):0);
          const h=i<=front ? h0 : lerp(FRONT,top,(i-front)/(rows-1-front));
          const distance=min(hypot(t*8,max(h-FRONT,0)),hypot((1-t)*8,max(h-BACK,0)));
          const rim=bell(distance/(.41+.21*n3(cos(a)*3,h,1)));
          const {p,uv,paint}=growth(a,h,inside,rim,smooth(.74,.02,top-h));
          P.push(p.x,p.y,p.z); values.push({uv,paint});
        }
      }
      geo.surface(rows,cols,P,false,(i,j)=>values[i*cols+j].uv,(i,j)=>[values[i*cols+j].paint]);
      // Columns counted from the approaching player, on either wall.
      return (i,j)=>{
        const id=base+i*cols+((side<0)!==inside?last-j:j);
        return {id,p:new V().fromArray(geo.p,id*3),n:new V().fromArray(geo.n,id*3)};
      };
    });
    for (const [j,from] of [[0,front],[last,rear]]) for (let i=from;i<rows;i++) join(geo,sides[0](i,j).id,sides[1](i,j).id);
    return sides;
  }
  const shellBark=shell(bark,false), core=shell(wood,true);

  // Layers of heartwood have pulled away at different depths between
  // the bark and the core. Keep a deep dark check just under the bark.
  function wound(east) {
    const path=[], end=east?front:rear, col=east?0:last, base=wood.count;
    for (let k=0;k<=2*end;k++) {
      const wall=k>end?1:0, i=min(k,2*end-k);
      path.push([shellBark[wall](i,col).p,core[wall](i,col).p]);
    }
    const layers=tier(Q,[0,.06,.12,.17,.23,.35,.52,.67,.8,.93,1],[0,.09,.16,.24,.43,.68,.86,1],[0,.12,.23,.52,.83,1]);
    if(east) layers.reverse();
    const P=[], attrs=[], count=layers.length;
    let length=0;
    for (let k=0;k<path.length;k++) {
      const [a,b]=path[k], prev=path[max(0,k-1)][0], next=path[min(2*end,k+1)][0];
      length+=a.distanceTo(prev);
      const dir=new V(prev.y-next.y,next.x-prev.x,0).normalize();
      for (const t of layers) {
        const fissure=bell((t-.16)/.064), stain=n3(t*7,length*.91,east?2:5);
        const swell=sin(t*PI)*(.148+.12*stain+.064*n3(t*9,length*4,9))-.076*fissure;
        const p=a.clone().lerp(b,t).addScaledVector(dir,swell*min(1,7*t));
        P.push(p.x,p.y,p.z);
        attrs.push({uv:[t*1.12+.05*stain+.11*p.x,length/2.15+.04*stain],paint:[.94+.23*stain,
          (.97-.34*t-.46*fissure)*lerp(.29,1,smooth(0,.41,p.y)),.16+.43*smooth(1.2,0,p.y)+.26*stain,.87*fissure+.21*t]});
      }
    }
    wood.surface(path.length,count,P,false,(i,j)=>attrs[i*count+j].uv,(i,j)=>[attrs[i*count+j].paint]);
    // Round the lip into the core. The outer edge remains a sharper
    // flake of bark separated by the dark check.
    for(let k=0;k<path.length;k++) {
      const wall=k>end?1:0, i=min(k,2*end-k);
      join(wood,core[wall](i,col).id,base+k*count+(east?0:count-1));
    }
    // Splinter ends hang from the break at an angle to the passage.
    for (let i=0;i<tier(Q,24,16,9);i++) {
      const k=end+round(R.gauss()*end*.25), [a,b]=path[k], p=a.clone().lerp(b,R.range(.12,.86));
      if (p.y<2.86) continue;
      const q=p.clone().add(new V(R.range(-.17,.21),-min(p.y-2.47,R.range(.25,1.14)),R.range(-.16,.19)));
      p.y+=.21;
      sliver(wood,p,q,new V(1,0,R.gauss()),R.range(.025,.11),.031,{light:.8});
    }
  }
  wound(true); wound(false);

  // Layered rim with forks breaking away in groups, sunk into the wood.
  for (const k of [0,1]) {
    const P=[], depth=[0,.17,.53,.81,1], edge=[];
    for (const t of depth) for (let j=0;j<cols;j++) {
      const col=k?last-j:j, a=shellBark[k](rows-1,col).p, b=core[k](rows-1,col).p;
      const p=a.lerp(b,t);
      p.y+=sin(t*PI)*(.12+.37*n3(p.x*3,t*2,p.z*3)); P.push(p.x,p.y,p.z);
      if (t===.17) edge.push(p);
    }
    wood.surface(depth.length,cols,P,false,(i,j)=>[j/last*9,depth[i]*.48],i=>[[1,.97-.28*depth[i],.1,.1]]);
    for (let j=2;j<last;j+=tier(Q,5,6,7)) {
      const p=edge[j], width=R.range(.09,.19), length=R.range(.58,1.68), dir=new V(R.range(-.35,.48),1,R.range(-.23,.15));
      const across=edge[j+1].clone().sub(edge[j-1]).normalize();
      for(let d=-1;d<=1;d++) {
        const q=p.clone().addScaledVector(across,width*d*.81), tip=q.clone().addScaledVector(dir,length*R.range(.28,1));
        q.y-=.53;
        sliver(wood,q,tip,across,width*R.range(.53,1.13),width*.43);
      }
    }
  }
  return (inside,side,h,t)=>{
    const i=h<=BACK ? rear*(h+.67)/(BACK+.67) : rear+(front-rear)*(h-BACK)/(FRONT-BACK);
    const sample=(inside?core:shellBark)[side<0?1:0], j=clamp(round(t*last),0,last);
    const low=clamp(Math.floor(i),0,front-1), f=clamp(i-low,0,1);
    const a=sample(low,j), b=sample(low+1,j);
    return {p:a.p.lerp(b.p,f),n:a.n.lerp(b.n,f).normalize()};
  };
}
