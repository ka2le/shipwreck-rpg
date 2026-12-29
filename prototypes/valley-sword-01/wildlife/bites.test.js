import test from 'node:test';
import assert from 'node:assert/strict';
import { createBites } from './bites.js';
import { combat } from '../sword/combat.js';

function fixture() {
  const bites=createBites({muted:true},()=>{});
  const player={x:3.55,y:1.62,z:0,yaw:0,pitch:0,maxHp:100};
  const ctx={player,bites,targets:[],obstacles:[],height:()=>0,constrain:(x,z)=>({x,z}),
    clearPath:()=>true,terrain:{normal:()=>({y:1}),pond:()=>2}};
  const sword=combat(ctx);
  const plant={id:'bloom',origin:{x:0,z:0},pitch:0,focus(){},warn(){},grab(){},
    swallow(){},spit(){},recover(){},reset(){}};
  bites.add(plant);
  function run(steps) {
    for(let i=0;i<steps;i++) {
      sword.update(1/30,bites.captured);
      bites.step(1/30,ctx,sword);
    }
  }
  return {ctx,run,player,sword,bites,plant};
}

test('the fairy ring ends even a warning or grip already in progress without a throw',()=>{
  for(const frames of [26,44,68]) {
    const {ctx,run,player,sword,bites}=fixture();
    run(frames);
    assert.ok(bites.state().id);
    ctx.ring={safe:true};
    bites.step(0,ctx,sword);
    assert.equal(bites.state().phase,'Feeding');
    run(90);
    ctx.ring.safe=false;
    run(15);
    assert.equal(bites.state().phase,'Warning');
    assert.deepEqual([player.x,player.z,player.hp],[3.55,0,100]);
  }
});

test('a step back during the warning escapes the jaws',()=>{
  const {run,player,bites}=fixture();
  run(22);
  assert.equal(bites.state().phase,'Warning');
  player.x+=1;
  run(84);
  assert.equal(player.hp,100);
  assert.equal(bites.state().phase,'Feeding');
});

test('one swallow costs exactly 25 HP, lowers the sword and throws the player clear',()=>{
  const {run,player,sword,bites}=fixture();
  run(92);
  assert.equal(bites.state().phase,'Inside');
  assert.equal(player.hp,75);
  assert.equal(sword.state().swings,0);
  run(53);
  assert.equal(bites.captured,false);
  assert.ok(player.x>5);
  assert.equal(player.hp,75);
  player.x=3.55;
  run(270);
  assert.equal(sword.state().taken,1);
});

test('a lethal swallow allows retry and an unloaded rig releases its grip',()=>{
  const {run,player,sword,bites,plant}=fixture();
  player.hp=25;
  player.x=3.55;
  run(93);
  assert.equal(player.hp,0);
  bites.reset();
  sword.reset();
  assert.equal(bites.captured,false);
  run(42);
  assert.equal(bites.captured,true);
  bites.remove(plant);
  assert.equal(bites.captured,false);
});
