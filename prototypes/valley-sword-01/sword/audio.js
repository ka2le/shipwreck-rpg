// Sword Island combat cues share the forest sound bus, including mute and pause.
import { clamp } from '../../../shared/walk.js';

// Three notes for each emerald, all from one scale, so that they go together.
const VOICE = {sword: [293.7, 440, 587.3], flame: [440, 554.4, 659.3], reach: [659.3, 987.8, 1318.5], ward: [293.7, 440, 587.3], haste: [587.3, 740, 880], life: [392, 493.9, 587.3]};

export class Sound {
  constructor(forest) { this.forest = forest; }
  get ctx() { return this.forest.muted ? null : this.forest.ctx; }
  get noise() { return this.forest.buffer; }
  get master() { return this.forest.master; }

  // Where a sound comes from, relative to the view: -1 left to +1 right.
  out(pan = 0, volume = 1) {
    const c = this.ctx, g = c.createGain(), p = c.createStereoPanner(); g.gain.value = volume; p.pan.value = clamp(pan, -.85, .85); g.connect(p); p.connect(this.master); return g;
  }
  hiss(to, {at = 0, time, from, till = from, q = 1, gain, type = 'bandpass', attack = .004}) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(till, t + time);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + time);
    s.connect(f).connect(g).connect(to); s.start(t, Math.random() * 2, time + .05);
  }
  tone(to, {at = 0, time, from, till = from, gain, type = 'sine', attack = .003}) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(till, t + time);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + time);
    o.connect(g).connect(to); o.start(t); o.stop(t + time + .02);
  }

  // What the blade carries can be heard in the air: the roar of the flame, the ring of the frost, the rush of the gold.
  swing(n, {pace = 1, has = () => false} = {}) {
    if (!this.ctx) return; const heavy = n === 2, o = this.out(n === 1 ? .15 : -.1, 1), at = (heavy ? .12 : .05) / pace, high = pace > 1 ? 1.22 : 1;
    this.hiss(o, {at, time: (heavy ? .3 : .2) / pace, from: (heavy ? 420 : 700) * high, till: (heavy ? 2300 : 3400) * high, q: 1.6, gain: heavy ? .5 : .32, attack: .07 / pace});
    this.hiss(o, {at: at + .06, time: .16, from: 5200, till: 2600, q: 5, gain: .06, attack: .03});
    if (has('flame')) { this.hiss(o, {at, time: heavy ? .55 : .4, from: heavy ? 190 : 260, till: 120, q: .7, gain: heavy ? .8 : .5, attack: .09, type: 'lowpass'}); for (let i = 0; i < 4; i++) this.hiss(o, {at: at + .08 + Math.random() * .3, time: .02, from: 1500 + Math.random() * 2600, q: 5, gain: .13}); }
    if (has('reach')) this.tone(o, {at: at + .03, time: heavy ? .6 : .38, from: heavy ? 1760 : 2637, till: heavy ? 1640 : 2490, gain: .022, attack: .02});
    if (has('haste')) this.tone(o, {at, time: .16, from: 880, till: 1980, gain: .028, type: 'triangle', attack: .02});
  }
  // Cloth and air instead of steel.
  punch(n) {
    if (!this.ctx) return; const heavy = n === 2, o = this.out(n === 1 ? -.2 : .2, 1), at = heavy ? .13 : .04;
    this.hiss(o, {at, time: heavy ? .2 : .13, from: heavy ? 260 : 380, till: heavy ? 900 : 1250, q: 1.1, gain: heavy ? .5 : .34, attack: .04});
  }
  // A brushing glove or the skitter of an edge, without the bass of a solid hit.
  glance(pan, bare) {
    if (!this.ctx) return;
    const o = this.out(pan, .7);
    this.hiss(o, {time: .11, from: bare ? 620 : 3700, till: bare ? 240 : 1250, q: 1.6, gain: .66});
    if (!bare) this.tone(o, {time: .16, from: 1980, till: 1450, gain: .05, type: 'triangle'});
  }
  thud(pan, heavy, killed) {
    if (!this.ctx) return; const o = this.out(pan, 1), v = .92 + Math.random() * .16;
    this.tone(o, {time: heavy ? .22 : .13, from: (heavy ? 128 : 165) * v, till: 44, gain: heavy ? 1 : .75});
    this.hiss(o, {time: .05, from: 1150 * v, till: 420, q: .9, gain: heavy ? .95 : .7});
    if (killed) this.tone(o, {at: .05, time: .6, from: 300, till: 70, gain: .15, type: 'sawtooth', attack: .05});
  }
  hit(pan, heavy, killed) {
    if (!this.ctx) return; const o = this.out(pan, 1), v = .92 + Math.random() * .16;
    this.tone(o, {time: heavy ? .24 : .15, from: (heavy ? 150 : 195) * v, till: 46, gain: heavy ? .95 : .7});
    this.hiss(o, {time: .055, from: 3400 * v, till: 1500, q: .8, gain: .75});
    this.hiss(o, {at: .012, time: .13, from: 900 * v, till: 340, q: 2.2, gain: heavy ? .85 : .6});
    for (let i = 0; i < (killed ? 7 : heavy ? 4 : 2); i++) this.hiss(o, {at: .03 + Math.random() * (killed ? .3 : .1), time: .03, from: 1400 + Math.random() * 2400, q: 6, gain: .3});
    if (heavy) this.tone(o, {time: .5, from: 1240 * v, till: 1190, gain: .035, type: 'triangle'});
    if (killed) { this.tone(o, {at: .05, time: .75, from: 330, till: 70, gain: .16, type: 'sawtooth', attack: .05}); this.hiss(o, {at: .1, time: .8, from: 2600, till: 500, q: .7, gain: .15, attack: .1}); }
  }
  // Fire takes hold of somebody, and at last has them.
  ignite(pan) { if (!this.ctx) return; const o = this.out(pan, 1); this.hiss(o, {time: .45, from: 240, till: 900, q: .7, gain: .5, attack: .05, type: 'lowpass'}); this.hiss(o, {at: .04, time: .3, from: 3800, till: 1900, q: 1.4, gain: .13, attack: .05}); }
  burnt(pan) { if (!this.ctx) return; const o = this.out(pan, 1); this.hiss(o, {time: .9, from: 420, till: 110, q: .6, gain: .75, attack: .06, type: 'lowpass'}); this.tone(o, {at: .04, time: .6, from: 300, till: 66, gain: .13, type: 'sawtooth', attack: .05}); }
  // Ice that is too cold to care, ice that has met a burning blade, and ice that gives way.
  clink(pan, heavy) {
    if (!this.ctx) return; const o = this.out(pan, 1), v = .94 + Math.random() * .12;
    this.hiss(o, {time: .04, from: 6200 * v, till: 3800, q: 2.5, gain: .6});
    for (const [f, g, l] of [[2093, .16, .5], [3322, .1, .38], [4978, .05, .22]]) this.tone(o, {time: l, from: f * v, till: f * v * .995, gain: g});
    this.tone(o, {time: .1, from: heavy ? 170 : 230, till: 90, gain: .4});
  }
  sizzle(pan, heavy) {
    if (!this.ctx) return; this.clink(pan, heavy); const o = this.out(pan, 1);
    this.hiss(o, {at: .02, time: heavy ? 1.5 : 1.1, from: 5200, till: 1700, q: .8, gain: .5, attack: .05});
    this.hiss(o, {at: .05, time: .7, from: 900, till: 380, q: .8, gain: .35, attack: .1});
    for (let i = 0; i < 6; i++) this.tone(o, {at: .15 + Math.random() * .8, time: .09, from: 1300 + Math.random() * 900, till: 900, gain: .05});
  }
  shatter(pan) {
    if (!this.ctx) return; this.sizzle(pan, true); const o = this.out(pan, 1);
    this.tone(o, {time: .5, from: 120, till: 38, gain: .8});
    for (let i = 0; i < 16; i++) { const f = 1700 * 1.12 ** Math.floor(Math.random() * 12), at = .02 + Math.random() ** 1.6 * 1.1; this.tone(o, {at, time: .28, from: f, till: f * .99, gain: .07}); if (i % 2) this.hiss(o, {at, time: .05, from: 5200 + Math.random() * 2400, q: 3, gain: .2}); }
  }
  // Dry leaves in a small wind, and the wind itself when it takes off.
  rustle(pan, near = 1) {
    if (!this.ctx) return; const o = this.out(pan, near * .5);
    this.hiss(o, {time: .16 + Math.random() * .14, from: 2900 + Math.random() * 1800, till: 2300 + Math.random() * 900, q: .8, gain: .11, attack: .07});
    if (Math.random() < .6) this.hiss(o, {at: Math.random() * .08, time: .03, from: 5200, q: 2.4, gain: .12});
  }
  dart(pan, near = 1) {
    if (!this.ctx) return; const o = this.out(pan, near * .85);
    this.hiss(o, {time: .75, from: 420, till: 2100, q: .9, gain: .5, attack: .12});
    this.hiss(o, {at: .08, time: .6, from: 3400, till: 5200, q: .8, gain: .16, attack: .16});
    [1318.5, 1661.2, 1975.5].forEach((f, i) => this.tone(o, {at: .05 + i * .06, time: .5, from: f, gain: .035, attack: .01}));
  }
  // Small lightning.
  crackle(pan, near = 1) {
    if (!this.ctx) return; const o = this.out(pan, near * near * .8);
    for (let i = 0, at = 0; i < 7; i++) { this.hiss(o, {at, time: .018, from: 2600 + Math.random() * 4200, q: 1.5, gain: .5 * Math.random() + .1}); at += Math.random() * .035; }
    this.tone(o, {time: .16, from: 132, till: 118, gain: .12, type: 'sawtooth'});
  }
  // The aura takes the edge off a blow, like a bell under water.
  ward(pan) { if (!this.ctx) return; const o = this.out(pan * .6, 1); for (const [f, g] of [[196, .2], [293.7, .12], [587.3, .05]]) this.tone(o, {time: .85, from: f * 1.02, till: f, gain: g, attack: .006}); this.hiss(o, {time: .3, from: 5200, till: 2400, q: 3, gain: .07, attack: .01}); }

  // Old wood that has grown around a blade. 0 the hand closes, 1 a first tug, 2 it gives.
  creak(stage) {
    if (!this.ctx) return; const o = this.out(.05, 1);
    if (!stage) { this.hiss(o, {at: .2, time: .07, from: 900, till: 500, q: 1, gain: .3}); return; }
    for (let i = 0, at = 0; i < 5 + stage * 5; i++) { this.hiss(o, {at, time: .035, from: 210 + 60 * stage + i * 17 + Math.random() * 60, q: 14, gain: .9}); at += .05 / stage * (.6 + Math.random()); }
    this.tone(o, {time: .4, from: 62, till: 92, gain: .3, type: 'sawtooth', attack: .1});
    if (stage === 2) this.tone(o, {time: .42, from: 620, till: 1180, gain: .05, type: 'triangle', attack: .25});
  }
  drawn() {
    if (!this.ctx) return; const o = this.out(0, 1);
    this.hiss(o, {time: .5, from: 2100, till: 6400, q: 2.4, gain: .5, attack: .02});
    for (const [f, g, l] of [[1244, .1, 2.6], [1867, .06, 2.1], [2794, .035, 1.5], [3730, .02, 1]]) this.tone(o, {at: .04, time: l, from: f, till: f * .996, gain: g, attack: .004});
    this.chord([146.8, 220, 293.7, 440], {at: .1, time: 3.4, gain: .085});
    this.tone(o, {time: .5, from: 96, till: 40, gain: .6});
  }
  chord(notes, {at = 0, time = 2, gain = .08, step = .07}) { const o = this.out(0, 1); notes.forEach((f, i) => { this.tone(o, {at: at + i * step, time, from: f, till: f, gain, type: 'triangle', attack: .12}); this.tone(o, {at: at + i * step, time: time * .8, from: f * 2.003, till: f * 2, gain: gain * .3, attack: .2}); }); }
  // Every emerald has a voice of its own. call sounds softly for whoever comes near.
  call(id, pan, near) { if (!this.ctx) return; const o = this.out(pan, near * near), [a, b] = VOICE[id]; for (const [f, at, g] of [[a, 0, .1], [b, .22, .08], [a * 2, .5, .035]]) this.tone(o, {at, time: 1.7, from: f, till: f * .998, gain: g, attack: .02}); }
  lift(id) { if (!this.ctx) return; const o = this.out(0, 1), [a, b] = VOICE[id]; this.tone(o, {time: .9, from: a, till: b, gain: .09, attack: .2}); this.hiss(o, {time: .8, from: 900, till: 5200, q: 3, gain: .06, attack: .5}); }
  socket(id) {
    if (!this.ctx) return; const o = this.out(0, 1), [a, b, c] = VOICE[id];
    this.hiss(o, {time: .03, from: 4200, q: 3, gain: .6}); this.tone(o, {time: .06, from: 2400, till: 1500, gain: .2});
    this.chord([a / 2, a, b, c, a * 2], {at: .03, time: 2.6, gain: .075, step: .055});
    this.tone(o, {time: .55, from: 110, till: 42, gain: .7});
    if (id === 'flame') this.hiss(o, {at: .05, time: 1.2, from: 130, till: 720, q: .6, gain: .9, attack: .22, type: 'lowpass'});
    if (id === 'reach') for (let i = 0; i < 7; i++) this.tone(o, {at: .08 + i * .055, time: .7, from: 1320 * 1.122 ** i, till: 1300 * 1.122 ** i, gain: .03});
    if (id === 'ward') this.tone(o, {at: .05, time: 3, from: 73.4, till: 73.2, gain: .4, attack: .05});
    if (id === 'haste') for (let i = 0; i < 6; i++) this.hiss(o, {at: .06 + i * .085, time: .1, from: 1200 + i * 400, till: 3600 + i * 500, q: 2, gain: .2, attack: .03});
    if (id === 'life') this.tone(o, {at: .15, time: 2, from: a / 2, till: a, gain: .1, type: 'triangle', attack: .7});
  }
  windup(pan, near, kind) {
    if (!this.ctx) return;
    const o = this.out(pan, .35 + near * .65);
    const [f, t] = kind === 'rat' ? [1.32, .39] : kind === 'vent' ? [.42, .69] : [.76, .48];
    this.hiss(o, {time: t, from: 1300 * f, till: 4300 * f, q: 3.5, gain: .3, attack: t * .7});
    for (let i = 0; i < 7; i++) this.hiss(o, {at: i * t / 8, time: .025, from: 2300 * f + i * 140, q: 9, gain: .24});
    this.tone(o, {time: t, from: 120 * f, till: 235 * f, gain: .11, type: 'sawtooth', attack: t * .5});
  }
  lunge(pan) { if (!this.ctx) return; const o = this.out(pan, .8); this.hiss(o, {time: .22, from: 2600, till: 420, q: 1.1, gain: .42, attack: .03}); this.tone(o, {time: .2, from: 420, till: 150, gain: .13, type: 'sawtooth'}); }
  hurt(pan) { if (!this.ctx) return; const o = this.out(pan, 1); this.tone(o, {time: .26, from: 118, till: 38, gain: 1}); this.hiss(o, {time: .11, from: 760, till: 260, q: 1, gain: .85}); this.hiss(o, {at: .02, time: .12, from: 2500, till: 1200, q: 2, gain: .25}); }
  death() { if (!this.ctx) return; const o = this.out(0, 1); [220, 174.6, 146.8, 110].forEach((f, i) => this.tone(o, {at: i * .24, time: 1.9, from: f, till: f * .97, gain: .19, type: 'triangle', attack: .03})); this.tone(o, {time: 1.2, from: 70, till: 28, gain: .8}); }
}
