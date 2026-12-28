import test from 'node:test';
import assert from 'node:assert/strict';
import { createWonders } from './index.js';

test('local walking takes over once and hands the same controls back on leaving',async()=>{
  const player={x:1,scale:1};
  const calls=[];
  const footing={
    move(p,side,forward) { calls.push(['ground',p.x,side,forward]); },
    jump() { calls.push('jump'); },
    release() { calls.push('release'); }
  };
  const walk=await createWonders({player,footing},{
    './wonders/breeze/index.js':()=>({
      move(p,side,forward) {
        if(p.x<0) return false;
        p.x-=side;
        calls.push(['breeze',p.x,side,forward]);
        return true;
      },
      jump() { calls.push('lift'); return true; }
    })
  });
  walk.move(player,1,0,.03);
  walk.jump();
  walk.move(player,1,0,.03);
  walk.move(player,0,-1,.03);
  walk.jump();
  assert.deepEqual(calls,[['breeze',0,1,0],'release','lift',['breeze',-1,1,0],['ground',-1,0,-1],'jump']);
});

test('a fresh approach clears scale and riders while a retry keeps the life of an encounter',async()=>{
  const player={x:0,scale:.1};
  let jumps=0,dead=false,disposed=false,sheltered=false;
  const walk=await createWonders({player,footing:{release(){},jump(){jumps++;}}},{
    './wonders/garden/index.js':async()=>({
      reset(retry) { if(!retry) dead=false; sheltered=false; },
      move(p) { p.scale=.08; sheltered=true; return true; },
      jump:()=>true,
      get inside() { return sheltered; },
      outside:()=>sheltered ? {x:4,z:7} : undefined,
      update() { dead=true; },
      state:()=>({dead}),
      dispose() { disposed=true; }
    })
  });
  assert.equal(player.scale,1);
  walk.move(player,0,1,.03);
  walk.update(.03);
  assert.equal(walk.inside,true);
  assert.deepEqual(walk.outside(player),{x:4,z:7});
  walk.reset(true);
  assert.equal(walk.inside,false);
  assert.equal(walk.state().garden.dead,true);
  assert.equal(player.scale,1);
  walk.jump();
  assert.equal(jumps,1);
  walk.reset();
  assert.equal(walk.state().garden.dead,false);
  assert.equal(walk.outside(player),player);
  walk.dispose();
  assert.equal(disposed,true);
});
