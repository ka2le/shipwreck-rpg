import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,startPose,turn,defaultQuality,resolution,EXTRA_HIGH} from '../shared/walk.js';

const meadow = {
  spawn:{x:0,z:0,pitch:.1,yaw:0},
  height:(x,z)=>-z*.1,
  constrain:(x,z)=>({x,z:Math.max(-10,z)})
};
function travel(hz,x,z,seconds) {
  const pose=startPose(meadow);
  for(let n=0;n<hz*seconds;n++)advance(pose,meadow,x,z,1/hz);
  return pose;
}
test('walks towards the view, follows terrain and stays inside the clearing',()=>{
  const pose=travel(60,0,1,6);
  assert.equal(pose.z,-10);assert.ok(Math.abs(pose.y-2.62)<.01);
  assert.equal(pose.walked,10);
});
test('diagonal movement and variable frame rate give consistent distances',()=>{
  const straight=travel(144,0,1,2),diagonal=travel(30,1,1,2),slow=travel(15,0,1,2);
  assert.ok(Math.abs(straight.walked-diagonal.walked)<.02);
  assert.ok(Math.abs(slow.z-straight.z)<.02);
});
test('look is bounded, reset is repeatable and the camera follows the new direction',()=>{
  const pose=startPose(meadow);
  turn(pose,Math.PI/2,80);
  advance(pose,meadow,0,1,.08);
  assert.ok(pose.x>0&&Math.abs(pose.z)<1e-6&&pose.pitch>=-1.42);
  assert.deepEqual(startPose(meadow),{...meadow.spawn,y:1.62,walked:0,bob:0,vx:0,vz:0});
});
test('initial detail and resolution scale on phones and integrated graphics',()=>{
  assert.equal(defaultQuality(true,'RTX'),'phone');
  assert.equal(defaultQuality(false,'ANGLE (Intel UHD Graphics 630)'),'low');
  assert.equal(defaultQuality(false,'GeForce RTX'),'high');
  for(const [quality,max] of [['phone',940*540],['low',1280*720],['high',1920*1080],[EXTRA_HIGH,2560*1440]]){
    assert.ok(Math.abs(3840*2160*resolution(3840,2160,2,quality)**2-max)<1);
    assert.equal(resolution(640,360,1,quality),1);
  }
});
