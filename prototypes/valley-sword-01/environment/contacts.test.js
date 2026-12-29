import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createContacts } from './contacts.js';

function walk() {
  const feet={mode:'walk',feet:1};
  const player={hp:1,x:0,z:0,y:2.62,vx:0,vz:3,walked:1.2,yaw:.3,scale:1};
  return {player,footing:{state:()=>feet},height:()=>1,targets:[],wonders:{}};
}

const rat=(x,changes={})=>({id:'rat-'+x,kind:'rat',hp:1,bodyRadius:.28,x,y:1.23,z:0,...changes});
test('only nearby grounded actors leave tracks, nearest first',()=>{
  const c=createContacts(true), ctx=walk();
  ctx.targets=[rat(0,{prop:true}),rat(0,{hp:0}),rat(0,{state:'leap'}),
    rat(0,{kind:'singlewing'}),rat(0,{y:8}),rat(26),...[7,3,5,4,6,2,1].map(x=>rat(x))];
  c.sample(ctx,.02);
  assert.deepEqual(c.animals.map(a=>a.x),[1,2,3,4,5]);
  assert.equal(c.walker.y,1);
  assert.equal(c.walker.grounded,true);
  ctx.footing.state().mode='air';
  c.sample(ctx,.02);
  assert.equal(c.walker.grounded,false);
  ctx.player.debugFlight=true;
  c.sample(ctx,.02);
  assert.equal(c.walker,null);
  assert.equal(c.animals.length,0);
});

test('motion follows the moving target, ignoring transfers and recycled rigs',()=>{
  const c=createContacts(), ctx=walk(), animal=rat(1);
  ctx.targets=[animal];
  c.sample(ctx,.02);
  animal.z=.1;
  c.sample(ctx,.02);
  assert.equal(c.animals[0].vz,5);
  animal.z=.2;
  animal.id='another';
  c.sample(ctx,.02);
  assert.equal(c.animals[0].vz,0);
  c.reset();
  assert.equal(c.epoch,1);
  assert.equal(c.walker,null);
  animal.z=.3;
  c.sample(ctx,.02);
  assert.equal(c.animals[0].vz,0);
});

test('a fall across simulation substeps supplies one segment for the next rendered frame',()=>{
  const c=createContacts(), ctx=walk(), plank={};
  c.fall(plank,{x:2,y:4,z:0},1,2,0,.4);
  c.fall(plank,{x:1,y:2,z:0},0,0,0,.4);
  c.fall({}, {x:1,y:1,z:0},0,2,0,.5);
  c.sample(ctx,.06);
  assert.equal(c.impacts.length,1);
  const {fromX,fromY,x,y}=c.impacts[0];
  assert.deepEqual([fromX,fromY,x,y],[2,4,0,0]);
  c.sample(ctx,.01);
  assert.equal(c.impacts.length,0);
  c.fall(plank,{x:0,y:0,z:0},0,-1,0,.4);
  c.reset();
  c.sample(ctx,.01);
  assert.equal(c.impacts.length,0);
});
