import {study} from '../../shared/specimen.js';
import rat from './model/octo-rat.glb?url';
import game from './model/octo-rat-game.glb?url';
import reference from '../meadow-01/directions/octo-rat.png';
import {whale} from './whale.js';

study({
  title: 'Octo-rat', section: 'octo-rat', animated: false,
  models: {
    grip: {url: rat, label: 'Sculpt', name: 'Octo-rat on whale hide', reference, filename: 'octo-rat.glb'},
    game: {url: game, label: 'Game mesh', name: 'Octo-rat game mesh', reference, filename: 'octo-rat-game.glb'}
  },
  target: [.01, .048, .137], direction: [-2.5, 1.32, 1.6], roll: .188, fov: 18,
  frameWidth: 1.58, frameHeight: 1.1, minimum: .98,
  habitat: whale, exposure: 1.08
});
