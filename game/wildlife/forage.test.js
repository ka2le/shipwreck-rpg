import {test} from 'node:test';
import assert from 'node:assert/strict';
import {habitat} from './sites.js';
import {createEncounter as bull} from './cuphorn/index.js';
import {createEncounter as stag} from './rimeantler/index.js';
import {feedingGround} from './forage.js';

function visit(kind) {
  const player={x:0,z:13,hp:100};
  const land={LAKE:-30,probe:x=>kind==='cuphorn' ?
    {level:x>10 ? .12 : -1,snow:0} : {level:-1,snow:1}};
  const ctx={player,world:{land},fullWorld:true,quality:'phone',height:()=>0,
    blocked:()=>false,constrain:(x,z)=>({x,z}),clearPath:()=>true,hostile:()=>true};
  const site=habitat(kind,0,0,0,218).ground(ctx.height);
  site.forage={x:12,z:0};
  return {ctx,site,player};
}

for(const [kind,create,rest,meal] of [
  ['cuphorn',bull,'dig','drink'],['rimeantler',stag,'graze','browse']
]) {
  test(kind+' opens the lane for a walk, returns and still defends its feeding ground',()=>{
    const {ctx,site,player}=visit(kind);
    ctx.tracks={noise:0};
    const actor=create(ctx,site), [target]=actor.targets;
    function walk(seconds,step=0) {
      ctx.tracks.noise=step ? 3.2 : 0;
      for(let i=0;i<seconds*30;i++) {
        player.z+=step/30;
        actor.update(1/30);
        if(target.engaged) break;
      }
    }
    actor.reset();
    walk(1,-5);
    assert.ok(target.engaged,'walking directly past the resident starts a chase');
    player.z=13;
    actor.reset();
    walk(14);
    assert.equal(target.state,meal);
    assert.ok(Math.hypot(target.x-site.forage.x,target.z-site.forage.z)<.55);
    walk(5,-5);
    assert.equal(target.engaged,false);
    walk(14);
    assert.equal(target.state,rest);
    assert.ok(Math.hypot(target.x,target.z)<1);
    walk(15);
    assert.equal(target.state,meal);
    Object.assign(player,{x:11,z:4});
    walk(.5);
    assert.ok(target.engaged);
    target.hit({damage:target.maxHp});
    walk(16);
    assert.equal(target.state,'dead');
    actor.reset();
    assert.equal(target.hp,target.maxHp);
    actor.dispose();
  });
}

test('a blocked route, a dry bank or deep water cancels the trip to drink',()=>{
  const {ctx,site}=visit('cuphorn');
  ctx.blocked=x=>x>5 && x<6;
  assert.equal(feedingGround(ctx,site),undefined);
  ctx.blocked=()=>false;
  for(const level of [-1,.8]) {
    ctx.world.land.probe=()=>({level,snow:0});
    assert.equal(feedingGround(ctx,site),undefined);
  }
});
