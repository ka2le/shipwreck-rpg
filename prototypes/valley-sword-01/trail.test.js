import test from 'node:test';
import assert from 'node:assert/strict';
import {Noise} from '../valley-01/util.js';
import {makeTerrain} from '../valley-01/terrain.js';
import {SPAWN} from '../valley-01/layout.js';
import {lowerTerrain} from '../living-grove-01/landscape/terrain.js';
import {startPose} from '../../shared/walk.js';
import {clearFrom,clearPath,groundPoint,nests,remains,retreat,walker} from './trail.js';
import {walkBeds} from './environment/valley/walk-beds.js';

const world={...lowerTerrain(makeTerrain(Noise(17653))),spawn:SPAWN};
const flat={spawn:{x:0,z:0},constrain:(x,z)=>({x,z}),height:()=>0};

test('a short bite or sword strike cannot cross a high lip even at the last inch',()=>{
  const shelf=h=>walkBeds(flat,{nearby:()=>true,height:x=>x>0?h:-Infinity});
  for (const [a,b] of [[-.83,.12],[.12,-.83]]) {
    assert.equal(clearPath(shelf(2.5),a,0,b,0),false);
    assert.equal(clearPath(shelf(.26),a,0,b,0),true);
    assert.equal(clearPath(shelf(2.5),a+1,0,b+1,0),true);
  }
});

test('the first meal draws a rat towards the trail while leaving the opening safe',()=>{
  const player=startPose(world);
  for(const site of [...nests,...remains]) {
    const {x,y,z}=groundPoint(world,site);
    assert.ok(Math.hypot(player.x-x,player.z-z)>10);
    assert.ok(Number.isFinite(y));
    assert.equal(y,world.height(x,z));
  }
  const animal=groundPoint(world,nests[0]), meal=groundPoint(world,remains[0]);
  assert.ok(clearPath(world,animal.x,animal.z,meal.x,meal.z));
  assert.ok(meal.z>animal.z);
});

test('somebody on a stone can strike and be struck, unless the stone is too high',()=>{
  const top=h=>({...flat,constrain:(x,z)=>{ const d=Math.hypot(x,z); return d && d<1.1 ? {x:x/d*1.1,z:z/d*1.1} : {x,z}; },
    land:{holds:{under:(x,z,most)=>Math.hypot(x,z)<.8 && h<=most ? h : -Infinity}}});
  const low=top(1.4), high=top(3);
  assert.ok(!clearPath(low,.2,0,2.4,0));
  assert.ok(clearFrom(low,1.4,.2,0,2.4,0));
  assert.ok(clearFrom(low,1.9,.2,0,2.4,0),'also in a jump');
  assert.ok(!clearFrom(low,0,-1.4,0,1.4,0),'the stone is in the way of somebody behind it');
  assert.ok(!clearFrom(high,3,.2,0,2.4,0));
});

test('a strafe clears a bite in time, even at 15 fps, and diagonal movement is bounded',()=>{
  for(const fps of [15,30,60,144]){
    const move=walker(flat,[]);
    const p=startPose(flat);
    for(let i=0;i<fps/3;i++) move(p,1,0,1/fps,false,true);
    assert.ok(p.x>1.3);
    assert.equal(p.z,0);
    for(let i=0;i<fps;i++) move(p,1,1,1/fps,false,true);
    assert.ok(Math.abs(Math.hypot(p.vx,p.vz)-5.1)<.01);
    for(let i=0;i<fps;i++) move(p,0,-1,1/fps,true,true);
    assert.ok(Math.abs(p.vz-5.1*.84*.82)<.01);
  }
});

test('living bodies block the walker and a slain creature clears the trail',()=>{
  const foe={x:0,z:-2,hp:1,bodyRadius:.48}, move=walker(flat,[foe]);
  const p=startPose(flat);
  for(let i=0;i<20;i++) move(p,0,1,1/20,false,false);
  assert.equal(p.z,-1.25);
  foe.hp=0;
  move(p,0,1,.25,false,false);
  assert.ok(p.z<foe.z);
});

test('retry returns along the route, while starting over always restores the opening',()=>{
  const p={}, route=retreat(flat);
  route.reset(p);
  for(let i=1;i<=55;i++) route.record(Object.assign(p,{z:-i,walked:i}));
  p.hp=0;
  route.reset(p,route.retry(p));
  assert.deepEqual([p.x,p.z,p.yaw,p.hp,p.walked],[0,-46,0,100,0]);
  route.reset(p);
  assert.deepEqual([p.x,p.z,p.yaw,p.hp,p.walked],[0,0,0,100,0]);
});
