import test from 'node:test';
import assert from 'node:assert/strict';
import {setFlight,fly} from './flight.js';
import {combat} from './sword/combat.js';
import {retreat} from './trail.js';

const flat={
  spawn:{x:0,z:0},height:()=>0,constrain:(x,z)=>({x,z}),
  land:{LAKE:-10,trails:[],probe:()=>({level:-100})}
};

test('flight steers with the view, climbs independently, hovers and caps diagonal boost',()=>{
  const p={};
  retreat(flat).reset(p);
  setFlight(flat,p,true);
  const start=p.y;
  p.pitch=Math.PI/6;
  fly(flat,p,0,1,0,false,1);
  assert.ok(Math.abs(p.y-start-20)<1e-6);
  assert.ok(Math.abs(p.z+Math.sqrt(1200))<1e-6);
  const hover={...p};
  fly(flat,p,0,0,0,false,1);
  assert.deepEqual(p,hover);
  fly(flat,p,1,1,1,true,1);
  assert.ok(Math.abs(Math.hypot(p.x,p.y-hover.y,p.z-hover.z)-120)<1e-6);
  fly(flat,p,0,0,-1,true,3);
  assert.equal(p.y,1.62);
  assert.equal(p.walked,0);
});

test('flight ignores lethal damage, knockback and hit feedback without healing a wound',()=>{
  const p={}, route=retreat(flat);
  route.reset(p);
  const sword=combat({player:p,targets:[],fullWorld:true});
  const hit={source:'rat',x:0,z:-1,damage:26};
  sword.hurt(hit);
  sword.update(sword.timeStep(.36),false);
  setFlight(flat,p,true);
  assert.equal(sword.hurt({...hit,damage:100}),'miss');
  assert.deepEqual([p.vx,p.vz,p.hp,sword.state().taken],[0,0,74,1]);
  assert.equal(sword.timeStep(.01),.01);
  setFlight(flat,p,false);
  assert.equal(sword.hurt(hit),'hit');
  assert.equal(p.hp,48);
});

test('a landing over a lake or trapped shelf resumes walking and retry at an open trail',()=>{
  const world={
    ...flat,height:x=>x>6?-16:0,
    constrain:(x,z,ox,oz)=>ox===5?{x:ox,z:oz}:{x,z},
    land:{...flat.land,trails:[{pts:[{x:1,z:0},{x:3,z:0}]}]}
  };
  for(const x of [5,20]){
    const p={}, route=retreat(world);
    route.reset(p);
    setFlight(world,p,true);
    fly(world,p,1,0,0,false,x/40);
    fly(world,p,0,0,-1,false,1);
    assert.ok(p.y>=world.land.LAKE+1.62);
    setFlight(world,p,false);
    route.resume(p);
    assert.deepEqual([p.x,p.z,p.y,p.debugFlight],[3,0,1.62,false]);
    assert.equal(route.retry(p).x,3);
  }
});
