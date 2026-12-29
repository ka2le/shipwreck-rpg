// What the hero fights with: bare hands at first, then the old sword, then the emeralds that fit into its guard.
import { SWINGS } from './combat.js';
import { createProgression } from './progression.js';

// One from the right, one from the left and an uppercut with the whole body behind it. Fists have to get close, meet
// one body at a time and are quieter than a blade.
export const FISTS = [
  {time: .4, hit: [.1, .21], chain: .3, damage: 5, arc: .62, reach: 1.5, from: .4, to: -.3, push: 1.6},
  {time: .4, hit: [.1, .21], chain: .3, damage: 5, arc: .62, reach: 1.5, from: -.4, to: .3, push: 1.6},
  {time: .72, hit: [.2, .32], chain: .56, damage: 10, arc: .6, reach: 1.6, from: .3, to: -.3, push: 4.5, heavy: true},
];

// Pace, extra reach in metres and the portion of a cut that goes on burning afterwards.
// The permanent edge lives on the sword itself, independent of the five presets.
const HERO = {pace: 1, reach: 0, burn: 0, health: 100};
const BARE = {...HERO, bare: true, swings: FISTS, through: 0, noise: 2.6};
const SWORD = {...HERO, bare: false, swings: SWINGS, through: .32, noise: 4.5};

// Keep the first five IDs stable for old finds and bookmarked starts.
export const EMERALDS = [
  {id: 'flame', name: 'Ember emerald', short: 'Ember', does: 'burns cut foes for a few seconds and splits magical ice', colour: 0xff2a0a, core: 0xff9a3a, gives: {burn: .3}},
  {id: 'reach', name: 'Winter emerald', short: 'Winter', does: 'reaches 1 m farther and carries 80% of a cut through the pack', colour: 0x2f9dff, core: 0xc4f1ff, gives: {reach: 1, through: .8}},
  {id: 'ward', name: 'Storm emerald', short: 'Storm', does: 'shields 25 health after 6 seconds without a hit', colour: 0x9a4dff, core: 0xecc9ff},
  {id: 'haste', name: 'Autumn emerald', short: 'Autumn', does: 'swings 30% faster', colour: 0xffae17, core: 0xfff0a8, gives: {pace: 1.3}},
  {id: 'life', name: 'Spring emerald', short: 'Spring', does: 'adds 30 maximum health without healing', colour: 0x22d873, core: 0xccffd8, gives: {health: 130}},
  {id: 'tailwind', name: 'Tailwind emerald', short: 'Tailwind', does: 'runs 20% faster after 2 seconds straight, until a sharp turn or hit', colour: 0x09cecc, core: 0xb9ffff},
  {id: 'hare', name: 'Hare emerald', short: 'Hare', does: 'jumps a third higher at a run and climbs 2.4 m ledges', colour: 0xe8848d, core: 0xffdfca},
  {id: 'moss', name: 'Moss emerald', short: 'Moss', does: 'halves footstep range and silences landings', colour: 0x84b631, core: 0xe2ff91},
  {id: 'milkweed', name: 'Milkweed emerald', short: 'Milkweed', does: 'slows every fall and prevents fall damage', colour: 0xe2d6ae, core: 0xfffee0},
  {id: 'hookthorn', name: 'Hookthorn emerald', short: 'Hookthorn', does: 'tethers two foes in one cut so a lunge trips the other', colour: 0xbf1849, core: 0xff91ab},
  {id: 'aftershock', name: 'Aftershock emerald', short: 'Aftershock', does: 'blasts ground foes back on a landing cut or heavy third blow', colour: 0xc35f26, core: 0xffd484},
  {id: 'frostrose', name: 'Frostrose emerald', short: 'Frostrose', does: 'slows each foe on first contact and freezes wet foes instead', colour: 0xa680cf, core: 0xeff5ff},
];
export const emerald = id => EMERALDS.find(e => e.id === id);

// ?arms=bare, ?arms=sword,flame or ?arms=all in the address, for trying a stage of the journey.
export const arms = text => text ? text === 'all' ? ['sword', ...EMERALDS.map(e => e.id)] : text.split(',') : null;

export function createGear({read = () => null, save = () => {}} = {}) {
  return createProgression({
    read, save, emerald,
    apply(gear) {
      Object.assign(gear, gear.sword ? SWORD : BARE);
      for (const id of gear.set) Object.assign(gear, emerald(id).gives);
    },
  });
}
