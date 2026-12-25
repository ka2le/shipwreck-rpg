// Modelling clay. Every lump is {d,c,lo,hi}: d(x,y,z) is the distance to its
// surface, c(x,y,z,o) writes its colour into o (red, green, blue, glow), and
// lo and hi are the box around it. Lumps melt together instead of poking
// through each other, which is what makes a figure look kneaded, not assembled.
const {min,max,abs,sqrt,exp,floor,ceil,sin,cos,hypot}=Math;

const linear=v=>v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
export const rgb=hex=>[linear((hex>>16&255)/255),linear((hex>>8&255)/255),linear((hex&255)/255)];
export const clamp=(v,a=0,b=1)=>v<a ? a : v>b ? b : v;
export const ease=(a,b,v)=>{ const t=clamp((v-a)/(b-a)); return t*t*(3-2*t); };
export const lerp=(a,b,t)=>a+(b-a)*t;
export function tint(o,color,t) {
  t=clamp(t);
  for(let i=0;i<3;i++) o[i]+=(color[i]-o[i])*t;
}
export function Rand(seed) {
  let a=seed>>>0;
  return ()=>{
    a=a+0x6d2b79f5|0;
    let t=Math.imul(a^a>>>15,1|a);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296;
  };
}
// Smooth value noise, -1 to 1.
export function noise(x,y,z) {
  const i=floor(x), j=floor(y), k=floor(z);
  const u=x-i, v=y-j, w=z-k, a=u*u*(3-2*u), b=v*v*(3-2*v), c=w*w*(3-2*w);
  const h=(p,q,r)=>{
    let n=Math.imul(p,374761393)+Math.imul(q,668265263)+Math.imul(r,2147483647)|0;
    n=Math.imul(n^n>>>13,1274126177);
    return ((n^n>>>16)>>>0)/2147483648-1;
  };
  const row=(q,r)=>lerp(h(i,q,r),h(i+1,q,r),a);
  return lerp(lerp(row(j,k),row(j+1,k),b),lerp(row(j,k+1),row(j+1,k+1),b),c);
}

// A paint is a hex colour or a function (x,y,z,o,t). t runs 0..1 along a limb.
const paintOf=paint=>{
  if(typeof paint==='function') return paint;
  const [r,g,b]=Array.isArray(paint) ? paint : rgb(paint);
  return (x,y,z,o)=>{ o[0]=r; o[1]=g; o[2]=b; };
};
const grow=(n,by)=>({lo:n.lo.map(v=>v-by),hi:n.hi.map(v=>v+by)});

export function egg([cx,cy,cz],[a,b,c],paint) {
  const A=1/a, B=1/b, C=1/c, least=min(a,b,c);
  return {
    d(x,y,z) {
      x=(x-cx)*A; y=(y-cy)*B; z=(z-cz)*C;
      const s=sqrt((x*A)**2+(y*B)**2+(z*C)**2);
      if(s<1e-7) return -least;
      const r=sqrt(x*x+y*y+z*z);
      return r*(r-1)/s;
    },
    c:paintOf(paint), lo:[cx-a,cy-b,cz-c], hi:[cx+a,cy+b,cz+c],
  };
}
export const ball=(at,r,paint)=>({
  d:(x,y,z)=>hypot3(x-at[0],y-at[1],z-at[2])-r,
  c:paintOf(paint), lo:at.map(v=>v-r), hi:at.map(v=>v+r),
});
const hypot3=(x,y,z)=>sqrt(x*x+y*y+z*z);

// A soft roll through [x,y,z,radius] points: legs, necks, tails, branches.
export function limb(points,paint,steps=7) {
  const n=points.length, count=(n-1)*steps, S=new Float64Array((count+1)*8);
  const lo=[1e9,1e9,1e9], hi=[-1e9,-1e9,-1e9];
  for(let i=0;i<=count;i++) {
    const f=min(i/steps,n-1-1e-9), k=floor(f), t=f-k;
    const a=points[max(k-1,0)], b=points[k], c=points[k+1], e=points[min(k+2,n-1)];
    for(let j=0;j<4;j++) S[i*8+j]=.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-e[j])*t*t+(3*b[j]-a[j]-3*c[j]+e[j])*t*t*t);
    S[i*8+3]=max(S[i*8+3],.001);
    for(let j=0;j<3;j++) { lo[j]=min(lo[j],S[i*8+j]-S[i*8+3]); hi[j]=max(hi[j],S[i*8+j]+S[i*8+3]); }
  }
  for(let i=0;i<count;i++) {
    const a=i*8; let s=0;
    for(let j=0;j<3;j++) { S[a+4+j]=S[a+8+j]-S[a+j]; s+=S[a+4+j]**2; }
    S[a+7]=1/max(s,1e-12);
  }
  let where=0;
  function d(x,y,z) {
    let best=1e9;
    for(let i=0;i<count;i++) {
      const a=i*8, X=x-S[a], Y=y-S[a+1], Z=z-S[a+2], u=S[a+4], v=S[a+5], w=S[a+6];
      let t=(X*u+Y*v+Z*w)*S[a+7];
      t=t<0 ? 0 : t>1 ? 1 : t;
      const p=X-u*t, q=Y-v*t, r=Z-w*t, e=sqrt(p*p+q*q+r*r)-S[a+3]-(S[a+11]-S[a+3])*t;
      if(e<best) { best=e; where=(i+t)/count; }
    }
    return best;
  }
  const fill=paintOf(paint);
  return {d,c(x,y,z,o) { d(x,y,z); fill(x,y,z,o,where); },lo,hi};
}

// Rounded box, disc (standing like a coin on a table) and ring (lying flat).
export function brick([cx,cy,cz],[a,b,c],round,paint) {
  a-=round; b-=round; c-=round;
  return {
    d(x,y,z) {
      x=abs(x-cx)-a; y=abs(y-cy)-b; z=abs(z-cz)-c;
      return hypot3(max(x,0),max(y,0),max(z,0))+min(max(x,y,z),0)-round;
    },
    c:paintOf(paint), lo:[cx-a-round,cy-b-round,cz-c-round], hi:[cx+a+round,cy+b+round,cz+c+round],
  };
}
export function disc([cx,cy,cz],r,half,round,paint) {
  return {
    d(x,y,z) {
      const p=hypot(x-cx,z-cz)-r+round, q=abs(y-cy)-half+round;
      return sqrt(max(p,0)**2+max(q,0)**2)+min(max(p,q),0)-round;
    },
    c:paintOf(paint), lo:[cx-r,cy-half,cz-r], hi:[cx+r,cy+half,cz+r],
  };
}
export function ring([cx,cy,cz],R,r,paint) {
  return {
    d(x,y,z) { const p=hypot(x-cx,z-cz)-R; y-=cy; return sqrt(p*p+y*y)-r; },
    c:paintOf(paint), lo:[cx-R-r,cy-r,cz-R-r], hi:[cx+R+r,cy+r,cz+R+r],
  };
}

// Kneads lumps together. k is how far the seams melt, soft how far colours run.
export function blend(k,...nodes) {
  nodes=nodes.flat();
  let soft=.012;
  if(typeof k==='object') ({k,soft}=k);
  const lo=[0,1,2].map(i=>min(...nodes.map(n=>n.lo[i]))-k*.25), hi=[0,1,2].map(i=>max(...nodes.map(n=>n.hi[i]))+k*.25);
  const seen=new Float64Array(nodes.length), away=(n,x,y,z)=>max(n.lo[0]-x,x-n.hi[0],n.lo[1]-y,y-n.hi[1],n.lo[2]-z,z-n.hi[2]);
  return {
    d(x,y,z) {
      let m=1e9;
      for(const n of nodes) {
        if(away(n,x,y,z)>m+k) continue;
        const e=n.d(x,y,z), h=k-abs(m-e);
        m=min(m,e);
        if(h>0) m-=h*h/(4*k);
      }
      return m;
    },
    c(x,y,z,o) {
      let m=1e9, r=0, g=0, b=0, e=0, sum=0;
      for(let i=0;i<nodes.length;i++) {
        seen[i]=away(nodes[i],x,y,z)>m+soft*6 ? 1e9 : nodes[i].d(x,y,z);
        m=min(m,seen[i]);
      }
      for(let i=0;i<nodes.length;i++) {
        const q=(seen[i]-m)/soft;
        if(q>6) continue;
        const w=exp(-q);
        o[3]=0; nodes[i].c(x,y,z,o);
        r+=o[0]*w; g+=o[1]*w; b+=o[2]*w; e+=o[3]*w; sum+=w;
      }
      o[0]=r/sum; o[1]=g/sum; o[2]=b/sum; o[3]=e/sum;
    },
    lo,hi,
  };
}
// Presses b out of a. The hollow keeps the colour of b.
export function carve(k,a,b) {
  return {
    d(x,y,z) {
      const p=a.d(x,y,z), q=-b.d(x,y,z), h=k-abs(p-q);
      return max(p,q)+(h>0 ? h*h/(4*k) : 0);
    },
    c(x,y,z,o) { (-b.d(x,y,z)>a.d(x,y,z) ? b : a).c(x,y,z,o); },
    lo:a.lo, hi:a.hi,
  };
}
// Keeps only what both share, rounded at the seam by k. Colour comes from a.
export function overlap(k,a,b) {
  return {
    d(x,y,z) {
      const p=a.d(x,y,z), q=b.d(x,y,z), h=k-abs(p-q);
      return max(p,q)+(h>0 ? h*h/(4*k) : 0);
    },
    c:a.c, lo:a.lo.map((v,i)=>max(v,b.lo[i])), hi:a.hi.map((v,i)=>min(v,b.hi[i])),
  };
}
// Everything on the side where x*nx+y*ny+z*nz stays below offset.
export const half=([nx,ny,nz],offset)=>({
  d:(x,y,z)=>x*nx+y*ny+z*nz-offset, c(){}, lo:[-1e9,-1e9,-1e9], hi:[1e9,1e9,1e9],
});
// Pushes the surface out by lift(x,y,z), at most reach.
export const bump=(n,reach,lift)=>({d:(x,y,z)=>n.d(x,y,z)-lift(x,y,z),c:n.c,...grow(n,reach)});
// Brushes more paint on top of what is there.
export const dye=(n,brush)=>({...n,c(x,y,z,o) { n.c(x,y,z,o); brush(x,y,z,o); }});
// Squeezes a lump along z, for ears, wings and leaves.
export function flat(n,f) {
  return {
    d:(x,y,z)=>n.d(x,y,z/f)*min(f,1), c:(x,y,z,o)=>n.c(x,y,z/f,o),
    lo:[n.lo[0],n.lo[1],n.lo[2]*f], hi:[n.hi[0],n.hi[1],n.hi[2]*f],
  };
}
// The same lump on both sides of x=0. Model it on the +x side.
export const twin=n=>({
  d:(x,y,z)=>n.d(abs(x),y,z), c:(x,y,z,o)=>n.c(abs(x),y,z,o), lo:[-n.hi[0],n.lo[1],n.lo[2]], hi:n.hi,
});

// Moves, turns (pitch, yaw, roll, applied like the riders' YXZ) and scales.
export function pose(n,[px,py,pz],[rx,ry,rz]=[0,0,0],s=1) {
  const a=cos(rx), b=sin(rx), c=cos(ry), d=sin(ry), e=cos(rz), f=sin(rz), q=1/s;
  const m=[c*e+d*b*f,d*b*e-c*f,d*a, a*f,a*e,-b, c*b*f-d*e,d*f+c*b*e,c*a];
  const into=run=>(x,y,z,o)=>{
    x=(x-px)*q; y=(y-py)*q; z=(z-pz)*q;
    return run(m[0]*x+m[3]*y+m[6]*z,m[1]*x+m[4]*y+m[7]*z,m[2]*x+m[5]*y+m[8]*z,o);
  };
  const lo=[1e9,1e9,1e9], hi=[-1e9,-1e9,-1e9], inner=into(n.d), at=[px,py,pz];
  for(let i=0;i<8;i++) {
    const u=(i&1 ? n.hi : n.lo)[0], v=(i&2 ? n.hi : n.lo)[1], w=(i&4 ? n.hi : n.lo)[2];
    for(let j=0;j<3;j++) {
      const t=at[j]+(m[j*3]*u+m[j*3+1]*v+m[j*3+2]*w)*s;
      lo[j]=min(lo[j],t); hi[j]=max(hi[j],t);
    }
  }
  return {d:(x,y,z)=>inner(x,y,z)*s,c:into(n.c),lo,hi};
}
// The turn that makes +z look along a direction.
export const facing=([x,y,z],roll=0)=>[-Math.atan2(y,hypot(x,z)),Math.atan2(x,z),roll];

// Spots strewn evenly over a surface: a list of [x,y,z,radius].
export function strew(n,{seed=1,tries=5000,gap,size,keep=()=>true}) {
  const r=Rand(seed), out=[], e=.004;
  for(let i=0;i<tries;i++) {
    let p=[0,1,2].map(j=>lerp(n.lo[j],n.hi[j],r()));
    for(let k=0;k<5;k++) {
      const [x,y,z]=p, d=n.d(x,y,z);
      const g=[n.d(x+e,y,z)-d,n.d(x,y+e,z)-d,n.d(x,y,z+e)-d], s=hypot(...g)||1;
      p=p.map((v,j)=>v-g[j]/s*d);
    }
    if(abs(n.d(...p))>.01 || !keep(...p)) continue;
    const near=typeof gap==='function' ? gap(...p) : gap, wide=typeof size==='function' ? size(...p) : size;
    if(out.some(q=>hypot3(p[0]-q[0],p[1]-q[1],p[2]-q[2])<near)) continue;
    out.push([...p,wide*(.8+.4*r())]);
  }
  return out;
}
export const spotted=(spots,color,edge=.012)=>(x,y,z,o)=>{
  let m=1;
  for(const s of spots) { const X=x-s[0], Y=y-s[1], Z=z-s[2], q=X*X+Y*Y+Z*Z; if(q<.09) m=min(m,sqrt(q)-s[3]); }
  if(m<edge) tint(o,color,1-ease(-edge,edge,m));
};
// Distance from a point to a drawn line of [x,y] points.
export function stroke(x,y,points) {
  let best=1e9;
  for(let i=1;i<points.length;i++) {
    const [a,b]=points[i-1], u=points[i][0]-a, v=points[i][1]-b;
    const t=clamp(((x-a)*u+(y-b)*v)/(u*u+v*v));
    best=min(best,hypot(x-a-u*t,y-b-v*t));
  }
  return best;
}

// Turns a lump into triangles: one vertex in each small cell the surface runs
// through, then pulled exactly onto the surface, with the normal taken from it.
export function skin(n,cell) {
  const B=8, W=9, step=cell*B, reach=step*.5*sqrt(3)*1.35;
  const base=n.lo.map(v=>v-cell*1.7), N=n.hi.map((v,i)=>ceil((v-base[i]+cell*1.7)/step));
  const NY=N[1]*B+2, NZ=N[2]*B+2, key=(i,j,k)=>(i*NY+j)*NZ+k;
  const ids=new Map(), spots=[], quads=[], v=new Float64Array(W**3), d=n.d;
  for(let I=0;I<N[0];I++) for(let J=0;J<N[1];J++) for(let K=0;K<N[2];K++) {
    const x0=base[0]+I*step, y0=base[1]+J*step, z0=base[2]+K*step;
    if(abs(d(x0+step/2,y0+step/2,z0+step/2))>reach) continue;
    for(let i=0,q=0;i<W;i++) for(let j=0;j<W;j++) for(let k=0;k<W;k++) v[q++]=d(x0+i*cell,y0+j*cell,z0+k*cell);
    for(let i=0;i<B;i++) for(let j=0;j<B;j++) for(let k=0;k<B;k++) {
      const a=(i*W+j)*W+k, first=v[a]<0;
      let count=0, X=0, Y=0, Z=0;
      for(let e=0;e<12;e++) {
        const [p,q]=edges[e], f=v[a+offs[p]], g=v[a+offs[q]];
        if(f<0===g<0) continue;
        const t=f/(f-g), P=corners[p], Q=corners[q];
        X+=P[0]+(Q[0]-P[0])*t; Y+=P[1]+(Q[1]-P[1])*t; Z+=P[2]+(Q[2]-P[2])*t; count++;
      }
      if(!count) continue;
      const gi=I*B+i, gj=J*B+j, gk=K*B+k;
      ids.set(key(gi,gj,gk),spots.length/3);
      spots.push(x0+(i+X/count)*cell,y0+(j+Y/count)*cell,z0+(k+Z/count)*cell);
      if(first!==v[a+W*W]<0) quads.push(gi,gj,gk,first ? 0 : 3);
      if(first!==v[a+W]<0) quads.push(gi,gj,gk,first ? 1 : 4);
      if(first!==v[a+1]<0) quads.push(gi,gj,gk,first ? 2 : 5);
    }
  }
  const count=spots.length/3, p=new Float32Array(spots), m=new Float32Array(count*3), c=new Float32Array(count*3), o=new Float64Array(4);
  const g=[0,0,0], slope=(x,y,z,e)=>{
    const a=d(x+e,y-e,z-e), b=d(x-e,y-e,z+e), s=d(x-e,y+e,z-e), t=d(x+e,y+e,z+e);
    g[0]=(a-b-s+t)/(4*e); g[1]=(s-a-b+t)/(4*e); g[2]=(b-a-s+t)/(4*e);
  };
  for(let i=0;i<count;i++) {
    let x=p[i*3], y=p[i*3+1], z=p[i*3+2];
    for(let turn=0;turn<2;turn++) {
      slope(x,y,z,cell*.3);
      const s=max(g[0]**2+g[1]**2+g[2]**2,.05), by=clamp(d(x,y,z)/s,-cell,cell);
      x-=g[0]*by; y-=g[1]*by; z-=g[2]*by;
    }
    slope(x,y,z,cell*.5);
    const s=hypot3(...g)||1;
    p.set([x,y,z],i*3); m.set([g[0]/s,g[1]/s,g[2]/s],i*3);
    n.c(x,y,z,o); c[i*3]=o[0]; c[i*3+1]=o[1]; c[i*3+2]=o[2];
  }
  const faces=[];
  for(let q=0;q<quads.length;q+=4) {
    const i=quads[q], j=quads[q+1], k=quads[q+2], way=quads[q+3], axis=way%3;
    const [u,w]=axis===0 ? [[0,1,0],[0,0,1]] : axis===1 ? [[0,0,1],[1,0,0]] : [[1,0,0],[0,1,0]];
    const at=(a,b)=>ids.get(key(i-a*u[0]-b*w[0],j-a*u[1]-b*w[1],k-a*u[2]-b*w[2]));
    const A=at(1,1), Q=at(0,1), C=at(0,0), D=at(1,0);
    if(A===undefined || Q===undefined || C===undefined || D===undefined) continue;
    if(way<3) faces.push(A,Q,C,A,C,D); else faces.push(A,C,Q,A,D,C);
  }
  return {p,n:m,c,i:new Uint32Array(faces)};
}
const corners=[0,1,2,3,4,5,6,7].map(i=>[i>>2&1,i>>1&1,i&1]), offs=corners.map(([i,j,k])=>(i*9+j)*9+k);
const edges=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
