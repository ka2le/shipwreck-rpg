import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {combat} from './combat.js';
import {EMERALDS, arms, createGear, emerald} from './gear.js';
import {animalTime} from '../../../game/wildlife/pursuit.js';

const ALL = EMERALDS.map(e => e.id);

// A walker with what the names say, and somebody to fight in front of them.
function setup(names, ...targets) {
  const gear = createGear({read: () => JSON.stringify({sword: names.includes('sword'), emeralds: names})});
  const player = {yaw: 0, pitch: 0, x: 0, y: 1.62, z: 0, vx: 0, vz: 0, maxHp: 100};
  const burnt = [], sword = combat({player, targets, fullWorld: true, gear}, {burnt: t => burnt.push(t.id)});
  const advance = (n, hold = false) => { for (let i = 0; i < n; i++) sword.update(1 / 120, hold); };
  // One blow and its way back to rest.
  const strike = () => { advance(1, true); advance(150); };
  return {gear, player, sword, advance, strike, burnt};
}
function foe(id, {x = 0, z = -1.4, hp = 100, ...rest} = {}) {
  return {
    id, kind: 'rat', x, y: .28, z, radius: .48, hp, hits: [],
    hit(hit) { this.hits.push(hit); this.hp = Math.max(0, this.hp - hit.damage); return 'hit'; }, ...rest
  };
}

test('a hero comes with bare hands and grows with what the valley gives', () => {
  const saved = [], heard = [], gear = createGear({save: text => saved.push(text)});
  gear.watch(id => heard.push(id));
  assert.equal(gear.bare, true);
  assert.equal(gear.sword, false);

  // An emerald that is found first waits in the bag. Nothing changes before there is a sword to hold it.
  assert.equal(gear.take('flame'), true);
  assert.equal(gear.take('flame'), false);
  assert.equal(gear.found('flame'), true);
  assert.equal(gear.has('flame'), false);
  assert.equal(gear.burn, 0);
  assert.equal(gear.take('ruby'), false);

  assert.equal(gear.take('sword'), true);
  assert.equal(gear.bare, false);
  assert.equal(gear.take('flame'), false);
  assert.equal(gear.has('flame'), true);
  assert.equal(gear.loose.size, 0);
  assert.ok(gear.burn > 0);
  assert.deepEqual(heard, ['flame', 'sword']);

  // It is all there again on the next visit, and gone after a start with bare hands.
  const next = createGear({read: () => saved.at(-1), save: text => saved.push(text)});
  assert.deepEqual([next.sword, [...next.set]], [true, ['flame']]);
  for (const id of ALL) next.take(id);
  assert.deepEqual([...next.set], ['flame', 'reach']);
  assert.equal(next.loose.size, ALL.length - 2);
  assert.equal(next.reach, 1);
  assert.equal(next.pace, 1);
  next.drop();
  assert.equal(next.bare, true);
  assert.equal(next.health, 100);
  assert.equal(next.burn, 0);
  assert.equal(createGear({read: () => saved.at(-1)}).found('sword'), false);
  assert.equal(createGear({read: () => 'not json'}).bare, true);
});

test('the address can hand out a stage of the journey', () => {
  assert.equal(arms(null), null);
  assert.deepEqual(arms('bare'), ['bare']);
  assert.deepEqual(arms('sword,flame'), ['sword', 'flame']);
  assert.deepEqual(arms('all'), ['sword', ...ALL]);
});

test('the satchel has words and pictures for every stone', () => {
  const drawn = name => existsSync(new URL('../satchel/pictures/' + name + '.webp', import.meta.url));
  for (const id of ALL) {
    assert.ok(emerald(id).short && emerald(id).does, id + ' says nothing in the satchel');
    assert.ok(drawn(id), id + ' has no picture. Run node scripts/sword-pictures.mjs');
  }
  assert.ok(drawn('sword') && drawn('sword-honed') && drawn('sword-clean'));
});

test('fists have to come close and stop in the first body, the sword goes on through', () => {
  const far = foe('far', {z: -2.6}), bare = setup([], far);
  bare.strike();
  assert.equal(far.hits.length, 0);
  const near = foe('near'), beside = foe('beside', {x: .4, z: -1.45}), fists = setup([], near, beside);
  fists.strike();
  assert.equal(near.hits.length + beside.hits.length, 1);
  assert.equal([...near.hits, ...beside.hits][0].kind, 'fist');

  const first = foe('first'), second = foe('second', {x: .4, z: -1.45}), sword = setup(['sword'], first, second);
  sword.strike();
  assert.equal(first.hits.length + second.hits.length, 2);
  const dealt = [first.hits[0].damage, second.hits[0].damage].sort((a, b) => b - a);
  assert.deepEqual(dealt, [20, 6]);
});

test('either fist meets the body under the aim before a bystander on the swinging side', () => {
  const left = foe('left', {x: -.82}), right = foe('right', {x: .82}), centre = foe('centre');
  const {advance, player} = setup([], left, right, centre);
  advance(60, true);
  assert.equal(centre.hits.length, 2);
  assert.equal(left.hits.length + right.hits.length, 0);
  assert.equal(player.yaw, 0);
  assert.equal(player.pitch, 0);
});

test('a late arrival meets the extended glove once, but a withdrawn glove or blocked path misses', () => {
  for (const [arrival, covered, hits] of [[.19, false, 1], [.24, false, 0], [.19, true, 0]]) {
    const rat = foe('leaper', {z: -2, covered});
    const {advance, sword} = setup([], rat);
    advance(1, true);
    advance(Math.floor(arrival * 120));
    rat.z = -1.96;
    advance(60);
    assert.equal(sword.state().hits, hits);
  }
});

test('a follow-up step needs forward movement and only reaches through the walker', () => {
  for (const speed of [-3, 0, 3]) {
    const rat = foe('leaper');
    const {advance, player, sword} = setup([], rat);
    advance(26, true);
    rat.z = -2.05;
    player.vz = -speed;
    advance(34, true);
    assert.equal(sword.state().swings, 2);
    assert.equal(sword.state().hits, 1, 'velocity alone cannot close the gap');
    assert.equal(-player.vz > speed, speed > 0);
  }
});

test('releasing a held attack cancels repetition while an intentional second tap stays queued', () => {
  for (const weapons of [[], ['sword']]) for (const tap of [false, true]) {
    const {sword, advance} = setup(weapons, foe('guard'));
    advance(1, true);
    for (let i = 0; i < 29; i++) sword.update(1 / 120, false, true);
    advance(1, tap);
    advance(120);
    assert.equal(sword.state().swings, tap ? 2 : 1);
  }
});

test('Ember burns whoever it cut until they fall, but no barrels', () => {
  const rat = foe('rat', {hp: 26}), keg = foe('keg', {x: 9, z: 9, prop: true}), {strike, burnt, sword, advance} = setup(['sword', 'flame'], rat, keg);
  advance(1, true); advance(34);
  assert.equal(rat.hits[0].damage, 20);
  assert.ok(rat.hp > 0, 'the cut alone does not kill');
  advance(400);
  assert.equal(rat.hp, 0);
  assert.equal(rat.hits.at(-1).kind, 'fire');
  assert.deepEqual(burnt, ['rat']);
  assert.equal(sword.state().kills, 1);
  assert.equal(sword.burning.size, 0);
  Object.assign(keg, {x: 0, z: -1.4});
  strike();
  assert.equal(keg.hits.length, 1);
  assert.equal(sword.burning.size, 0);
});

test('somebody out of reach of every blow is not burnt to death either', () => {
  const mole = foe('mole', {hp: 21}), {burnt, advance} = setup(['sword', 'flame'], mole);
  advance(1, true); advance(34);
  assert.equal(mole.hits.length, 1);
  mole.hit = () => 'miss'; // it has dug itself in
  advance(600);
  assert.equal(mole.hp, 1);
  assert.deepEqual(burnt, []);
});

test('Winter reaches a metre further and keeps its force through several', () => {
  const plain = foe('plain', {z: -4.1}), kept = foe('kept', {z: -4.1});
  setup(['sword'], plain).strike();
  assert.equal(plain.hits.length, 0);
  setup(['sword', 'reach'], kept).strike();
  assert.equal(kept.hits.length, 1);
  const pack = [foe('a'), foe('b', {x: .5}), foe('c', {x: -.5})], {strike} = setup(['sword', 'reach'], ...pack);
  strike();
  assert.deepEqual(pack.map(t => t.hits[0].damage).sort((a, b) => a - b), [16, 16, 20]);
});

test('Storm grows one shield in six seconds, absorbs a partial blow and does not soften the ground', () => {
  const {gear, player, sword, advance} = setup(['sword', 'ward']);
  advance(719);
  assert.equal(gear.shield, 0);
  advance(1);
  assert.equal(gear.shield, 25);
  sword.hurt({source: 'gnat', x: 0, z: -2, damage: 11});
  assert.equal(gear.shield, 14);
  assert.equal(player.hp, 100);
  advance(60);
  gear.choose(1);
  assert.equal(gear.shield, 0);
  advance(700);
  gear.choose(0);
  assert.equal(gear.shield, 14);
  sword.hurt({source: 'rat', x: 0, z: -2, damage: 27});
  assert.equal(gear.shield, 0);
  assert.equal(player.hp, 87);
  advance(720);
  sword.bruise({source: 'fall', damage: 30});
  assert.equal(player.hp, 57);
  assert.equal(gear.shield, 25);
});

test('ring protection takes precedence over Storm, knockback and the next buffered cut',()=>{
  const player={x:0,z:0,y:1.62,yaw:0,pitch:0,vx:0,vz:0};
  const ring={safe:false,locked:false}, gear=createGear();
  gear.take('sword');
  gear.take('ward');
  const target=foe('rat'), sword=combat({player,gear,targets:[target],ring,fullWorld:true});
  sword.update(6,true);
  sword.update(.14,true);
  ring.safe=ring.locked=true;
  const hit={x:0,z:2,damage:50,knockback:7};
  assert.equal(sword.hurt(hit),'miss');
  assert.equal(sword.bruise({damage:20,kind:'fall'}),'miss');
  for(let i=0;i<30;i++) sword.update(.02*.08,true,true,.02);
  assert.equal(sword.state().hits,1);
  assert.equal(sword.state().swings,1);
  assert.equal(sword.swing,null);
  ring.locked=false;
  sword.update(.1,false);
  assert.equal(sword.swing,null);
  assert.equal(sword.hurt(hit),'miss');
  assert.deepEqual([player.hp,gear.shield,player.vx,player.vz],[100,25,0,0]);
  ring.safe=false;
  assert.equal(sword.hurt(hit),'hit');
  assert.equal(player.hp,75);
});

test('Autumn follows faster and Spring lets you heal another thirty without healing on equip', () => {
  const count = names => { const {sword, advance} = setup(names, foe('oak', {hp: 1e6})); advance(4800, true); return sword.state().swings; };
  const slow = count(['sword']), fast = count(['sword', 'haste']);
  assert.ok(fast / slow > 1.2 && fast / slow < 1.4, slow + ' against ' + fast);
  const {gear, player, sword} = setup(['sword', 'life']);
  assert.equal(player.hp, 130);
  sword.hurt({source: 'rat', x: 0, z: -2, damage: 60});
  gear.choose(1);
  assert.equal(player.maxHp, 100);
  gear.choose(0);
  assert.equal(player.hp, 70);
  assert.equal(sword.heal(500), 60);
  gear.choose(1);
  gear.choose(0);
  assert.equal(player.hp, 100);
  assert.equal(player.maxHp, 130);
});

test('a change during a cut never cancels it, changes its effects or resets the combo', () => {
  const pack = [foe('a'), foe('b', {x:.45})], {gear, sword, advance} = setup(['sword','flame','reach'], ...pack);
  for(let i=0;i<5;i++) gear.gather('barkjaw');
  gear.forge();
  advance(1,true);
  gear.choose(1);
  assert.ok(sword.swing);
  advance(120,true);
  assert.deepEqual(pack.flatMap(t=>t.hits.filter(h=>h.kind==='sword').map(h=>h.damage)).sort((a,b)=>a-b), [8,12,19,24,24,38]);
  assert.equal(sword.burning.size, 2);
  assert.equal(sword.state().swings, 3);
  assert.ok(pack.every(t=>t.hits[0].flame && !t.hits[1].flame));
});

test('one honing kills the opening rat in two clean cuts', () => {
  const rat=foe('rat',{hp:48}), {gear,advance}=setup(['sword'],rat);
  for(let i=0;i<5;i++) gear.gather('barkjaw');
  gear.forge();
  advance(76,true);
  assert.equal(rat.hp,0);
  assert.deepEqual(rat.hits.map(h=>h.damage),[24,24]);
});

test('Hookthorn catches two in one arc and trips the other once on a lunge', () => {
  const a=foe('a',{x:.6}), b=foe('b',{x:-.6}), c=foe('c',{x:-.95});
  const {gear,sword,strike,advance}=setup(['sword','hookthorn'],a,b,c);
  strike();
  assert.deepEqual(sword.state().tethers,[['a','b']]);
  gear.choose(1);
  a.state='lunge';
  advance(40);
  const pull=b.hits.at(-1);
  assert.equal(pull.kind,'force');
  assert.ok(pull.dx*pull.knockback>0);
  assert.equal(pull.damage,0);
  assert.deepEqual([a,b,c].map(t=>t.hits.length),[1,2,1]);
  assert.equal(sword.bonds.size,0);
});

test('a streamed body cannot inherit another animal’s frost, fire or tether', () => {
  const a=foe('a'), b=foe('b',{x:.5});
  const {sword,advance}=setup(['sword','hookthorn','flame','frostrose'],a,b);
  advance(1,true);
  advance(36);
  assert.equal(sword.bonds.size,1);
  b.id='other';
  const hp=b.hp;
  assert.equal(animalTime(b,1),1);
  advance(400);
  assert.equal(b.hp,hp);
  assert.equal(sword.bonds.size,0);
  assert.equal(sword.frost.size,1);
});

test('Frostrose slows dry foes or briefly freezes wet ones only on the first hit', () => {
  const dry=foe('dry'), wet=foe('wet',{x:.5,wet:true}), keg=foe('keg',{x:-.5,prop:true});
  const {gear,advance,sword,strike}=setup(['sword','frostrose'],dry,wet,keg);
  advance(1,true);
  advance(40);
  assert.deepEqual([dry,wet,keg].map(t=>animalTime(t,1)),[.42,0,1]);
  gear.choose(1);
  advance(128);
  assert.deepEqual([dry,wet].map(t=>animalTime(t,1)),[.42,1]);
  gear.choose(0);
  strike();
  assert.equal(sword.frost.size,1);
  advance(180);
  strike();
  assert.equal(sword.frost.size,0);
});

test('Aftershock breaks a charge and scatters ground foes on the heavy third cut', () => {
  const charging=foe('front',{engaged:true,guard:()=>true,state:'lunge'});
  const behind=foe('pack',{z:4.7});
  const safe=[foe('bird',{z:3,kind:'singlewing'}),foe('rock',{z:3,prop:true}),
    foe('covered',{z:3,covered:true}),foe('distant',{z:5.5})];
  const {advance}=setup(['sword','aftershock'],charging,behind,...safe);
  advance(92,true);
  assert.equal(behind.hits.length,0);
  advance(42,true);
  assert.deepEqual(charging.hits.map(h=>h.damage),[8,8,34,0]);
  assert.equal(behind.hits.length,1);
  assert.ok(behind.hits[0].impulse && behind.hits[0].knockback>38);
  for(const t of safe) assert.equal(t.hits.length,0);
});
