import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startPose } from '../../../../shared/walk.js';
import { Noise } from '../../../valley-01/util.js';
import { makeTerrain } from '../../../valley-01/terrain.js';
import { lowerTerrain } from '../terrain.js';
import { clearings } from '../../routes.js';
import { grounds } from '../../wildlife/ranges.js';
import { createFooting } from '../../footing.js';
import { finish, surveyLand } from './land.js';
import { openValley } from './roam.js';
import { GLADES, KEEPS } from './keeps.js';
import { reserveClearings } from './clearings.js';
import { homePatch } from './relief.js';
import { createWoodland } from './habitat.js';
import { plantForest } from './forest.js';
import { fallenGaps } from './fallen.js';

const seed=17653, noise=Noise(seed), home=lowerTerrain(makeTerrain(noise)), camps=grounds();
const options={beds:{clearings},rising:true,breaker:true,camps};
const old=finish(surveyLand(noise,home,options));
const {land,terrain,loose,solids}=finish(openValley(noise,home,{...options,fullWorld:true}));

test('a bend cuts the outer bank and shallows the gravel side without raising a ford',()=>{
  assert.equal(old.dryBeds,undefined);
  assert.deepEqual(land.streams.map(s=>s.id),old.streams.map(s=>s.id));
  for (const line of land.streams) for (const {x,z} of line.pts) {
    assert.equal(land.stream(x,z).y,old.stream(x,z).y);
    assert.equal(land.height(x,z),old.height(x,z));
  }
  for (const line of land.trails) for (const {x,z} of line.pts) {
    assert.equal(land.height(x,z),old.height(x,z),line.id);
  }
  const z=-782.8, rise=x=>{ const p=land.probe(x,z); return p.y-p.level; };
  assert.ok(land.stream(143,z).bend>.8 && land.stream(157,z).bend<-.8);
  assert.ok(land.probe(143,z).gravel>.8 && land.probe(157,z).gravel===0);
  assert.ok(rise(143)>0 && rise(143)<.25 && rise(157.5)>1);
  assert.ok(rise(145.5)<0 && rise(145.5)>-.12 && rise(156)<-.32);
});

test('each old loop has a dry, walkable route between the reeds after planting',()=>{
  const reserved=reserveClearings(clearings.concat(land.breaker.view));
  const avoid=reserveClearings(clearings.concat(camps,GLADES,KEEPS));
  const env={seed,land,solids,reserved,camps,dense:true,patch:homePatch(noise)};
  finish(plantForest({...env,woodland:createWoodland(land,true,fallenGaps(env))}));
  const world={...terrain,land,loose};
  assert.equal(land.dryBeds.length,2);
  for (const {id,pts} of land.dryBeds) {
    const walker=startPose(world,{x:pts[0].x,z:pts[0].z,yaw:0,pitch:0});
    const feet=createFooting({world,targets:[],obstacles:[],bruise:()=>assert.fail('fall')});
    let gravel=0;
    for (const {x,z,w} of pts) {
      const p=land.probe(x,z);
      assert.equal(p.level,-1e3,id);
      assert.ok(p.y>land.LAKE+1 && p.trail>p.half+w && !avoid(x,z,w));
      if (p.gravel>.8) {
        assert.ok(p.y<old.height(x,z)-.48);
        gravel++;
      }
      for (let frame=0;Math.hypot(walker.x-x,walker.z-z)>.67;frame++) {
        assert.ok(frame<100,'blocked on '+id);
        walker.yaw=Math.atan2(walker.x-x,walker.z-z);
        feet.move(walker,0,1,1/30,false,true);
        assert.equal(feet.state().mode,'walk');
      }
    }
    assert.ok(gravel>pts.length*.65);
  }
});
