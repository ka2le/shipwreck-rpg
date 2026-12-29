import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Noise} from '../../valley-01/util.js';
import {SPAWN} from '../../valley-01/layout.js';
import {makeTerrain} from '../../valley-01/terrain.js';
import {lowerTerrain} from '../../living-grove-01/landscape/terrain.js';
import {clearPath, groundPoint, remains} from '../trail.js';
import {createRace} from './race.js';

const terrain = lowerTerrain(makeTerrain(Noise(17653)));

function setup(pose=SPAWN,seed=701) {
  const player = {...pose,vx:0,vz:0,hp:100};
  const targets = [];
  const ring={safe:false};
  const race = createRace({
    player,terrain,targets,ring,carrion:remains.map(p=>groundPoint(terrain,p)),
    height:terrain.height,constrain:terrain.constrain,clearPath:(...p)=>clearPath(terrain,...p),
    hurt({damage}) { player.hp -= damage; return 'hit'; }
  },undefined,seed);
  const run = seconds=>{
    for(let i=0;i<Math.round(60*seconds);i++) race.update(1/60);
  };
  const approach = ({x,z})=>Object.assign(player,{x,z});
  const until = (condition,seconds=110)=>{
    for(let i=0;i<60*seconds && !condition();i++) race.update(1/60);
    assert.ok(condition(),'timed out waiting for a trinket or burrow');
  };
  return {race,player,run,approach,until,targets,ring};
}

test('the fairy ring prevents a mole swipe and stops one already on the way',()=>{
  for(const late of [false,true]) {
    const {race,ring,player,run,approach,until}=setup();
    until(()=>race.mole?.phase==='reach');
    approach(race.item);
    ring.safe=!late;
    run(.1);
    assert.equal(race.state().slashes,+late);
    ring.safe=true;
    race.contact();
    run(.05);
    assert.equal(race.mole.phase,'burrow');
    ring.safe=false;
    race.contact();
    assert.equal(player.hp,100);
  }
});

test('a prize has to land before collection and an early claimant is safe',()=>{
  const {race,run,approach,until} = setup();
  until(()=>race.item);
  run(.4);
  approach(race.item);
  run(.5);
  assert.equal(race.item.phase,'falling');
  run(.4);
  assert.equal(race.item.owner,'player');
  run(5.5);
  assert.deepEqual([race.state().collected,race.state().stolen,race.state().slashes],[1,0,0]);
  assert.equal(race.item,null);
});

test('a mole grasps an unclaimed coin, keeps it on a late approach and goes underground',()=>{
  const {race,run,approach,until} = setup();
  until(()=>race.item);
  run(4);
  assert.equal(race.item.phase,'landed');
  assert.equal(race.mole,null);
  until(()=>race.mole?.phase==='reach');
  assert.equal(race.mole.phase,'reach');
  run(.6);
  assert.equal(race.item.owner,'mole');
  approach(race.item);
  run(1.45);
  assert.equal(race.mole,null);
  assert.equal(race.item,null);
  assert.deepEqual([race.state().collected,race.state().stolen],[0,1]);
});

test('snatching the coin during a reach allows one damaging swipe and a clean replay',()=>{
  const {race,player,run,approach,until} = setup();
  until(()=>race.mole?.phase==='reach');
  approach(race.item);
  run(.3);
  assert.equal(race.mole.phase,'slash');
  race.contact();
  race.contact();
  run(.5);
  assert.equal(player.hp,88);
  assert.equal(race.mole.phase,'burrow');
  assert.deepEqual([race.state().collected,race.state().stolen,race.state().hits],[1,0,1]);
  player.hp = 0;
  const dead = race.state();
  run(.9);
  assert.deepEqual(race.state(),dead);
  race.reset();
  assert.deepEqual(race.state(),setup().race.state());
});

test('a fast race can bring out the challenger before the prize lands',()=>{
  const {race,run,approach,until} = setup();
  until(()=>race.item?.quick,300);
  const {x,z} = race.item;
  approach({x,z:z+2.25});
  run(.8);
  assert.equal(race.mole.phase,'emerge');
  run(.48);
  approach(race.item);
  run(.1);
  assert.equal(race.mole.phase,'slash');
  assert.equal(race.state().collected+race.state().stolen,race.state().drops);
});

test('rare peeks replace a race, dive on approach and leave another long quiet stretch',()=>{
  const {race,run,approach,until} = setup();
  until(()=>race.mole?.peek,600);
  assert.equal(race.item,null);
  approach(race.mole);
  run(.1);
  assert.equal(race.mole.phase,'burrow');
  run(45);
  assert.equal(race.mole,null);
  assert.equal(race.item,null);
});

test('even on a clear trail there are long, irregular pauses and one claim per prize',()=>{
  const starts = [];
  for (const seed of [701,123,734]) {
    const {race,targets,until} = setup(SPAWN,seed);
    until(()=>race.item,35);
    starts.push(race.state().elapsed);
    assert.ok(race.state().elapsed>=18);
    const gaps=[];
    for(let i=0;i<12;i++) {
      until(()=>!race.item && !race.mole);
      const {stolen,drops,elapsed}=race.state();
      assert.equal(stolen,drops);
      until(()=>race.item || race.mole);
      gaps.push(race.state().elapsed-elapsed);
    }
    assert.ok(Math.min(...gaps)>=45 && Math.max(...gaps)-Math.min(...gaps)>20);
    race.reset();
    targets.push({hp:1,engaged:true});
    for(let i=0;i<90*60;i++) race.update(1/60);
    assert.equal(race.state().drops,0);
    targets[0].engaged=false;
    until(()=>race.item,5);
  }
  assert.equal(new Set(starts).size,starts.length);
});

test('drops use multiple dry, unobstructed sites on both trails and avoid the nest',()=>{
  const places = [[.15,15.6,0],[.45,-10,-.3],[2.5,-25,-.2],[-7,-34,.4],[8,-42,.36],[-5,-55,1.5]];
  const seen = new Set();
  for(const [x,z,yaw] of places) {
    const {race,run} = setup({x,z,yaw});
    for(let i=0;i<600;i++) {
      run(.5);
      if(!race.item) continue;
      const {x:u,z:v} = race.item;
      assert.ok(terrain.pathDist(u,v)<1.17);
      assert.ok(terrain.pond(u,v)>1.07);
      assert.ok(Math.hypot(u+12,v+60)>4);
      assert.ok(clearPath(terrain,x,z,u,v));
      seen.add([u.toFixed(1),v.toFixed(1)].join(','));
    }
  }
  assert.ok(seen.size>=10);
});
