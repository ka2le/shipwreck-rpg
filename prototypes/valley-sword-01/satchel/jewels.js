import {emerald} from '../sword/gear.js';
import {MATERIALS, ghostHare, reveal} from '../sword/progression.js';
import {picture} from './pictures.js';

const gains = {
  flame: 'burning cuts', reach: '1 m reach & cleaving', ward: '25-point shield',
  haste: '30% faster cuts', life: '30 maximum health', tailwind: '20% running speed',
  hare: 'higher jumps & climbs', moss: 'quiet steps & silent landings', milkweed: 'slow, safe falls',
  hookthorn: 'tethering cuts', aftershock: 'ground blasts', frostrose: 'slowing first hits'
};

export const colour = number => '#' + number.toString(16).padStart(6,'0');
export const gem = id => `<img class="jewel" alt="" draggable="false" style="--stone:${colour(emerald(id).colour)}" src="${picture(id)}">`;
export const gems = row => row.filter(Boolean).map(gem).join('');
export const names = row => row.filter(Boolean).map(id => emerald(id).short).join(' · ');
export function title(row) {
  if (ghostHare(row)) return 'Ghost Hare';
  if (!row.some(Boolean)) return 'Empty';
  return row.includes('flame') ? 'Ember' : emerald(row.find(Boolean)).short;
}
export function trade(row, next) {
  const change = (a,b) => a.filter(id => id && !b.includes(id)).map(id => gains[id]).join(', ');
  const lose = change(row,next), gain = change(next,row);
  return [lose && '<span>Lose ' + lose + '</span>', gain && '<span class="gain">Gain ' + gain + '</span>'].filter(Boolean).join(' ');
}

export function part(id, count) {
  const {name,need} = MATERIALS[id];
  return `<span class="part"><img src="${picture(id)}" alt="" draggable="false">${name} <b>${count}/${need}</b></span>`;
}
export const bill = (recipe,gear) => recipe.parts.map(id => part(id,gear.stock[id])).join('');

// Two roots peel back to show the empty bed. Only entering a ring frees it.
export function covered(recipe,gear) {
  const k = .74 * reveal(gear,recipe), tint = colour(MATERIALS[recipe.parts[0]].colour);
  const root = '<path d="M3 43 Q4 27 19 23 T3 2 M11 31 Q18 28 19 41 M11 13 18 5" stroke-width="5"/><path d="M3 43 Q4 27 19 23 T3 2 M11 31 Q18 28 19 41 M11 13 18 5" stroke="#fff8b6" opacity=".6"/>';
  return `<svg aria-hidden="true" viewBox="0 0 44 44" class="roots" style="color:${tint}">
    <g transform="scale(${1-k} 1)">${root}</g><g transform="rotate(180 22 22) scale(${1-k} 1)">${root}</g>
    <path d="M18 22v-4a4 4 0 0 1 8 0v4M16 21h12v10H16Z" stroke="#efd6a4" stroke-width="2" fill="#192020"/>
  </svg>`;
}
