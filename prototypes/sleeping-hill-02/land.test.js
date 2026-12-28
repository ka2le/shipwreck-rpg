import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Noise } from '../valley-01/util.js';
import { breathing, landscape, pools, poolLevel, poolRise } from './land.js';

test('the breathing ground carries feet and roots, keeping both shorelines level',()=>{
  const root=new T.Scene();
  const land=landscape(root,Noise(17653),new T.MeshBasicMaterial(),.32);
  const surface=root.getObjectByName('Hillside');
  assert.equal(land.swell(0,34),0);
  assert.equal(land.swell(39,7),0);
  assert.ok(land.swell(0,12)>3.8);
  assert.equal(breathing(0),0);
  assert.equal(breathing(3.8),1);
  assert.equal(breathing(9.7),0);

  for(const p of pools) {
    assert.ok(land.height(p.x,p.z)<poolLevel-.5);
    for(let x=p.x-6;x<=p.x+6;x+=.2) for(let z=p.z-5;z<=p.z+5;z+=.2) {
      if(land.shore(x,z)<1.07) assert.ok(Math.abs(land.swell(x,z)-poolRise)<.001);
    }
  }

  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const t of [0,1.9,3.8,6,9.7]) {
    const b=breathing(t);
    land.move(b);
    for(const [x,z] of [[4.3,8.5],[-3.4,29],[17.31,-12.4],[-6.2,-4.1],[-4.2,2.4]]) {
      ray.ray.origin.set(x,60,z);
      const y=ray.intersectObject(surface)[0].point.y;
      assert.ok(Math.abs(y-land.height(x,z)-land.swell(x,z)*b)<.00001);
    }
  }
});
