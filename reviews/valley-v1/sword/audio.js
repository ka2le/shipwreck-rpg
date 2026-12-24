// Sword Island combat cues share the forest sound bus, including mute and pause.
import { clamp } from '../../../shared/walk.js';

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

  swing(n) {
    if (!this.ctx) return; const heavy = n === 2, o = this.out(n === 1 ? .15 : -.1, 1), at = heavy ? .12 : .05;
    this.hiss(o, {at, time: heavy ? .3 : .2, from: heavy ? 420 : 700, till: heavy ? 2300 : 3400, q: 1.6, gain: heavy ? .5 : .32, attack: .07});
    this.hiss(o, {at: at + .06, time: .16, from: 5200, till: 2600, q: 5, gain: .06, attack: .03});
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
