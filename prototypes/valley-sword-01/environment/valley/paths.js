// Trails and streams are smooth lines that carry a height of their own. Trails keep a steady grade between
// shared junctions; streams only ever run down. Any point nearby can ask for the closest one cheaply.
import { clamp, lerp, smooth } from '../../../valley-01/util.js';
import { run } from './relief.js';
import { LAKE } from './geography.js';

const { abs, floor, hypot, max, min, sqrt } = Math, CELL=16;
const key=(x,z)=>(floor(x/CELL)+256)*1024+floor(z/CELL)+512;

// Segments listed by cell. near() answers with the distance to the centre line and with a height and
// half-width blended over everything in reach, so neither jumps where two lines meet or double back.
export function network(lines, reach) {
  const cells=new Map(), R2=reach*reach, hit={ d:99, y:0, w:0, id:'', bend:0 };
  for (const line of lines) for (let i=1; i<line.pts.length; i++) {
    const a=line.pts[i-1], b=line.pts[i], dx=b.x-a.x, dz=b.z-a.z;
    const s={ x:a.x, z:a.z, y:a.y, w:a.w, dx, dz, dy:b.y-a.y, dw:b.w-a.w, inv:1/max(1e-6,dx*dx+dz*dz), id:line.id };
    if (a.turn!==undefined) { s.turn=a.turn; s.dt=b.turn-a.turn; }
    for (let u=floor((min(a.x,b.x)-reach)/CELL); u<=floor((max(a.x,b.x)+reach)/CELL); u++)
      for (let v=floor((min(a.z,b.z)-reach)/CELL); v<=floor((max(a.z,b.z)+reach)/CELL); v++) {
        const k=(u+256)*1024+v+512, list=cells.get(k);
        if (list) list.push(s); else cells.set(k,[s]);
      }
  }
  return function near(x,z) {
    hit.d=99; hit.y=0; hit.w=0; hit.bend=0;
    const list=cells.get(key(x,z));
    if (!list) return hit;
    let sum=0, sy=0, sw=0, best=R2;
    for (let i=0; i<list.length; i++) {
      const s=list[i], px=x-s.x, pz=z-s.z, t=clamp((px*s.dx+pz*s.dz)*s.inv,0,1), ex=px-t*s.dx, ez=pz-t*s.dz, d2=ex*ex+ez*ez;
      if (d2>=R2) continue;
      const f=1-d2/R2, q=d2+.04, w=f*f/(q*q);
      sum+=w; sy+=w*(s.y+t*s.dy); sw+=w*(s.w+t*s.dw);
      if (d2<best) {
        best=d2; hit.id=s.id;
        // The turning side of the nearest reach is the inside of the bend.
        if (s.turn!==undefined) hit.bend=(s.dx*pz-s.dz*px<0 ? -1 : 1)*(s.turn+t*s.dt);
      }
    }
    if (sum>0) { hit.d=sqrt(best); hit.y=sy/sum; hit.w=sw/sum; }
    return hit;
  };
}

export function polyline(id, pts, step, width) {
  const p=run(pts,step), line={ id, marks:p.marks, pts:p.map(q=>({ x:q[0], z:q[1], y:0, w:width ?? q[2] })) };
  let s=0;
  line.pts.forEach((q,i)=>{ if (i) s+=hypot(q.x-line.pts[i-1].x,q.z-line.pts[i-1].z); q.s=s; });
  line.length=s;
  return line;
}

// Cross the incoming and outgoing tangents over a few metres either way.
// Leave the head, steep falls and the confluence with the lake untouched.
export function markBends({pts,length}) {
  for (let i=0;i<pts.length;i++) {
    const p=pts[i], a=pts[max(0,i-3)], b=pts[min(pts.length-1,i+3)];
    const u=p.x-a.x, v=p.z-a.z, x=b.x-p.x, z=b.z-p.z;
    const curve=(u*z-v*x)/max(.001,hypot(u,v)*hypot(x,z));
    const grade=(a.y-b.y)/(b.s-a.s);
    const open=smooth(23,39,min(p.s,length-p.s))*smooth(.32,.11,grade)*smooth(.9,2.5,p.y-LAKE);
    p.turn=Math.sign(curve)*smooth(.028,.205,abs(curve))*open;
  }
}

// Water keeps falling toward the lake and cuts whatever stands in its way.
export function layStreams(streams, ground, source) {
  return streams.map(({id,pts})=>{
    const line=polyline(id,pts,4), p=line.pts;
    let y=source[id] ?? ground(p[0].x,p[0].z)-.4;
    for (let i=0; i<p.length; i++) {
      if (i) y=min(y-.004*(p[i].s-p[i-1].s),ground(p[i].x,p[i].z)-.85);
      p[i].y=y=max(y,LAKE+.012*(line.length-p[i].s)/40);
    }
    for (let k=0; k<14; k++) for (let i=1; i<p.length-1; i++) p[i].y=(p[i-1].y+2*p[i].y+p[i+1].y)/4;
    return line;
  });
}

// Follow the land but never climb faster than the grade. Trails that share a point agree on its height.
export function layTrails(trails, ground, { grade, fixed, lowest }) {
  const lines=trails.map(({id,half,pts})=>polyline(id,pts,3,half)), pins=new Map();
  lines.forEach((line,t)=>line.marks.forEach((i,m)=>{
    const [x,z]=trails[t].pts[m], k=x+':'+z;
    if (!pins.has(k)) pins.set(k,[]);
    pins.get(k).push({ line, i, known:fixed(x,z) });
  }));
  for (const line of lines) for (const q of line.pts) q.y=max(ground(q.x,q.z),lowest);
  for (let round=0; round<4; round++) {
    for (const line of lines) {
      const p=line.pts, n=p.length, lo=new Float64Array(n), hi=new Float64Array(n);
      // The nearest profiles of limited slope from above and from below. Halfway between, cut equals fill.
      for (let i=0; i<n; i++) { const r=i ? grade*(p[i].s-p[i-1].s) : 0; lo[i]=i ? min(p[i].y,lo[i-1]+r) : p[i].y; hi[i]=i ? max(p[i].y,hi[i-1]-r) : p[i].y; }
      for (let i=n-2; i>=0; i--) { const r=grade*(p[i+1].s-p[i].s); lo[i]=min(lo[i],lo[i+1]+r); hi[i]=max(hi[i],hi[i+1]-r); }
      for (let i=0; i<n; i++) p[i].y=(lo[i]+hi[i])/2;
      for (let k=0; k<8; k++) for (let i=1; i<n-1; i++) p[i].y=(p[i-1].y+2*p[i].y+p[i+1].y)/4;
    }
    // Meet at the junctions and spread the difference along each leg.
    const shift=new Map(lines.map(l=>[l,[]]));
    for (const list of pins.values()) {
      const known=list.find(p=>Number.isFinite(p.known));
      if (list.length<2 && !known) continue;
      const y=known ? known.known : list.reduce((a,p)=>a+p.line.pts[p.i].y,0)/list.length;
      for (const p of list) shift.get(p.line).push([p.i,y-p.line.pts[p.i].y]);
    }
    for (const [line,list] of shift) {
      if (!list.length) continue;
      list.sort((a,b)=>a[0]-b[0]);
      const p=line.pts, first=list[0], last=list[list.length-1];
      for (let i=0,k=0; i<p.length; i++) {
        while (k<list.length-2 && i>list[k+1][0]) k++;
        const a=list[k], b=list[min(k+1,list.length-1)];
        const v=i<=first[0] ? first[1] : i>=last[0] ? last[1] : lerp(a[1],b[1],(p[i].s-p[a[0]].s)/max(.01,p[b[0]].s-p[a[0]].s));
        p[i].y+=v;
      }
    }
  }
  for (const line of lines) for (const q of line.pts) q.y=max(q.y,lowest);
  return lines;
}

// How steep a finished trail gets, for the tests.
export const steepest = line => line.pts.reduce((m,q,i)=>i ? max(m,abs(q.y-line.pts[i-1].y)/max(.01,q.s-line.pts[i-1].s)) : 0,0);
