import {createEncounter as barkjaw} from './barkjaw/index.js';
import {createEncounter as claspwood} from './claspwood/index.js';
import {createEncounter as scavenger} from './scavenger/index.js';
import {createEncounter as snowkeel} from './snowkeel/index.js';

export const barkjawUrl = new URL('./barkjaw/barkjaw.glb', import.meta.url).href;
export const creatures = {barkjaw, claspwood, scavenger, snowkeel};
