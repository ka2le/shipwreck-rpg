import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Noise } from '../../../valley-01/util.js';
import { CAVE } from './gorge.js';
import { cave } from './den.js';

test('all den meshes cover the storm shelter and leave room for the pack and a sidestep',()=>{
  const seed=17653, noise=Noise(seed), land={height:()=>CAVE.y};
  const mats={rock:new THREE.MeshLambertMaterial(), bark:new THREE.MeshLambertMaterial()};
  const ray=new THREE.Raycaster();
  for (const name of ['phone','low','high']) {
    const solids={add(x,z,r){
      assert.ok(Math.abs(x-CAVE.x)-r>=2.75 || z<CAVE.z-4.1,`${name} blocked at ${x},${z}`);
    }};
    const group=cave({Q:{name},seed,noise,land,mats,solids,root:new THREE.Group()});
    const stone=group.getObjectByName('shelter-stone');
    const track=group.getObjectByName('den-silt').geometry.attributes.position;
    for(let i=0;i<track.count;i++) {
      if(Math.abs(track.getX(i))>2.1 || track.getZ(i)<-3.3 || track.getZ(i)>5) continue;
      assert.ok(track.getY(i)>0 && track.getY(i)<.021,`${name} floor clears paw shadows`);
    }
    const teeth=group.getObjectByName('den-dripstone').geometry;
    teeth.computeBoundingBox();
    assert.ok(teeth.boundingBox.min.y>=2.64,`${name} overhead clearance`);
    for (const mesh of ['den-scree','den-silt','den-dripstone','den-bones','shelter-stone']) {
      const {position,aHearth}=group.getObjectByName(mesh).geometry.attributes;
      assert.equal(aHearth.count,position.count);
      assert.ok(aHearth.array.every(Number.isFinite));
      assert.ok(aHearth.array.some(k=>k>0),`${name} light on ${mesh}`);
    }
    ray.ray.direction.set(0,-1,0);
    for (const z of [-CAVE.back,-2,0,3,CAVE.front]) {
      for (const x of [-CAVE.half,-1.7,0,1.7,CAVE.half]) {
        ray.ray.origin.set(x,14,z);
        assert.ok(ray.intersectObject(stone).length,`${name} roof leak at ${x},${z}`);
      }
    }
    ray.ray.direction.set(0,0,-1);
    for (const y of [1.1,1.62,2.1]) for (const x of [-2.45,-1,0,1,2.45]) {
      ray.ray.origin.set(x,y,9);
      const rear=ray.intersectObject(stone)[0];
      assert.ok(rear && rear.point.z<-4,`${name} room at ${x},${y}`);
    }
  }
});
