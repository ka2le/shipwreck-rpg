import test from 'node:test';
import assert from 'node:assert/strict';
import { startPose } from '../../shared/walk.js';
import { spawn, walk, constrain, sizeAt, tiny, doorAngle } from './scale.js';

test('walking through the door and back changes size in both directions',()=>{
  const world = {spawn,constrain,height:(x,z)=>1.62*(sizeAt(x,z)-1)};
  const pose = startPose(world);
  assert.equal(pose.y,1.62);
  for(const direction of [1,-1]) {
    const limit=direction>0 ? -.16 : spawn.z;
    for(let i=0;i<240 && direction*(pose.z-limit)>0;i++) {
      const was=sizeAt(pose.x,pose.z);
      walk(pose,world,0,direction,.06,true);
      const size=sizeAt(pose.x,pose.z);
      assert.ok(direction*(was-size)>=0);
      assert.ok(Math.abs(was-size)<.06);
      if(doorAngle(pose.z)>0) assert.equal(size,tiny);
      if(pose.z<0) assert.ok(doorAngle(pose.z)>Math.PI/2);
    }
    assert.ok(direction*(pose.z-limit)<=0);
    assert.equal(sizeAt(pose.x,pose.z),direction>0 ? tiny : 1);
  }
  assert.equal(doorAngle(pose.z),0);
});
