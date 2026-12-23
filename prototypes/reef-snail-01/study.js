import {study} from '../../shared/specimen.js';
import {stage} from '../../shared/stage.js';
import amber from './model/reef-snail.glb?url';
import turquoise from './model/reef-snail-turquoise.glb?url';
import spiral from '../meadow-01/reef-snail.png';
import fan from '../meadow-01/directions/snail.png';

study({
  title: 'Reef snail', section: 'snail',
  models: {
    amber: {url: amber, label: 'Amber', name: 'Amber spiral', reference: spiral, filename: 'reef-snail.glb'},
    turquoise: {url: turquoise, label: 'Turquoise', name: 'Turquoise fan', reference: fan, filename: 'reef-snail-turquoise.glb'}
  },
  target: [.004,.037,0], direction: [.74,.27,.67], fov: 22,
  frameWidth: .245, frameHeight: .17, minimum: .15,
  habitat: stage({span:.24, background:0x293d50, floor:0x263336, light:1.55,
    shadows: [[0,0,.235,.167],[.077,0,.065,.062]]})
});
