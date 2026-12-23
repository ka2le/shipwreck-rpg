import {viewCreature} from '../../shared/creature-viewer.js';
import rat from './model/octo-rat.glb?url';
import {meadow} from './meadow.js';

document.getElementById('download').href=rat;
viewCreature({
  title:'Octo-rat', models:{rat:{url:rat,name:'Octo-rat',scale:1}},
  target:[0,.27,.05], direction:[1.2,.57,1.85],
  frameWidth:1.75, frameHeight:1.38, minimum:.51,
  habitat:meadow, exposure:1.12
});
