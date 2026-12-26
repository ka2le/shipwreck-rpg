// Drawn rock as something to stand on and to bump into. Its triangles are listed by the cells of a plan, so
// that a question only looks at the few that lie over one spot.
import { STEP } from './scramble.js';

const { abs, floor, max, min }=Math;
export const X=0, Y=1, Z=2;
const HEIGHTS=[STEP+.05,1,1.6], ROOM=.3;

// How far a surface reaches along the axis c, above the plan of the axes a and b. way 1 asks for the farthest
// point, -1 for the nearest. Infinite where there is no rock.
export function sheet({ position:{ array:P }, index:{ array:I } },[a,b,c],way=1,from=0,to=I.length) {
  let a0=1e9, a1=-1e9, b0=1e9, b1=-1e9;
  for (let i=from; i<to; i++) { const o=I[i]*3; a0=min(a0,P[o+a]); a1=max(a1,P[o+a]); b0=min(b0,P[o+b]); b1=max(b1,P[o+b]); }
  const none=-way*Infinity, nx=floor(a1-a0)+1, nz=floor(b1-b0)+1;
  if (!(nx>0 && nz>0)) return ()=>none;
  // Count, then fill: one flat list with a place to start for every cell.
  const start=new Uint32Array(nx*nz+1), cells=(i,visit)=>{
    const p=I[i]*3, q=I[i+1]*3, r=I[i+2]*3;
    const i0=floor(min(P[p+a],P[q+a],P[r+a])-a0), i1=floor(max(P[p+a],P[q+a],P[r+a])-a0);
    const j0=floor(min(P[p+b],P[q+b],P[r+b])-b0), j1=floor(max(P[p+b],P[q+b],P[r+b])-b0);
    for (let j=j0; j<=j1; j++) for (let k=i0; k<=i1; k++) visit(j*nx+k);
  };
  for (let i=from; i<to; i+=3) cells(i,k=>{ start[k+1]++; });
  for (let k=0; k<nx*nz; k++) start[k+1]+=start[k];
  const list=new Uint32Array(start[nx*nz]), next=start.slice();
  for (let i=from; i<to; i+=3) cells(i,k=>{ list[next[k]++]=i; });
  return (u,v)=>{
    const i=floor(u-a0), j=floor(v-b0);
    if (i<0 || j<0 || i>=nx || j>=nz) return none;
    let best=none;
    for (let k=start[j*nx+i],end=start[j*nx+i+1]; k<end; k++) {
      const t=list[k], p=I[t]*3, q=I[t+1]*3, r=I[t+2]*3;
      const qa=P[q+a]-P[p+a], qb=P[q+b]-P[p+b], ra=P[r+a]-P[p+a], rb=P[r+b]-P[p+b], area=qa*rb-qb*ra;
      if (abs(area)<1e-9) continue;
      const da=u-P[p+a], db=v-P[p+b], s=(da*rb-db*ra)/area, w=(qa*db-qb*da)/area;
      if (s<-1e-4 || w<-1e-4 || s+w>1.0002) continue;
      const h=P[p+c]+s*(P[q+c]-P[p+c])+w*(P[r+c]-P[p+c]);
      if (h*way>best*way) best=h;
    }
    return best;
  };
}

// Rock without overhangs worth speaking of: solid from its top down.
export function mound(geometry) {
  const top=sheet(geometry.attributes ? { position:geometry.attributes.position,index:geometry.index } : geometry,[X,Z,Y]);
  return { top, gap:(x,z,feet)=>top(x,z)>feet+STEP ? -1 : 9, ease:()=>null };
}

// Walls that lean over whoever is at their foot. faces lists [sheet, axis, way]: rock beyond that point of the
// axis, seen from the open side. behind tells the ground at the back of the rock from the air in front of it.
export function walls(top,faces,behind) {
  const near={ gap:9,dx:0,dz:0 };
  function look(x,z,feet) {
    near.gap=9; near.dx=near.dz=0;
    const t=top(x,z);
    if (t>-Infinity ? t<=feet+STEP : behind(x,z)) return near;
    for (const h of HEIGHTS) for (const { face,axis,way } of faces) {
      const at=face(axis===X ? z : x,feet+h), g=way*((axis===X ? x : z)-at);
      if (g<near.gap) { near.gap=g; near.dx=axis===X ? way : 0; near.dz=axis===X ? 0 : way; }
    }
    return near;
  }
  return {
    top,
    gap:(x,z,feet)=>look(x,z,feet).gap,
    // Away from the face, a little at a time.
    ease(x,z,feet,most) {
      const { gap,dx,dz }=look(x,z,feet), m=min(most,ROOM-gap);
      return m>0 ? { x:x+dx*m,z:z+dz*m } : null;
    }
  };
}
