import test from 'node:test';
import assert from 'node:assert/strict';
import {startPose} from '../../shared/walk.js';
import {path, calendar, circuit} from './circle.js';

test('a circuit visits the four seasons and the same spring forty years on',()=>{
  const seasons=[0,.25,.5,.75,1].map(turn=>calendar(turn*circuit));
  assert.deepEqual(seasons.map(s=>s.name),['Spring','Summer','Autumn','Winter','Spring']);
  assert.deepEqual(seasons.map(s=>s.years),[0,0,0,0,40]);
  assert.equal(seasons[0].spring,seasons[4].spring);
  assert.equal(calendar(3*circuit).years,120);
});

test('looking around, sidestepping and waiting leave the date alone. Backtracking restores it',()=>{
  const pose=startPose(path);
  const move=(side,forward,n)=>{
    for(let i=0;i<n;i++) path.advance(pose,path,side,forward,1/60,true);
  };
  pose.yaw=Math.PI*.61;
  move(0,1,640);
  move(0,0,180);
  const before=pose.z;
  assert.equal(calendar(-before).years,40);
  move(1,0,100);
  move(0,0,180);
  assert.ok(Math.abs(pose.z-before)<1e-8);
  move(0,-1,655);
  assert.equal(pose.z,0);
});
