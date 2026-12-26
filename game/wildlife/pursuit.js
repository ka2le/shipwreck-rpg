// A hunter will leave its feeding patch in the open valley. It can follow
// a little farther than it can spot a new visitor, but a missed attack
// cannot pull it indefinitely away from its home.
export function canPursue(ctx, animal, home, sight, limit, alerted) {
  const {player}=ctx;
  const range=alerted ? limit : sight;
  return ctx.fullWorld && ctx.hostile() &&
    Math.hypot(player.x-home.x,player.z-home.z)<limit &&
    Math.hypot(player.x-animal.x,player.z-animal.z)<range &&
    ctx.clearPath(animal.x,animal.z,player.x,player.z);
}
