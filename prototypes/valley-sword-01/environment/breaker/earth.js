// Where the wave broke, and how the valley's ground makes way for it. The lake lies behind it, so it runs inland and
// curls over the meadow beside the shore path. Its own surface takes the place of the ground inside the outline.
import { clamp, lerp, smooth } from '../../../valley-01/util.js';
import { HALF, LIP, curl, shape } from './shape.js';

const { abs, floor, hypot, max, min, sqrt }=Math;
// The middle of its foot, and the way along the crest. It breaks towards (-az,ax), a quarter turn from there.
export const BREAKER={ x:-88,z:-454,ax:Math.SQRT1_2,az:Math.SQRT1_2,r:43 };
const { x:cx, z:cz, ax, az }=BREAKER, SUNK=1.1, BODY=.3;
export const FRONT={ x:-az,z:ax };
const TURN=85*Math.PI/180; // the world never turns faster than this, in radians a second

export function layBreaker(noise) {
  const wave=shape(noise), trunks=[];
  const local=(x,z,to={})=>{ const dx=x-cx, dz=z-cz; to.x=dx*ax+dz*az; to.z=dz*ax-dx*az; return to; };
  const world=(x,z,to={})=>{ to.x=cx+x*ax-z*az; to.z=cz+x*az+z*ax; return to; };
  const l={ x:0,z:0 }, away=(x,z)=>abs(x-cx)>BREAKER.r || abs(z-cz)>BREAKER.r;
  const within=(x,z)=>{ if (away(x,z)) return -9; local(x,z,l); return wave.within(l.x,l.z); };
  // The valley's ground gives way under it. It still meets the wave at the outline.
  const sunk=(x,z)=>{ if (away(x,z)) return 0; const d=within(x,z); return d>.5 ? SUNK*smooth(.5,2.2,d) : 0; };

  // Stand the wave on the ground as it was: exactly along the outline, and more and more evenly further in.
  function settle(height) {
    const X0=-HALF-1, Z0=floor(wave.far)-1, W=2*HALF+3, H=floor(wave.near)-Z0+3, raw=new Float32Array(W*H), even=new Float32Array(W*H), p={};
    for (let j=0;j<H;j++) for (let i=0;i<W;i++) { world(X0+i,Z0+j,p); raw[j*W+i]=height(p.x,p.z); }
    for (let j=0;j<H;j++) for (let i=0;i<W;i++) {
      const r=clamp(floor(wave.within(X0+i,Z0+j)*.8),0,7); let sum=0, n=0;
      for (let b=max(0,j-r);b<=min(H-1,j+r);b++) for (let a=max(0,i-r);a<=min(W-1,i+r);a++) { sum+=raw[b*W+a]; n++; }
      even[j*W+i]=sum/n;
    }
    const grid=(x,z)=>{ const u=clamp(x-X0,0,W-1.001), v=clamp(z-Z0,0,H-1.001), i=floor(u), j=floor(v), s=u-i, t=v-j, o=j*W+i; return lerp(lerp(even[o],even[o+1],s),lerp(even[o+W],even[o+W+1],s),t); };
    wave.raise((x,z)=>{
      const d=wave.within(x,z), k=smooth(2.4,0,d); let y=grid(x,z);
      if (k>0) { world(x,z,p); y=lerp(y,height(p.x,p.z),k); }
      return y-.05+.11*smooth(0,.55,d);
    });
  }

  // From the trail the curl is seen as a whole. No new trunk stands in the way of that.
  const view=[[-13,33,4],[-6,31,5.5],[1,32,6],[8,33,6],[15,31,5]].map(([x,z,r])=>({ ...world(x,z,{}),r }));

  // What the curl keeps dry. Every four metres along the crest: how deep it goes, how far out the lip hangs and how high.
  const eaves=()=>Array.from({ length:13 },(_,i)=>{
    let deep=1e9, out=-1e9, high=0; const p={};
    for (let j=0;j<=40;j++) { wave.at(4*i-24,.1+.5*j/40,p); if (j<24) deep=min(deep,p.z); else if (p.z>out) { out=p.z; high=p.y; } }
    return out-deep>1.5 ? [deep,out,high] : [deep,deep,high];
  });
  let edge=null;
  function dry(x,y,z) {
    if (away(x,z)) return false;
    edge??=eaves(); local(x,z,l); const u=(l.x+24)/4, i=floor(u); if (u<0 || i>11) return false;
    const [deep,out,high]=[0,1,2].map(k=>lerp(edge[i][k],edge[i+1][k],u-i));
    return l.z>deep && l.z<out && y<high+2.5;
  }

  // Somebody who walks on it: where on the surface, and how far they have turned with it.
  const at=(q,to={})=>{
    const s=wave.at(q.x,q.v,to);
    if(q.flight) {
      const lift=.86*Math.sin(Math.PI*q.flight)**2;
      s.y+=lift*Math.cos(s.g);
      s.z+=lift*Math.sin(s.g);
    }
    const w=world(s.x,s.z,l); s.x=w.x; s.z=w.z; return s;
  };
  const a={}, b={};
  // On foot: along the crest and towards the front as the walker sees them, in metres. h is how long it takes.
  function move(q,along,front,h) {
    if(q.flight) {
      // Once the last foot is clear the arc completes even if the player
      // lets go. There is still a little control across the line of flight.
      const t=min(1,q.flight+h/3.55);
      const x=q.x+along*.18;
      if(curl(x)>.8) q.x=x;
      q.v=lerp(LIP[0],LIP[1],t);
      q.flight=t===1 ? 0 : t;
      return 0;
    }
    wave.at(q.x,q.v,a);
    const s=Math.sin(a.g), c=Math.cos(a.g), want=hypot(along,front); if (want<1e-7) return 0;
    let n=wave.step(q.x,q.v,along,-s*front,c*front); wave.at(n.x,n.v,b);
    // The same pace on every slope, unless the world would turn too fast.
    const way=hypot(b.x-a.x,b.y-a.y,b.z-a.z), turn=abs(b.g-a.g), k=min(way>1e-7 ? min(1.5,want/way) : 0,turn>1e-7 ? TURN*h/turn : 9);
    // Shorten the last steps towards the edge so there's time to stop at the view.
    const stride=k*(front<0 && q.v<LIP[0] ? 1-.56*smooth(.43,.47,q.v)*smooth(.8,.96,curl(q.x)) : 1);
    let x=q.x+(n.x-q.x)*stride, v=q.v+(n.v-q.v)*stride;
    wave.at(x,v,b);
    for (const t of trunks) {
      const dx=b.x-t.x, dy=b.y-t.y, dz=b.z-t.z, r=t.r+BODY, d2=dx*dx+dy*dy+dz*dz; if (d2>=r*r) continue;
      const d=sqrt(d2) || 1e-3, m=(r-d)/d; n=wave.step(x,v,dx*m,dy*m,dz*m); x=n.x; v=n.v; wave.at(x,v,b);
    }
    if(curl(x)>.8) {
      if(q.v<LIP[0] && v>=LIP[0]) {
        q.flight=(v-LIP[0])/(LIP[1]-LIP[0]) || Number.EPSILON;
      } else if(q.v>=LIP[1] && v<LIP[1]) {
        // Walk off the crest the other way and gravity stays vertical.
        q.drop=true;
        v=LIP[1];
      }
    }
    q.x=x; q.v=v;
    return hypot(b.x-a.x,b.y-a.y,b.z-a.z);
  }
  return {
    way:BREAKER, view, dry, get eaves() { return edge??=eaves(); }, wave, local, world, within, sunk, settle, at, move, trunks,
    // Step onto it here. y is the height of the feet.
    board(x,z,y) { local(x,z,l); const q=wave.find(l.x,l.z,y); return q; },
    // Circles that cover the outline, for whoever goes round it.
    closed() {
      const list=[], p={}, R=3.1;
      for (let x=-HALF+3.2;x<=HALF-3.2;x+=2.6) {
        const [front,back]=wave.reach(x);
        for (let z=front-R+.35;z>back+R-.35;z-=4.2) { world(x,z,p); list.push({ x:p.x,z:p.z,r:R }); }
        world(x,back+R-.35,p); list.push({ x:p.x,z:p.z,r:R });
      }
      return list;
    },
    left:q=>q.v<=.0005 || q.v>=.9995 || abs(q.x)>=HALF-.52,
  };
}
