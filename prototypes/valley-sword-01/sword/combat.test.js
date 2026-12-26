import test from 'node:test';
import assert from 'node:assert/strict';
import {combat} from './combat.js';

function setup(...targets) {
  const player = {yaw: 0, pitch: 0, x: 0, y: 1.62, z: 0, vx: 0, vz: 0, maxHp: 100};
  const sword = combat({player, targets});
  const advance = (n, hold = false) => {
    for (let i = 0; i < n; i++) sword.update(1 / 120, hold);
  };
  return {player, targets, sword, advance};
}

function foe(id, x = 0, z = -2, y = .28) {
  return {
    id, kind: 'rat', x, y, z, radius: .48, hp: 100, hits: [],
    hit(hit) {
      this.hits.push(hit);
      this.hp = Math.max(0, this.hp - hit.damage);
      return 'hit';
    }
  };
}

test('click winds up before connecting, cleaves just once and only pauses time on contact', () => {
  const low = foe(1), other = foe(2, 1, -2, 1.2);
  const {sword, advance} = setup(low, other);
  advance(1, true);
  advance(14);
  assert.equal(sword.timeStep(.01), .01);
  assert.equal(sword.state().hits, 0);
  advance(17);
  assert.equal(other.hp, 80);
  assert.equal(low.hp, 90);
  assert.ok(Math.abs(sword.timeStep(.05) - .003) < 1e-6);
  assert.ok(Math.abs(sword.timeStep(.05) - .04812) < 1e-6);
  advance(120);
  assert.equal(sword.state().swings, 1);
  assert.equal(sword.state().hits, 2);
  assert.equal(sword.state().combo, 0);
});

test('hold or buffer to link two cuts and a heavy. Lose the queued input on pause', () => {
  const target = foe(1);
  const {sword, advance} = setup(target);
  advance(126, true);
  assert.deepEqual(target.hits.map(h => h.damage), [20, 20, 34]);
  assert.deepEqual(target.hits.map(h => h.side), [-1, 1, -.35]);
  assert.equal(target.hits[2].heavy, true);
  assert.equal(target.hits[2].knockback, 5.5);
  assert.equal(sword.state().combo, 3);

  sword.reset();
  advance(1, true); advance(28); advance(1, true); advance(18);
  assert.equal(sword.state().combo, 2);
  advance(28); advance(1, true); sword.clear(); advance(75);
  assert.equal(sword.state().swings, 2);
});

test('rejects attacks behind the player, through trunks, out of reach, or aimed at the sky', () => {
  const {sword, player, targets, advance} = setup(foe(1, 0, 1), foe(2, -3, 0), foe(3, 0, -3.24));
  advance(60, true);
  assert.equal(sword.state().hits, 0);
  player.pitch = 1.1;
  targets[2].z = -2;
  advance(80, true);
  assert.equal(sword.state().hits, 0);
  player.pitch = 0;
  const obstructed = combat({player, targets, clearPath: () => false});
  player.vz = 0;
  for (let i = 0; i < 50; i++) obstructed.update(1 / 30, true);
  assert.equal(player.vz, 0);
  assert.equal(obstructed.state().hits, 0);
});

test('in the Full world a wound stays through rest and later fights until something mends it',()=>{
  const {player}=setup(),target=foe('scout');
  const sword=combat({player,targets:[target],fullWorld:true});
  sword.hurt({damage:34,x:0,z:-2,kind:'slash'});
  for(const engaged of [true,false,true,false]) {
    target.engaged=engaged;
    for(let i=0;i<900;i++) sword.update(1/30,false);
    assert.equal(player.hp,66);
  }
  assert.equal(sword.heal(20),20);
  assert.equal(player.hp,86);
  assert.equal(sword.heal(45),14); // a potion never brings more than there is room for
  assert.equal(player.hp,100);
  assert.equal(sword.heal(45),0);
  player.hp=0;
  assert.equal(sword.heal(45),0);
  assert.equal(player.hp,0);
});

test('the third cut has a full recovery and cleaving a pack loses force',()=>{
  const {player}=setup(),left=foe(1,-.5),right=foe(2,.5);
  const sword=combat({player,targets:[left,right],fullWorld:true});
  for(let i=0;i<175;i++) sword.update(1/120,true);
  assert.equal(sword.state().swings,3);
  assert.equal(sword.state().hits,6);
  assert.equal(200-left.hp-right.hp,20+6+20+6+34+11);
  for(let i=0;i<20;i++) sword.update(1/120,true);
  assert.equal(sword.state().swings,4);
});

test('misses have recovery, braced cuts glance and an aimed reply punishes a missed charge',()=>{
  const {player}=setup(),target=foe('stag');
  const sword=combat({player,targets:[target],fullWorld:true});
  const swing=()=>{ for(let i=0;i<60;i++) sword.update(1/120,true); };
  target.z=-5;
  swing();
  assert.equal(sword.state().swings,1);
  assert.equal(sword.state().hits,0);
  target.z=-2;
  target.guard=()=>true;
  target.engaged=true;
  swing();
  assert.ok(target.hits[0].glancing);
  assert.equal(target.hits[0].damage,8);
  target.engaged=false;
  target.state='recover';
  swing();
  assert.equal(target.hits[1].damage,51);
  assert.ok(target.hits[1].heavy);
});

test('a fall hurts at once, moves nobody and leaves the grace after a blow alone',()=>{
  const {player}=setup();
  const landed=[];
  const sword=combat({player,targets:[],fullWorld:true},{hurt:(...how)=>landed.push(how)});
  assert.equal(sword.hurt({damage:20,x:0,z:-2,kind:'slash',knockback:3}),'hit');
  const {vx,vz}=player;
  sword.bruise({kind:'fall',damage:15});
  assert.equal(player.hp,65);
  assert.deepEqual([player.vx,player.vz],[vx,vz]);
  assert.deepEqual(landed.at(-1),[null,15,false]); // it came from no side
  sword.bruise({kind:'fall',damage:500});
  assert.equal(player.hp,0);
  assert.equal(landed.at(-1)[2],true);
  sword.bruise({kind:'fall',damage:5});
  assert.equal(landed.length,3);
});

test('a late sidestep or a burrowing target can evade a swing. Forward follows Grove yaw', () => {
  const target = foe(1, 2.5, 0);
  const {sword, player, advance} = setup(target);
  player.yaw = -Math.PI / 2;
  advance(1, true);
  assert.ok(player.vx > 0);
  advance(12);
  target.x = -1;
  advance(63);
  assert.equal(sword.state().hits, 0);
  target.x = 2.5;
  target.hit = () => 'miss';
  advance(50, true);
  assert.equal(sword.state().hits, 0);
  assert.equal(sword.timeStep(.01), .01);
});

test('hurt gives grace. No healing while hunted, no actions when dead and full recovery on retry', () => {
  const target = foe(1), {player, sword, advance} = setup(target);
  const hit = {x: 0, z: -1, kind: 'leap', damage: 15, source: 1};
  assert.equal(sword.hurt(hit), 'hit');
  assert.equal(player.hp, 85);
  assert.equal(player.vz, 4.5);
  advance(35);
  assert.equal(sword.hurt(hit), 'miss');
  advance(2);
  assert.equal(sword.hurt(hit), 'hit');
  target.engaged = true;
  advance(600);
  assert.equal(player.hp, 70);
  target.engaged = false;
  advance(260);
  assert.equal(player.hp, 70);
  advance(144);
  assert.equal(player.hp, 100);
  advance(1, true);
  sword.hurt({...hit, damage: 120});
  advance(440, true);
  assert.equal(sword.state().attacking, false);
  assert.equal(player.hp, 0);
  sword.reset();
  assert.equal(player.hp, 100);
  assert.equal(sword.state().taken, 0);
  assert.equal(sword.state().swings, 0);
});
