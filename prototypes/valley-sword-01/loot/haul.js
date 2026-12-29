import { POTION } from '../satchel/treasures.js';

// Always a flask to chase. A depleted belt sometimes earns a pair in a
// breakable chest. The mole still makes an occasional find of its own.
export function haul(random,bag) {
  return bag.potions<2 && random()<.45 ? [POTION.id,POTION.id] : [POTION.id];
}

// What the slain had swallowed or hoarded, and what was stowed in the wreckage. Most had nothing.
const HOARD={rat:.3,vent:1,barrel:.36,crate:.46,chest:0}; // a chest was packed with care
export function remains(random,bag,{kind,big=false}) {
  if(random()>(HOARD[kind] ?? (big ? .75 : .3))) return null;
  return POTION.id;
}
