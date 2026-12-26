import {MathUtils} from 'three';
import {pose} from './motion.js';

const {sin,cos,hypot,atan2,min,max}=Math;
const {clamp,damp}=MathUtils;

export const delta=a=>atan2(sin(a),cos(a));
export const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
export const facing=(a,b)=>atan2(b.x-a.x,b.z-a.z);
export const along=(a,angle,d)=>({x:a.x+sin(angle)*d,z:a.z+cos(angle)*d});

// Rest the moved body on its slope, pose it, and place the volume that the
// sword and the walker collide with. The study and the hunt share this.
export function settle({player,height},{model,wake,target},b,from,dt) {
  if(dt) {
    b.flinch=max(0,b.flinch-dt*3.12);
    b.speed=hypot(b.x-from.x,b.z-from.z)/dt;
    b.phase+=dt*(4.8+min(5.3,b.speed*1.63));
    b.turn=damp(b.turn,clamp((b.yaw-from.yaw)/dt,-1.8,1.8),9,dt);
  }
  b.ground=height(b.x,b.z);
  const lean=b.lean||.24;
  const fore=along(b,b.yaw,.92),right=along(b,b.yaw+Math.PI/2,.92);
  b.pitch=clamp(atan2(b.ground-height(fore.x,fore.z),.92),-lean,lean);
  b.roll=clamp(atan2(height(right.x,right.z)-b.ground,.92),-lean,lean);
  pose(model,b,dt);
  model.mesh.visible=b.state!=='dead'||b.age<4;
  wake.update(b,dt);

  const projection=(player.x-b.x)*sin(b.yaw)+(player.z-b.z)*cos(b.yaw);
  const contact=along(b,b.yaw,clamp(projection,-.42,.65));
  target.x=contact.x; target.z=contact.z;
  target.y=b.ground+max(.14,.485+b.depth);
  target.radius=b.depth<-.67 ? .14 : .57;
  target.bodyRadius=b.depth<-.46 || !target.hp || b.state==='lunge'?0:.534;
}
