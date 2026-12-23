import {study} from '../../shared/specimen.js';
import {stage} from '../../shared/stage.js';
import bloom from './model/pelican-bloom.glb?url';
import reference from '../meadow-01/pelican-open.png';

study({
  title: 'Pelican bloom', section: 'bloom',
  models: {bloom: {url: bloom, name: 'Pelican bloom', reference, filename: 'pelican-bloom.glb'}},
  target: [.05,.275,0], direction: [.39,.36,2.46], fov: 19,
  frameWidth: 1.37, frameHeight: 1.07, minimum: .91,
  habitat: stage({span:1.2, background:0x526554, floor:0x34422d, shadows:[[0,0,1.12,1.12]]})
});
