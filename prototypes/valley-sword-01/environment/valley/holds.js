// The tops of loose stones, columns, logs and roots. To an animal, or to a tree, such a thing is a circle to walk
// round. Somebody who climbs also has to know how high it is, and where above the plan its rock begins and ends.
// A shape is only measured when the feet first come near it.
import { X, Y, Z, sheet } from './crag.js';

const { abs, ceil, floor, hypot, max, min, sqrt }=Math;
const CELL=3, HEAD=1.75, STEP=.42, NONE=-Infinity;

export function createHolds() {
  const cells=new Map(), items=[], key=(i,j)=>(i+2048)*8192+j+4096, sizes=new WeakMap();
  // reach is as far as the shape may stretch over the plan. mine tells which circles stand for it.
  function add(x,z,reach,make,mine) {
    const o={ x,z,reach,make,mine,shape:null };
    items.push(o);
    for (let i=floor((x-reach)/CELL); i<=floor((x+reach)/CELL); i++) for (let j=floor((z-reach)/CELL); j<=floor((z+reach)/CELL); j++) {
      const k=key(i,j), list=cells.get(k); if (list) list.push(o); else cells.set(k,[o]);
    }
    return o;
  }
  // Calls visit(top,base) for every shape over one spot.
  function each(x,z,visit) {
    const list=cells.get(key(floor(x/CELL),floor(z/CELL)));
    if (!list) return;
    for (const o of list) {
      if (abs(x-o.x)>o.reach || abs(z-o.z)>o.reach) continue;
      const s=o.shape ??= o.make(), top=s.top(x,z);
      if (top>NONE && visit(top,s.base ? s.base(x,z) : NONE)) return;
    }
  }
  let best, limit, feet, shut;
  const highest=top=>{ if (top<=limit && top>best) best=top; };
  const wall=(top,base)=>top>feet+STEP && base<feet+HEAD && (shut=true);

  // A stone drawn as one instance: its model and the 16 numbers of its matrix.
  function stone(geometry,matrix,at=0) {
    const M=matrix, x=M[at+12], z=M[at+14];
    let size=sizes.get(geometry);
    if (!size) { geometry.boundingSphere ?? geometry.computeBoundingSphere(); const { center:c,radius }=geometry.boundingSphere; sizes.set(geometry,size=c.length()+radius); }
    const scale=max(hypot(M[at],M[at+1],M[at+2]),hypot(M[at+4],M[at+5],M[at+6]),hypot(M[at+8],M[at+9],M[at+10]));
    const own=Array.prototype.slice.call(M,at,at+16);
    return add(x,z,size*scale,()=>relief(geometry,own),c=>abs(c.x-x)<.004 && abs(c.z-z)<.004);
  }
  // Something long and round: points [x,y,z,radius] along its middle.
  function limb(points) {
    let x0=1e9, x1=-1e9, z0=1e9, z1=-1e9;
    for (const [x,,z,r] of points) { x0=min(x0,x-r); x1=max(x1,x+r); z0=min(z0,z-r); z1=max(z1,z+r); }
    const over=(x,z,to)=>{
      let y=to>0 ? NONE : Infinity;
      for (let i=1; i<points.length; i++) {
        const [ax,ay,az,ar]=points[i-1], [bx,by,bz,br]=points[i], dx=bx-ax, dz=bz-az;
        const t=max(0,min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1))), r=ar+(br-ar)*t, d2=(x-ax-dx*t)**2+(z-az-dz*t)**2;
        if (d2<r*r) { const h=ay+(by-ay)*t+to*sqrt(r*r-d2); y=to>0 ? max(y,h) : min(y,h); }
      }
      return y;
    };
    return add((x0+x1)/2,(z0+z1)/2,max(x1-x0,z1-z0)/2,()=>({ top:(x,z)=>over(x,z,1),base:(x,z)=>over(x,z,-1) }));
  }
  // A whole outcrop in one mesh, solid from its top down.
  function rock(geometry) {
    geometry.boundingBox ?? geometry.computeBoundingBox();
    const { min:a,max:b }=geometry.boundingBox, top=sheet({ position:geometry.attributes.position,index:geometry.index },[X,Z,Y]);
    return add((a.x+b.x)/2,(a.z+b.z)/2,max(b.x-a.x,b.z-a.z)/2,()=>({ top }),c=>!c.tree && top(c.x,c.z)>NONE);
  }
  // Planks that lean over the ground: as thick as told, with room below wherever they are high enough.
  function shell(geometry,thick) {
    geometry.boundingBox ?? geometry.computeBoundingBox();
    const { min:a,max:b }=geometry.boundingBox, faces={ position:geometry.attributes.position,index:geometry.index };
    const top=sheet(faces,[X,Z,Y]), low=sheet(faces,[X,Z,Y],-1);
    return add((a.x+b.x)/2,(a.z+b.z)/2,max(b.x-a.x,b.z-a.z)/2,()=>({ top,base:(x,z)=>low(x,z)-thick }),c=>!c.tree && hypot(c.x-(a.x+b.x)/2,c.z-(a.z+b.z)/2)<max(b.x-a.x,b.z-a.z));
  }
  return {
    stone, limb, rock, shell, all:items,
    get count() { return items.length; },
    // The highest top that is not above this.
    under(x,z,most) { best=NONE; limit=most; each(x,z,highest); return best; },
    // Does something stand here that is more than a step above the feet?
    blocks(x,z,at) { shut=false; feet=at; each(x,z,wall); return shut; },
    // From now on these circles hold a climber only as far as their shape is high.
    claim(circles) {
      for (const c of circles) if (!c.hold) for (const o of cells.get(key(floor(c.x/CELL),floor(c.z/CELL))) || []) if (o.mine?.(c)) { c.hold=true; break; }
    },
  };
}

// The upper and the lower side of a model, measured on a fine grid.
export function relief({ attributes:{ position:{ array:P } },index:{ array:I } },M) {
  const n=P.length/3, W=new Float32Array(n*3);
  let x0=1e9, x1=-1e9, z0=1e9, z1=-1e9;
  for (let i=0; i<n; i++) {
    const x=P[i*3], y=P[i*3+1], z=P[i*3+2], u=M[0]*x+M[4]*y+M[8]*z+M[12], w=M[2]*x+M[6]*y+M[10]*z+M[14];
    W[i*3]=u-M[12]; W[i*3+1]=M[1]*x+M[5]*y+M[9]*z+M[13]; W[i*3+2]=w-M[14];
    x0=min(x0,W[i*3]); x1=max(x1,W[i*3]); z0=min(z0,W[i*3+2]); z1=max(z1,W[i*3+2]);
  }
  const g=min(.15,max(.045,max(x1-x0,z1-z0)/60)), nx=ceil((x1-x0)/g)+1, nz=ceil((z1-z0)/g)+1;
  const high=new Float32Array(nx*nz).fill(NONE), low=new Float32Array(nx*nz).fill(NONE);
  for (let t=0; t<I.length; t+=3) {
    const a=I[t]*3, b=I[t+1]*3, c=I[t+2]*3, ax=W[a], az=W[a+2], bx=W[b]-ax, bz=W[b+2]-az, cx=W[c]-ax, cz=W[c+2]-az;
    const area=bx*cz-bz*cx; // below zero where the face looks up
    if (abs(area)<1e-9) continue;
    const i0=ceil((min(0,bx,cx)+ax-x0)/g-1e-6), i1=floor((max(0,bx,cx)+ax-x0)/g+1e-6), j0=ceil((min(0,bz,cz)+az-z0)/g-1e-6), j1=floor((max(0,bz,cz)+az-z0)/g+1e-6);
    for (let j=j0; j<=j1; j++) for (let i=i0; i<=i1; i++) {
      const u=x0+i*g-ax, v=z0+j*g-az, s=(u*cz-v*cx)/area, w=(bx*v-bz*u)/area;
      if (s<-1e-4 || w<-1e-4 || s+w>1.0002) continue;
      const o=j*nx+i, y=W[a+1]+s*(W[b+1]-W[a+1])+w*(W[c+1]-W[a+1]);
      if (area<0) high[o]=max(high[o],y); else low[o]=low[o]===NONE ? y : min(low[o],y);
    }
  }
  const at=(grid,x,z)=>{
    const u=(x-M[12]-x0)/g, v=(z-M[14]-z0)/g, i=floor(u), j=floor(v);
    if (i<0 || j<0 || i>=nx-1 || j>=nz-1) return NONE;
    const s=u-i, t=v-j, o=j*nx+i, a=grid[o], b=grid[o+1], c=grid[o+nx], d=grid[o+nx+1];
    const y=(a*(1-s)+b*s)*(1-t)+(c*(1-s)+d*s)*t;
    return y>NONE ? y : grid[o+(s>.5 ? 1 : 0)+(t>.5 ? nx : 0)]; // at the rim the nearest one speaks
  };
  return { top:(x,z)=>at(high,x,z),base:(x,z)=>at(low,x,z) };
}
