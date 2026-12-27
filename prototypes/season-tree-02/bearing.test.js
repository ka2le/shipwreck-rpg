import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bearing } from './oak.js';

test('walking out or returning from any distance keeps the whole year tied to position',()=>{
  assert.deepEqual(bearing(0,14).toArray(),[1,0,0,0]);
  assert.deepEqual(bearing(4,0).toArray(),[0,1,0,0]);
  assert.deepEqual(bearing(0,-12).toArray(),[0,0,1,0]);
  assert.deepEqual(bearing(-9,0).toArray(),[0,0,0,1]);
  assert.deepEqual(bearing(-1,1).toArray(),[.5,0,0,.5]);
  assert.deepEqual(bearing(3,-4),bearing(30,-40));
});

test('one continuous sweep carries the crown across all four compass points',()=>{
  const step=Math.PI/180;
  let previous=bearing(0,1);
  for(let n=1;n<=360;n++) {
    const current=bearing(Math.sin(n*step),Math.cos(n*step));
    const weights=current.toArray();
    assert.ok(weights.every(w=>w>=0 && w<=1));
    assert.equal(weights.reduce((a,b)=>a+b),1);
    assert.ok(current.clone().sub(previous).length()<=step*Math.SQRT2);
    previous=current;
  }
});
