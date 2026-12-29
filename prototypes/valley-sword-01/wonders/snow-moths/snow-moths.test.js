import test from 'node:test';
import assert from 'node:assert/strict';
import { species } from '../insects/species/snow-moths.js';

test('snow moths perch on frostrose tips in deep snow, away from wet or heated ground',()=>{
  const ground={snow:1,y:0,level:-1,hot:0};
  const world={land:{probe:()=>ground,season:()=>ground}};
  const moths=species({world});
  assert.deepEqual(moths.plants,['frostrose']);
  const root={x:2,z:-300,key:'flower',scale:1,roll:.02,tip:{x:2.1,y:.43,z:-300.1}};
  const homes=[];
  for(const [snow,level,hot] of [[.25,-1,0],[1,.1,0],[1,-1,.4],[1,-1,0]]) {
    Object.assign(ground,{snow,level,hot});
    moths.find(h=>homes.push(h),[root]);
  }
  assert.deepEqual(homes,[{...root.tip,root,key:root.key}]);
});

test('a snow moth keeps clear of a walker at its flower and settles after they step back',()=>{
  const player={x:2,y:1.6,z:-300};
  const moths=species({player,height:()=>0});
  const home={x:0,y:.42,z:-300,root:{x:0,z:-300.1}};
  const b={home,seed:.21}, dt=1/60;
  let t=0;
  const step=()=>{
    moths.pose(b,t+=dt,dt);
    assert.ok([b.x,b.y,b.z,b.pitch,b.yaw,b.roll,b.wing,b.hind].every(Number.isFinite));
  };
  step();
  assert.equal(b.mode,'perched');
  const rest=b.y;
  player.x=.25;
  step();
  assert.equal(b.mode,'scattering');
  for(let i=0;i<330;i++) step();
  assert.equal(b.mode,'fluttering');
  assert.ok(b.y>rest+.9 && Math.hypot(b.x,b.z-home.z)>1.2);
  assert.equal(b.cling,0);
  player.x=2;
  const states=new Set();
  for(let i=0;i<180;i++) {
    step();
    states.add(b.mode);
  }
  assert.deepEqual([...states],['fluttering','returning','landing','perched']);
  assert.deepEqual([b.x,b.y,b.z,b.cling],[home.x,rest,home.z,1]);
});
