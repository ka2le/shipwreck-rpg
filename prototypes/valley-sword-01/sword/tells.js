// What the animals sound like just before a blow, and as it comes.
//
// The sound of gathering strength breaks off when the animal commits.
// The quiet is a chance to move before the blow comes.

// Use the attack's own remaining time, including a shortened second blow.
// Older controllers without a countdown still get a cue. Claspwood has
// no lock, so its root creaks until the snap.
const legacy = {beetle:.39, spindler:.44, vent:.3, claspwood:.56, silkslug:.34};
export const lock = ({kind, lockIn}, again) => lockIn ?? (again && kind==='spindler' ? .24 : legacy[kind] ?? .42);

// n moments that crowd together towards the end of t.
function quicken(n, t, each) { for (let i = 0; i < n; i++) each(t * (1 - (1 - i / n) ** 1.7), i); }

// s is the Sound, o where it comes out, t the time until the lock and v the pitch of this one animal.
const GATHER = {
  // They spring. Small dry sounds, close together.
  rat(s, o, t, v) { // teeth
    quicken(5, t, (at, i) => s.hiss(o, {at, time: .022, from: (2900 + i * 170) * v, q: 9, gain: .26}));
    s.swell(o, {time: t, from: 560 * v, till: 910 * v, type: 'triangle', cut: 2400, gain: .045});
  },
  beetle(s, o, t, v) { // a leg drawn along the wing case
    s.swell(o, {time: t, from: 2700 * v, till: 3500 * v, q: 6, beat: 34, gain: .34});
  },
  seedling(s, o, t, v) { // leaves and thorns
    for (let i = 0; i < 6; i++) s.hiss(o, {at: t * (i + Math.random() * .7) / 6.4, time: .05, from: (3300 + Math.random() * 1500) * v, till: 2100, q: 1.3, gain: .1 + i * .022, attack: .012});
  },
  scavenger(s, o, t, v) { // two wet sniffs
    s.hiss(o, {time: t * .36, from: 900 * v, till: 1900 * v, q: 2.4, gain: .26, attack: t * .28});
    s.hiss(o, {at: t * .5, time: t * .5, from: 1000 * v, till: 2500 * v, q: 2.4, gain: .34, attack: t * .42});
  },
  tappinghunter(s, o, t, v) { // its own drumming, hurried
    quicken(4, t, (at, i) => {
      s.hiss(o, {at, time: .06, from: 3400 * v, till: 510, type: 'lowpass', gain: .22 + i * .03});
      s.tone(o, {at, time: .075, from: (i % 2 ? 1060 : 890) * v, till: 380, gain: .09});
    });
  },
  rival(s, o, t, v) { // a root knife, whetted twice
    s.hiss(o, {time: t * .42, from: 1500 * v, till: 3300 * v, q: 5, gain: .3, attack: t * .3});
    s.hiss(o, {at: t * .52, time: t * .48, from: 1900 * v, till: 4300 * v, q: 5, gain: .36, attack: t * .4});
  },
  spindler(s, o, t, v) { // a strand drawn tight under quick feet
    s.swell(o, {time: t, from: 147 * v, till: 233 * v, type: 'triangle', cut: 1500, gain: .15});
    quicken(4, t, at => s.hiss(o, {at, time: .016, from: 1950 * v, q: 11, gain: .24}));
  },
  singlewing(s, o, t, v) { // two heavy strokes, then it hangs on its wings. The cry before them is its own
    for (const at of [0, t * .5]) s.hiss(o, {at, time: t * .46, from: 430 * v, till: 170 * v, q: .8, type: 'lowpass', gain: .6, attack: t * .2});
  },
  thornprowler(s, o, t, v) { // a growl
    s.swell(o, {time: t, from: 64 * v, till: 92 * v, type: 'sawtooth', cut: 760, beat: 27, gain: .3});
    s.swell(o, {time: t, from: 520 * v, till: 880 * v, q: 1.4, gain: .1});
  },

  // They come with their whole weight. One low, broad sound.
  mantleback(s, o, t, v) { // a foot comes down and the gills fill
    s.tone(o, {time: .16, from: 94 * v, till: 40, gain: .4});
    s.swell(o, {time: t, from: 230 * v, till: 640 * v, q: 1.1, gain: .5});
  },
  vent(s, o, t, v) { // a hiss over a rattle in the throat
    s.swell(o, {time: t, from: 1100 * v, till: 2700 * v, q: .9, gain: .3});
    s.swell(o, {time: t, from: 47 * v, till: 66 * v, type: 'sawtooth', cut: 480, beat: 17, gain: .3});
  },
  cuphorn(s, o, t, v) { // the hoof scrapes twice
    for (const at of [0, t * .48]) {
      s.hiss(o, {at, time: t * .4, from: 980 * v, till: 300 * v, q: 1, gain: .42, attack: .03});
      s.tone(o, {at, time: .08, from: 120 * v, till: 58, gain: .3});
    }
  },
  rimeantler(s, o, t, v) { // frost cracks along the rack
    quicken(5, t, at => s.hiss(o, {at, time: .026, from: (3600 + Math.random() * 1300) * v, q: 7, gain: .26}));
    s.swell(o, {time: t, from: 392 * v, till: 415 * v, type: 'triangle', cut: 3000, gain: .09});
  },
  barkjaw(s, o, t, v) { // a strip of bark tears
    s.swell(o, {time: t, from: 760 * v, till: 1500 * v, q: 1.5, beat: 25, gain: .44});
  },
  snowkeel(s, o, t, v, hold) { // the crust gives way over something that swims
    s.swell(o, {time: t, hold, from: 170 * v, till: 430 * v, q: .7, gain: .6});
    quicken(4, t, at => s.hiss(o, {at, time: .04, from: 1300 * v, till: 700, q: 2, gain: .24}));
  },

  // They throw. Something fills up or is swung, and climbs.
  glassbrood(s, o, t, v) { // the cheeks fill
    quicken(6, t, (at, i) => s.tone(o, {at, time: .06, from: 210 * 1.17 ** i * v, till: 330 * 1.17 ** i * v, gain: .15, attack: .012}));
  },
  lanternwyrm(s, o, t, v) { // breath on an ember
    s.swell(o, {time: t, from: 320 * v, till: 1150 * v, q: .8, gain: .44});
    quicken(4, t, at => s.hiss(o, {at, time: .02, from: 1700 + Math.random() * 1800, q: 5, gain: .16}));
  },
  stormbell(s, o, t, v) { // sparks, more and more of them
    quicken(7, t, (at, i) => s.hiss(o, {at, time: .016, from: 2400 + Math.random() * 3000, q: 1.5, gain: .12 + i * .035}));
    s.swell(o, {time: t, from: 116 * v, till: 133 * v, type: 'sawtooth', cut: 620, gain: .1});
  },
  veilspinner(s, o, t, v) { // a knot of silk swung round and round
    s.swell(o, {time: t, from: 900 * v, till: 2600 * v, q: 3, beat: 8, gain: .36});
  },

  // They strike from where they are. Something is stretched.
  claspwood(s, o, t, v) { // a living root bends
    quicken(7, t, (at, i) => s.hiss(o, {at, time: .035, from: (230 + i * 19) * v, q: 13, gain: .8}));
    s.swell(o, {time: t, from: 58 * v, till: 88 * v, type: 'sawtooth', cut: 420, gain: .2});
  },
  silkslug(s, o, t, v) { // a wet foot lets go of the stone
    s.swell(o, {time: t, from: 860 * v, till: 300 * v, q: 5, gain: .42});
  },
  duskcoil(s, o, t, v) { // it hisses for itself. This is only the scales, ring against ring
    quicken(6, t, at => s.hiss(o, {at, time: .03, from: 1500 * v, till: 1100, q: 5, gain: .22}));
  },

  other(s, o, t, v) { // a breath
    s.swell(o, {time: t, from: 480 * v, till: 1300 * v, q: 1.2, gain: .34});
  }
};

export const voices = Object.keys(GATHER);

// Whoever flies, floats, swims, crawls or is rooted breaks no twig.
const SOFT = new Set(['singlewing', 'stormbell', 'claspwood', 'snowkeel', 'silkslug', 'duskcoil']);

// unseen is somebody behind the walker. Their weight on the ground gives them away before their voice does.
export function gather(s, o, kind, time, voice, unseen, hold) {
  if (unseen && !SOFT.has(kind)) {
    s.hiss(o, {time: .02, from: 1500, q: 1.6, gain: .7});
    s.hiss(o, {at: .05, time: .03, from: 1050, till: 700, q: 1.4, gain: .45});
    s.tone(o, {time: .1, from: 120, till: 52, gain: .35});
  }
  (GATHER[kind] ?? GATHER.other)(s, o, time, voice, hold);
}

const HEAVY = new Set(['mantleback', 'vent', 'cuphorn', 'rimeantler', 'barkjaw', 'snowkeel']);
const THROWN = new Set(['glassbrood', 'lanternwyrm', 'veilspinner']);
const LASHING = new Set(['claspwood', 'alarmcaller', 'silkslug', 'duskcoil']);

// The blow itself, by the way it comes: a rush, a throw, a lash or, for everybody else, a leap.
export function strike(s, o, kind) {
  if (HEAVY.has(kind)) {
    s.hiss(o, {time: .3, from: 900, till: 170, q: .9, gain: .6, attack: .04});
    s.tone(o, {time: .26, from: 132, till: 48, gain: .5});
  } else if (THROWN.has(kind)) {
    s.hiss(o, {time: .13, from: 1300, till: 3800, q: 1.3, gain: .42, attack: .02});
    s.tone(o, {time: .08, from: 290, till: 720, gain: .16});
  } else if (LASHING.has(kind)) {
    s.hiss(o, {time: .15, from: 800, till: 4300, q: 1.4, gain: .5, attack: .1});
  } else if (kind === 'stormbell') {
    for (let i = 0; i < 5; i++) s.hiss(o, {at: i * .022, time: .02, from: 2600 + Math.random() * 3600, q: 1.5, gain: .5 - i * .07});
  } else {
    s.hiss(o, {time: .22, from: 2600, till: 420, q: 1.1, gain: .42, attack: .03});
    s.tone(o, {time: .2, from: 420, till: 150, gain: .13, type: 'sawtooth'});
  }
}
