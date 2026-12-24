import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Noise } from '../../valley-01/util.js';
import { makeTerrain } from '../../valley-01/terrain.js';
import { lowerTerrain } from '../environment/terrain.js';
import { openValley } from '../environment/valley/roam.js';
import { finish } from '../environment/valley/land.js';
import { createHunt } from '../rat/behavior.js';
import { createPack } from '../rivals/pack.js';
import { ranges, settle } from './ranges.js';

test('the branches, lake, woods and snow routes all have separated dry encounters', () => {
  const noise=Noise(17653);
  const {terrain}=finish(openValley(noise,lowerTerrain(makeTerrain(noise))));
  const spots=ranges().map(s=>settle(terrain,s)).filter(Boolean);
  const predators=spots.filter(s=>s.homes || s.kind==='vent');
  for(const name of ['spur','lake','winter','amber','high','river','rime','wild']) {
    assert.ok(predators.some(s=>s.region===name),name);
  }
  assert.equal(spots.filter(s=>s.fish).length,3);
  assert.ok(predators.filter(s=>terrain.pathDist(s.x,s.z)<10).length>=75);
  assert.ok(spots.filter(s=>s.kind==='snails').length>=25);
  assert.ok(spots.some(s=>s.kind==='bloom'));
  for(const s of spots) {
    assert.ok(s.z<-85 && terrain.pond(s.x,s.z)>1, s.id);
    if(s.kind==='rats') assert.ok(s.homes.length>=3 && s.homes.length<=6);
    if(s.kind==='cinder') assert.equal(s.homes.length,3);
    if(s.kind==='bloom') assert.ok(terrain.pathDist(s.x,s.z)>=4.4);
    if(s.kind==='snails') assert.ok(terrain.pathDist(s.x,s.z)>2.4);
  }
  for(const s of predators) for(const t of predators) {
    if(s===t) continue;
    assert.ok(Math.hypot(s.x-t.x,s.z-t.z)>(s.kind===t.kind?55:34),s.id+' near '+t.id);
  }
});

const clearing=()=>({
  player:{x:0,z:13,hp:100,vx:0,vz:0},targets:[],carrion:[],
  height:()=>0,constrain:(x,z)=>({x,z}),clearPath:()=>true
});

test('roaming rats search without a permanent fish, then find and leave a new fall', () => {
  const ctx=clearing();
  const den={x:0,z:0};
  const rat=createHunt(ctx,{x:1,z:0,id:'search',camp:den});
  const observe=()=>{
    const seen=new Set();
    for(let i=0;i<300;i++) { rat.update(1/60); seen.add(rat.target.state); }
    return seen;
  };
  assert.ok(observe().has('scout'));
  ctx.carrion.push({x:1,z:2});
  assert.ok(observe().has('feed'));
  assert.equal(rat.target.meal,ctx.carrion[0]);
  ctx.carrion.length=0;
  assert.ok(observe().has('scout'));
  assert.equal(rat.target.meal,null);
});

test('a reused Cinder trio remembers casualties and gives up when the player leaves', () => {
  const ctx=clearing();
  const camp={id:'east',x:0,z:0,homes:[{x:1,z:0},{x:-1,z:0},{x:0,z:2}]};
  let clear=false;
  ctx.clearPath=()=>clear;
  const pack=createPack(ctx,312,camp);
  ctx.player.z=7;
  pack.update(1/60);
  assert.equal(pack.state().engaged,false);
  clear=true;
  pack.update(1/60);
  assert.ok(pack.state().engaged);
  ctx.player.z=15;
  pack.update(1/60);
  assert.equal(pack.state().engaged,false);
  Object.assign(camp,{id:'lake',hp:[0,47,212]});
  pack.reset();
  assert.equal(pack.state().alive,2);
  assert.equal(pack.targets[1].id,'lake-2');
  assert.equal(pack.targets[1].hp,47);
});
