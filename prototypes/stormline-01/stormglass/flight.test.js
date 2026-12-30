import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { ballistics } from '../impacts/trace.js';
import { createSoldier } from '../model.js';
import { contact, discharge, trajectory } from './flight.js';

function lane(cover=[]) {
  const camera=new PerspectiveCamera();
  camera.position.y=1.36;
  const world={height:()=>0};
  const {trace}=ballistics({scene:new Scene(),world,camera,cover});
  return {camera,trace};
}
function guard(x,z) {
  const rig=createSoldier('rifle');
  rig.root.position.set(x,0,z);
  rig.root.updateMatrixWorld(true);
  return {rig,x,z,hp:96};
}

test('the arc predicts a high barrier, clears a low one and lands at the preview point',()=>{
  const box={x:0,y:0,z:-5,w:3,h:2.4,d:1};
  const {camera,trace}=lane([box]);
  const stopped=trajectory(camera,trace);
  assert.equal(stopped.wall.material,'metal');
  assert.equal(stopped.wall.point.z,-4.5);
  box.h=1.1;
  const path=trajectory(camera,trace);
  const preview=contact(path,[],0,path.end);
  assert.equal(preview.material,'ground');
  assert.ok(preview.point.z<-15);
  assert.equal(contact(path,[],0,path.end-.01),undefined);
  assert.deepEqual(contact(path,[],path.end-.01,path.end+.01).point,preview.point);
});

test('flight sweeps living targets after the throw, even if the original target moves',()=>{
  const {camera,trace}=lane();
  const enemy=guard(0,-10.8),path=trajectory(camera,trace);
  assert.equal(contact(path,[enemy],0,path.end).enemy,enemy);
  enemy.rig.root.position.x=enemy.x=2;
  enemy.rig.root.updateMatrixWorld(true);
  assert.equal(contact(path,[enemy],.35,.52),undefined);
  enemy.rig.root.position.x=enemy.x=0;
  enemy.rig.root.updateMatrixWorld(true);
  assert.equal(contact(path,[enemy],.35,.52).enemy,enemy);
  enemy.hp=0;
  assert.equal(contact(path,[enemy],.35,.52),undefined);
});

test('lightning reaches exposed guards across squads, falls off and respects cover',()=>{
  const {trace}=lane([{x:1.75,y:0,z:0,w:1,h:2,d:2}]);
  const near=guard(-1,0),far=guard(-5,0),hidden=guard(3,0);
  const outside=guard(0,-7),dead=guard(0,2);
  dead.hp=0;
  const impact={point:new Vector3(0,1.3,0),normal:new Vector3(0,1,0)};
  const links=discharge(impact,[near,hidden,dead,far,outside],trace);
  assert.deepEqual(links.map(l=>l.enemy),[near,far]);
  assert.ok(links[0].amount>=near.hp && links[1].amount>0 && links[1].amount<far.hp);
});
