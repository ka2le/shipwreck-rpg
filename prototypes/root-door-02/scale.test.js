import test from 'node:test';
import assert from 'node:assert/strict';
import { startPose } from '../../shared/walk.js';
import { collision, opening, sizeAt, spawn, tiny, walk } from './scale.js';

const world={
  spawn,
  height:(x,z)=>1.62*(sizeAt(x,z)-1),
  constrain:collision([{cx:0,cz:-1.91,r:1.51}])
};
function step(p,side,forward,n) {
  for(let i=0;i<n;i++) walk(p,world,side,forward,1/60,false);
}

test('the outside fork stays full size around the whole oak',()=>{
  const p=startPose(world);
  for(let i=0;i<120;i++) {
    step(p,1,1,1);
    assert.equal(sizeAt(p.x,p.z),1);
  }
  for(let i=0;i<180;i++) {
    const a=2*Math.PI*i/180;
    assert.equal(sizeAt(5.35*Math.cos(a),5.35*Math.sin(a)),1);
  }
});

test('both sides have room for a long run at beetle height before growing',()=>{
  for(const side of [-1,1]) {
    const p=startPose(world,{x:0,z:1.05,yaw:0});
    step(p,side,0,240);
    assert.ok(p.x*side>1.5);
    assert.equal(p.z,1.05);
    assert.equal(p.yaw,0);
    assert.equal(sizeAt(p.x,p.z),tiny);
    step(p,side,0,240);
    assert.equal(sizeAt(p.x,p.z),1);
  }
});

test('only the doorway leads to the chamber and it stays open until we leave',()=>{
  const p=startPose(world);
  step(p,0,1,630);
  assert.ok(p.z<-.21 && p.z>-.26);
  assert.equal(opening(p.x,p.z),1);
  step(p,1,0,50);
  assert.ok(p.x>.1 && p.x<.18);
  assert.equal(opening(p.x,p.z),1);
  step(p,0,-1,42);
  assert.ok(p.z<0);
  assert.equal(opening(.48,-.41),0);
  const back=startPose(world,{x:0,z:-.18});
  step(back,0,-1,645);
  assert.ok(back.z>4.5);
  assert.equal(sizeAt(back.x,back.z),1);
  assert.equal(opening(back.x,back.z),0);
});
