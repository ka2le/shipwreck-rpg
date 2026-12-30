import {test} from 'node:test';
import assert from 'node:assert/strict';
import {selectedTrials} from './performance-trials.js';

test('ordinary and Teleport walks request the compressed horizon unless explicitly disabled',()=>{
  assert.deepEqual(selectedTrials(''),new Set([15]));
  assert.deepEqual(selectedTrials('?travel&start=willow-bank'),new Set([15]));
  assert.deepEqual(selectedTrials('?trials=unknown,99'),new Set([15]));
  assert.deepEqual(selectedTrials('?trials=off'),new Set());
  assert.deepEqual(selectedTrials('?trials=all&trials=off'),new Set());
});

test('comparison links combine optional features with the default horizon',()=>{
  assert.deepEqual(selectedTrials('?trials=trees'),new Set([2,3,15]));
  assert.deepEqual(selectedTrials('?trials=frames'),new Set([9,10,15,16]));
  assert.deepEqual(selectedTrials('?trials=3,02,2,12&trials=13,99,foo'),new Set([2,3,12,13,15]));
  assert.deepEqual(selectedTrials('?trials=all'),new Set([2,3,9,10,12,13,15,16]));
});
