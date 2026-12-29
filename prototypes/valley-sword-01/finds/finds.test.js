import {registerHooks} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Noise} from '../../valley-01/util.js';
import {makeTerrain} from '../../valley-01/terrain.js';
import {SPAWN} from '../../valley-01/layout.js';
import {lowerTerrain,routes} from '../environment/terrain.js';
import {openValley} from '../environment/valley/roam.js';
import {finish} from '../environment/valley/land.js';
import {TRAILS} from '../environment/valley/geography.js';
import {worldSites} from '../routes.js';
import {clearPath,groundPoint,nests,remains} from '../trail.js';
import {ranges,settle} from '../wildlife/ranges.js';
import {createHunt} from '../rat/behavior.js';
import {tracks} from '../../../game/wildlife/pursuit.js';
import {createGear,EMERALDS} from '../sword/gear.js';
import {createFooting} from '../footing.js';
import {startPose} from '../../../shared/walk.js';
import {discoveries,findClearings} from './places.js';
import {door, gem, scaleAt, sites} from '../wonders/tiny/place.js';

// The soft lights are painted on a canvas, and the models of the animals are not needed here.
globalThis.document ??= {createElement: () => ({getContext: () => ({createRadialGradient: () => ({addColorStop() {}}), fillRect() {}})})};
const hook = registerHooks({load: (url, context, next) => url.endsWith('.glb?url') ? {format: 'module', shortCircuit: true, source: 'export default ""'} : next(url, context)});
const {createFinds} = await import('./index.js').finally(() => hook.deregister());

const noise = Noise(17653), {terrain,land,loose} = finish(openValley(noise, lowerTerrain(makeTerrain(noise)),{rising:true,breaker:true,beds:{clearings:findClearings}}));
const world={...terrain,land,loose};
const shared = Object.fromEntries(['uNoise', 'uSunDir', 'uFogCool', 'uFogWarm', 'uFogP', 'uTime'].map(k => [k, {value: null}]));
const {hypot, atan2} = Math;

// The valley with everything that is hidden in it, and hands that do at once what sword/moments.js plays out.
function valley(gear = createGear(),travel=false) {
  const scene = new T.Scene(), player = {x: 0, y: 0, z: 0, yaw: 0, pitch: 0, hp: 100}, heard = [];
  scene.add(new T.DirectionalLight());
  const sword = {
    busy: false, attacking: false, replica: () => new T.Group(), sound: name => heard.push(name), call: id => heard.push('call ' + id),
    draw(site) { assert.ok(site.hilt().at.distanceTo(new T.Vector3(player.x, player.y, player.z)) < 1.6); site.strain(1, 1); site.free(); gear.take('sword'); },
    set(id, from) { assert.ok(from.at.distanceTo(new T.Vector3(player.x, player.y, player.z)) < 4.5, id + ' comes from far away'); gear.take(id); }
  };
  const ctx = {scene, player, gear, sword, shared, travel, world, obstacles:[], targets:[], tex: {rock: null, plants: null}, height: terrain.height, constrain: terrain.constrain, quality: 'phone'};
  ctx.footing=createFooting(ctx);
  const finds = createFinds(ctx), place = id => finds.places.find(p => p.id === id);
  const live = (seconds, dt = 1 / 30) => { for (let t = 0; t < seconds; t += dt) finds.update(dt); };
  // Stands so many metres from it, on the side it can be reached from, and looks at it.
  const stand = (id, d, way = 0, lift = 0) => {
    const p = place(id);
    player.x = p.x + Math.sin(way) * d;
    player.z = p.z + Math.cos(way) * d;
    player.scale = scaleAt(player.x, player.z);
    player.y = (lift ? p.y : terrain.height(player.x, player.z)) + 1.62 * player.scale;
    player.yaw = atan2(-(p.x - player.x), -(p.z - player.z));
  };
  return {scene, player, gear, sword, finds, place, live, stand, heard,footing:ctx.footing};
}

test('whoever walks past does not take anything, whoever reaches for it does', () => {
  const {gear, live, stand, finds} = valley();
  for (const [id, close, way, lift] of [['sword', 1.1, Math.PI / 2], ['flame', 1.2, 2.2], ['ward', 1.3, -Math.PI / 2, 1], ['life', .14, 0, 1]]) {
    stand(id, 6, way, lift);
    live(.5);
    assert.equal(gear.found(id), false, id + ' came by itself');
    stand(id, close, way, lift);
    live(.2);
    assert.equal(gear.found(id), true, id + ' stayed where it was');
  }
  assert.deepEqual(Object.keys(finds.state()).filter(id=>gear.found(id)),['sword','flame','ward','life']);
});

test('Spring calls from the oak, but can only be taken at the stand inside', () => {
  const {gear, live, scene, stand, place, finds, player, heard} = valley();
  const spring = place('life'), room = sites.find(s => s.id === 'spring-room');
  assert.deepEqual(finds.places.map(p => p.id), ['sword', ...EMERALDS.map(e=>e.id)]);
  assert.deepEqual([spring.x, spring.z], [gem.x, gem.z]);
  const visible = name => {
    let n = 0;
    scene.traverseVisible(o => { if (o.name === name) n++; });
    return n;
  };
  stand('life', 80);
  live(.1);
  assert.equal(visible('spring-star'), 1);
  assert.equal(visible('life-emerald'), 0);
  for (const [x, z] of [[-52, -1308.6], [door.x, door.z], [gem.x + .26, gem.z], [gem.x, door.z - .56]]) {
    stand('life', hypot(x - gem.x, z - gem.z), atan2(x - gem.x, z - gem.z), 1);
    live(1);
    assert.equal(gear.found('life'), false, 'taken from outside the room');
  }
  assert.ok(heard.includes('call life'));
  stand('life', room.start.z - gem.z, 0, 1);
  live(2);
  assert.equal(visible('life-emerald'), 1);
  assert.equal(gear.found('life'), false, 'taken on arrival');
  stand('life', .12, 0, 1);
  player.yaw = Math.PI;
  live(.1);
  player.yaw = 0;
  player.scale = 1;
  live(.1);
  assert.equal(gear.found('life'), false);
  player.scale = scaleAt(player.x, player.z);
  player.debugFlight = true;
  live(.1);
  assert.equal(gear.found('life'), false);
  player.debugFlight = false;
  live(5);
  assert.equal(visible('life-emerald'), 0);
  assert.equal(visible('spring-star'), 0);
  assert.deepEqual([...gear.loose], ['life']);
  assert.equal(gear.health, 100);
});

test('old saves keep Spring loose or socketed and never award a second stone', () => {
  for (const sword of [false, true]) {
    let writes = 0;
    const gear = createGear({read: () => JSON.stringify({sword, emeralds: ['life']}), save: () => writes++});
    const {stand, live, finds, scene} = valley(gear);
    stand('life', .12, 0, 1);
    finds.reset();
    live(.3);
    assert.equal(scene.getObjectByName('life-jewel').visible, false);
    assert.equal(scene.getObjectByName('spring-star').visible, false);
    assert.equal(gear.has('life'), sword);
    assert.equal(gear.loose.has('life'), !sword);
    assert.equal(gear.health, sword ? 130 : 100);
    assert.equal(writes, 0);
    gear.drop();
    assert.equal(scene.getObjectByName('life-jewel').visible, true);
    assert.equal(scene.getObjectByName('spring-star').visible, true);
  }
});

test('fists or a cold blade can free Winter first, Ember takes half as many hits', () => {
  for(const kind of ['fist','sword']) {
    const {gear,live,stand,place}=valley(), ice=place('reach').target;
    if(kind==='sword') gear.take('sword');
    stand('reach',2);
    for(let i=0;i<6;i++) { assert.ok(ice.hp>0); ice.hit({kind}); live(.25); }
    live(1);
    assert.ok(gear.found('reach'));
    assert.equal(gear.found('flame'),false);
  }
  const {gear, live, stand, place, heard, finds} = valley();
  const ice = place('reach').target, blow = {kind: 'sword', damage: 20, heavy: false};
  assert.ok(finds.targets.includes(ice));
  stand('reach', 2);
  gear.take('sword');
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
  assert.deepEqual(Object.keys(finds.state()).filter(id=>gear.found(id)),['sword','flame','haste']);
  finds.reset();
  assert.equal(finds.state().flame, true);
  gear.drop();
  assert.ok(Object.values(finds.state()).every(found => !found));
  assert.equal(place('reach').target.hp, 3);
  assert.equal(scene.getObjectByName('heartwood').children.some(o => o.isGroup && o.visible), true);
});

test('either fork meets two lone rats, then the same pair and the sword without requiring a kill', () => {
  const [pond,hill] = routes, trail = id => TRAILS.find(t => t.id === id).pts, ridge = trail('elder-walk');
  const forks = [
    [...pond.slice(0,13), ...trail('quiet-side')],
    [...pond.slice(0,2), ...hill, ...pond.slice(15), ...ridge.slice(1,3)]
  ];
  for (const [i,fork] of forks.entries()) {
    const {scene,player,finds,gear} = valley(), targets = [], carrion = remains.map(p => groundPoint(terrain,p));
    const ctx = {...terrain,player,targets,carrion,fullWorld:true,clearPath:(...p) => clearPath(terrain,...p),hurt() {}};
    ctx.tracks = tracks(ctx);
    const rats = nests.map((p,j) => createHunt(ctx,{...groundPoint(terrain,p),id:'rat-'+(j+1)}));
    for (const s of ranges().filter(s => s.region === 'spur' && s.kind === 'rats')) {
      const camp = settle(terrain,s);
      if (camp.fish) carrion.push(camp.meal = {x:camp.x,z:camp.z});
      camp.homes.forEach((home,j) => rats.push(createHunt(ctx,{...home,camp,id:camp.id+'-'+(j+1),level:s.level})));
    }
    targets.push(...rats.map(r => r.target));
    // Fish from a shower would otherwise split the pair or lure a trio up to the fork.
    for (const [x,z] of [[6,-12],[-4,-33],[4,-34],[2,-110],[8,-117],[-14,-149]]) carrion.push({x,z,fallen:true,left:1});
    const flies = scene.getObjectByName('fireflies').material.uniforms.uPath.value;
    const way = [...fork,...ridge.slice(3,5),...flies.map(p => [p.x,p.z])], fights = [];
    Object.assign(player,SPAWN,{scale:1});
    let active;
    for (const [x,z] of way) {
      const dx=x-player.x, dz=z-player.z, steps=Math.ceil(hypot(dx,dz)*30/5.1);
      player.yaw=atan2(-dx,-dz);
      player.vx=30*dx/steps; player.vz=30*dz/steps;
      for (let frame=0;frame<steps;frame++) {
        player.x+=dx/steps; player.z+=dz/steps; player.y=terrain.height(player.x,player.z)+1.62;
        ctx.tracks.update(1/30,false);
        for (const rat of rats) rat.update(1/30);
        const engaged=targets.filter(t => t.engaged);
        if (!engaged.length) active=null;
        else {
          if (!active) fights.push(active=new Set());
          for (const t of engaged) active.add(t.id);
        }
        finds.update(1/30);
      }
    }
    assert.deepEqual(fights.map(s => [...s]),[['rat-1'],[i===0 ? 'rat-3' : 'rat-2'],['spur-rats-0-1','spur-rats-0-2']]);
    assert.ok(gear.sword && !active && targets.every(t => t.hp>0));
  }
});

test('fireflies lead from the ridge trail to the sword until somebody has it', () => {
  const {scene, gear, live, stand, place} = valley(), tree = place('sword'), flies = scene.getObjectByName('fireflies'), {uPath, uK} = flies.material.uniforms, path = uPath.value;
  const ridge = TRAILS.find(t => t.id === 'elder-walk').pts, off = p => Math.min(...ridge.slice(1).map(([x, z], i) => {
    const [u, v] = ridge[i], k = Math.min(1, Math.max(0, ((p.x - u) * (x - u) + (p.z - v) * (z - v)) / ((x - u) ** 2 + (z - v) ** 2)));
    return hypot(p.x - u - k * (x - u), p.z - v - k * (z - v));
  }));
  assert.ok(off(path[0]) < 1.5 && off(path[2]) < 1.5, 'nobody on the trail meets them');
  const pair=settle(terrain,ranges().find(s => s.id==='spur-rats-0'));
  assert.ok(path[0].z < pair.z && hypot(path[0].x-pair.x,path[0].z-pair.z)<6, 'the fireflies start just past the pair');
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
    if (p.id !== 'ward' && !p.inverted) {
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

test('each new stone is reachable on foot from its own approach, even before the sword',()=>{
  const {gear,finds,player,footing,live}=valley();
  for(const {start,id} of discoveries) {
    Object.assign(player,startPose(world,start),{hp:100,scale:1});
    footing.release();
    const moss=id==='moss';
    const limit=id==='aftershock' ? 16 : moss ? 1.94 : 4;
    for(let t=0;t<limit && !gear.found(id);t+=1/30) {
      footing.move(player,0,1,1/30,false,true);
      finds.update(1/30);
    }
    if(moss) {
      assert.ok(!gear.found(id));
      player.vx=player.vz=0;
      live(1.25);
    }
    assert.ok(gear.loose.has(id),id);
    if(id==='aftershock') assert.ok(Math.cos(footing.lean(player))<-.92);
  }
  assert.equal(gear.sword,false);
});

test('the moonbells close to a passing walker, reopen and ignore a quiet stride',()=>{
  const {gear,player,scene,live,stand}=valley();
  const flowers=scene.getObjectByName('Quiet meadow');
  const cups=flowers.children[1];
  const closed=()=>cups.instanceColor.array.some(value=>value<.4);
  stand('moss',2,0);
  player.vz=4;
  live(.5);
  assert.ok(closed());
  stand('moss',7,Math.PI);
  player.vz=0;
  live(2);
  assert.ok(!closed());
  stand('moss',0);
  player.vz=0;
  live(1.2);
  gear.take('sword');
  assert.ok(gear.has('moss'));
  stand('moss',2,0);
  player.vz=4;
  live(.5);
  assert.ok(!closed());
});
