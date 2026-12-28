import { distance } from '../tiny/place.js';
import { guardGarden } from './guard.js';
import { shells } from './shell.js';

export function create(ctx) {
  const nest=guardGarden(ctx);
  let art;
  return {
    reset:nest.reset,
    update:nest.update,
    state:nest.state,
    view() {
      const near=distance(ctx.player.x,ctx.player.z)<14;
      if(near && !art) art=shells(ctx,nest.bugs);
      art?.view(near);
    },
    dispose() {
      nest.dispose();
      art?.dispose();
    }
  };
}
