import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {Noise} from '../valley-01/util.js';
import {makeTerrain} from '../valley-01/terrain.js';
import {habitats, lowerTerrain} from './landscape/terrain.js';
import {makeHabitats} from './wildlife/habitats.js';

const seed=17653, noise=Noise(seed);
const original=makeTerrain(noise), lower=lowerTerrain(original);

test('the opening keeps the original ground and collision boundaries',()=>{
  for(let z=17;z>=-16;z-=.5)for(let x=-12;x<=12;x++){
    assert.equal(lower.height(x,z),original.height(x,z));
    assert.deepEqual(lower.constrain(x,z,x,z+.1),original.constrain(x,z,x,z+.1));
  }
});

test('each habitat rests on level ground with room to approach the animal',()=>{
  const patches=makeHabitats({scene:new Scene(),habitats,noise,shared:{},tex:{},seed,quality:'low'});
  const thresholds={mole:1.45,bloom:1.45,snails:1.55,rat:3.85,ventback:5.85};
  for(const [key,{x,y,z,r}] of Object.entries(habitats)){
    const pad=patches.pads[key];
    assert.deepEqual([pad.position.x,pad.position.z],[x,z]);
    assert.ok(pad.position.y>=y);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      assert.equal(lower.height(x+.99*r*Math.sin(a),z+.99*r*Math.cos(a)),y);
    }
    // A frontal approach can trigger the response before the collision barrier.
    const edge=patches.constrain(x,z+.1);
    const distance=Math.hypot(edge.x-x,edge.z-z);
    assert.ok(distance>.1 && distance<thresholds[key],key);
  }
  patches.dispose();
});
