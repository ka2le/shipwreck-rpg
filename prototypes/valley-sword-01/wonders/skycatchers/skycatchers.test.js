import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createWonders } from '../index.js';
import { create, raiseMasts, rigging } from './index.js';
import { sites } from './place.js';

test('one tidewheel and two differently cut windsocks per world, independent of visit order',()=>{
  const dyes=new Set();
  for(let seed=17653;seed<17665;seed++) {
    const plan=rigging(seed);
    assert.deepEqual(plan,rigging(seed));
    assert.deepEqual(plan.map(p=>p.site.craft).sort(),['fish','helm','squid']);
    const flags=plan.filter(p=>p.pattern);
    assert.notEqual(flags[0].pattern.bright,flags[1].pattern.bright);
    assert.notEqual(flags[0].pattern.scallop,flags[1].pattern.scallop);
    dyes.add(flags[0].pattern.bright);
  }
  assert.equal(dyes.size,2);
});

test('the current walk registers no skycatcher models, sounds or collisions, even at their old starts',async()=>{
  const scene=new Scene(), player={};
  const walk=await createWonders({scene,player},{'./skycatchers/index.js':create});
  for(const {start} of sites) {
    Object.assign(player,start);
    walk.reset();
    walk.view(0,0);
    assert.deepEqual(walk.state(),{});
    assert.equal(scene.children.length,0);
  }
  walk.dispose();
});

test('when restored, returning across the valley, retry and R all reuse the original masts',async()=>{
  const scene=new Scene(), player={}, roots=[], sounds=[];
  const terrain={height:(x,z)=>x*.03+z*.01,solid:(x,z,r)=>roots.push({x,z,r})};
  const forest={ctx:{},muted:false,sound:(...args)=>sounds.push(args)};
  const walk=await createWonders({scene,player,terrain,forest,seed:17653},{'./skycatchers/index.js':raiseMasts});
  const originals=scene.children.slice();
  assert.equal(originals.length,sites.length);
  for(const site of [...sites,...sites.slice().reverse()]) {
    const {x,z,id,start}=site;
    assert.equal(site.r,0);
    const root=scene.getObjectByName(id);
    assert.deepEqual(root.position.toArray(),[x,terrain.height(x,z),z]);
    assert.ok(roots.some(p=>p.x===x && p.z===z && p.r<.2));
    walk.reset(true);
    Object.assign(player,start);
    walk.view(0,0);
    assert.deepEqual(walk.state().skycatchers,[id]);
    Object.assign(player,{x:0,z:0});
    walk.reset();
    walk.view(4,.05);
    assert.deepEqual(walk.state().skycatchers,[]);
    assert.equal(roots.length,sites.length);
    assert.equal(scene.getObjectByName(id),root);
  }
  assert.equal(sounds.length,0);
  Object.assign(player,sites.find(s=>s.craft==='helm').start);
  for(let i=1;i<=180;i++) walk.view(i/30,1/30);
  assert.ok(sounds.length>0);
  const heard=sounds.length;
  forest.muted=true;
  for(let i=181;i<=360;i++) walk.view(i/30,1/30);
  assert.equal(sounds.length,heard);
  walk.dispose();
  assert.equal(scene.children.length,0);
});
