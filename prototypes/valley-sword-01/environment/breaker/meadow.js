// What grows knee-high on the wave: a meadow on its back, ferns and moss in the hollow, and white blossoms where
// there was foam. The plants are the valley's own. cover.js and underwood.js draw them along with all others, so
// they arrive, thin out and move the same way. Here it is only settled where they stand and which way is up.
import { Rand, clamp, lerp, smooth } from '../../../valley-01/util.js';
import { HALF, curl } from './shape.js';
import { aisle } from './grove.js';

const { PI, abs, cos, floor, hypot, max, min, round, sin, sqrt }=Math;
export const CELL=8, cellKey=(i,j)=>(i+2048)*8192+j+4096; // as in cover.js
// Name, share, smallest and largest, how many together, how far apart, how closely it follows the slope.
const GROWS={
  back:[['oat',3,.9,1.5,4,.4,.4],['anemone',2,.9,1.4,9,.22,.7],['fireweed',1.3,.6,1,5,.3,.16],['foxglove',1.2,.7,1,4,.33,.16],['sorrel',1.6,.8,1.3,8,.22,1],['bracken',1,.6,1,3,.6,.2],['violet',1.2,.9,1.4,7,.17,.8],['berrybush',.5,.6,.95,2,.75,.12],['fern',1,.6,1,3,.5,.35],['hummock',1,.8,1.6,3,.36,1]],
  hollow:[['fern',3,.6,1.1,4,.5,.35],['shuttlecock',2,.6,1,3,.55,.2],['swordfern',1.6,.55,.95,2,.85,.22],['sorrel',2.8,.8,1.3,9,.22,1],['anemone',.9,.9,1.3,7,.22,.7],['tongue',1.4,.8,1.3,4,.24,.5],['moonbell',1.7,.9,1.35,7,.16,.4],['bilberry',1.2,.7,1.1,7,.3,.6],['mushrooms',.7,1,1.8,3,.16,.6],['violet',.8,.9,1.2,6,.17,.8]],
  face:[['shuttlecock',2,.5,.9,2,.55,.2],['fern',2.4,.5,.9,3,.5,.35],['violet',1.2,.8,1.2,6,.17,.8],['sorrel',1.6,.8,1.2,7,.22,1],['sedge',1.6,.6,1,5,.3,.4],['tongue',1.2,.8,1.2,4,.24,.5]],
  foam:[['anemone',9,1,1.6,13,.21,.7],['moonbell',.9,.8,1.2,5,.16,.4]],
};

export function* sowBreaker(breaker,noise,seed=1) {
  const { wave,trunks }=breaker, { n2 }=noise, { rows:R,columns:n,S,N,G,comb }=wave, R0=Rand(seed*61+977), cells=new Map(), p={}, w={};
  const col=x=>clamp(round((x-wave.X(0))/wave.wide),0,n-1), long=x=>S[col(x)*R+R-1], longest=max(...Array.from({ length:n },(_,i)=>S[i*R+R-1]));
  const along=(x,s)=>{ const o=col(x)*R; let a=0, b=R-1; while (b-a>1) { const m=(a+b)>>1; if (S[o+m]<s) a=m; else b=m; } return (a+clamp((s-S[o+a])/(S[o+b]-S[o+a] || 1),0,1))/(R-1); };
  const { ax,az }=breaker.way;
  // roll chooses among a plant's models. luck says from which quality on it is there.
  function set(name,x,v,size,follow,luck) {
    if (abs(x)>HALF-.9 || v<.003 || v>.997) return false;
    wave.at(x,v,p);
    const o=col(x)*R+round(v*(R-1)), c=cos(p.g), s=sin(p.g), nx=N[o*3], ny=N[o*3+1]*c+N[o*3+2]*s, nz=-N[o*3+1]*s+N[o*3+2]*c;
    if (ny<(name==='grass' ? .40 : .56)) return false;
    for (const t of trunks) if ((p.x-t.x)**2+(p.y-t.y)**2+(p.z-t.z)**2<(t.r+.12)**2) return false;
    // As if it stood upright, in the valley's axes. Then the whole of it is turned over with the ground.
    const lx=nx/ny*follow, lz=nz/ny*follow, l=1/hypot(lx,1,lz), ux=(lx*ax-lz*az)*l, uy=l, uz=(lx*az+lz*ax)*l;
    const a=R0()*2*PI, fx=sin(a), fz=cos(a); let ex=uy*fz, ey=uz*fx-ux*fz, ez=-uy*fx; const m=1/hypot(ex,ey,ez); ex*=m; ey*=m; ez*=m;
    const bx=ey*uz-ez*uy, by=ez*ux-ex*uz, bz=ex*uy-ey*ux, t=size*R0.range(.85,1.14), deep=.03*size;
    breaker.world(p.x,p.z-s*deep,w); const y=p.y-c*deep;
    const card=[ex*size,ey*size,ez*size,0,ux*t,uy*t,uz*t,0,bx*size,by*size,bz*size,0,w.x,y,w.z,1+p.g], matrix=card.slice(); matrix[15]=1;
    if (p.g) for (const e of [0,4,8]) {
      const X=card[e], Y=card[e+1], Z=card[e+2], u=X*ax+Z*az, f=Z*ax-X*az, Y1=Y*c-f*s, f1=Y*s+f*c; // about the crest
      matrix[e]=u*ax-f1*az; matrix[e+1]=Y1; matrix[e+2]=u*az+f1*ax;
    }
    const k=cellKey(floor(w.x/CELL),floor(w.z/CELL)); if (!cells.has(k)) cells.set(k,[]);
    cells.get(k).push({ name,roll:R0(),luck,matrix,card });
    return true;
  }
  const combAt=(x,v)=>comb[col(x)*R+round(v*(R-1))];
  let area=0; for (let i=0;i<n;i++) area+=S[i*R+R-1]*wave.wide;
  const spot=()=>{ for (;;) { const x=R0.range(-HALF+.9,HALF-.9), L=long(x); if (R0()*longest<L) return [x,along(x,R0()*L)]; } };
  // Grass everywhere but in the bare furrows, short and thin under the curl.
  for (let k=0,all=round(area*3.4);k<all;k++) {
    const [x,v]=spot(), roofed=curl(x)*smooth(.10,.17,v)*smooth(.64,.58,v), drawn=curl(x)*smooth(.07,.15,v)*smooth(.62,.5,v);
    if (R0()<.38*roofed || drawn>.2 && combAt(x,v)<-.08 || R0()<.3*smooth(.1,-.35,combAt(x,v)) || v<.75 && abs(x-aisle(v))<1.1) continue;
    const tall=lerp(.75,1.5,clamp(.5+.9*n2(x*.13+5,v*19),0,1))*R0.range(.75,1.2)*lerp(1.2,.72,roofed);
    set('grass',x,v,tall,.7,R0());
    if (k%900===899) yield;
  }
  for (let k=0,all=round(area*.235);k<all;k++) {
    const [x,v]=spot(), k0=curl(x), white=k0*smooth(.485,.53,v)*smooth(.675,.625,v), inside=k0*smooth(.02,.10,v)*smooth(.52,.48,v), steep=k0*smooth(.10,.14,v)*smooth(.25,.21,v);
    const list=GROWS[R0()<white*(.45+.9*n2(x*.21,v*23)) ? 'foam' : R0()<steep ? 'face' : R0()<inside ? 'hollow' : 'back'];
    let q=R0()*list.reduce((a,b)=>a+b[1],0); const [name,,lo,hi,many,apart,follow]=list.find(b=>(q-=b[1])<0) || list[0];
    const L=long(x), s=S[col(x)*R+floor(v*(R-1))], luck=R0(), count=max(1,round(many*R0.range(.6,1.35))), spread=sqrt(count)*apart*.95;
    for (let m=0;m<count;m++) {
      // A cluster is drawn out along the flow, as everything here is.
      const a=R0.gauss()*spread, b=R0.gauss()*spread*1.5, x1=x+a, v1=along(x1,clamp(s+b,0,L));
      if (curl(x1)>.3 && v1>.1 && v1<.5 && combAt(x1,v1)<-.2) continue;
      if (!['anemone','sorrel','violet','moonbell','hummock','oat'].includes(name) && breaker.open?.(x1,v1)) continue;
      set(name,x1,v1,lerp(hi,lo,min(1,hypot(a,b)/(spread*2)))*R0.range(.9,1.08),follow,luck);
    }
    if (k%200===199) yield;
  }
  // The white trail enters the bend beside the shore, then turns gold
  // under the birches. Keep some flowers even at the lightest detail.
  for(let i=0;i<126;i++) {
    const v=R0.range(.035,.735), side=R0.sign(), distance=R0.range(1.45,3.8);
    for(let j=0;j<7;j++) {
      const s=v+.005*R0.gauss(), d=max(1.16,distance+.37*R0.gauss());
      const flower=j<5;
      set(flower ? 'anemone' : 'kingcup',aisle(s)+side*d,s,R0.range(1.05,flower ? 2.15 : 1.72),.7,R0()*.72);
    }
    for(let j=0;j<4;j++) {
      const s=v+.008*R0.gauss(), d=R0.range(.53,1.75);
      set('raked-leaves',aisle(s)+side*d,s,R0.range(.66,1.55),1,R0()*.75);
    }
  }
  return cells;
}
