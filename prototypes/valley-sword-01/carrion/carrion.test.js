import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Texture } from 'three';
import { Noise } from '../../valley-01/util.js';
import { makeTerrain } from '../../valley-01/terrain.js';
import { lowerTerrain } from '../../living-grove-01/landscape/terrain.js';
import { groundPoint, nests, remains } from '../trail.js';
import { createHunt } from '../rat/behavior.js';
import { createCarrion } from './index.js';

function setup() {
  const terrain=lowerTerrain(makeTerrain(Noise(17653)));
  const carrion=remains.map(site=>groundPoint(terrain,site));
  const player={x:0,z:13,hp:100,vx:0,vz:0};
  const ctx={...terrain,player,carrion,scene:new Scene(),targets:[],shared:{uNoise:{value:new Texture()}}};
  return {...ctx,meals:createCarrion(ctx,carrion)};
}

test('every scent marks a grounded carcass, including on the far shore',()=>{
  const {scene,meals,player,height,carrion,shared}=setup();
  assert.equal(scene.children.length,carrion.length);
  for(const [i,site] of carrion.entries()) {
    const fish=scene.children[i];
    Object.assign(player,site);
    meals.update(1/60);
    assert.ok(fish.visible);
    if(i!==1) assert.ok(scene.children.some(o=>!o.visible),'the far end of the walk is out of sight');
    assert.deepEqual(fish.position.toArray(),[site.x,site.y,site.z]);
    const patch=fish.children[0].geometry.attributes.position;
    for(let j=0;j<patch.count;j++) {
      const soil=height(site.x+patch.getX(j),site.z+patch.getZ(j));
      assert.ok(Math.abs(site.y+patch.getY(j)-soil)<.035);
    }
    assert.ok(fish.geometry.boundingSphere.radius<1.17,'keep the loot landing clearance');
  }
  shared.uNoise.value.addEventListener('dispose',()=>assert.fail('shared forest texture'));
  meals.dispose();
  assert.equal(scene.children.length,0);
});

test('the first meal pulls at the teeth, releases on alert and draws the rat back after retreat',()=>{
  const ctx=setup(), {scene,player,carrion,meals,targets}=ctx;
  const rat=createHunt(ctx,{...groundPoint(ctx,nests[0]),id:'rat-1'});
  targets.push(rat.target);
  const tick=()=>{meals.update(1/60);rat.update(1/60);};
  const fish=scene.children[0].geometry.attributes.position;
  const rest=fish.array.slice();
  assert.equal(rat.target.meal,carrion[0]);
  for(let i=0;i<55;i++) tick();
  assert.equal(meals.state()[0].feeding,'rat-1');
  assert.ok(fish.array.some((v,i)=>v>rest[i]+.014));
  player.z=3.9;
  for(let i=0;i<16;i++) tick();
  assert.equal(rat.target.state,'charge');
  assert.equal(meals.state()[0].feeding,null);
  assert.deepEqual(fish.array,rest);
  player.z=16.5;
  for(let i=0;i<90;i++) tick();
  assert.equal(meals.state()[0].feeding,'rat-1');
  rat.reset();
  meals.reset();
  assert.deepEqual(fish.array,rest);
  assert.equal(meals.state()[0].feeding,null);
  meals.dispose();
});
