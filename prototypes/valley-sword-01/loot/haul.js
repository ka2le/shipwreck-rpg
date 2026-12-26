import { POTION, draw } from '../satchel/treasures.js';
import { potionOdds } from '../satchel/bag.js';

// What one storm lets go of. Often nothing, now and then a small fortune.
export function haul(random,bag,{first=false}={}) {
  const k=random(), count=first ? 1 : k<.36 ? 0 : k<.74 ? 1 : k<.93 ? 2 : 3;
  const things=Array.from({length:count},()=>draw(random,bag).id);
  if(random()<potionOdds(bag)) things.push(POTION.id);
  return things;
}

// What the slain had swallowed or hoarded, and what was stowed in the wreckage. Most had nothing.
const HOARD={rat:.3,vent:1,barrel:.36,crate:.46,chest:0}; // a chest was packed with care
export function remains(random,bag,{kind,big=false}) {
  if(random()>(HOARD[kind] ?? (big ? .75 : .3))) return null;
  return random()<potionOdds(bag) ? POTION.id : draw(random,{found:bag.found,small:!big && kind!=='vent'}).id;
}
