import { createHunt } from './behavior.js';
import { animateRat } from './motion.js';

export function createRat(ctx, spawn) {
  const { player } = ctx;
  const { root } = spawn;
  const motion = createHunt(ctx,spawn);
  const { target } = motion;
  const { pose, dispose } = animateRat(ctx,spawn,motion);

  function update(dt) {
    const d=Math.hypot(player.x-target.x,player.z-target.z);
    const settled = !target.hp && motion.age>1.3;
    root.visible=d<(spawn.camp?25:19) && (!settled || d<8) && spawn.hp!==0;
    if (spawn.coverage) spawn.coverage.value=1-Math.max(0,Math.min(1,(d-20)/5));
    if (!root.visible && !target.engaged) return;
    if (dt>0 && !settled) motion.update(dt);
    if (dt>0 && root.visible && !settled) pose(dt,d);
  }
  function reset() {
    motion.reset();
    pose(0,Math.hypot(player.x-target.x,player.z-target.z));
    update(0);
  }
  function state() {
    const {id,x,y,z,hp,engaged,state}=target;
    return {id,x,y,z,hp,engaged,state,visible:root.visible,age:motion.age,
      yaw:motion.yaw,speed:motion.speed,lift:motion.lift};
  }
  reset();
  return { target,update,reset,state,dispose };
}
