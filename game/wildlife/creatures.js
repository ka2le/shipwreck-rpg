import {createEncounter as barkjaw} from './barkjaw/index.js';
import {createEncounter as claspwood} from './claspwood/index.js';
import {createEncounter as scavenger} from './scavenger/index.js';
import {createEncounter as snowkeel} from './snowkeel/index.js';
import {createEncounter as stormbell} from './stormbell/index.js';
import {createEncounter as tappinghunter} from './tappinghunter/index.js';
import {createEncounter as singlewing} from './singlewing/index.js';
import {createEncounter as seedling} from './seedling/index.js';

export const barkjawUrl = new URL('./barkjaw/barkjaw.glb', import.meta.url).href;
export const creatures = {
  barkjaw, claspwood, scavenger, snowkeel,
  stormbell, tappinghunter, singlewing, seedling
};
