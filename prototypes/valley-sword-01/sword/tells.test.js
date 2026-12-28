import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sound } from './audio.js';
import { voices } from './tells.js';

// An audio context that only takes notes. A param keeps the first and the last value it was given.
function listen() {
  const sources = [], filters = [], pans = [];
  function param() {
    const p = {value: 0};
    const set = value => { p.first ??= value; p.value = value; return p; };
    for (const name of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime']) p[name] = set;
    return p;
  }
  const node = (more, list) => { const n = {connect: to => to, ...more}; list?.push(n); return n; };
  const ctx = {
    currentTime: 10,
    createGain: () => node({gain: param()}),
    createBiquadFilter: () => node({frequency: param(), Q: param()}, filters),
    createStereoPanner: () => node({pan: param()}, pans),
    createBufferSource: () => node({start(t, offset, time) { this.from = t; this.end = t + time; }}, sources),
    createOscillator: () => node({frequency: param(), start(t) { this.from = t; }, stop(t) { this.end = t; }}, sources)
  };
  const forest = {ctx, buffer: {}, master: {}, muted: false};
  return {ctx, forest, sources, filters, pans, sound: new Sound(forest)};
}

test('every family gathers itself in a sound of its own and is quiet once it has committed', t => {
  t.mock.method(Math, 'random', () => .5);
  const heard = new Set();
  for (const kind of voices) for (const lockIn of [.45, .26]) {
    const {ctx, sound, sources, filters} = listen();
    sound.tell({id: 'one', kind, lockIn}, 0, 1);
    const starts = sources.map(s => s.from - ctx.currentTime), ends = sources.map(s => s.end - ctx.currentTime);
    assert.ok(Math.min(...starts) < .05, kind + ' is heard at once');
    // The sources run on for a few hundredths after they have faded.
    assert.ok(Math.max(...ends) < lockIn + .1, kind + ' holds its breath');
    assert.ok(sources.length <= 9, kind + ' stays light');
    if (lockIn === .45) heard.add(JSON.stringify([starts, sources.map(s => [s.type, s.frequency?.first]), filters.map(f => [f.type, f.Q.value, f.frequency.first])]));
  }
  assert.equal(heard.size, voices.length);
});

test('front and back differ on the same side, and turning round carries the voice along', () => {
  const ahead = listen(), back = listen();
  ahead.sound.tell({id: 'wolf', kind: 'thornprowler'}, .6, 1);
  back.sound.tell({id: 'wolf', kind: 'thornprowler'}, Math.PI - .6, 1);
  assert.ok(Math.abs(ahead.pans[0].pan.value - back.pans[0].pan.value) < 1e-9);
  assert.ok(ahead.filters[0].frequency.value > 15000 && back.filters[0].frequency.value < 2500);
  assert.ok(back.sources.length > ahead.sources.length, 'a twig breaks');
  back.sound.follow({id:'wolf'}, 0, 1);
  assert.ok(back.filters[0].frequency.value > 15000);

  // Nothing in the air steps on a twig.
  const [bat, above] = [listen(), listen()];
  bat.sound.tell({id: 'bat', kind: 'singlewing'}, 0, 1);
  above.sound.tell({id: 'bat', kind: 'singlewing'}, Math.PI, 1);
  assert.equal(bat.sources.length, above.sources.length);
});

test('in a crowd those in view make room for the one behind', () => {
  const {ctx, sound, sources} = listen(), volume = id => sound.live().get(id).to.gain.value;
  sound.tell({id: 'a', kind: 'rat'}, 0, 1);
  const alone = volume('a');
  sound.tell({id: 'b', kind: 'rat'}, Math.PI, 1);
  sound.follow({id:'a'}, 0, 1);
  assert.ok(volume('a') < alone && volume('b') > alone);
  sound.tell({id: 'c', kind: 'rat'}, .3, 1);
  const heard = sources.length;
  sound.tell({id: 'd', kind: 'rat'}, -.3, 1);
  assert.equal(sources.length, heard);
  sound.tell({id: 'e', kind: 'rat'}, -2.9, 1);
  assert.ok(sources.length > heard);
  ctx.currentTime += 1;
  assert.equal(sound.live().size, 0);
});

test('a cue ends with its attack and nothing plays while muted or before the first gesture', () => {
  const {forest, sound, sources} = listen(), rat = {id: 'rat', kind: 'rat'};
  sound.tell(rat, 0, 1);
  const {to} = sound.live().get('rat');
  sound.hush('rat');
  assert.equal(to.gain.value, 0);
  assert.equal(sound.live().size, 0);

  sound.tell(rat, 0, 1);
  const heard = sources.length;
  forest.muted = true;
  assert.equal(sound.live().size, 0);
  const silent = new Sound({muted: false});
  for (const s of [sound, silent]) {
    s.tell(rat, 0, 1);
    s.follow(rat, 1, 1);
    s.hush('rat');
    s.launch('rat', 0, 1);
    s.lunge(0);
    s.windup(0, 1, 'vent');
  }
  assert.equal(sources.length, heard);

  // The pelican plant still passes a plain pan.
  forest.muted = false;
  sound.windup(.4, 1, 'vent');
  sound.lunge(.4);
  assert.ok(sources.length > heard);
});

test('a turning Snowkeel stays audible until its wake freezes, and a reset silences it', () => {
  const {ctx, sound} = listen(), whale = {id: 'wake', kind: 'snowkeel', lockIn: .47, lockDelay: .6};
  sound.tell(whale, 0, 1);
  ctx.currentTime += .7;
  whale.lockIn = .01;
  sound.follow(whale, 1, 1);
  const {to} = sound.live().get('wake');
  assert.ok(to.gain.value > 0);
  whale.lockIn = 0;
  sound.follow(whale, 1, 1);
  assert.equal(to.gain.value, 0);
  assert.equal(sound.live().size, 0);
  sound.tell({...whale, lockIn: .47}, 0, 1);
  sound.hushAll();
  assert.equal(sound.live().size, 0);
});
