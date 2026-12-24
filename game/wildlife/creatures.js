import {createEncounter as barkjaw} from './barkjaw/index.js';
import {createEncounter as claspwood} from './claspwood/index.js';
import {createEncounter as scavenger} from './scavenger/index.js';
import {createEncounter as snowkeel} from './snowkeel/index.js';
import {createEncounter as stormbell} from './stormbell/index.js';
import {createEncounter as tappinghunter} from './tappinghunter/index.js';
import {createEncounter as singlewing} from './singlewing/index.js';
import {createEncounter as seedling} from './seedling/index.js';
import {createEncounter as cuphorn} from './cuphorn/index.js';
import {createEncounter as rimeantler} from './rimeantler/index.js';
import {createEncounter as mantleback} from './mantleback/index.js';
import {createEncounter as duskcoil} from './duskcoil/index.js';
import {createEncounter as glassbrood} from './glassbrood/index.js';
import {createEncounter as veilspinner} from './veilspinner/index.js';
import {createEncounter as lanternwyrm} from './lanternwyrm/index.js';
import {createEncounter as spindler} from './spindler/index.js';
import {createEncounter as silkslug} from './silkslug/index.js';
import {createEncounter as thornprowler} from './thornprowler/index.js';
import {createEncounter as alarmcaller} from './alarmcaller/index.js';

export const models = {
  barkjaw: new URL('./barkjaw/barkjaw.glb', import.meta.url).href,
  cuphorn: new URL('./cuphorn/cuphorn.glb', import.meta.url).href
};
export const creatures = {
  barkjaw, claspwood, scavenger, snowkeel,
  stormbell, tappinghunter, singlewing, seedling,
  cuphorn, rimeantler, mantleback, duskcoil, glassbrood,
  veilspinner, lanternwyrm, spindler, silkslug, thornprowler, alarmcaller
};
