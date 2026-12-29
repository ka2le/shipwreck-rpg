import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sightFor } from './sight.js';

test('Extra High keeps whole animals and small features visible farther down the trail',()=>{
  const high=sightFor({quality:'high'}), extra=sightFor({quality:'high',extraHigh:true});
  for(const name of ['view','rats','cinder','bloom','vent','snails']) assert.ok(extra[name]>high[name],name);
  for(const name of ['steps','small','large']) {
    for(const [i,[at,size]] of high[name].entries()) {
      assert.ok(extra[name][i][0]>at,name);
      assert.ok(extra[name][i][1]<=size,name);
    }
  }
  assert.deepEqual(['phone','low','high'].map(quality=>sightFor({quality}).view),[70,125,160]);
});
