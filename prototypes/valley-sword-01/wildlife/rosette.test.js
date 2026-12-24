import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { Noise } from '../../valley-01/util.js';
import { makeTerrain } from '../../valley-01/terrain.js';
import { habitats, lowerTerrain } from '../environment/terrain.js';
import { clearance, plantBloom, scale } from './rosette.js';

test('the giant bloom rests on the bank and leaves the waterfall trail open',()=>{
  const scene=new Scene(), seed=17653, noise=Noise(seed);
  const terrain=lowerTerrain(makeTerrain(noise));
  for (const quality of ['phone','low','high']) {
    const bed=plantBloom({scene,quality,terrain,habitats,noise,seed,tex:{},shared:{}});
    const {x,y,z}=bed.pad.position;
    assert.ok(scale>1.4*4.05);
    assert.ok(terrain.pathDist(x,z)>clearance+.8);
    assert.ok(Math.abs(y-terrain.height(x,z))<.03);
    // Approach from every direction. Even the longest feeding leaf
    // leaves space for the walker's shoulders at the contact ring.
    for (let i=0; i<32; i++) {
      const a=i*Math.PI/16;
      const p=bed.constrain(x+Math.cos(a),z+Math.sin(a));
      const r=Math.hypot(p.x-x,p.z-z);
      assert.ok(r>.556*scale+.23 && r<.556*scale+.3);
    }
    const soil=bed.pad.getObjectByName('bloom ground');
    const positions=soil.geometry.attributes.position, v=new Vector3();
    for (let i=0; i<positions.count; i++) {
      v.fromBufferAttribute(positions,i);
      const radius=Math.hypot(v.x,v.z);
      if (radius<.47*scale) assert.ok(Math.abs(v.y)<.005);
      v.applyMatrix4(soil.matrixWorld);
      if (radius>clearance+.2) assert.ok(v.y<terrain.height(v.x,v.z));
    }
    bed.dispose();
    assert.equal(scene.children.length,0);
  }
});
