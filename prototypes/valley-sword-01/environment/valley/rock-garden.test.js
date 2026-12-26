import assert from 'node:assert/strict';
import test from 'node:test';
import { inStone, rockGarden } from './rock-garden.js';

// Two gently dipping benches. A vertical split at x=0, then an open drop at x=4.
function bank({snow=0,hot=0,level=-100,soil=-3,trail=8}={}) {
  return {
    height:()=>soil,
    beds:{height:x=>x>4 ? -Infinity : .11*x+(x<0 ? 2 : 0)},
    probe:()=>({y:soil,trail,half:1,snow,level}),
    season:()=>({hot,autumn:.9,mineral:0}),
    paint:()=>({brush:'amber'}),
  };
}
function grow(land,phone=false) {
  const plants=[];
  for (let z=0;z<256;z+=8) {
    rockGarden(land,17653,-3,z,8,phone,!phone,(name,x,y,z,s,{gx,gz},angle)=>{
      plants.push({name,x,y,z,s,gx,gz,angle}); return true;
    },()=>{});
  }
  return plants;
}

test('trunks and scree keep their feet off the lip',()=>{
  assert.equal(inStone(bank(),4.3,-3,0,.4),true);
  assert.equal(inStone(bank(),4.5,-3,0,.4),false);
  assert.equal(inStone(bank(),-1,4,0,.4),false);
  assert.equal(inStone({},1,-3,0,.4),false);
});

test('shelf plants follow the dip and the same vines hang over both drops at each quality',()=>{
  const land=bank(), high=grow(land), vines=plants=>plants.filter(p=>p.name==='cragvine');
  for (const {x,y,z,gx,gz} of high) {
    assert.ok(Number.isFinite(y) && y===land.beds.height(x,z));
    assert.ok(Math.abs(gx+.11)<1e-6 && gz===0);
  }
  const hanging=vines(high);
  assert.ok(hanging.some(p=>p.x<0) && hanging.some(p=>p.x>3));
  assert.deepEqual(hanging,vines(grow(land,true)));
  for (const {x,y,z,angle} of hanging) assert.ok(land.beds.height(x+.55*Math.cos(angle),z-.55*Math.sin(angle))<y-1);
});

test('leave the trail, vents, drowned and buried benches bare and use alpine plants in snow',()=>{
  for (const options of [{hot:1},{trail:0},{level:4},{soil:4}]) assert.equal(grow(bank(options)).length,0);
  assert.deepEqual(new Set(grow(bank({snow:1})).map(p=>p.name)),new Set(['snowjuniper','frostrose']));
});
