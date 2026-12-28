import test from 'node:test';
import assert from 'node:assert/strict';
import {passage,legs,foothold,start,finish} from './passage.js';

test('the ridge stands, walks for three minutes and settles on the eastern peaks',()=>{
  const asleep=passage(0),standing=passage(start+1),east=passage(finish+20);
  assert.deepEqual(passage(1),asleep);
  assert.ok(standing.y-asleep.y>650);
  assert.equal(finish-start,180);
  assert.ok(east.x-asleep.x>2000);
  assert.equal(east.y,asleep.y);
  assert.deepEqual(east,passage(finish+600));
});

test('each step leaves three feet planted, including the first and last short steps',()=>{
  const ground=(x,z)=>370+33*Math.sin(x*.004)+20*Math.cos(z*.004);
  const feet=t=>legs.map(leg=>foothold(leg,passage(t).phase,ground));
  let prev=feet(start);
  for(let t=start;t<finish+1;t+=.05){
    const next=feet(t);
    let stance=0;
    for(let i=0;i<legs.length;i++){
      const a=prev[i],b=next[i];
      if(b.lift<1e-6) assert.ok(Math.abs(b.y-ground(b.x,b.z))<.01);
      if(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-6) stance++;
      assert.ok(Math.abs(a.x-b.x)<8);
    }
    assert.ok(stance>=3);
    prev=next;
  }
  for(const foot of prev) assert.ok(foot.lift<1e-6);
});
