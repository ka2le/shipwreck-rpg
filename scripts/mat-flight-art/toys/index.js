// Every picture and the toy that poses for it.
import {gentle,breezy,speedy} from './animals.js';
import {proud,calm,hand} from './small.js';
import {forest,weave,rush,reef,candy} from './worlds.js';

export const toys={gentle,breezy,speedy,star:proud,'star-again':calm,hand,forest,weave,rush,reef,candy,
  riders:()=>import('./riders.js').then(m=>m.riders())};
