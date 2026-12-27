import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Noise } from '../../../valley-01/util.js';
import { HOLLOW } from './gorge.js';
import { SEAT, hollow } from './hollow.js';

test('both breaks in the stump clear a walker, with solid flanks at every detail level',()=>{
  const seed=17653, noise=Noise(seed), land={height:()=>HOLLOW.y};
  const ray=new THREE.Raycaster(), V=THREE.Vector3;
  const radius=1.2, up=new V(0,1,0);
  for(const name of ['phone','low','high']) {
    const solids={add(x,z,r){
      assert.ok(Math.abs(z-HOLLOW.z)-r>=radius+.3,`${name} root blocks the trail`);
      return {};
    }};
    const mats={bark:new THREE.MeshLambertMaterial({side:THREE.DoubleSide}),ivy:new THREE.MeshLambertMaterial({side:THREE.DoubleSide})};
    const tree=hollow({seed,noise,land,solids,mats,Q:{name},root:new THREE.Group()});
    // The knot that holds the sword is stepped over. It stays below the knee and out of the walls' way.
    const knot=tree.getObjectByName('stump-seat');
    knot.geometry.computeBoundingBox();
    const {min,max}=knot.geometry.boundingBox;
    assert.ok(max.y<=SEAT.height+.12 && Math.max(-min.x,-min.z,max.x,max.z)<1.9,name+' knot stands in the way');
    knot.removeFromParent();
    // The local z axis is the line of travel. Look up from the path
    // through each break, including below the loose splinters and ivy.
    for(const x of [-radius,0,radius]) for(let z=-4;z<=4;z+=.25) {
      ray.set(new V(x,.15,z),up);
      const hit=ray.intersectObject(tree)[0];
      assert.ok(!hit || hit.point.y>2.1,`${name} low obstruction at ${x}, ${z}`);
    }
    for(const side of [-1,1]) for(const z of [-1,0,1]) {
      ray.set(new V(0,1.62,z),new V(side,0,0));
      const hit=ray.intersectObject(tree.getObjectByName('stump-heartwood'))[0];
      assert.ok(hit && hit.distance>1.8 && hit.distance<3,`${name} missing inner wall at ${z}`);
    }
  }
});
