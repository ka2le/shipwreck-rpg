import { advance, startPose } from '../../shared/walk.js';

// One fish per pack. Leave the fork, waterfall and the way past the clutch clear.
// Three octo-rats are the easiest fight there is, so nobody else lives up here.
const feedingSites = [
  {fish:[-1.05,-3.2], dens:[[-1,-6.8],[-3.4,-3.35],[.75,-4.75]]},
  {fish:[-9.1,-40.7], dens:[[-9.3,-38.4],[-6.25,-40.4],[-10.05,-43]]},
  {fish:[3.15,-51.8], dens:[[1,-51],[4.1,-53.1],[2.3,-54.4]]}
];
export const nests = feedingSites.flatMap(site=>site.dens);
export const remains = feedingSites.map(site=>site.fish);

export function groundPoint(world, [px,pz]) {
  const {x,z}=world.constrain(px,pz);
  return {x,z,y:world.height(x,z)};
}

// The terrain solver includes clearance for shoulders. A grazing cut can
// slip past a root. A blade or bite cannot reach straight through a trunk.
// The same for somebody who stands on a stone at x,z. The stone itself is not in the way of a blow, up or down,
// unless it is so high that nobody reaches.
export function clearFrom(world,feet,x,z,tx,tz) {
  const { holds }=world.land, on=(u,v)=>holds.under(u,v,feet+.3)-world.height(u,v);
  let rise=on(x,z), d=0;
  if (rise<.3) return clearPath(world,x,z,tx,tz);
  if (rise>2.4) return false;
  const far=Math.hypot(tx-x,tz-z);
  while (rise>=.3) {
    d+=.2;
    if (d>=far) return true;
    rise=on(x+(tx-x)*d/far,z+(tz-z)*d/far);
  }
  d+=.36; // the ground right beside it is closed to feet as well
  return d>=far || clearPath(world,x+(tx-x)*d/far,z+(tz-z)*d/far,tx,tz);
}

export function clearPath(world,x,z,tx,tz) {
  const distance=Math.hypot(tx-x,tz-z), n=Math.ceil(distance/.26);
  const beds=world.land?.beds || world.beds;
  let low,rise;
  // A cliff lip can fall inside the last sample. Check close strikes in
  // both directions, allowing a stride uphill but no biting up a wall.
  if (beds && distance<4 && (beds.nearby(x,z)||beds.nearby(tx,tz))) {
    low=world.height(x,z);
    const dy=world.height(tx,tz)-low;
    if (Math.abs(dy)>1.15+.55*distance) return false;
    rise=dy/(n||1);
  }
  for(let i=1;i<n;i++) {
    const u=x+(tx-x)*i/n, v=z+(tz-z)*i/n;
    if (beds?.nearby(u,v)) {
      if (low===undefined) {
        low=world.height(x,z);
        rise=(world.height(tx,tz)-low)/n;
      }
      if (beds.height(u,v)>low+i*rise+.86) return false;
    }
    const point=world.constrain(u,v);
    if((point.x-u)**2+(point.z-v)**2>.32**2) return false;
  }
  return true;
}

export function walker(world,targets,obstacles=[]) {
  const groups=[targets,obstacles];
  const bounds={
    height:world.height,
    constrain(x,z,ox,oz) {
      for (const group of groups) for (const t of group) {
        if(t.hp<=0 || t.bodyRadius===0) continue;
        const dx=x-t.x,dz=z-t.z;
        const r=(t.bodyRadius??.28)+.27;
        if(dx*dx+dz*dz>=r*r) continue;
        const d=Math.hypot(dx,dz);
        x=t.x+(d>1e-5?dx*r/d:r);
        z=t.z+(d>1e-5?dz*r/d:0);
      }
      return world.constrain(x,z,ox,oz);
    }
  };
  return (pose,side,forward,dt,attacking,bob)=>{
    const pace=5.1*(attacking ? .84 : 1)*(forward<0 ? .82 : 1);
    return advance(pose,bounds,side,forward,dt,bob,pace,side||forward?13:16);
  };
}

// Retry from a place the player actually stood before this fight, even on
// the return trip. Resetting with R always takes the player back to the start.
export function retreat(world) {
  let step=0;
  const trace=[];
  return {
    record(p) {
      if(p.walked<step) return;
      step=p.walked+.75;
      trace.push({x:p.x,z:p.z,yaw:p.yaw,pitch:p.pitch});
      if(trace.length>48) trace.shift();
    },
    retry(p) {
      for(let i=trace.length-1;i>=0;i--) {
        const place=trace[i],dx=place.x-p.x,dz=place.z-p.z;
        if(dx*dx+dz*dz<9*9) continue;
        return {...place,yaw:Math.atan2(dx,dz),pitch:-.14};
      }
      return trace[0] || world.spawn;
    },
    resume(p) {
      step=0;
      trace.length=0;
      this.record(p);
    },
    reset(p,start) {
      Object.assign(p,startPose(world,start),{hp:100,maxHp:100});
      this.resume(p);
    }
  };
}
