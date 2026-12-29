import assert from 'node:assert/strict';
import test from 'node:test';
import { startPose } from '../../../../shared/walk.js';
import { tiny } from '../../../root-door-02/scale.js';
import { createGear } from '../../sword/gear.js';
import { combat } from '../../sword/combat.js';
import { gardenWalk } from '../tiny/walk.js';
import { sites,door,beetles } from '../tiny/place.js';
import { guardGarden, warning } from './guard.js';

const [approach,meadow,room]=sites;
const blue=beetles[1], near={x:blue.x,z:blue.z+.32};
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const close=(actual,value)=>assert.ok(Math.abs(value-actual)<1e-8,actual+' vs '+value);

function visit(start,items=[]) {
  const world={height:()=>96}, player=startPose(world,start);
  const gear=createGear();
  for(const item of items) gear.take(item);
  const ctx={player,gear,targets:[],world,obstacles:[],fullWorld:true,footing:{state:()=>({})}};
  const sword=ctx.sword=combat(ctx);
  ctx.hurt=sword.hurt;
  const nest=guardGarden(ctx);
  const walk=gardenWalk(ctx,ctx.gardenSolids=[]);
  // The garden and the targets can be created in either order.
  walk.reset();
  nest.reset();
  const step=(dt=1/60,side=0,forward=0,attack=false)=>{
    walk.move(player,side,forward,dt,!!sword.swing,false);
    sword.update(dt,attack);
    nest.update(dt);
  };
  const until=condition=>{
    for(let i=0;i<240;i++) {
      if(condition()) return;
      step();
    }
    assert.fail(JSON.stringify(nest.state()));
  };
  return {ctx,player,sword,nest,walk,step,until,bug:nest.bugs[1]};
}

test('all four forage without threatening the arrival, library or full-height route',()=>{
  for(const site of [meadow,room,approach]) {
    const {ctx,nest,player}=visit(site.start);
    for(let i=0;i<450;i++) nest.update(1/30);
    assert.equal(player.hp,100);
    assert.equal(ctx.targets.length,site===meadow ? 4 : 0);
    assert.ok(nest.bugs.every(a=>!a.engaged && a.state==='forage'));
    if(site!==approach) assert.ok(nest.bugs.every(a=>a.walked>1));
    nest.dispose();
    assert.equal(ctx.targets.length,0);
  }
});

test('a beetle faces a visitor, warns, bites once, then leaves an opening. A charged Storm absorbs the bite',()=>{
  for(const ward of [false,true]) {
    const {bug,player,sword,until,step}=visit(near,ward?['sword','ward']:[]);
    sword.update(6,false);
    until(()=>bug.state==='windup');
    for(let i=0;i<Math.floor(warning*30)-1;i++) step(1/30);
    assert.equal(player.hp,100);
    until(()=>bug.state==='recover');
    assert.equal(sword.state().lastHurt.source,bug.id);
    assert.equal(player.hp,ward ? 100 : 79);
    assert.equal(sword.state().shield,ward ? 4 : 0);
    close(Math.hypot(player.vx,player.vz),4.2*tiny);
    for(let i=0;i<36;i++) step();
    assert.equal(bug.state,'recover');
    assert.equal(sword.state().taken,1);
  }
});

test('a real step across a committed attack avoids the jaws at a low frame rate',()=>{
  const {bug,player,until,step}=visit(near);
  until(()=>bug.state==='windup' && bug.age>.4);
  const heading=bug.yaw;
  for(let i=0;i<17;i++) step(1/30,1);
  assert.equal(bug.state,'recover');
  close(bug.yaw,heading);
  assert.equal(player.hp,100);
});

test('a beetle abandons a warning at the ring even when frozen',()=>{
  const {ctx,bug,player,until,step}=visit(near);
  until(()=>bug.state==='windup' && bug.age>.4);
  bug.frost={id:bug.id,pace:0};
  ctx.ring={safe:true};
  step();
  assert.equal(bug.state,'forage');
  delete bug.frost;
  for(let i=0;i<60;i++) step();
  ctx.ring.safe=false;
  for(let i=0;i<15;i++) step();
  assert.equal(player.hp,100);
});

test('leaving during the warning cancels the bite, with a fresh approach after regrowth',()=>{
  const {ctx,player,bug,nest,walk,until}=visit(near);
  until(()=>bug.state==='windup');
  for(const start of [room.start,approach.start]) {
    Object.assign(player,start);
    walk.reset();
    for(let i=0;i<60;i++) nest.update(1/30);
    assert.equal(ctx.targets.length,0);
    assert.equal(bug.engaged,false);
    assert.equal(player.hp,100);
  }
  Object.assign(player,near);
  walk.reset();
  until(()=>bug.state==='windup');
  assert.equal(ctx.targets.length,4);
  assert.equal(player.hp,100);
});

test('the threshold stays clear even with a guard in pursuit. Stems stop both attacks',()=>{
  const {ctx,player,walk,bug,nest,sword}=visit({x:door.x,z:door.z+.166},['sword','reach']);
  for(let i=0;i<180;i++) {
    nest.update(1/30);
    assert.ok(nest.bugs.every(a=>a.z-door.z-.73*a.size>=.16-1e-9));
  }
  Object.assign(player,near,{vx:0,vz:0});
  sword.reset();
  walk.reset();
  nest.reset();
  ctx.gardenSolids.push({cx:blue.x-door.x,cz:blue.z-door.z+.16,r:.05});
  assert.ok(bug.covered);
  for(let i=0;i<18;i++) sword.update(1/60,true);
  assert.equal(sword.state().hits,0);
  assert.equal(player.vz,0);
  assert.equal(bug.hit({damage:200}),'miss');
  ctx.gardenSolids.length=0;
  assert.equal(bug.covered,false);
});

test('the living shell stops the feet, a killed one stays down on retry and resets on travel',()=>{
  const {nest,player,bug,walk,sword,step}=visit(near,['sword','flame','haste']);
  walk.move(player,0,1,.95,false,false);
  close(gap(player,bug),bug.bodyRadius+.207*tiny);
  for(let i=0;i<120 && bug.hp;i++) step(1/60,0,1,true);
  assert.equal(bug.hp,0);
  assert.equal(sword.state().kills,1);
  assert.equal(bug.engaged,false);
  nest.reset(true);
  assert.equal(bug.hp,0);
  nest.reset(false);
  assert.equal(bug.hp,bug.maxHp);
});
