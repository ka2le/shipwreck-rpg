import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene, Texture, Vector3 } from 'three';
import { LAKE } from '../../environment/valley/geography.js';
import { sites as pass } from '../shift/place.js';
import { create } from './index.js';
import { sites } from './place.js';

function visit(quality='phone',start=sites[0].start) {
  const scene=new Scene(),player={...start},camera=new PerspectiveCamera(68,16/9,.045,4200);
  const deferred=[], sky={defer:seconds=>deferred.push(seconds)}, wonders={inside:false};
  const renderer={domElement:{height:720}}, shared={uNoise:{value:new Texture()},uGale:{value:new Vector3()}};
  const walk=create({scene,player,quality,renderer,shared,sky,wonders});
  const blue=scene.getObjectByName('sky-jellyfish-blue');
  camera.position.set(player.x,LAKE+4,player.z);
  camera.rotation.set(start.pitch,start.yaw,0,'YXZ');
  camera.updateMatrixWorld();
  walk.reset();
  function advance(dt) {
    walk.view(0,dt,camera);
    return walk.state();
  }
  advance(0);
  return {advance,blue,camera,deferred,player,scene,shared,walk,wonders};
}

test('only the east-shore start defers the first shower, and a pause or retry keeps the stroke',()=>{
  const {advance,deferred,player,walk}=visit('phone',pass[0].start);
  assert.deepEqual(deferred,[]);
  Object.assign(player,sites[0].start);
  const start=advance(0);
  const underway=advance(4);
  assert.notDeepEqual(underway.blue,start.blue);
  assert.deepEqual(deferred,[]);
  walk.reset(true);
  assert.deepEqual(advance(0),underway);
  walk.reset();
  assert.deepEqual(deferred,[30]);
  assert.deepEqual(advance(0),start);
  walk.dispose();
});

test('a giant bell fits the shore view in portrait and landscape, cruising 670 m above the water',()=>{
  const {advance,blue,camera,walk}=visit('high');
  for(const aspect of [412/860,16/9]) {
    camera.aspect=aspect;
    camera.updateProjectionMatrix();
    const centre=blue.position.clone().project(camera);
    const radius=blue.scale.x*camera.projectionMatrix.elements[5]/-blue.position.clone().applyMatrix4(camera.matrixWorldInverse).z;
    assert.ok(Math.abs(centre.y)+radius<1 && Math.abs(centre.x)+radius/aspect<1);
  }
  for(let second=0;second<155;second++) {
    const before=blue.position.clone();
    advance(1);
    assert.ok(Math.abs(blue.position.y-LAKE-670)<29);
    assert.ok(before.distanceTo(blue.position)<29);
  }
  walk.dispose();
});

test('the north pass stays clear and neither storm nor cave draws the shoal over it',()=>{
  const {advance,blue,camera,scene,shared,walk,wonders}=visit('low',pass[0].start);
  for(let i=0;i<80;i++) {
    advance(.5);
    const p=blue.position.clone().project(camera);
    assert.ok(Math.abs(p.x)>1 || Math.abs(p.y)>1);
  }
  shared.uGale.value.z=1.3;
  assert.equal(advance(1).visible,false);
  shared.uGale.value.z=0;
  assert.equal(advance(1).visible,true);
  assert.equal(blue.visible,true);
  wonders.inside=true;
  assert.equal(advance(1).visible,false);
  wonders.inside=false;
  assert.equal(advance(1).visible,true);
  let released=false;
  shared.uNoise.value.addEventListener('dispose',()=>{released=true;});
  walk.dispose();
  assert.equal(released,false);
  assert.equal(scene.children.length,0);
});
