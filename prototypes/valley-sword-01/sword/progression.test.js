import test from 'node:test';
import assert from 'node:assert/strict';
import {createGear, EMERALDS} from './gear.js';
import {MATERIALS, RECIPES, reveal} from './progression.js';

const load = state => createGear({read: () => JSON.stringify(state)});
const all = EMERALDS.map(e => e.id);

test('the cave comparison starts bare and gives a genuine choice on the fourth find', () => {
  for (const finds of [['tailwind','hare','moss','flame'], ['flame','moss','hare','tailwind']]) {
    const gear = load({opened: ['briar'], trial: true});
    assert.equal(gear.sword,false);
    gear.take('sword');
    finds.forEach(id => gear.take(id));
    assert.deepEqual([...gear.set], ['tailwind','hare','moss']);
    assert.deepEqual([...gear.loose], ['flame']);
    assert.equal(gear.last,1);
    gear.choose(gear.last);
    assert.deepEqual([...gear.set], ['tailwind','hare','flame']);
    gear.choose(gear.last);
    assert.equal(gear.active,0);
    assert.equal(gear.slots.filter(Boolean).length,3);
  }
  const ordinary = createGear();
  for (const id of ['sword','tailwind','hare','moss','flame']) ordinary.take(id);
  assert.deepEqual([...ordinary.set], ['tailwind','hare']);
  assert.deepEqual([...ordinary.loose], ['moss','flame']);
  assert.equal(ordinary.last,null);
});

test('legacy arms keep their equipped stones, loose finds wait for a two-socket sword', () => {
  const first = all.slice(0,5);
  const old = load({sword:true,emeralds:[...first,'fake',first[0]]});
  assert.deepEqual([...old.set],first);
  assert.equal(old.edge,0);
  const early = load({sword:false,emeralds:first});
  assert.deepEqual([...early.loose],first);
  early.take('sword');
  assert.deepEqual([...early.set],first.slice(0,2));
  assert.deepEqual([...early.loose],first.slice(2));
  assert.equal(early.has('haste'),false);
  assert.equal(early.found('haste'),true);
});

test('presets keep empty seats on reload, swaps cannot duplicate, undo stays local', () => {
  let text;
  const gear = createGear({save: value => { text = value; }});
  for (const id of ['sword', ...all]) gear.take(id);
  assert.equal(gear.edit(2,'moss'),false);
  assert.equal(gear.edit(0,'fake'),false);
  assert.equal(gear.duplicate(4),true);
  assert.equal(gear.active,4);
  assert.equal(gear.edit(0,'moss'),true);
  assert.equal(gear.edit(1,null),true);
  assert.equal(gear.previous(1),'reach');
  assert.equal(gear.undo(0),true);
  assert.deepEqual(gear.row,['flame',null,null,null,null]);
  assert.equal(gear.duplicate(0),false);
  assert.equal(gear.undo(1),true);
  gear.edit(0,'reach');
  assert.deepEqual(gear.row.slice(0,2),['reach','flame']);
  assert.equal(gear.undo(0),true);
  gear.edit(0,null);
  gear.edit(1,'flame');
  assert.equal(gear.undo(0),false);
  assert.equal(gear.take('reach'),false);
  assert.deepEqual(gear.row.slice(0,2),[null,'flame']);
  const next = createGear({read: () => text});
  assert.deepEqual(next.presets,gear.presets);
  assert.equal(next.active,4);
  assert.equal(next.last,0);
  assert.equal(next.set.size + next.loose.size,all.length);
  gear.drop();
  assert.equal(gear.sword,false);
  assert.equal(gear.loose.size + gear.set.size,0);
  assert.equal(gear.presets.flat().some(Boolean),false);
});

test('each seal opens on its own, the next storm spends only what was ready once', () => {
  const gear = createGear();
  const gather = id => {
    for (let i=0; i<MATERIALS[id].need; i++) assert.equal(gear.gather(id),true);
    assert.equal(gear.gather(id),false);
  };
  gather('vent');
  assert.deepEqual(gear.ready(),[]);
  gear.take('sword');
  gather('barkjaw');
  const circle = gear.ready();
  gather('rat');
  assert.equal(reveal(gear,RECIPES[0]),.5);
  gather('thornprowler');
  assert.deepEqual(gear.forge([...circle,...circle,'fake']),['shell','fang']);
  assert.deepEqual(gear.slots,[true,true,false,false,true]);
  assert.deepEqual(gear.forge(circle),[]);
  assert.equal(gear.stock.rat,5);
  assert.equal(gear.stock.vent,0);
  assert.equal(gear.gather('vent'),false);
  assert.equal(gear.edge,4);
  assert.deepEqual(gear.ready(),['briar']);
  const next = createGear({read: () => gear.snapshot()});
  for (const id of ['singlewing','tappinghunter','rimeantler']) {
    while (next.needed(id)) next.gather(id);
  }
  assert.deepEqual(next.forge(),['briar','talon','rime']);
  assert.equal(next.slots.every(Boolean),true);
  assert.equal(next.edge,8);
  assert.equal(Object.values(next.stock).some(Boolean),false);
});

test('restore never writes to the previous inventory and rejects counterfeit seats, finds and stock', () => {
  const gear = createGear({save: () => assert.fail('restore wrote to storage')});
  gear.restore(JSON.stringify({sword:true,emeralds:['moss','hare'],opened:['fake'],
    active:99,last:-1,presets:[['moss','moss','hare'],['life']],stock:{rat:-5,vent:3.5,barkjaw:99}}));
  assert.equal(gear.active,0);
  assert.deepEqual(gear.row,['moss',null,null,null,null]);
  assert.equal(gear.presets[1].some(Boolean),false);
  assert.deepEqual([...gear.loose],['hare']);
  assert.deepEqual(gear.ready(),['fang']);
  gear.restore(null);
  assert.equal(gear.sword,false);
});
