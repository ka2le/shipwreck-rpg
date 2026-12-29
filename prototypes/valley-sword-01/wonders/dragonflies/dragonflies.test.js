import assert from 'node:assert/strict';
import test from 'node:test';
import { LAKE } from '../../environment/valley/geography.js';
import { species } from '../insects/species/dragonflies.js';

test('only cattails rooted in temperate shallows support dragonflies',()=>{
  const sites=[{level:-1000},{level:0,y:-.18},{level:0,y:1},{dryBed:1},
    {pool:.8},{snow:.5},{hot:.5},{mineral:.5}];
  const land={
    probe:x=>({y:LAKE-.2,level:LAKE,pool:9,snow:0,...sites[x]}),
    season:x=>sites[x]
  };
  const roots=sites.map((_,x)=>({x,z:-410,roll:.1,scale:1,key:String(x),tip:{x,y:1,z:-410}}));
  const flies=species({world:{land}}), homes=[];
  assert.deepEqual(flies.plants,['cattail']);
  flies.find(h=>homes.push(h),roots);
  assert.deepEqual(homes.map(h=>h.root),roots.slice(0,2));
  assert.deepEqual(homes.map(h=>h.water),[LAKE,0]);
});

test('a dragonfly flees, hovers clear of the walker and resumes hunting from the same spike',()=>{
  const player={x:4,y:1.6,z:-410};
  const land={probe:()=>({y:-.2,level:0,snow:0})};
  const flies=species({world:{land},player,height:()=>-.2});
  const home={x:0,y:1.2,z:-410,water:0};
  const b={home,...home,seed:.36};
  let t=0;
  const step=()=>{
    flies.pose(b,t+=1/60,1/60);
    assert.ok([b.x,b.y,b.z,b.yaw,b.pitch,b.roll,b.wing,b.hind].every(Number.isFinite));
    assert.ok(b.y>.2 && Math.hypot(b.x-home.x,b.z-home.z)<2.8);
  };
  step();
  assert.equal(b.mode,'perched');
  player.x=.6;
  step();
  assert.equal(b.mode,'scattering');
  for(let i=0;i<30;i++) step();
  assert.equal(b.mode,'hovering');
  assert.ok(b.x<-2 && b.cling===0);
  for(let i=0;i<180;i++) {
    step();
    assert.notEqual(b.mode,'perched');
  }
  player.x=5;
  const modes=new Set();
  for(let i=0;i<520;i++) {
    step();
    modes.add(b.mode);
    if(b.mode==='perched') assert.deepEqual([b.x,b.z,b.cling],[home.x,home.z,1]);
  }
  for(const mode of ['returning','perched','darting','hovering']) assert.ok(modes.has(mode));
});
