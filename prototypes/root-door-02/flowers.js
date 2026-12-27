import * as T from 'three';
import { Geo, Rand, TAU, chunked, lerp, place, smooth, sweep } from '../valley-01/util.js';
import { V } from './craft.js';

const {sin,cos,PI}=Math;
const tint=(hex,value=1)=>new T.Color(hex).multiplyScalar(value).toArray();

// Build the stem, gills, hood and raised spots as one mesh. The perimeter
// ripple is shared by the cap and its underside so no light leaks through.
function mushroom(r) {
  const g=new Geo({color:3});
  const ripple=a=>1+.036*sin(5*a)+.019*sin(11*a+.67)+.012*cos(17*a);
  const lip=(a,r)=>r*(.035*sin(a*3+1.6)+.012*sin(a*7));
  const ring=(cols,rows,point)=>{
    const pts=[],col=[];
    for(let i=0;i<rows;i++) for(let j=0;j<cols;j++){
      const [x,y,z,c]=point(i/(rows-1),TAU*j/cols);
      pts.push(x,y,z); col.push([c]);
    }
    g.surface(rows,cols,pts,true,(i,j)=>[j/cols,i/rows],(i,j)=>col[i*cols+j%cols]);
  };
  const arc=[new V(0,-.08,0),new V(-.038,.26,.01),new V(-.05,.46,0),new V(0,.82,0)];
  sweep(g,new T.CatmullRomCurve3(arc).getPoints(18),
    (t,a)=>(.128-.053*sin(PI*t*.84)+.026*sin(14*t)*(1-t)**3+.004*sin(11*a+t*3)),28,
    (t,u)=>[u,t],(t,a)=>[tint(0xffe6c6,(.24+.66*sin(PI*t))*(.92+.1*sin(a*11+t*4)))]);
  ring(56,5,(t,a)=>{
    const w=lerp(.088,.171,t)+.008*sin(6*a);
    return [w*cos(a),.613-.15*t*t+lip(a,t),w*sin(a),tint(0xffdfae,.49+.43*t)];
  });
  ring(68,6,(t,a)=>{
    const w=(.06+.411*t)*ripple(a);
    const y=.753-.122*sin(t*PI*.84)+.013*sin(17*a)*sin(t*PI)+lip(a,t);
    return [w*cos(a),y,w*sin(a),tint(0xffdfac,(.44+.4*t)*(.81+.19*sin(30*a)))];
  });
  function crown(t,a) {
    const w=.487*cos(t)*ripple(a);
    return new V(w*cos(a),.682+.337*sin(t)+lip(a,cos(t)),w*sin(a));
  }
  ring(41,11,(t,a)=>{
    const p=crown(t*1.57,a);
    const c=new T.Color(0xf47730).lerp(new T.Color(0xb22a0b),smooth(.02,.58,t));
    const streak=.1*sin(a*27+6*t)+.06*cos(a*49-t*5)+.07*sin(8*a+3*t);
    return [...p,c.multiplyScalar(.87+streak+.14*sin(PI*t)).toArray()];
  });
  for(let i=0;i<45;i++) {
    const a=2.4*i,b=Math.asin((i+.51)/46)*.95+.13;
    const c=crown(b,a),normal=new V(.7*cos(b)*cos(a),sin(b),.7*cos(b)*sin(a)).normalize();
    const tangent=new V(-sin(a),0,cos(a)),bitangent=tangent.clone().cross(normal);
    const radius=r.range(.009,.042);
    ring(6,3,(t,u)=>{
      const w=radius*(1-t*t)*(1+.18*sin(u*3));
      const p=c.clone().addScaledVector(normal,radius*(.42*t-.12));
      p.addScaledVector(tangent,w*cos(u)).addScaledVector(bitangent,w*sin(u));
      return [...p,tint(0xffedc4,.85+t*.15)];
    });
  }
  return g.build();
}

function bloom(r,white) {
  const g=new Geo({color:3});
  const h=white?1:.64;
  const line=new T.CatmullRomCurve3([new V(),new V(.07,h*.4,.04),new V(.079,h*.77,.05),new V(.163,h,.035)]);
  sweep(g,line.getPoints(8),(t)=>lerp(.014,.007,t),6,
    (t,u)=>[u,t],t=>[tint(0x88af39,.47+.53*t)]);
  const origin=line.getPoint(1),tilt=new T.Quaternion().setFromEuler(new T.Euler(.42,0,-.28));
  function ring(rows,cols,point) {
    const pts=[],colors=[];
    for(let i=0;i<rows;i++) for(let j=0;j<cols;j++) {
      const [p,c]=point(i/(rows-1),j/(cols-1));
      pts.push(...p.applyQuaternion(tilt).add(origin)); colors.push([c]);
    }
    g.surface(rows,cols,pts,false,(i,j)=>[j/cols,i/rows],(i,j)=>colors[i*cols+j]);
  }
  const count=white?19:7;
  for(let i=0;i<count;i++) {
    const yaw=TAU*(i+.1*r())/count;
    const len=white?r.range(.122,.182):r.range(.082,.117);
    const w=white?r.range(.019,.032):.05,tip=r.range(-.049,.057);
    ring(6,4,(t,s)=>{
      const d=(s*2-1),x=.026+t*len;
      const z=d*w*(.12+sin(2.84*t));
      const y=.023*sin(t*3.3)+tip*t*t+d*d*.012;
      const c=new T.Color(white?0xffbe4d:0x5944ce).lerp(new T.Color(white?0xfffaeb:0xd9c8ff),smooth(.04,.66,t));
      return [new V(cos(yaw)*x-sin(yaw)*z,y,sin(yaw)*x+cos(yaw)*z),c.multiplyScalar(.86+.21*s).toArray()];
    });
  }
  ring(7,25,(t,s)=>{
    const a=s*TAU,w=.058*cos(t*PI/2);
    return [new V(cos(a)*w,.041*sin(t*PI/2),sin(a)*w),tint(0xffaf14,.56+.42*t+.27*sin(a*13+t*3))];
  });
  return g.build();
}

export function flowers(scene,height,solids) {
  const r=Rand(384);
  const caps=[],blooms=[],blue=[];
  const set=(items,x,z,s)=>items.push({x,z,m:place(x,height(x,z)-.003,z,r()*TAU,s)});
  const patches=[[-.48,1.97,.407],[.473,1.399,.355],[-.335,.7,.208],[.353,.366,.141],
    [-1.23,.54,.35],[1.68,.22,.306],[1.53,1.81,.271],[-1.88,1.98,.347],
    [1.01,3.98,.458],[-1.65,4.34,.469],[-3.61,-1.47,.407],[3.62,-1.84,.456]];
  for(const [x,z,s] of patches) {
    const side=Math.sign(x);
    for(const [dx,dz,k] of [[0,0,1],[.48,.21,.61],[-.32,.37,.45]]) {
      const cx=x+dx*s*side,cz=z+dz*s;
      set(caps,cx,cz,k*s);
      if(z<2.6 && Math.abs(x)<2) {
        const h=k*s;
        // Tall caps leave room to run under them. Shorter ones sit at eye level.
        solids.push({cx,cz,r:h*(h>.114 && h<.234?.46:.122)});
      }
    }
  }
  for(const [x,z] of [[-.51,.411],[.65,.791],[-.74,1.15],[-1.48,1.61],[.64,2.24],
    [1.323,.43],[-1.91,.083],[1.94,1.14],[-1.14,2.48],[1.35,3.53],[-1.1,3.73],[2.52,-.65]]) {
    for(let i=0;i<7;i++) {
      const a=i*2.39,d=r.range(.035,.252);
      const tx=x+d*cos(a),tz=z+d*sin(a);
      set(i%2?blue:blooms,tx,tz,r.range(.196,.508));
    }
  }
  const cap= new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.71});
  const petals= new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  chunked(scene,mushroom(r),cap,caps,2.21,{cast:true});
  chunked(scene,bloom(r,true),petals,blooms,2.21,{cast:true});
  chunked(scene,bloom(r,false),petals,blue,2.21,{cast:true});
}
