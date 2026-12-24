import { MathUtils } from 'three';
import { inGrove, release } from '../../prototypes/living-grove-01/wildlife/index.js';
import { plantSnow } from './snow.js';

// Leave the first grove's startup budget to its own residents. In the
// clearing we await prepare() before Enter so every family can be studied.
export function hollowWildlife(ctx, sites, load) {
  const {player, targets, obstacles, scene} = ctx;
  const families = [];
  let snare = 0, loading, disposed = false;

  function hurt(hit) {
    if (!hostile()) return 'miss';
    const result = ctx.hurt(hit);
    if (result === 'hit' && hit.snare) snare = Math.min(1, hit.snare);
    return result;
  }
  const hostile = () => ctx.active() && player.hp > 0 && !ctx.bites?.captured;
  const distance = site => Math.hypot(player.x-site.x, player.z-site.z);
  const nearby = () => sites.some(site => distance(site) < 92);

  async function populate() {
    const {creatures, barkjawUrl} = await import('./creatures.js');
    const {scene: barkjaw} = await load(barkjawUrl).catch(error => {
      throw Object.assign(error, {model:'Barkjaw'});
    });
    if (disposed) return release(barkjaw);
    for (const habitat of sites) {
      const snow = plantSnow(habitat, ctx.height, ctx.quality);
      const height = snow?.height ?? ctx.height;
      const site = habitat.ground(height);
      const actor = creatures[site.kind]({...ctx, height, hostile, hurt, barkjaw, snow}, site);
      if (snow) actor.root.add(snow.root);
      const coverage = {value: 1};
      const surfaces = new Set();
      actor.root.traverse(mesh => {
        if (!mesh.isMesh) return;
        for (const mat of [mesh.material].flat()) {
          if (!mat.isMeshStandardMaterial) continue;
          mesh.receiveShadow = true;
          if (surfaces.has(mat)) continue;
          surfaces.add(mat);
          inGrove(mat, ctx.shared, coverage);
        }
      });
      actor.reset();
      scene.add(actor.root);
      targets.push(...actor.targets);
      obstacles.push(...(actor.obstacles ?? []));
      families.push({site, actor, coverage});
    }
    await Promise.all(families.map(({actor}) => actor.ready));
    if (!disposed) update(0);
  }

  function prepare() {
    if (!nearby()) return;
    return loading ??= populate();
  }

  function update(dt) {
    if (!loading) prepare()?.catch(error => ctx.fail(error, error.model ?? 'Hollow wildlife'));
    snare = Math.max(0, snare - dt);
    for (const {site, actor, coverage} of families) {
      const d = distance(site);
      coverage.value = 1 - MathUtils.smoothstep(d, 31, 42);
      actor.root.visible = d < 42;
      if (actor.root.visible) actor.update(dt);
    }
  }

  return {
    prepare, update,
    get pace() { return snare > 0 ? .24 : 1; },
    reset(retry) {
      snare = 0;
      for (const {actor} of families) {
        const hp = actor.targets.map(t => t.hp);
        actor.reset();
        if (retry) actor.targets.forEach((t,i) => { t.hp = hp[i]; });
        actor.update(0);
      }
    },
    state: () => families.map(({site, actor}) => ({
      id: site.id, x: site.x, z: site.z, ...actor.state()
    })),
    dispose() {
      disposed = true;
      for (const {actor} of families) {
        actor.dispose?.();
        release(actor.root);
      }
    }
  };
}
