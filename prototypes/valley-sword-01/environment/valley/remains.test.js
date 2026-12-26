import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Noise } from '../../../valley-01/util.js';
import { finish } from './land.js';
import { PLACES } from './geography.js';
import { layHull } from './hull.js';
import { layBones } from './bones.js';

test('the wreck and whale retain the same footing and passable spans at every detail',()=>{
  const seed=17653, noise=Noise(seed);
  for (const [site,build] of [['hull',layHull],['bones',layBones]]) {
    const {x,z,dx,dz}=PLACES[site], level=site==='hull' ? -92.76 : -87.65;
    const land={paint:true,height:()=>level,trail:()=>({d:4,w:1.2})};
    const mats={rock:new THREE.MeshLambertMaterial(),bark:new THREE.MeshLambertMaterial()};
    let original;
    for (const name of ['phone','low','high']) {
      const laid=[], solids={add:(...args)=>laid.push(args)};
      const parent=new THREE.Group(), root=new THREE.Group();
      const {group}=finish(build({land,solids,mats,parent,root,seed,noise,Q:{name}}));
      original??=laid;
      assert.deepEqual(laid,original);
      group.updateMatrixWorld(true);
      for (const lod of group.children) {
        const [near,far]=lod.levels.map(l=>l.object);
        assert.ok(far.geometry.index.count<.42*near.geometry.index.count);
        assert.equal(near.geometry.attributes.position,far.geometry.attributes.position);
        for (const m of [near,far]) {
          assert.ok(m.matrixWorld.equals(new THREE.Matrix4()));
          const {attributes,index}=m.geometry;
          for (const field of Object.values(attributes)) {
            assert.equal(field.count,attributes.position.count);
            assert.ok(field.array.every(Number.isFinite));
          }
          assert.ok(index.array.every(i=>i<attributes.position.count));
        }
        // A straight sight line from the approach through both openings.
        const eye=new THREE.Vector3(x-dx*30,level+1.62,z-dz*30);
        const ray=new THREE.Raycaster(eye,new THREE.Vector3(dx,0,dz).normalize(),0,57);
        assert.equal(ray.intersectObject(near).length,0,near.name);
      }
    }
  }
});
