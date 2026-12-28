// What stands between the two trees of a gate: the bough that has grown from one into the other, and the gap itself.
// Everything is measured from the middle of the gap: u along it, y up from the soil there and v through it.
import * as T from 'three';
import { Geo, Rand, TAU, lerp, smooth, sweep } from '../../valley-01/util.js';

const { sin, cos, hypot, max, min, abs }=Math, SLICE=.35;

// Where the middle of a stem runs, slice by slice, and how thick it is. Trunks bend, and the edge of the gap has to stay
// inside them.
export function stem(geometry,top) {
  const p=geometry.attributes.position, rows=[];
  let x=0, z=0;
  for (let y=0; y<=top+SLICE; y+=SLICE) {
    let n=0, sx=0, sz=0, r=0;
    for (let i=0; i<p.count; i++) if (abs(p.getY(i)-y)<.3 && hypot(p.getX(i)-x,p.getZ(i)-z)<.8) { n++; sx+=p.getX(i); sz+=p.getZ(i); }
    if (n) {
      x=sx/n; z=sz/n; n=0;
      for (let i=0; i<p.count; i++) if (abs(p.getY(i)-y)<.3) { const d=hypot(p.getX(i)-x,p.getZ(i)-z); if (d<.8) { n++; r+=d; } }
    }
    rows.push([x,z,n ? r/n : rows.at(-1)?.[2] ?? .4]);
  }
  return y=>{ const t=min(max(0,y/SLICE),rows.length-1.001), i=t|0, f=t-i, a=rows[i], b=rows[i+1]; return a.map((v,k)=>lerp(v,b[k],f)); };
}

// The same for both trees as they stand: [u, v, radius] at a height above the soil in the middle.
export function posts(gate,wood) {
  return gate.trees.map(([s,tall,yaw],k)=>{
    const axis=stem(wood,gate.bough/tall+.4), side=k ? 1 : -1, a=yaw-gate.turn;
    return y=>{ const [x,z,r]=axis(max(0,y)/tall); return [side*gate.apart+s*(cos(a)*x+sin(a)*z),s*(cos(a)*z-sin(a)*x),s*r]; };
  });
}

// Two arms, one from each tree. Each is stout where it leaves its own trunk, and they wind around each other.
export function bough(gate,[left,right],seed) {
  const g=new Geo({ color:3 }), R=Rand(seed), H=gate.bough, [lu,lv]=left(H), [ru,rv]=right(H), N=26, sag=R.range(-.14,.16), turn=R.range(0,TAU);
  const line=(t,k)=>{
    // Both arms rise a little out of their fork and hang in the middle, half a turn apart.
    const knot=sin(Math.PI*t), w=turn+t*TAU*.85+(k ? Math.PI : 0), off=(.05+.12*knot)*knot**.5;
    return new T.Vector3(lerp(lu,ru,t),H+.34*knot**.7+sag*knot*sin(t*5.2+turn)+off*sin(w)+(k ? .07 : -.05)*sin(t*9+turn),lerp(lv,rv,t)+off*cos(w)+.1*sin(t*4+turn));
  };
  for (const k of [0,1]) {
    const path=Array.from({ length:N+1 },(_,i)=>line(i/N,k)), own=k ? 1 : 0, thick=.27*gate.trees[k][0], twist=R.range(0,9);
    sweep(g,path,(t,a)=>{
      const d=abs(t-own);
      return thick*lerp(1.12,.3,d**.72)*(1+.42*smooth(.16,0,d))*(1+.11*sin(a*3+t*7+twist)+.07*sin(a*5-t*13+twist)+.06*sin(t*31+twist));
    },9,(t,u,l)=>[u*1.5,l/2.2],(t,a)=>{ const c=.62+.24*max(0,cos(a)); return [[c,c,c]]; });
  }
  const bare=R.range(.3,.5);
  // A few dead twigs, so that it reads as wood that has lived.
  for (let i=0; i<5; i++) {
    const t=lerp(.14,.86,(i+R()*.7)/5), from=line(t,i&1), up=i%2 ? 1 : -1, L=bare*R.range(.7,1.5), a=R.range(-1,1);
    const twig=[0,.4,.75,1].map(q=>new T.Vector3(from.x+a*L*q,from.y+up*L*(.5*q+.3*q*q),from.z+R.range(-.6,.6)*L*q));
    sweep(g,twig,q=>.036*(1-.8*q),5,(q,u,l)=>[u*.4,l/2.2],()=>[[.6,.6,.6]]);
  }
  // Below it an elbow reaches up out of each trunk, so that the gap is round at the top.
  for (const k of [0,1]) {
    const post=k ? right : left, [u,v,r]=post(H-1.45), meet=line(k ? .73 : .27,k), side=k ? -1 : 1;
    const way=[[u,H-1.6,v],[u+side*r*1.05,H-1.02,v],[lerp(u+side*r,meet.x,.45),H-.42,v*.5+meet.z*.5],[meet.x,meet.y,meet.z]].map(p=>new T.Vector3(...p));
    const bend=new T.CatmullRomCurve3(way), path=Array.from({ length:13 },(_,i)=>bend.getPoint(i/12)), twist=R.range(0,9);
    sweep(g,path,(t,a)=>.21*gate.trees[k][0]*(1.15-.62*t)*(1+.1*sin(a*3+t*6+twist)+.05*sin(t*23+twist)),8,(t,q,l)=>[q*1.2,l/2.2],(t,a)=>{ const c=.58+.24*max(0,cos(a)); return [[c,c,c]]; });
  }
  const geometry=g.build();
  geometry.computeTangents();
  return { geometry,line };
}

// The gap from the soil up into the bough and from trunk to trunk. soil(u) is the ground along it. aRim tells how far it
// is to the bark on the left and right, to the soil and to the bough.
export function pane(gate,[left,right],line,soil) {
  const ACROSS=22, UP=9, g=new Geo({ aRim:4 }), H=gate.bough;
  const roof=u=>{ const t=min(1,max(0,(u+gate.apart)/(2*gate.apart))); return (line(t,0).y+line(t,1).y)/2; };
  for (let j=0; j<=UP; j++) for (let i=0; i<=ACROSS; i++) {
    const f=j/UP, t=i/ACROSS, y0=f*H, [lu,,lr]=left(y0), [ru,,rr]=right(y0), u=lerp(lu,ru,t), low=soil(u)-.12, y=lerp(low,roof(u),f);
    g.v(u,y,0, 0,0,1, u,y, [u-lu-lr,ru-rr-u,y-low-.12,roof(u)-y-.2]);
    if (i && j) { const d=j*(ACROSS+1)+i, c=d-1, b=d-ACROSS-1, a=b-1; g.tri(a,b,d); g.tri(a,d,c); }
  }
  const geometry=g.build();
  geometry.computeBoundingBox();
  return geometry;
}
