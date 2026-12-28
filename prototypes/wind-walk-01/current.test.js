import test from 'node:test';
import assert from 'node:assert/strict';
import { startPose } from '../../shared/walk.js';
import { crossing, spawn, lip, section, windSpeed } from './current.js';

function walk(t=0) {
  const ground={height:()=>0,room:(_,z)=>Math.abs(z)-lip};
  const world={...crossing(ground,false),constrain:(x,z)=>({x,z}),spawn};
  const p={...startPose(world),time:t};
  const move=(side,forward,n)=>{
    for(let i=0;i<n;i++) world.advance(p,world,side,forward,1/30,true);
  };
  return {p,move};
}

test('standing through a reversal changes only height, even after turning around',()=>{
  const {p,move}=walk();
  p.z=0;
  p.x=.83;
  p.yaw=Math.PI;
  move(0,0,9);
  const low=p.y,initial=windSpeed(p.time);
  move(0,0,193);
  assert.ok(p.y>low+3);
  assert.ok(initial*windSpeed(p.time)<0);
  assert.deepEqual([p.x,p.z,p.yaw],[.83,0,Math.PI]);
});

test('both directions, any gust phase, with the player steering each bend',()=>{
  for(const time of [0,2,4,6,8]) {
    const {p,move}=walk(time);
    for(const dir of [1,-1]) {
      p.yaw=-.15;
      move(0,dir,125);
      p.yaw=.50;
      move(0,dir,111);
      p.yaw=-.26;
      move(0,dir,125);
      assert.ok(-dir*p.z>lip);
      assert.equal(p.fall,0);
    }
  }
});

test('walking off the side falls and recovers in place along the current',()=>{
  const {p,move}=walk();
  move(0,1,100);
  move(0,0,20);
  p.yaw=0;
  const z=p.z;
  move(1,0,37);
  assert.ok(p.fall>0);
  move(1,0,40);
  assert.equal(p.fall,0);
  assert.ok(Math.abs(p.z-z)<.001);
  assert.ok(Math.abs(p.x-section(z,p.time).x)<section(z,p.time).width);
  const x=p.x;
  move(-1,0,12);
  assert.ok(p.x<x-1);
});
