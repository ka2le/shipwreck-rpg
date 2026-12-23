import * as T from 'three';
import {study} from '../../shared/specimen.js';
import {stage} from '../../shared/stage.js';
import mole from './model/wreck-mole.glb?url';
import reference from '../meadow-01/directions/mole.png';

function mound(material) {
  const hill = new T.PlaneGeometry(.48,.48,88,88).rotateX(-Math.PI/2);
  const p = hill.attributes.position;
  for (let i=0; i<p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const r = Math.hypot(x,z*.83);
    const ridge = Math.exp(-(((r-.08)/.058)**2));
    const rough = Math.sin(x*321)*Math.cos(z*396)+Math.sin(z*152+x*142);
    p.setY(i, ridge*(.052+.005*rough)-.005);
  }
  hill.computeVertexNormals();
  const earth = material.clone();
  earth.map = earth.bumpMap = material.map.clone();
  earth.map.repeat.setScalar(1);
  const mesh = new T.Mesh(hill,earth);
  mesh.position.set(0,0,-.076);
  mesh.receiveShadow = true;
  return mesh;
}

study({
  title: 'Wreck mole', section: 'mole',
  models: {mole: {url: mole, name: 'Wreck mole', reference, once: ['Retreat'], filename: 'wreck-mole.glb'}},
  target: [.06,.068,.075], direction: [.008,.149,1], fov: 16.6,
  frameWidth: .44, frameHeight: .31, minimum: .29,
  habitat: stage({span:.48, background:0x354532, floor:0x44332a, terrain:mound,
    shadows:[[.197,.157,.068,.024],[-.077,.144,.139,.058],[0,.055,.15,.13]]})
});
