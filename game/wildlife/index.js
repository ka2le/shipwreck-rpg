import { MathUtils } from 'three';
import { inGrove, release } from '../../prototypes/living-grove-01/wildlife/index.js';
import { bearing } from '../../prototypes/valley-sword-01/sword/combat.js';
import { plantSnow } from './snow.js';

// Stream habitats ahead of the walker. Keep visited families so returning
// along a trail preserves wounds, deaths and the position of each animal.
export function hollowWildlife(ctx, sites, load, view = 42) {
  const {player, targets, obstacles, scene, forest} = ctx;
  const families = [];
  const waiting = new Set(sites);
  let snare = 0, disposed = false;

  function hurt(hit) {
    if (!hostile()) return 'miss';
    const result = ctx.hurt(hit);
    if (result === 'hit' && hit.snare) snare = Math.min(1, hit.snare);
    return result;
  }
  const hostile = () => ctx.active() && player.hp > 0 && !ctx.bites?.captured;
  const distance = site => Math.hypot(player.x-site.x, player.z-site.z);

  function call(bird) {
    if (!forest?.ctx || forest.muted) return;
    const level = 1 - distance(bird)/17;
    if (level <= 0) return;
    const pan = Math.sin(bearing(player, bird));
    forest.sound(true, pan, 0, .14, 1670, 3180, .079*level);
    forest.sound(true, pan, .15, .22, 3030, 1880, .085*level);
  }

  function releaseActor(actor) {
    actor.dispose?.();
    release(actor.root);
  }

  async function populate(habitat) {
    const {creatures, models} = await import('./creatures.js');
    const {kind} = habitat;
    if (disposed) return;
    const model = models[kind] && (await load(models[kind])).scene;
    if (disposed) return release(model);
    const snow = plantSnow(habitat, ctx.height, ctx.quality);
    const height = snow?.height ?? ctx.height;
    const site = habitat.ground(height);
    const actor = creatures[kind]({...ctx, height, hostile, hurt, call, snow, [kind]:model}, site);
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
    try {
      await actor.ready;
    } catch (error) {
      releaseActor(actor);
      throw error;
    }
    if (disposed) return releaseActor(actor);
    actor.reset();
    targets.push(...actor.targets);
    obstacles.push(...(actor.obstacles ?? []));
    const family = {site, actor, coverage, elapsed: 0};
    families.push(family);
    tick(family, 0);
  }

  function prepare() {
    let batch;
    for (const site of waiting) {
      if (distance(site) > view + 16) continue;
      waiting.delete(site);
      batch ??= [];
      batch.push(populate(site).catch(error => {
        throw Object.assign(error, {model:site.name});
      }));
    }
    if (batch) return Promise.all(batch);
  }

  function tick(family, dt) {
    const {site, actor, coverage} = family;
    // Hunters can follow footsteps across several streaming boundaries.
    // Their original feeding ground is no longer a useful point of reference.
    const d = distance(actor.anchor ?? site);
    // Detach distant rigs so Three also skips updating their bone matrices.
    if (d >= view) {
      if (actor.root.parent) actor.root.removeFromParent();
      return;
    }
    if (!actor.root.parent) scene.add(actor.root);
    coverage.value = 1 - MathUtils.smoothstep(d, view - 8, view);
    family.elapsed += dt;
    if (d > (actor.activeRadius ?? 13) && family.elapsed < .1 && dt && !actor.targets.some(t=>t.engaged)) return;
    actor.update(family.elapsed);
    family.elapsed = 0;
  }

  function update(dt) {
    if (waiting.size) prepare()?.catch(error => ctx.fail(error, error.model));
    snare = Math.max(0, snare - dt);
    for (const family of families) tick(family, dt);
  }

  return {
    prepare, update,
    get pace() { return snare > 0 ? .24 : 1; },
    reset(retry) {
      snare = 0;
      for (const family of families) {
        const {actor} = family;
        family.elapsed = 0;
        const hp = actor.targets.map(t => t.hp);
        actor.reset();
        if (retry) actor.targets.forEach((t,i) => { t.hp = hp[i]; });
        tick(family, 0);
      }
    },
    state: () => families.map(({site, actor}) => ({
      id: site.id, x: site.x, z: site.z, ...actor.state()
    })),
    dispose() {
      disposed = true;
      for (const {actor} of families) releaseActor(actor);
    }
  };
}
