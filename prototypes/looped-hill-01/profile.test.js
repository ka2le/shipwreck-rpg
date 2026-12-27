import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { startPose } from '../../shared/walk.js';
import { angle, ground, inverted, lip, top, vertical, walker } from './profile.js';

test('the ground, eye and body turn together through vertical and inverted',()=>{
  const world = walker([]), p = startPose(world);
  const camera = new PerspectiveCamera();
  for (const [s,up] of [[0,[0,1,0]],[vertical,[0,0,1]],[inverted+4,[0,-1,0]],[top,[0,1,0]]]) {
    p.z=-s;
    world.positionCamera(camera,p,true);
    const normal=new Vector3(...up);
    const eye=camera.position.clone().sub(ground(p.x,s));
    assert.ok(eye.distanceTo(normal.clone().multiplyScalar(1.62))<1e-6);
    assert.ok(new Vector3(0,1,0).applyQuaternion(camera.quaternion).dot(normal)>.9);
  }
  for(const s of [0,vertical,inverted,lip,top]) {
    assert.ok(ground(2,s-.001).distanceTo(ground(2,s+.001))<.003);
    assert.ok(Math.abs(angle(s-.001)-angle(s+.001))<.001);
  }
});

test('one can stop upside down, fall around the lip and drop straight down from above',()=>{
  const world=walker([]), p=startPose(world);
  const step = forward => world.advance(p,world,0,forward,1/30,false);
  for(let i=0;i<400 && -p.z<inverted+1;i++) step(1);
  for(let i=0;i<90;i++) step(0);
  assert.equal(angle(-p.z),Math.PI);
  for(let i=0;i<90 && -p.z<=lip;i++) step(1);
  for(let i=0;i<80;i++) step(0);
  assert.ok(-p.z>=top && -p.z<top+1);
  assert.equal(angle(-p.z),0);
  for(let i=0;i<15 && p.drop===undefined;i++) step(-1);
  assert.ok(p.drop!==undefined);
  for(let i=0;i<90;i++) step(0);
  assert.equal(p.drop,undefined);
  assert.ok(p.z>0);
});
