import { lerp } from '../../../valley-01/util.js';

// Keep the encounter, its entrance and the line between them free of new trunks,
// tall ice and boulders. Smaller plants can still grow around the entrance.
export function reserveClearings(clearings) {
  const places=[];
  for (const {x,z,r,start,kind} of clearings) {
    places.push({x,z,r:kind==='snowkeel' ? Math.max(r,19) : r});
    if (!start) continue;
    const n=Math.max(1,Math.ceil(Math.hypot(start.x-x,start.z-z)/2));
    for (let i=1;i<=n;i++) places.push({x:lerp(x,start.x,i/n),z:lerp(z,start.z,i/n),r:1.75});
  }
  // Asked tens of thousands of times, so look only at what is registered nearby.
  const S=32, M=5, cells=new Map(), key=(i,j)=>i*4096+j, { floor }=Math;
  for (const p of places) for (let i=floor((p.x-p.r-M)/S);i<=floor((p.x+p.r+M)/S);i++) for (let j=floor((p.z-p.r-M)/S);j<=floor((p.z+p.r+M)/S);j++) {
    const k=key(i,j); if (cells.has(k)) cells.get(k).push(p); else cells.set(k,[p]);
  }
  const reserved=(x,z,r)=>{
    const list=r>M ? places : cells.get(key(floor(x/S),floor(z/S)));
    return !!list && list.some(p=>(x-p.x)**2+(z-p.z)**2<(r+p.r)**2);
  };
  // Metres to a protected edge, for blending back into the original ground.
  reserved.margin=(x,z)=>{
    const list=cells.get(key(floor(x/S),floor(z/S)));
    let d=M;
    if (list) for (const p of list) d=Math.min(d,Math.hypot(x-p.x,z-p.z)-p.r);
    return d;
  };
  return reserved;
}
