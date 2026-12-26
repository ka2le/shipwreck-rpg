// Feet and paws see the highest exposed part of a bench. The original
// terrain remains in use for the soil, the streams and their vegetation.
import * as THREE from 'three';

const {abs,hypot,max}=Math;
const STEP=.42, RADIUS=.25;

export function walkBeds(ground,beds) {
  const height=(x,z)=>max(ground.height(x,z),beds.height(x,z));
  const normal=(x,z,out=new THREE.Vector3(),e=.17)=>
    out.set(height(x-e,z)-height(x+e,z),2*e,height(x,z-e)-height(x,z+e)).normalize();

  // An upstand stops a shoulder and a sudden drop stops the leading foot.
  // Do not turn a broad, nearly level top into a single solid obstacle.
  function step(x,z,ox,oz) {
    if (!beds.nearby(x,z)) return true;
    const dx=x-ox, dz=z-oz, length=hypot(dx,dz);
    if (length<.00001) return true;
    const u=RADIUS*dx/length,v=RADIUS*dz/length;
    const ahead=beds.height(x+u,z+v);
    const left=beds.height(x+.5*u-v,z+.5*v+u), right=beds.height(x+.5*u+v,z+.5*v-u);
    const foot=beds.height(x,z), before=beds.height(ox,oz);
    if (max(foot,before,ahead,left,right)===-Infinity) return true;
    const old=max(ground.height(ox,oz),before), y=max(ground.height(x,z),foot);
    if (abs(y-old)>STEP || max(ahead,left,right)>y+STEP) return false;
    return y>ground.height(x,z) ? max(ahead,ground.height(x+u,z+v))>y-STEP : true;
  }
  function constrain(x,z,ox,oz) {
    const p=ground.constrain(x,z,ox,oz);
    if (!Number.isFinite(ox) || !Number.isFinite(oz)) return p;
    const dx=p.x-ox, dz=p.z-oz, n=Math.ceil(hypot(dx,dz)/.21);
    if (!n || n===1 && step(p.x,p.z,ox,oz)) return p;
    let X=ox,Z=oz;
    for (let i=1;i<=n;i++) {
      const tx=ox+dx*i/n, tz=oz+dz*i/n;
      if (step(tx,tz,X,Z)) { X=tx; Z=tz; continue; }
      // Try both tangents with a shorter stride, checking trees again.
      for (const sign of [-1,1]) {
        const q=ground.constrain(X+(dx-sign*dz)*.5/n,Z+(dz+sign*dx)*.5/n,X,Z);
        if ((q.x-X)*dx+(q.z-Z)*dz>0 && step(q.x,q.z,X,Z)) return q;
      }
      break;
    }
    return {x:X,z:Z};
  }
  function blocked(x,z,pad=0) {
    if (ground.blocked(x,z,pad)) return true;
    const r=max(RADIUS,pad);
    if (r<.6 && !beds.nearby(x,z)) return false;
    const y=height(x,z);
    for (let k=0;k<8;k++) {
      const a=k*Math.PI/4, u=x+r*Math.cos(a), v=z+r*Math.sin(a);
      if (beds.height(u,v)>y+STEP) return true;
    }
    return false;
  }
  return {...ground,beds,height,normal,constrain,blocked};
}
