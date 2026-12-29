// Local parts of the same walk. They share the player's pose, clock and
// input, and keep only their own scenery and encounters between visits.
export async function createWonders(ctx, modules) {
  const places=[];
  for (const [path,create] of Object.entries(modules)) {
    if(create===null) continue; // An archived wonder may still have a direct start.
    const feature=await create(ctx);
    places.push({name:path.split('/').at(-2),feature});
  }
  const all=places.map(item=>item.feature);
  const paths=all.filter(feature=>feature.move);
  let riding;

  function reset(retry=false) {
    riding=undefined;
    ctx.player.scale=1;
    for (const feature of all) feature.reset?.(retry);
  }
  reset();

  return {
    reset,
    move(player,side,forward,dt,attacking,bob) {
      for (const feature of paths) {
        if (feature.move(player,side,forward,dt,attacking,bob)) {
          if (!riding) ctx.footing.release();
          riding=feature;
          return;
        }
      }
      riding=undefined;
      ctx.footing.move(player,side,forward,dt,attacking,bob);
    },
    jump() {
      if (!riding?.jump?.()) ctx.footing.jump();
    },
    get inside() { return all.some(feature=>feature.inside); },
    outside(p) {
      for (const feature of all) {
        const safe=feature.outside?.(p);
        if (safe) return safe;
      }
      return p;
    },
    flight() {
      ctx.player.scale=1;
      riding=undefined;
      for (const feature of all) feature.flight?.();
    },
    update(dt) { for (const feature of all) feature.update?.(dt); },
    view(time,dt,camera) { for (const feature of all) feature.view?.(time,dt,camera); },
    state() { return Object.fromEntries(places.map(({name,feature})=>[name,feature.state?.()])); },
    dispose() { for (const feature of all) feature.dispose?.(); }
  };
}
