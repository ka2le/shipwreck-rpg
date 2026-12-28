import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Noise } from '../valley-01/util.js';
import { landscape, pools, poolLevel, poolRise } from '../sleeping-hill-02/land.js';
import { shoreline } from './spring.js';

test('both irregular shorelines stay on the flat part of the rising shelf',()=>{
  const land=landscape(new T.Scene(),Noise(17653),new T.MeshBasicMaterial(),.28,shoreline);
  for(const p of pools) {
    assert.ok(land.height(p.x,p.z)<poolLevel-.5);
    for(let x=p.x-7;x<p.x+7;x+=.13) for(let z=p.z-6;z<p.z+6;z+=.13) {
      if(land.shore(x,z)>=1.22 || land.height(x,z)>=poolLevel) continue;
      assert.ok(Math.abs(land.swell(x,z)-poolRise)<.001);
      // The water grid extends 38 cells to either side of each centre.
      assert.ok(Math.abs(x-p.x)<38*.17 && Math.abs(z-p.z)<38*.14);
    }
  }
});
