import test from 'node:test';
import assert from 'node:assert/strict';
import {shift} from './shift.js';

test('the ridge shifts steadily while the birds scatter, then stays put',()=>{
  assert.equal(shift(0),shift(1));
  assert.ok(shift(8)-shift(0)>100);
  assert.ok(shift(38)-shift(0)>800);
  for(let t=0;t<40;t+=.1) {
    const travel=shift(t+.1)-shift(t);
    assert.ok(travel>=0 && travel<3);
    if(t>6 && t<31) assert.ok(travel>2);
  }
  assert.equal(shift(38),shift(600));
});
