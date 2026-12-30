import { MathUtils } from 'three';
import { inGrove, release } from '../../prototypes/living-grove-01/wildlife/index.js';
import { bearing } from '../../prototypes/valley-sword-01/sword/combat.js';
import { plantSnow } from './snow.js';
import { farther } from './distant.js';
import { arrive } from './arrive.js';
import { animalTime } from './pursuit.js';
import { anticipate } from './anticipation.js';

// Stream habitats ahead of the walker. Families stay until they are left far
// behind. Whoever returns after that finds the survivors at home, with the
// wounds they had, and the dead where they lived.
// reach is how many metres away they are still drawn. In open country it is
// { view, steps } with the distances where a thinned copy of the model takes over.
export function hollowWildlife(ctx, sites, load, reach = 42) {
  const {view, steps} = typeof reach === 'number' ? {view: reach} : reach;
  const open = !!steps, band = open ? view*.24 : 8, close = Math.min(view, 42);
  const {player, targets, obstacles, scene, forest} = ctx;
  const families = [], memory = new Map();
  const waiting = new Set(sites);
  const forecast = reach.anticipate && open ? anticipate(player,view+16,build,releaseActor) : null;
  let snare = 0, disposed = false, arriving = 0, rested = 0, ox, oz;

  function hurt(hit) {
    if (!hostile()) return 'miss';
    const result = ctx.hurt(hit);
    if (result === 'hit' && hit.snare) snare = Math.min(1, hit.snare);
    return result;
  }
  const hostile = () => ctx.active() && !ctx.apart && player.hp > 0 && !ctx.bites?.captured && !ctx.ring?.safe;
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

  async function build(habitat, cancelled) {
    const {creatures, models} = await import('./creatures.js');
    const {kind} = habitat;
    if (disposed || cancelled?.()) return;
    const model = models[kind] && (await load(models[kind])).scene;
    if (cancelled?.()) { if(model) release(model); return; }
    const graft = await ctx.world?.habitatTree?.(kind);
    if (disposed || cancelled?.()) { if(model) release(model); return; }
    const snow = plantSnow(habitat, ctx.height, ctx.quality);
    const height = snow?.height ?? ctx.height;
    const site = habitat.ground(height);
    const actor = creatures[kind]({...ctx, height, hostile, hurt, call, snow, graft, sight: open ? 2 : 1, [kind]:model}, site);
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
      if (open && !cancelled?.()) await arrive(actor.root, ctx, cancelled);
    } catch (error) {
      releaseActor(actor);
      throw error;
    }
    if (disposed || cancelled?.()) return releaseActor(actor);
    return {actor,site,coverage,habitat};
  }

  async function populate(habitat) {
    const candidate=forecast?.take(habitat);
    const ready=(candidate && await candidate) || (!disposed && await build(habitat));
    if (!ready) return;
    const {actor,site,coverage}=ready;
    if (disposed) return releaseActor(actor);
    actor.reset();
    memory.get(habitat.id)?.forEach((hp,i) => { actor.targets[i].hp = hp; });
    targets.push(...actor.targets);
    obstacles.push(...(actor.obstacles ?? []));
    const family = {habitat, site, actor, coverage, elapsed: 0, far: open && farther(actor.root, steps)};
    families.push(family);
    tick(family, 0);
  }

  // Those close by arrive together, before the walk goes on if need be. The rest
  // follow one at a time, nearest first, so that none of them costs a stumble. Where
  // somebody stops for a while in peace, those further on make use of the time.
  function prepare(walking=false) {
    let batch = [], next, gap = view + (rested > .6 ? 44 : 16);
    for (const site of waiting) {
      const d = distance(site);
      if (d <= close + 16) batch.push(site);
      else if (d < gap) { next = site; gap = d; }
    }
    if (!batch.length) {
      if (arriving) return;
      if (!next) {
        if (walking) forecast?.look(waiting);
        return;
      }
      batch = [next];
    }
    return Promise.all(batch.map(site => {
      waiting.delete(site);
      const habitat = site.settle ? site.settle() : site;
      if (!habitat) return; // nowhere to live there
      arriving++;
      return populate(habitat).catch(error => {
        throw Object.assign(error, {model:site.name});
      }).finally(() => { arriving--; });
    }));
  }

  function tick(family, dt) {
    const {site, actor, coverage, far} = family;
    // Hunters can follow footsteps across several streaming boundaries.
    // Their original feeding ground is no longer a useful point of reference.
    const d = distance(actor.anchor ?? site);
    // Detach distant rigs so Three also skips updating their bone matrices.
    if (d >= view) {
      if (actor.root.parent) actor.root.removeFromParent();
      return;
    }
    if (!actor.root.parent) scene.add(actor.root);
    coverage.value = 1 - MathUtils.smoothstep(d, view - band, view);
    if (far) far.at(d);
    family.elapsed += dt;
    // In open country a stride can be made out from far off, and ten poses a second look like shivering there.
    const rest = !open ? .1 : d > 90 ? .13 : d > 60 ? .06 : .03;
    if (d > (actor.activeRadius ?? (open ? 36 : 13)) && family.elapsed < rest && dt && !actor.targets.some(t=>t.engaged)) return;
    // Bands and flocks set each member's pace independently.
    const time=actor.targets.length===1 && !actor.members ? animalTime(actor.targets[0],family.elapsed) : family.elapsed;
    // Even a frozen shooter must withdraw a projectile on entry.
    if(time || !dt || ctx.ring?.safe) actor.update(time);
    family.elapsed = 0;
  }

  // A walk through the whole valley passes far more animals than a phone can hold.
  function forget(family) {
    const {habitat, actor, far} = family;
    families.splice(families.indexOf(family), 1);
    memory.set(habitat.id, actor.targets.map(t => t.hp));
    for (const [list, own] of [[targets, actor.targets], [obstacles, actor.obstacles ?? []]])
      for (const one of own) if (list.includes(one)) list.splice(list.indexOf(one), 1);
    if (far) far.dispose();
    releaseActor(actor);
    waiting.add(habitat);
  }

  function update(dt) {
    rested = player.x === ox && player.z === oz && !targets.some(t => t.engaged) ? rested + dt : 0;
    ox = player.x; oz = player.z;
    forecast?.update(dt);
    if (waiting.size) prepare(dt>0)?.catch(error => ctx.fail(error, error.model));
    snare = ctx.ring?.safe ? 0 : Math.max(0, snare - dt);
    const left = families.find(({site, actor}) => distance(actor.anchor ?? site) > view + 50);
    if (left) forget(left);
    for (const family of families) tick(family, dt);
  }

  return {
    prepare, update, forecast:forecast?.stats,
    get pace() { return snare > 0 ? .24 : 1; },
    get count() { return families.length; },
    reset(retry) {
      forecast?.cancel();
      snare = 0;
      if (!retry) memory.clear();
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
    models: () => families.filter(f => f.far).map(({site, far}) => ({id: site.id, step: far.step, parts: far.count()})),
    dispose() {
      forecast?.cancel();
      disposed = true;
      for (const {actor, far} of families) { if (far) far.dispose(); releaseActor(actor); }
    }
  };
}
