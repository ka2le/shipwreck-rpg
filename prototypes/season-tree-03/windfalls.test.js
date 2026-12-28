import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector4 } from 'three';
import { bearing } from '../season-tree-02/oak.js';
import { deposits } from './windfalls.js';

test('route to winter changes the litter even when the crown matches',()=>{
  const direct=new Vector4(0,0,0,0);
  deposits(direct,bearing(0,14),0,14);
  const around=direct.clone();
  deposits(around,bearing(11,0),5,11);
  deposits(around,bearing(0,-12),5,12);
  for(const visit of [direct,around]) deposits(visit,bearing(-4,0),20,4);
  assert.equal(direct.w,around.w);
  assert.equal(direct.y+direct.z,0);
  assert.ok(around.y>.8 && around.z>.8);
  deposits(around,bearing(0,-100),180,100);
  assert.equal(around.length(),0);
});
