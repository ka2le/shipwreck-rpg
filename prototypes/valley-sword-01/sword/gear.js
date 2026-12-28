// What the hero fights with: bare hands at first, then the old sword, then the emeralds that fit into its guard.
// Everything that makes a hero stronger is a number in this file. docs/vision/progression.md says what each step opens.
import { SWINGS } from './combat.js';

// One from the right, one from the left and an uppercut with the whole body behind it. Fists have to get close, meet
// one body at a time and are quieter than a blade.
export const FISTS = [
  {time: .4, hit: [.1, .21], chain: .3, damage: 5, arc: .62, reach: 1.5, from: .4, to: -.3, push: 1.6},
  {time: .4, hit: [.1, .21], chain: .3, damage: 5, arc: .62, reach: 1.5, from: -.4, to: .3, push: 1.6},
  {time: .72, hit: [.2, .32], chain: .56, damage: 10, arc: .6, reach: 1.6, from: .3, to: -.3, push: 4.5, heavy: true},
];

// power multiplies every cut and pace says how fast they follow. reach is in metres. through is the share of its force
// a cut keeps for the second and later bodies. burn is the share of a cut that goes on burning afterwards. ward is
// what is left of a blow against the hero. health is what a whole hero has, mend what every clean hit gives back.
const HERO = {power: 1, pace: 1, reach: 0, burn: 0, ward: 1, health: 100, mend: 0};
const BARE = {...HERO, bare: true, swings: FISTS, through: 0, noise: 2.6};
const SWORD = {...HERO, bare: false, swings: SWINGS, through: .32, noise: 4.5};

// In the order in which the valley gives them up. colour is the light in the stone, core its bright heart. short and
// does together say in the satchel what it is good for.
export const EMERALDS = [
  {id: 'flame', name: 'Ember emerald', short: 'Ember', does: 'burns what it cuts', colour: 0xff2a0a, core: 0xff9a3a, gives: {power: 1.2, burn: .3}},
  {id: 'reach', name: 'Winter emerald', short: 'Winter', does: 'reaches further', colour: 0x2f9dff, core: 0xc4f1ff, gives: {reach: 1, through: .8}},
  {id: 'ward', name: 'Storm emerald', short: 'Storm', does: 'halves every blow', colour: 0x9a4dff, core: 0xecc9ff, gives: {ward: .5}},
  {id: 'haste', name: 'Autumn emerald', short: 'Autumn', does: 'swings faster', colour: 0xffae17, core: 0xfff0a8, gives: {pace: 1.3}},
  {id: 'life', name: 'Spring emerald', short: 'Spring', does: 'adds to your health', colour: 0x22d873, core: 0xccffd8, gives: {health: 150}},
];
export const emerald = id => EMERALDS.find(e => e.id === id);

// ?arms=bare, ?arms=sword,flame or ?arms=all in the address, for trying a stage of the journey.
export const arms = text => text ? text === 'all' ? ['sword', ...EMERALDS.map(e => e.id)] : text.split(',') : null;

// The sword and its emeralds are kept between visits like treasure. Whoever reads a number from here always reads
// what the hero carries at that moment.
export function createGear({read = () => null, save = () => {}} = {}) {
  const set = new Set(), loose = new Set(), listeners = new Set();
  let sword = false;
  const gear = {
    set, // the emeralds in the sword
    loose, // those that were found by somebody without a sword to put them in
    get sword() { return sword; },
    has: id => id === 'sword' ? sword : set.has(id),
    found: id => gear.has(id) || loose.has(id),
    // Says whether anything has changed. The sword does not pull the loose emeralds in by itself, take them again.
    take(id) {
      if (gear.has(id) || id !== 'sword' && !emerald(id) || !sword && loose.has(id)) return false;
      if (id === 'sword') sword = true;
      else if (sword) { loose.delete(id); set.add(id); }
      else loose.add(id);
      keep();
      count(id);
      return true;
    },
    // Back to bare hands.
    drop() {
      sword = false;
      set.clear();
      loose.clear();
      keep();
      count(null);
    },
    // listen(id) hears of every find, and of null when everything is gone.
    watch(listen) { listeners.add(listen); }
  };
  const keep = () => save(JSON.stringify({sword, emeralds: [...set, ...loose]}));
  function count(id) {
    Object.assign(gear, sword ? SWORD : BARE);
    for (const e of EMERALDS) if (set.has(e.id)) Object.assign(gear, e.gives);
    for (const listen of listeners) listen(id);
  }
  try {
    const kept = JSON.parse(read()) ?? {};
    sword = kept.sword === true;
    for (const id of kept.emeralds ?? []) if (emerald(id)) (sword ? set : loose).add(id);
  } catch {/* Nothing readable was kept. */}
  count(null);
  return gear;
}
