import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, at, heading, length, newFlight, offset, presets, steer, turns } from './flight.js';

function approach(config) {
  const f=newFlight();
  for(let i=0;i<500 && !f.prompt;i++) advance(f,config,.01);
  assert.equal(f.prompt,true);
  return f;
}

test('even a fast mat waits safely with the gentle timing option',()=>{
  const config={...presets.gentle,speed:16};
  const f=approach(config);
  for(let i=0;i<900;i++) advance(f,config,.1);
  assert.ok(f.distance<=turns[0].s-9);
  assert.equal(f.prompt,true);
  assert.equal(steer(f,'Left'),false);
  assert.equal(steer(f,'Right'),true);
  assert.equal(steer(f,'Right'),false);
  for(let i=0;i<10;i++) advance(f,config,.1);
  assert.equal(f.index,1);
});

test('arrow time and grace run independently of speed and allow retrying the same turn',()=>{
  for(const speed of [4,16]) {
    const config={speed,duration:1.5,grace:.5};
    const f=approach(config);
    for(let i=0;i<15;i++) advance(f,config,.125);
    assert.ok(f.prompt);
    assert.ok(steer({...f},turns[0].dir));
    advance(f,config,.125);
    assert.equal(f.prompt,false);
    assert.equal(steer(f,turns[0].dir),false);
    for(let i=0;i<9;i++) advance(f,config,.125);
    assert.equal(f.index,0);
    assert.ok(steer(f,turns[0].dir));
    for(let i=0;i<50 && !f.index;i++) advance(f,config,.125);
    assert.equal(f.index,1);
    assert.equal(f.firstTries,0);
  }
});

test('all four directions steer through every star, then the path ends above the lake',()=>{
  assert.equal(new Set(turns.map(t=>t.dir)).size,4);
  const f=newFlight();
  for(let i=0;i<1000 && f.distance<length;i++){
    if(f.prompt) {
      const gate=turns[f.index];
      assert.ok(steer(f,gate.dir));
      const target=offset({...f,distance:gate.s});
      assert.equal(target.x,gate.x);
      assert.equal(target.y,gate.y);
    }
    const before=heading(f.distance);
    advance(f,presets.gentle,.1);
    assert.ok(Math.abs(heading(f.distance)-before)<.12);
  }
  assert.equal(f.distance,length);
  assert.equal(f.firstTries,turns.length);
  assert.ok(at(length).z<-500);
});
