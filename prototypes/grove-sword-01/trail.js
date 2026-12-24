import { advance, startPose } from '../../shared/walk.js';

// Keep the first feeding site beyond the drooping branches. The animals at
// the fork and the pool guard the long route. The west ridge is for the four.
export const nests = [
  [-1.25, -4.3], [1.6, -18.6], [3.8, -24.4], [6.9, -36.8],
  [1, -51], [4.1, -53.1], [-9.7, -67.7]
];
export const remains = [
  [-.75, -.9], [.95, -13.1], [1.1, -23.6], [4.25, -33.2],
  [7.6, -44.9], [1.65, -50.2], [-3.35, -54.4], [-8.7, -68.9]
];

export function groundPoint(world, [px,pz]) {
  const {x,z}=world.constrain(px,pz);
  return {x,z,y:world.height(x,z)};
}

// The terrain solver includes clearance for shoulders. A grazing cut can
// slip past a root. A blade or bite cannot reach straight through a trunk.
export function clearPath(world,x,z,tx,tz) {
  const n=Math.ceil(Math.hypot(tx-x,tz-z)/.26);
  for(let i=1;i<n;i++) {
    const u=x+(tx-x)*i/n, v=z+(tz-z)*i/n;
    const point=world.constrain(u,v);
    if((point.x-u)**2+(point.z-v)**2>.32**2) return false;
  }
  return true;
}

export function walker(world,targets) {
  const bounds={
    height:world.height,
    constrain(x,z,ox,oz) {
      for (const t of targets) {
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
    reset(p,start) {
      Object.assign(p,startPose(world,start),{hp:100,maxHp:100});
      step=0;
      trace.length=0;
      this.record(p);
    }
  };
}
