import test from 'node:test';
import assert from 'node:assert/strict';
import {Noise, wrapPi} from '../../valley-01/util.js';
import {makeTerrain} from '../../valley-01/terrain.js';
import {lowerTerrain} from '../environment/terrain.js';
import {circles, openValley} from '../environment/valley/roam.js';
import {finish} from '../environment/valley/land.js';
import {GLADES} from '../environment/valley/keeps.js';
import {clearings, trailStart, worldSites} from '../routes.js';
import {CLEARED, HOME, LANDING, LEDGE, RIDES, SPOTS} from './place.js';
import {FLEES, HEARS, LEAPS, ride, story} from './story.js';

const {hypot, atan2, sin, cos, abs, max, PI} = Math;
const noise = Noise(17653), {terrain, room, solids} = finish(openValley(noise, lowerTerrain(makeTerrain(noise)), {beds: {clearings}}));
const far = (a, b) => hypot(a.x - b.x, a.z - b.z), dt = 1 / 60;

// Somebody at x,z, and a clock that runs until something is the case.
function glade(x = HOME.x + 60, z = HOME.z + 40, options = {}) {
  const player = {x, z}, tale = story({height: terrain.height, player, random: () => 0, ...options}), a = tale.animal, seen = ['rest'], heard = [];
  let was = {...a};
  const step = (h = dt) => {
    for (const e of tale.update(h)) heard.push(e.name);
    if (seen.at(-1) !== a.phase) seen.push(a.phase);
    // It never vanishes from one place and turns up at another, never sinks into the ground and never spins.
    if (a.phase !== 'rest' || seen.at(-2) !== 'away') {
      assert.ok(far(a, was) <= 21 * h + 1e-6, `${a.phase} ${a.t.toFixed(2)}: moved ${far(a, was).toFixed(2)} m at once`);
      assert.ok(abs(a.y - was.y) <= 24 * h + 1e-6, `${a.phase} ${a.t.toFixed(2)}: rose ${(a.y - was.y).toFixed(2)} m at once`);
      assert.ok(abs(wrapPi(a.yaw - was.yaw)) <= 16 * h, `${a.phase} ${a.t.toFixed(2)}: turned ${(a.yaw - was.yaw).toFixed(2)} at once`);
    }
    assert.ok(a.y >= terrain.height(a.x, a.z) - .45, `${a.phase} ${a.t.toFixed(2)}: ${(terrain.height(a.x, a.z) - a.y).toFixed(2)} m under the ground`);
    for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'form', 'wave', 'grow', 'gone', 'light', 'neck', 'head', 'look', 'lean']) assert.ok(Number.isFinite(a[k]), k);
    was = {...a};
  };
  const until = (done, limit = 60) => { let t = 0; while (!done(a)) { step(); t += dt; assert.ok(t < limit, `still ${a.phase} after ${limit} s`); } return t; };
  const from = (angle, d) => { player.x = HOME.x + sin(angle) * d; player.z = HOME.z + cos(angle) * d; };
  return {player, tale, a, seen, heard, step, until, from};
}

test('the ways to the rock are open, off the trails and away from every den', () => {
  for (const [i, way] of RIDES.entries()) {
    const line = ride(way);
    let bend = 0;
    for (let s = 0; s < line.length; s += 1) {
      const p = line.point(s);
      assert.ok(room(p.x, p.z) > 2 && terrain.pond(p.x, p.z) > 1, `way ${i}, ${s} m: steep or wet`);
      assert.ok(terrain.pathDist(p.x, p.z) > 6, `way ${i}, ${s} m: a trail is close`);
      assert.ok(CLEARED.some(c => far(c, p) < c.r - 1.9), `way ${i}, ${s} m: a tree could stand at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
      assert.ok(!solids.hits(p.x, p.z, 1.2), `way ${i}, ${s} m: something stands there`);
      bend = max(bend, abs(wrapPi(line.yaw(s + 1) - line.yaw(s))));
    }
    assert.ok(bend < .2, `way ${i} turns sharply`);
    assert.ok(far(line.point(line.length), way.at(-1)) < .3);
  }
  for (const den of worldSites) {
    for (const c of CLEARED) assert.ok(far(c, den) > c.r + den.r + 5, `${den.id} is ${far(c, den).toFixed(0)} m from a clearing`);
    for (const p of RIDES.flat()) assert.ok(far(p, den) > 40, `${den.id} would see the stag come by`);
  }
  for (const c of CLEARED) assert.ok(GLADES.includes(c));
  for (const spot of SPOTS) assert.ok(far(spot, HOME) < 5 && room(spot.x, spot.z) > 2);
  // The rock stands high above the end of the ways, and the stag has room on it.
  assert.ok(terrain.height(LANDING.x, LANDING.z) - terrain.height(RIDES[0].at(-1).x, RIDES[0].at(-1).z) > 5);
  for (const side of [-1.6, 0, 1.6]) assert.ok(abs(terrain.height(LEDGE.x, LEDGE.z + side) - terrain.height(LEDGE.x, LEDGE.z)) < 1.2);
});

test('left alone, it stays in its glade and is never in a hurry', () => {
  const {a, seen, until, player} = glade();
  let t = 0;
  until(() => { t += dt; assert.ok(far(a, HOME) < 5.5); return t > 90; }, 95);
  assert.deepEqual(seen, ['rest']);
  assert.ok(far(player, HOME) > HEARS);
});

test('whoever comes closer sees it listen, leap, change, gallop, climb the rock and go into the light', () => {
  for (let i = 0; i < 12; i++) {
    const angle = i / 12 * 2 * PI, {player, tale, a, seen, heard, until, from, step} = glade();
    from(angle, 20);
    until(() => a.phase === 'listen', 8);
    until(() => a.t > 1.2);
    assert.equal(a.phase, 'listen', 'it waits to see who is coming');
    from(angle, FLEES - .5);
    until(() => a.phase === 'leap', 3);
    // It leaves across the view, or at least not towards the walker.
    const view = atan2(a.x - player.x, a.z - player.z), way = atan2(tale.line.point(LEAPS).x - HOME.x, tale.line.point(LEAPS).z - HOME.z);
    if (cos(view - way) < -.5) assert.fail(`from ${angle.toFixed(1)} it leaps at the walker`);
    let form = 0, high = 0;
    until(() => { assert.ok(a.form >= form); form = a.form; high = max(high, a.lift); return a.phase === 'gallop'; }, 3);
    assert.equal(a.form, 1); assert.equal(a.wave, -1); assert.ok(high > 2.8);
    let near = 99;
    const ran = until(() => { near = Math.min(near, far(a, player)); return a.phase === 'bound'; }, 14);
    assert.ok(ran > 3, 'there is time to see it run'); assert.ok(near > 1.5, `it runs over the walker (${near.toFixed(2)} m)`);
    until(() => a.phase === 'stand', 3);
    until(() => a.t > 6.5);
    assert.equal(a.phase, 'stand', 'it waits up there'); assert.ok(far(a, LEDGE) < .2); assert.ok(heard.includes('call'));
    player.x = -222; player.z = -590;
    until(() => a.phase === 'away', 8);
    assert.equal(a.gone, 1);
    assert.deepEqual(seen, ['rest', 'listen', 'turn', 'crouch', 'leap', 'gallop', 'bound', 'stand', 'leave', 'away']);
    // It does not come back while somebody is around, only much later.
    let t = 0;
    until(() => (t += dt) > 130, 140);
    assert.equal(a.phase, 'away');
    player.x = 0; player.z = -300;
    until(() => a.phase === 'rest', 110);
    assert.equal(a.form, 0); assert.ok(far(a, HOME) < .01);
    step();
  }
});

test('it goes on without anybody following, and copes with slow pictures', () => {
  const {a, until, from, step} = glade();
  from(1, 8);
  until(() => a.phase === 'stand', 30);
  from(1, 60);
  until(() => a.phase === 'away', 90);
  const slow = glade();
  slow.from(2, 7);
  for (let i = 0; i < 400; i++) slow.step(.05);
  assert.equal(slow.a.phase, 'stand');
  step(0);
});

test('both starts frame their animal outside earshot, and R repeats the same opening', () => {
  for (const form of ['rabbit', 'stag']) {
    const start = trailStart('white-' + form);
    assert.ok(far(start, HOME) > HEARS && far(start, HOME) < 34);
    assert.ok(abs(wrapPi(start.yaw - atan2(start.x - HOME.x, start.z - HOME.z))) < .06);
    const {a, tale, step} = glade(start.x, start.z);
    step();
    assert.equal(a.initial, form);
    tale.reset();
    assert.equal(a.form, +(form === 'stag'));
  }
});

test('ordinary walks can meet either form, and neither can be caught at a full run', () => {
  for (const first of ['stag', 'rabbit']) {
    const {a, player, heard, until} = glade(undefined, undefined, {random: () => first === 'stag' ? .8 : .2});
    assert.equal(a.initial, first);
    let fastest = 0, changed = false;
    until(() => {
      const gap = far(a, player);
      assert.ok(gap > 5, `${first} came within sword reach at ${a.phase}`);
      // Pursue it at full speed even through the thicket.
      player.x += (a.x - player.x) * 5.1 * dt / gap;
      player.z += (a.z - player.z) * 5.1 * dt / gap;
      if (first === 'stag') {
        assert.equal(a.form, 1);
        assert.equal(a.wave, -1);
        assert.equal(a.grow, 1);
      } else if (a.form > 0 && a.form < 1) {
        assert.equal(a.phase, 'leap');
        assert.ok(a.lift > 0 && a.wave > -.5);
        changed = true;
      }
      fastest = max(fastest, a.speed);
      return a.gone === 1;
    });
    assert.equal(changed, first === 'rabbit');
    assert.equal(heard.includes('drum'), first === 'rabbit');
    assert.ok(fastest >= 15);
  }
});

test('it can pick a different landing and bend around a new obstacle farther along that ride', () => {
  const start = trailStart('white-rabbit'), wood = circles();
  const {a, tale, player, until} = glade(start.x, start.z, {blocked: wood.hits});
  const approach = () => {
    player.x = HOME.x + 5; player.z = HOME.z + 11;
    until(() => a.phase === 'turn');
  };
  approach();
  const original = tale.line, branch = original.point(LEAPS);
  wood.add(branch.x, branch.z, .8, true);
  tale.reset();
  approach();
  assert.notEqual(tale.line, original);
  until(() => a.phase === 'gallop');
  const obstruction = tale.line.point(44);
  wood.add(obstruction.x, obstruction.z, .5);
  let clearance = 99;
  until(() => {
    clearance = Math.min(clearance, far(a, obstruction) - .5);
    return a.phase === 'bound';
  });
  assert.ok(clearance > 2.1, `only ${clearance} m to the stone`);
  assert.ok(abs(a.side) < .1, 'back on the trail before jumping onto the rock');
});
