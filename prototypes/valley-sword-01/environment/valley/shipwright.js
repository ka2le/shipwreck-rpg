import { Rand, lerp, smooth, sweep } from '../../../valley-01/util.js';
import { snapped } from './deadwood.js';

const { abs,cos,sin,max,min,PI }=Math;

// Keep this stream separate from the whereabouts of solid frames and planks.
export function shipwright(seed,phone,high) {
  const R=Rand(seed*203+17);
  function spar(g,pts,r0,r1,seg,tint,moss=.3,square=true,broken=true) {
    const d=pts.length-1, n=max(seg,square ? 8 : 7), twist=R.range(-.29,.29);
    const dir=pts[d].clone().sub(pts[d-1]).normalize();
    const radius=(t,a)=>{
      const w=a+t*twist+sin(7*t+tint)*.053;
      const shape=square ? (cos(w)**6+sin(w)**6)**(-1/6) : 1;
      return lerp(r0,r1,t)*shape*(1+.045*cos(3*w+7*t)+.06*sin(12*t+tint*8)+.11*(1-t)**5);
    };
    sweep(g,pts,radius,n,(t,u,l)=>[u+tint,l/3.3],(t,a)=>{
      const up=cos(a), end=broken ? smooth(.86,1,t) : 0;
      return [[.46,.79+.18*up-.14*end,moss*(.57+.43*up),tint+.18*end]];
    });
    if (broken) snapped(g,R,pts[d],dir,r1,phone ? 4 : high ? 8 : 5,R.range(.20,.75));
  }

  // A stave is a series of cupped cross-sections. Matching top and bottom
  // fibres part at the same place. That gives the tear real thickness from
  // underneath the deck as well as a broken silhouette against the sky.
  function board(g,line,wide,thick,tint,moss,torn=false) {
    const n=line.length, dir=line[n-1].p.clone().sub(line[0].p).normalize();
    const cols=torn ? (phone ? 6 : 9) : (phone ? 4 : 5), stride=cols*2;
    const painted=R()<.33, bend=R.range(-.094,.11), roll=R.range(-.125,.125);
    const edge=R()<.5 ? 0 : n-1, breakage=R.range(.28,.92);
    const ends=[[],[]], P=[], grain=[], length=[0], w=wide*R.range(.87,1.025), h=thick*R.range(.94,1.27);
    const flip=line[0].up.clone().cross(dir).dot(line[0].out)<0;
    for (let i=0;i<n;i++) {
      const t=i/(n-1), {p,up,out}=line[i], wave=sin(PI*t), sway=R.gauss()*.018;
      if (i) length.push(length[i-1]+line[i-1].p.distanceTo(p));
      const lip=R.gauss()*.022, row=[[],[]];
      for (let j=0;j<cols;j++) {
        const u=(2*j/(cols-1)-1)*(flip ? -1 : 1), last=i===0||i===n-1;
        const split=torn && i===edge;
        const cut=last ? (i===0?1:-1)*min(.55*line[i===0?1:n-2].p.distanceTo(p),
          split ? breakage*R()**2 : .055*R()) : 0;
        const across=w*.5*u + (bend*wave + lip + .027*R.gauss())*abs(u);
        const cup=h*u*u*.26+roll*u*wave+sway;
        for (const face of [0,1]) {
          const side=face===0 ? 1 : -1;
          const depth=cup+side*h*(.5-.16*abs(u)**8);
          const v=p.clone().addScaledVector(dir,cut).addScaledVector(up,across).addScaledVector(out,depth);
          const light=.94-.31*abs(u)**6-(last ? .09 : 0);
          row[face].push({v,uv:[u*w*.70+tint*4,(length[i]+cut)/3.2+tint],
            coat:[painted ? 1.28 : .54,light,moss,tint+(split ? .24 : 0)]});
        }
      }
      if (!i || i===n-1) ends[i===0?0:1]=row.flat();
      for (const b of row[0].concat(row[1].reverse())) {
        P.push(b.v.x,b.v.y,b.v.z);
        grain.push(b);
      }
    }
    const at=(i,j)=>grain[i*stride+j%stride];
    g.surface(n,stride,P,true,(i,j)=>at(i,j).uv,(i,j)=>[at(i,j).coat]);
    for (const [k,end] of ends.entries()) {
      // The end grain is rougher and darker than either face.
      const face=k===1 ? end : end.slice(cols).concat(end.slice(0,cols));
      g.surface(2,cols,face.flatMap(b=>b.v.toArray()),false,
        (i,j)=>[j*.045,i*.08],()=>[[.8,.66,.03,tint+.16]]);
    }
  }

  // Iron bands used where a knee joins the deck, and around the mast.
  function collar(g,pts,i,r,square) {
    const p=pts[i], dir=pts[i+1].clone().sub(pts[i-1]).normalize();
    sweep(g,[-.09,-.068,.068,.09].map(u=>p.clone().addScaledVector(dir,u)),(t,a)=>
      (square ? (cos(a)**6+sin(a)**6)**(-1/6) : 1)*(r+(t===0||t===1 ? -.027 : .012)),
      square ? 8 : 12,(t,u)=>[u,t*.13],()=>[[-1,.81,-.15,.42]]);
  }
  return {spar,board,collar};
}
