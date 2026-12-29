// The broad shape of the valley, before any path is cut: an oval floor inside a bowl of mountains, the old
// skyline at its far end, and the crests, shelves and basins set by hand in geography.js.
import { clamp, curve, lerp, smooth } from '../../../valley-01/util.js';
import { SPAWN, GAP } from '../../../valley-01/layout.js';
import { LAKE, RANGE, PEAKS, BEHIND, FLOOR, PLACES, RIDGES, PADS, TARNS } from './geography.js';

const { hypot, abs, min, max, floor } = Math;
export const smax = (a,b,k) => { const h=k-abs(a-b); return max(a,b)+(h>0 ? h*h/(4*k) : 0); };
export const smin = (a,b,k) => -smax(-a,-b,k);

// Resistant beds rise sharply at the lip, then flatten the slope behind it.
// The dip matches the strata used to shade the stone in ground.js.
export function rockStep(x,z,y,spacing) {
  const bed=(y+.14*x-.21*z)/spacing, t=bed-floor(bed);
  return smooth(.33,.56,t)-t;
}

// One contour for the bed, the water and the travertine that grows where
// it wells over the edge. u and v are the direction in the pool's axes.
export function rimScale(p,u,v,n2) {
  const broad=n2(u*1.63+p.x,v*1.63+p.z);
  const lobe=n2(u*4.82+p.z,v*4.82-p.x);
  const ledge=n2(u*11.7+p.x,v*11.7+.17);
  return 1+clamp(.19*broad+.098*lobe+.042*ledge,-.17,.145);
}

export function basinDistance(x,z,p,n2) {
  const u=(x-p.x)/p.rx, v=(z-p.z)/p.rz, r=hypot(u,v);
  if (r<.28 || r>1.55) return r;
  const scale=rimScale(p,u/r,v/r,n2);
  return lerp(r,r/scale,smooth(.28,.85,r)*smooth(1.55,1.15,r));
}

// A runnel crosses both shelves above the head of the river. Width and
// course also determine where the trees stop and where the snow retreats.
const plunge=TARNS.find(p=>p.id==='plunge');
export const MELT={ x:plunge.x, source:plunge.z-2*PLACES.fall.r, impact:plunge.z-.71*plunge.rz, pool:plunge.y };
export function meltCourse(z,n2) {
  const s=z-MELT.source;
  return { x:MELT.x+2.2*Math.sin(s*.11)+1.2*n2(s*.071,3), width:4.6+1.31*n2(s*.12,5) };
}

// Evenly spaced points on a smooth line through the given ones. Further values ride along. marks holds
// where each given point ended up. Centripetal spacing keeps short and long legs free of loops.
export function run(pts, step) {
  const out=[], marks=[], n=pts.length, gap=(a,b)=>Math.sqrt(hypot(b[0]-a[0],b[1]-a[1]))||1;
  for (let i=0; i<n-1; i++) {
    const b=pts[i], c=pts[i+1], a=pts[i-1] || b.map((v,q)=>2*v-c[q]), d=pts[i+2] || c.map((v,q)=>2*v-b[q]);
    const g0=gap(a,b), g1=gap(b,c), g2=gap(c,d), m=max(1,Math.round(hypot(c[0]-b[0],c[1]-b[1])/step));
    const m0=b.map((v,q)=>g1*((v-a[q])/g0-(c[q]-a[q])/(g0+g1))+c[q]-v), m1=c.map((v,q)=>v-b[q]+g1*((d[q]-v)/g2-(d[q]-b[q])/(g1+g2)));
    marks.push(out.length);
    for (let k=0; k<m; k++) {
      const t=k/m, t2=t*t, t3=t2*t;
      out.push(b.map((v,q)=>(2*t3-3*t2+1)*v+(t3-2*t2+t)*m0[q]+(3*t2-2*t3)*c[q]+(t3-t2)*m1[q]));
    }
  }
  marks.push(out.length); out.push(pts[n-1].slice()); out.marks=marks;
  return out;
}

// Fill a lattice a few rows at a time so that loading never freezes the page.
export function* survey(spec, fn) {
  const l=lattice(spec), { x, z, step, nx, nz }=spec;
  for (let j=0,o=0; j<nz; j++) {
    for (let i=0; i<nx; i++,o++) l.data[o]=fn(x+i*step,z+j*step,o);
    if (j%20===19) yield;
  }
  return l;
}

// A square lattice read back through a cubic B-spline, so slopes stay continuous underfoot.
export function lattice({ x:x0, z:z0, step, nx, nz }) {
  const d=new Float32Array(nx*nz);
  const at=(x,z)=>{
    const u=clamp((x-x0)/step,1,nx-2.001), v=clamp((z-z0)/step,1,nz-2.001), i=floor(u), j=floor(v), s=u-i, t=v-j;
    const s2=s*s, s3=s2*s, t2=t*t, t3=t2*t;
    const a0=(1-3*s+3*s2-s3)/6, a1=(4-6*s2+3*s3)/6, a2=(1+3*s+3*s2-3*s3)/6, a3=s3/6;
    let o=(j-1)*nx+i-1;
    const r0=a0*d[o]+a1*d[o+1]+a2*d[o+2]+a3*d[o+3]; o+=nx;
    const r1=a0*d[o]+a1*d[o+1]+a2*d[o+2]+a3*d[o+3]; o+=nx;
    const r2=a0*d[o]+a1*d[o+1]+a2*d[o+2]+a3*d[o+3]; o+=nx;
    const r3=a0*d[o]+a1*d[o+1]+a2*d[o+2]+a3*d[o+3];
    return ((1-3*t+3*t2-t3)*r0+(4-6*t2+3*t3)*r1+(1+3*t+3*t2-3*t3)*r2+t3*r3)/6;
  };
  const linear=(x,z)=>{
    const u=clamp((x-x0)/step,0,nx-1.001), v=clamp((z-z0)/step,0,nz-1.001), i=floor(u), j=floor(v), s=u-i, t=v-j, o=j*nx+i;
    return lerp(lerp(d[o],d[o+1],s),lerp(d[o+nx],d[o+nx+1],s),t);
  };
  return { data:d, at, linear, x0, z0, step, nx, nz };
}

// How far inside the old grove's own ground a point lies. Its edge wanders, so no line shows. Each of the
// two grounds dips out of sight where the other one takes over.
export function homePatch({ n2 }) {
  return (x,z)=>min(46-abs(x),z+78.5,44-z)+1.7*n2(x*.21,z*.21)+.7*n2(x*.63+5,z*.63);
}
export const sink = s => s<=-.9 ? 0 : min(2.6,.07*(s+.9)*(s+.9));

const RISE = curve([[0,0],[50,7],[120,27],[190,50],[260,80],[330,120],[430,196],[540,285],[680,360],[900,420],[1400,470]]);

export function createRelief({ n2, ridge },paint,pads=PADS) {
  const lakeQ=(x,z)=>hypot((x-64)/150,(z+560)/112)+.11*n2(x*.0125+2,z*.0125)+.045*n2(x*.041,z*.041);

  // Climb out of the oval floor. The far end stays lower so that it never hides the first skyline.
  function bowl(x,z) {
    const dx=x-FLOOR.x, dz=z-FLOOR.z, k=hypot(dx/FLOOR.a,dz/FLOOR.b);
    if (k<=1) return 0;
    const l=hypot(dx,dz), north=smooth(.35,.85,-dz/l)*smooth(.55,.2,abs(dx)/l);
    return RISE(l*(1-1/k))*(1-.48*north);
  }
  // The mountains of the first vista, by the formula that drew them, in metres above the floor.
  function range(x,z) {
    const u=(x-SPAWN.x)/RANGE, v=(z-SPAWN.z)/RANGE, r=hypot(u,v);
    if (r<200 && v<0) return 0;
    const phi=Math.atan2(u,-v);
    let m=0;
    for (const p of v<60 ? PEAKS : BEHIND) m=max(m,cone(p,u,v));
    if (v>=-90) for (const p of BEHIND) m=max(m,cone(p,u,v));
    const foot=v<0 ? 38*smooth(205,430,r)*(.5+.9*ridge(u*.006-5,v*.006,3))*(.28+.72*smooth(.05,.42,abs(phi-GAP.az))) : 0;
    if (m<=0) return RANGE*foot;
    return RANGE*(foot+m*(.66+.56*ridge(u*.0085+3,v*.0085,5))+30*ridge(u*.021,v*.021,4)*smooth(8,95,m));
  }
  function cone(p,u,v) {
    const q=hypot(u-p.x,(v-p.z)*.85)/p.w;
    if (q>1.5) return 0;
    const d=q*(1+.24*n2(u*.009+p.a*9,v*.009));
    return d<1 ? p.h*.92*Math.pow(1-d,1.12) : 0;
  }
  function crest(x,z,{pts,fall,round}) {
    let best=-1e3;
    for (let i=1; i<pts.length; i++) {
      const [ax,az,ay]=pts[i-1], [bx,bz,by]=pts[i], dx=bx-ax, dz=bz-az, t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
      const d=hypot(x-ax-t*dx,z-az-t*dz);
      if (d<260) best=max(best,lerp(ay,by,t)-fall*(hypot(d,round)-round));
    }
    return best;
  }

  // Ground without paths or streams. Close to the grove the land stays quiet, so the two agree.
  function shaped(x,z) {
    const wild=smooth(70,250,hypot(x+6,z+60));
    const wx=x+wild*(44*n2(x*.0046+3.7,z*.0046)+15*n2(x*.0137,z*.0137+8)), wz=z+wild*(44*n2(x*.0046-9.1,z*.0046+4.4)+15*n2(x*.0137+5,z*.0137));
    let b=bowl(wx,wz);
    if (b>20) {
      b*=lerp(1,.76+.46*ridge(x*.00283+3,z*.00283,4),wild*smooth(20,130,b));
      b+=wild*78*(ridge(x*.0071,z*.0071,4)-.34)*smooth(70,260,b);
    }
    let y=smax(b,range(x,z),14)-.4+smooth(-660,-1000,z)*3
      +wild*(2.5*n2(x*.0085+1.3,z*.0085)+1.25*n2(x*.023,z*.023+6)+5.5*n2(x*.014+9,z*.014)*smooth(10,60,b));
    // Harder beds stand out of the lower slopes as steps, with room to walk between them.
    const band=wild*smooth(.02,.3,n2(x*.0062+50,z*.0062+11))*smooth(26,70,b)*smooth(330,200,b);
    if (band>0) { const t=(y+2.2*n2(x*.02,z*.02))/13, f=t-floor(t); y+=13*(smooth(.60,.93,f)-f)*band*.85; }
    y-=30*Math.exp(-((x/80)**2))*smooth(-90,-20,z)*smooth(360,150,z); // the hanging valley that holds the grove
    y+=LAKE;
    if (x>-760 && x<800 && z<-40 && z>-1700) for (const r of RIDGES) { const c=crest(x+wild*3.5*n2(x*.03,z*.03),z,r); if (c>y-12) y=smax(y,c,10); }

    // The amphitheatre the far water drops into.
    const f=PLACES.fall, fx=x-f.x, fz=z-f.z, fd=hypot(fx,fz);
    if (fd<190) {
      const rim=fd+5*n2(x*.05,z*.05)+2.4*n2(x*.16,z*.16), north=smooth(.12,-.34,fz/max(1,fd));
      y=smax(y,f.y+f.lip*.96*smooth(f.r,f.r+12,rim)*north-.05*max(0,rim-50)-smooth(110,190,fd)*60,5);
    }
    const q=lakeQ(x,z);
    if (q<1.62) y=lerp(y,q>1 ? LAKE+7*(q-1) : LAKE-10*(1-q),smooth(1.62,1.08,q));
    // Meadows south of the lake that never quite drain.
    const h=PLACES.hull, wet=smooth(94,54,hypot(x-h.x-2,z-h.z+10))*smooth(.95,1.05,q);
    if (wet>0) y=lerp(y,LAKE-.05+.36*n2(x*.05,z*.05)+.17*n2(x*.14,z*.14+3),wet);
    if (paint && x>=-640 && x<=640 && z>=-1480 && z<-76) {
      const {lift}=paint(x,z);
      // Cuts taper into the lake instead of leaving dry basins below sea level.
      y+=lift*(lift<0 ? smooth(0,Math.abs(lift)+4,y-LAKE) : smooth(-.5,3,y-LAKE));
    }
    for (const [px,pz,r,py,edge,gx=0,gz=0] of pads) {
      const d=hypot(x-px,z-pz); if (d<r+edge) y=lerp(y,py+(x-px)*gx+(z-pz)*gz,smooth(r+edge,r,d));
    }
    return y;
  }
  return { shaped, lakeQ };
}
