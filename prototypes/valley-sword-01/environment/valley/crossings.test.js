import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Noise } from '../../../valley-01/util.js';
import { BRIDGE } from './gorge.js';
import { fallenTree } from './crossings.js';

test('the shoulders and splinters leave the entire crossing walkable at each detail level',()=>{
  const seed=17653, noise=Noise(seed);
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  for (const name of ['phone','low','high']) {
    const solids={add(x,z,r){
      assert.ok(Math.abs(x-BRIDGE.x)-r-.3>=BRIDGE.width,'root intrudes on the path');
      return {};
    }};
    const tree=fallenTree({Q:{name},seed,noise,solids,root:new THREE.Group(),mats:{bark:new THREE.MeshLambertMaterial()}});
    for (let i=-20;i<=20;i++) {
      const z=BRIDGE.half*i/20;
      for (const side of [-1,-.5,0,.5,1]) {
        const x=BRIDGE.width*side;
        ray.ray.origin.set(x,3,z);
        const hit=ray.intersectObject(tree)[0];
        assert.ok(hit && Math.abs(hit.point.y)<.1,`${name} footing at ${x}, ${z}`);
      }
    }
  }
});
