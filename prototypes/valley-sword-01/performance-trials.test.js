import {test} from 'node:test';
import assert from 'node:assert/strict';
import {selectedTrials} from './performance-trials.js';

test('comparison links combine groups and individual trials without changing ordinary visits',()=>{
  assert.deepEqual([...selectedTrials('?travel&start=willow-bank')],[]);
  assert.deepEqual([...selectedTrials('?trials=trees')],[2,3]);
  assert.deepEqual([...selectedTrials('?trials=frames')],[9,10,16]);
  assert.deepEqual([...selectedTrials('?trials=3,02,2,12&trials=13,99,foo')],[3,2,12,13]);
  assert.deepEqual([...selectedTrials('?trials=all')],[2,3,9,10,12,13,14,15,16,22]);
});
