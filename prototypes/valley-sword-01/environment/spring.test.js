import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, MeshLambertMaterial } from 'three';
import { Noise } from '../../valley-01/util.js';
import { makeTerrain } from '../../valley-01/terrain.js';
import { escarpment as oldSpring } from '../../living-grove-01/landscape/spring.js';
import { lowerTerrain, waterY } from './terrain.js';
import { escarpment } from './spring.js';
import { fallingWater } from './water.js';
import { spring, plunge, G } from './course.js';

// The original cliff drew stones and plants from a single random stream.
// Check every solid in order, including those after the new cliff.
function makeSpring(build,name) {
  const seed=17653, noise=Noise(seed), terrain=lowerTerrain(makeTerrain(noise)), solids=[];
  terrain.solid=(...stone)=>solids.push(stone);
  const stock={
    plant(){},put(){},
    stone(x,z,r,h,depth=r) {
      if(h>.39) terrain.solid(x,z,Math.min(r,depth)*.91);
    }
  };
  const env={seed,noise,terrain,Q:{name},root:new Group(),
    mats:{rock:new MeshLambertMaterial(),bark:new MeshLambertMaterial()}};
  return {env,solids,cliff:build(env,stock)};
}

for(const name of ['phone','low']) test('spring keeps the route and reaches the pool on '+name,()=>{
  const {env,solids,cliff}=makeSpring(escarpment,name);
  assert.deepEqual(solids,makeSpring(oldSpring,name).solids);
  const t=Math.sqrt(2*(spring.y-waterY)/G);
  assert.ok(Math.abs(spring.lip+t*spring.speed-plunge.z)<.1);
  assert.ok(env.terrain.height(plunge.x,plunge.z)<waterY);
  assert.ok(cliff.probe(plunge.x,waterY,plunge.z)>0);
  fallingWater({...env,tex:{},shared:{},air:{moteMat:{uniforms:{}}}},cliff);
  for(const name of ['spring-bedrock','spring-pool','white-water','fall-spray']) {
    const g=env.root.getObjectByName(name).geometry;
    assert.ok(g.attributes.position.count>0);
    for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite), name);
  }
});
