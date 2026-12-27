import {registerHooks} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Noise} from '../../valley-01/util.js';
import {makeTerrain} from '../../valley-01/terrain.js';
import {lowerTerrain} from '../environment/terrain.js';
import {openValley} from '../environment/valley/roam.js';
import {finish} from '../environment/valley/land.js';
import {TRAILS} from '../environment/valley/geography.js';
import {worldSites} from '../routes.js';
import {createGear} from '../sword/gear.js';

// The soft lights are painted on a canvas, and the models of the animals are not needed here.
globalThis.document ??= {createElement: () => ({getContext: () => ({createRadialGradient: () => ({addColorStop() {}}), fillRect() {}})})};
const hook = registerHooks({load: (url, context, next) => url.endsWith('.glb?url') ? {format: 'module', shortCircuit: true, source: 'export default ""'} : next(url, context)});
const {createFinds} = await import('./index.js').finally(() => hook.deregister());

const noise = Noise(17653), {terrain} = finish(openValley(noise, lowerTerrain(makeTerrain(noise))));
const shared = Object.fromEntries(['uNoise', 'uSunDir', 'uFogCool', 'uFogWarm', 'uFogP', 'uTime'].map(k => [k, {value: null}]));
const {hypot, atan2} = Math;

// The valley with everything that is hidden in it, and hands that do at once what sword/moments.js plays out.
function valley(gear = createGear()) {
  const scene = new T.Scene(), player = {x: 0, y: 0, z: 0, yaw: 0, pitch: 0, hp: 100}, heard = [];
  scene.add(new T.DirectionalLight());
  const sword = {
    busy: false, attacking: false, replica: () => new T.Group(), sound: name => heard.push(name), call: id => heard.push('call ' + id),
    draw(site) { assert.ok(site.hilt().at.distanceTo(new T.Vector3(player.x, player.y, player.z)) < 1.6); site.strain(1, 1); site.free(); gear.take('sword'); },
    set(id, from) { assert.ok(from.at.distanceTo(new T.Vector3(player.x, player.y, player.z)) < 4.5, id + ' comes from far away'); gear.take(id); }
  };
  const ctx = {scene, player, gear, sword, shared, tex: {rock: null, plants: null}, height: terrain.height, constrain: terrain.constrain, quality: 'phone'};
  const finds = createFinds(ctx), place = id => finds.places.find(p => p.id === id);
  const live = (seconds, dt = 1 / 30) => { for (let t = 0; t < seconds; t += dt) finds.update(dt); };
  // Stands so many metres from it, on the side it can be reached from, and looks at it.
  const stand = (id, d, way = 0, lift = 0) => {
    const p = place(id);
    player.x = p.x + Math.sin(way) * d;
    player.z = p.z + Math.cos(way) * d;
    player.y = (lift ? p.y : terrain.height(player.x, player.z)) + 1.62;
    player.yaw = atan2(-(p.x - player.x), -(p.z - player.z));
  };
  return {scene, player, gear, sword, finds, place, live, stand, heard};
}

test('whoever walks past does not take anything, whoever reaches for it does', () => {
  const {gear, live, stand, finds} = valley();
  for (const [id, close, way, lift] of [['sword', 1.1, Math.PI / 2], ['flame', 1.2, 2.2], ['ward', 1.3, -Math.PI / 2, 1], ['life', 1.4, 1]]) {
    stand(id, 6, way, lift);
    live(.5);
    assert.equal(gear.found(id), false, id + ' came by itself');
    stand(id, close, way, lift);
    live(.2);
    assert.equal(gear.found(id), true, id + ' stayed where it was');
  }
  assert.deepEqual(finds.state(), {sword: true, flame: true, reach: false, ward: true, haste: false, life: true});
});

test('only a burning blade opens the thorn of ice', () => {
  const {gear, live, stand, place, heard, finds} = valley();
  const ice = place('reach').target, blow = {kind: 'sword', damage: 20, heavy: false};
  assert.ok(finds.targets.includes(ice));
  stand('reach', 2);
  for (const kind of ['fist', 'fist', 'fist', 'fist']) { ice.hit({...blow, kind}); live(.5); }
  gear.take('sword');
  for (let i = 0; i < 4; i++) { ice.hit(blow); live(.5); }
  assert.equal(ice.hp, ice.maxHp);
  assert.equal(gear.found('reach'), false);
  gear.take('flame');
  for (let i = 0; i < 3; i++) { assert.ok(ice.hp > 0); assert.equal(ice.hit(blow), 'hit'); live(.4); }
  assert.equal(ice.hp, 0);
  live(1);
  assert.equal(gear.has('reach'), true);
  ice.rings(0, blow);
  assert.equal(heard.at(-1), 'shatter');
});

test('the whirlwind flees three times and then lets go', () => {
  const {gear, live, stand, place} = valley(), whirl = place('haste'), stops = [];
  for (let i = 0; i < 3; i++) {
    stops.push([whirl.x, whirl.z]);
    live(1);
    stand('haste', 4.5);
    live(3);
    assert.ok(hypot(whirl.x - stops.at(-1)[0], whirl.z - stops.at(-1)[1]) > 12, 'it did not dart away from stop ' + i);
    assert.equal(gear.found('haste'), false);
  }
  stand('haste', 1.2);
  live(1);
  assert.equal(gear.found('haste'), true);

  // Somebody who loses its trail finds it again where it was first.
  const again = valley(), wind = again.place('haste'), first = [wind.x, wind.z];
  again.live(1); again.stand('haste', 4.5); again.live(3);
  assert.notDeepEqual([wind.x, wind.z], first);
  again.player.x += 300;
  again.live(.1);
  assert.deepEqual([wind.x, wind.z], first);
});

test('what has been found stays found until somebody starts over with bare hands', () => {
  const kept = JSON.stringify({sword: true, emeralds: ['flame', 'haste']}), {gear, finds, place, live, scene} = valley(createGear({read: () => kept}));
  live(.1);
  assert.deepEqual(finds.state(), {sword: true, flame: true, reach: false, ward: false, haste: true, life: false});
  finds.reset();
  assert.equal(finds.state().flame, true);
  gear.drop();
  assert.ok(Object.values(finds.state()).every(found => !found));
  assert.equal(place('reach').target.hp, 3);
  assert.equal(scene.getObjectByName('heartwood').children.some(o => o.isGroup && o.visible), true);
});

test('fireflies lead from the ridge trail to the sword until somebody has it', () => {
  const {scene, gear, live, stand, place} = valley(), tree = place('sword'), flies = scene.getObjectByName('fireflies'), {uPath, uK} = flies.material.uniforms, path = uPath.value;
  const ridge = TRAILS.find(t => t.id === 'elder-walk').pts, off = p => Math.min(...ridge.slice(1).map(([x, z], i) => {
    const [u, v] = ridge[i], k = Math.min(1, Math.max(0, ((p.x - u) * (x - u) + (p.z - v) * (z - v)) / ((x - u) ** 2 + (z - v) ** 2)));
    return hypot(p.x - u - k * (x - u), p.z - v - k * (z - v));
  }));
  assert.ok(off(path[0]) < 1.5 && off(path[2]) < 1.5, 'nobody on the trail meets them');
  stand('sword', 1.1, Math.PI / 2);
  assert.ok(hypot(path.at(-1).x - tree.x, path.at(-1).z - tree.z) < .1);
  for (const p of path) assert.ok(p.y - terrain.height(p.x, p.z) > .8 && p.y - terrain.height(p.x, p.z) < 2.2, 'they fly at the height of the eyes');
  live(.05);
  assert.ok(flies.visible && uK.value > .9);
  live(9);
  assert.equal(gear.sword, true);
  assert.equal(flies.visible, false);
  gear.drop();
  live(.1);
  assert.ok(flies.visible && uK.value > .9);
});

test('every place has firm ground, no den on top of it and is seen or heard before it is reached', () => {
  const {finds} = valley();
  for (const p of finds.places) {
    assert.ok(p.reach >= 60 && p.call > 0, p.id + ' gives no sign of itself');
    // A dry way round it at arm's length on at least half of the sides. The bow has a floor of its own, see hull.js.
    if (p.id !== 'ward') {
      let free = 0;
      for (let i = 0; i < 12; i++) {
        const x = p.x + Math.sin(i / 12 * 2 * Math.PI) * 1.4, z = p.z + Math.cos(i / 12 * 2 * Math.PI) * 1.4, q = terrain.constrain(x, z);
        if (hypot(q.x - x, q.z - z) < .35) free++;
      }
      assert.ok(free >= 6, p.id + ' stands in the way of itself: ' + free);
    }
  }
  // The dens that guard a find lie round it, but nobody else sleeps on it. The way to the sword is for bare hands.
  const away = id => { const p = finds.places.find(q => q.id === id); return Math.min(...worldSites.map(s => hypot(s.x - p.x, s.z - p.z))); };
  assert.ok(away('sword') > 30);
  assert.ok(away('reach') > 6);
  assert.ok(away('haste') > 40);
  assert.ok(away('life') > 25);
});
