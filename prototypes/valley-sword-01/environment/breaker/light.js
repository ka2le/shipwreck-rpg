// How much sun and sky each part of the wave gets past the wave itself, and how much light the sunny meadow throws
// back up at it. Worked out once on a coarse net. The one shadow map only reaches as far as the wood around the
// walker, and the hollow under the curl has to look the same from afar. The sun comes in along the crest, from the
// end where the wave has already fallen.
import { SUN } from '../../../valley-01/layout.js';
import { clamp, lerp, smooth } from '../../../valley-01/util.js';
import { BREAKER } from './earth.js';
import { HALF } from './shape.js';

const { abs, floor, hypot, max, min }=Math, CELL=.8, NX=35, NV=61;

export function castLight({ wave }) {
  let low=1e9, high=-1e9, far=1e9, near=-1e9;
  for (let o=0;o<wave.Y.length;o++) { low=min(low,wave.Y[o]); high=max(high,wave.Y[o]); far=min(far,wave.Z[o]); near=max(near,wave.Z[o]); }
  // What is earth and what is air, in blocks.
  const W=floor(2*HALF/CELL)+1, H=floor((high-low)/CELL)+2, D=floor((near-far)/CELL)+2, full=new Uint8Array(W*H*D);
  for (let i=0;i<W;i++) for (let j=0;j<H;j++) for (let k=0;k<D;k++) full[(i*H+j)*D+k]=wave.solid(-HALF+(i+.5)*CELL,low+(j+.5)*CELL,far+(k+.5)*CELL) ? 1 : 0;
  const block=(x,y,z)=>{ const i=floor((x+HALF)/CELL), j=floor((y-low)/CELL), k=floor((z-far)/CELL); return j<0 ? 1 : i<0 || i>=W || j>=H || k<0 || k>=D ? 0 : full[(i*H+j)*D+k]; };
  // The share of a ray that gets out. The first metre is the ground's own.
  function open(x,y,z,dx,dy,dz) { let through=1; for (let s=1.3;s<34 && through>0;s+=CELL) through-=.5*block(x+dx*s,y+dy*s,z+dz*s); return max(0,through); }
  const l=hypot(SUN.x,SUN.y,SUN.z), { ax, az }=BREAKER, sx=(SUN.x*ax+SUN.z*az)/l, sy=SUN.y/l, sz=(SUN.z*ax-SUN.x*az)/l;
  const rays=[]; for (let k=0;k<14;k++) { const y=.12+.86*((k+.5)/14), a=k*2.39996, r=Math.sqrt(1-y*y); rays.push([r*Math.cos(a),y,r*Math.sin(a)]); }
  // Directions spread around straight up, most of them near it. They are turned to whichever way the ground faces.
  const fan=[]; for (let k=0;k<22;k++) { const r=Math.sqrt((k+.5)/22), a=k*2.39996; fan.push([r*Math.cos(a),Math.sqrt(1-r*r),r*Math.sin(a)]); }
  const sun=new Float32Array(NX*NV), sky=new Float32Array(NX*NV), glow=new Float32Array(NX*NV), p={}, foot=wave.at(0,0,{}).y;
  // Light from the ground around it: where a ray that looks down gets to, if the sun shines there.
  function meadow(x,y,z,dx,dy,dz) {
    if (dy>-.02) return dy<.25 ? .35*open(x,y,z,dx,dy,dz) : 0;
    const s=(y-foot-.6)/-dy; if (s>60) return .4*open(x,y,z,dx,dy,dz);
    for (let q=1.3;q<s;q+=CELL) if (block(x+dx*q,y+dy*q,z+dz*q)) return 0;
    return open(x+dx*s,y+dy*s,z+dz*s,sx,sy,sz);
  }
  for (let i=0;i<NX;i++) for (let j=0;j<NV;j++) {
    const x=lerp(-HALF+.5,HALF-.5,i/(NX-1)), v=j/(NV-1), q=wave.at(x,v,p), e=.06, r=wave.at(x,min(1,v+.004),{}), f=wave.at(x,max(0,v-.004),{});
    let ny=-(r.z-f.z), nz=r.y-f.y; const m=hypot(ny,nz) || 1; ny/=m; nz/=m;
    const ox=x, oy=q.y+ny*.5, oz=q.z+nz*.5; let lit=0;
    for (const [a,b,c] of [[0,0,0],[.05,.02,0],[-.05,-.02,0]]) lit+=open(ox,oy,oz,sx+a,sy+b,sz+c)/3;
    let sum=0; for (const [a,b,c] of rays) sum+=open(ox,oy,oz,a,b,c);
    let back=0; for (const [a,b,c] of fan) back+=meadow(ox,oy,oz,a,b*ny-c*nz,b*nz+c*ny);
    sun[j*NX+i]=lit; sky[j*NX+i]=sum/rays.length; glow[j*NX+i]=back/fan.length;
  }
  const read=(M,x,v)=>{ const u=clamp((x+HALF-.5)/(2*HALF-1),0,1)*(NX-1.001), w=clamp(v,0,1)*(NV-1.001), i=floor(u), j=floor(w), s=u-i, t=w-j, o=j*NX+i; return lerp(lerp(M[o],M[o+1],s),lerp(M[o+NX],M[o+NX+1],s),t); };
  return { sun:(x,v)=>smooth(.08,.92,read(sun,x,v)),sky:(x,v)=>.46+.54*read(sky,x,v),glow:(x,v)=>read(glow,x,v),block };
}
