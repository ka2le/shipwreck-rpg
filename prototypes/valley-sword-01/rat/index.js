import { createHunt } from './behavior.js';
import { animateRat } from './motion.js';
import { farther } from '../../../game/wildlife/distant.js';
import { animalTime } from '../../../game/wildlife/pursuit.js';

export function createRat(ctx, spawn) {
  const { player } = ctx;
  const { root } = spawn;
  const motion = createHunt(ctx,spawn);
  const { target } = motion;
  const { pose, dispose } = animateRat(ctx,spawn,motion);
  const far = spawn.steps && farther(root,spawn.steps);

  function update(dt) {
    dt=animalTime(target,dt);
    const d=Math.hypot(player.x-target.x,player.z-target.z);
    const settled = !target.hp && motion.age>1.3;
    // In open country a carcass can be made out from halfway as far as a live rat.
    const reach=spawn.sight ? spawn.sight*(settled ? .5 : 1) : spawn.camp?25:19;
    root.visible=d<reach && (!settled || spawn.sight || d<8) && spawn.hp!==0;
    if (spawn.coverage) spawn.coverage.value=1-Math.max(0,Math.min(1,spawn.sight ? (d/reach-.78)/.22 : (d-20)/5));
    if (!root.visible && !target.engaged && !target.meal?.fallen) {
      if (dt>0 && spawn.hp!==0) motion.listen(dt);
      return;
    }
    if (far) far.at(d);
    if ((dt>0 || ctx.ring?.safe) && !settled) motion.update(dt);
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
  return { target,update,reset,state,dispose() { far?.dispose(); dispose(); } };
}
