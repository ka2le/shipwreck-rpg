import {MathUtils, Vector3} from 'three';
import {study} from '../../shared/specimen.js';
import {stage} from '../../shared/stage.js';
import {ventPlumes} from '../creatures-01/steam.js';
import animal from './model/ventback.glb?url';
import prop from './model/clutch.glb?url';
import reference from '../meadow-01/directions/ventback.png';

function steam(model) {
  const rows = [
    [-.504,2.597,.672,.35], [.169,2.320,.662,.307],
    [.807,1.937,.556,.26], [1.376,1.802,.44,.197]
  ];
  const jets = rows.flatMap(([x,y,z,width],i) => [-1,1].map(side => ({
    node: model.getObjectByName('flue'+i+'_'+side),
    mouth: new Vector3(x,y,-side*z), width
  })));
  const {smoothstep} = MathUtils;
  return ventPlumes(model,jets,true,(t,clip) => clip.name==='Guard'
    ? smoothstep(t,1.18,1.65)*(1-smoothstep(t,2.15,3.1)) : 0);
}

study({
  title: 'Ventback', section: 'ventback',
  models: {parent: {url: animal, prop, name: 'Ventback', reference, filename: 'ventback.glb'}},
  target: [.23,1.22,.13], direction: [-.44,.15,1], fov: 20,
  frameWidth: 7.6, frameHeight: 4.64, minimum: 4.2,
  effects: steam, habitat: stage({span:7, background:0x546a7a, floor:0x373f46,
    shadows: [[0,0,6.6,3.7],[1.95,1.68,2.4,1.12,.725],[-1.42,.96,1.55,1.24],
      [-1.75,1.24,1.1,.74],[.92,1.02,1.23,.75]]})
});
