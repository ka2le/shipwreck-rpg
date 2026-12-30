import test from 'node:test';
import assert from 'node:assert/strict';
import { CHECKPOINTS } from './campaign.js';
import { encounters, progress } from './encounters.js';
import { approach } from './battlefield.js';

function patrol(saved) {
  const field=encounters({
    saved,save(key,text){assert.equal(key,'checkpoint'); saved=text;},
    open(i,clear,hp) {
      const enemies=clear?[]:CHECKPOINTS[i].squad.map((role,index)=>({
        index,role,hp:hp?.[index]??100
      })).filter(e=>e.hp);
      return {enemies,close(){},signal(value){this.green=value;}};
    },
    changed(){}
  });
  return {...field,saved:()=>saved};
}

test('a saved deployment from the ordered assault retains its secured posts',()=>{
  assert.deepEqual(progress('fern'),{checkpoint:2,secured:new Set(['moonbell','elder'])});
  assert.equal(progress('complete').secured.size,CHECKPOINTS.length);
  assert.deepEqual(progress('broken'),{checkpoint:0,secured:new Set()});
  assert.deepEqual(progress('{"checkpoint":"moonbell","secured":["moonbell","moonbell","missing"]}'),
    {checkpoint:1,secured:new Set(['moonbell'])});
});

test('a runner can pass Moonbell and secure Elder first, with both squads in play',()=>{
  const {sync,state,defeat,saved,reset}=patrol();
  sync(approach(CHECKPOINTS[0]),true);
  const ridge=state.posts.get(0),gate=state.posts.get(1);
  assert.equal(state.index,0);
  assert.ok(state.enemies.includes(ridge.enemies[0]) && state.enemies.includes(gate.enemies[0]));
  const position=approach(CHECKPOINTS[1]);
  sync(position);
  assert.equal(state.index,1);
  assert.equal(state.checkpoint,1);
  assert.equal(state.posts.get(0),ridge);
  assert.equal(state.posts.get(1),gate);
  for(const enemy of gate.enemies) {
    enemy.hp=0;
    defeat(1,position);
  }
  assert.ok(gate.green);
  assert.equal(state.index,0);
  assert.equal(state.remaining,4);
  assert.deepEqual(progress(saved()),{checkpoint:0,secured:new Set(['elder'])});
  const retry=patrol(saved());
  retry.sync(position,true);
  assert.equal(retry.state.posts.get(1).enemies.length,0);
  assert.equal(retry.state.posts.get(0).enemies.length,4);
  reset(0,true);
  sync(position,true);
  assert.equal(state.posts.get(1).enemies.length,4);
  assert.equal(progress(saved()).secured.size,0);
});

test('wounds and kills survive streaming out and back, retry restores an unfinished squad',()=>{
  const {sync,state,reset,defeat}=patrol();
  const ridge=CHECKPOINTS[0];
  sync(ridge,true);
  const [first,second]=state.posts.get(0).enemies;
  first.hp=0;
  second.hp=12;
  defeat(0,ridge);
  for(let i=0;i<2;i++) {
    sync(CHECKPOINTS.at(-1));
    assert.ok(!state.posts.has(0));
    sync(ridge);
    const restored=state.posts.get(0);
    assert.equal(restored.remaining,3);
    assert.equal(restored.enemies[0].index,1);
    assert.equal(restored.enemies[0].hp,12);
  }
  reset();
  sync(ridge,true);
  assert.equal(state.remaining,4);
});

test('the last squad standing decides completion regardless of route',()=>{
  const {sync,state,defeat,saved}=patrol();
  for(let i=CHECKPOINTS.length-1;i>=0;i--) {
    const site=CHECKPOINTS[i];
    sync(site);
    assert.equal(state.index,i);
    assert.equal(state.finished,false);
    for(const enemy of state.posts.get(i).enemies) {
      enemy.hp=0;
      defeat(i,site);
    }
  }
  assert.equal(state.finished,true);
  assert.equal(state.checkpoint,0);
  assert.equal(patrol(saved()).state.finished,true);
});
