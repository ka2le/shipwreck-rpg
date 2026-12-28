import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3, Vector4 } from 'three';
import { bearing } from '../../../season-tree-02/oak.js';
import { ranges, roamers } from '../../wildlife/ranges.js';
import { worldSites } from '../../routes.js';
import { sites as crossings } from '../wind/place.js';
import { sites as sleeping } from '../sleeping/place.js';
import { sites } from './place.js';
import { ground } from './ground.js';

const [site]=sites;
test('the approach and a full circuit stay clear of camps, the hillside and the wind landing',()=>{
  const {x,z,start}=site;
  assert.deepEqual(bearing(start.x-x,start.z-z).toArray(),[1,0,0,0]);
  for(const p of [...ranges(),...roamers(),...worldSites]) {
    assert.ok(Math.hypot(x-p.x,z-p.z)>34,p.id);
  }
  for(const p of [...sleeping,...crossings.flatMap(w=>w.clearings)]) {
    assert.ok(Math.hypot(x-p.x,z-p.z)>p.r+18);
  }
});

function visit() {
  const group=new Group(), tree=new Group(), season={value:new Vector4()};
  const ctx={quality:'phone',world:{height:()=>-88},player:{...site.start},forest:{},shared:{}};
  tree.position.set(site.x,-88,site.z);
  const spurs=[new Vector3(3,5,0),new Vector3(-3,4,0)];
  const fallen=ground(group,ctx,site,tree,spurs,null,season);
  return (x,z,dt,fresh=false)=>{
    bearing(x,z,season.value);
    fallen.step(dt,Math.hypot(x,z),fresh);
    return fallen.state();
  };
}

test('summer fruit drops from the branches and winter keeps the route in the litter for minutes',()=>{
  const step=visit();
  const initial=step(0,14,0,true);
  assert.ok(initial.petals>900);
  const direct=step(-6,0,4);
  assert.equal(direct.leaves+direct.apples+direct.falling,0);
  assert.deepEqual(step(0,14,0,true),initial);
  const first=step(9,0,4);
  assert.ok(first.falling>0 && first.apples===0);
  const landed=step(9,0,4);
  assert.equal(landed.falling,0);
  assert.equal(landed.apples,first.falling);
  step(0,-11,5);
  const winter=step(-6,0,4);
  assert.ok(winter.petals>800 && winter.leaves>800 && winter.apples>40);
  assert.deepEqual(step(-6,0,0),winter);
  const returned=step(160,0,120);
  for(const k of ['petals','leaves','apples']) assert.ok(returned[k]>0 && returned[k]<winter[k]);
  const gone=step(160,0,60);
  assert.deepEqual(gone,{petals:0,apples:0,leaves:0,falling:0});
  assert.deepEqual(step(0,14,0,true),initial);
});
