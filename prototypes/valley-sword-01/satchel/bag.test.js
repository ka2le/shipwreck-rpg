import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rand } from '../../valley-01/util.js';
import { haul, remains } from '../loot/haul.js';
import { createBag, potionOdds } from './bag.js';
import { CARRIED, POTION, TREASURES, draw } from './treasures.js';

function shelf(text=null) {
  return {read:()=>text,save(next) { text=next; },get text() { return text; }};
}

test('treasure is counted, kept for the next visit and new only once',()=>{
  const kept=shelf(), bag=createBag(kept);
  assert.equal(bag.add('coin'),true);
  assert.equal(bag.add('coin'),false);
  assert.equal(bag.add('crown'),true);
  assert.deepEqual([...bag.fresh],['coin','crown']);
  const later=createBag(kept);
  assert.deepEqual([...later.found],[['coin',2],['crown',1]]);
  assert.equal(later.fresh.size,0);
  assert.equal(later.potions,CARRIED);
});

test('unreadable or foreign notes leave an empty bag',()=>{
  for(const text of ['','{','null','[]','{"coin":-2,"sword":3,"potion":9}']) {
    assert.equal(createBag(shelf(text)).found.size,0,text);
  }
});

test('a potion is only spent when it mends something',()=>{
  const bag=createBag(), heard=[];
  bag.watch(id=>heard.push(id));
  assert.equal(bag.drink(()=>0),0);
  assert.equal(bag.potions,CARRIED);
  assert.equal(bag.drink(amount=>Math.min(amount,12)),12);
  assert.equal(bag.potions,CARRIED-1);
  bag.potions=0;
  assert.equal(bag.drink(()=>assert.fail('nothing left to drink')),0);
  bag.add(POTION.id);
  assert.equal(bag.potions,1);
  assert.equal(bag.found.size,0);
  assert.ok(heard.length>=3);
});

test('every treasure can turn up, the mole only races for small ones and new kinds come sooner',()=>{
  const random=Rand(9), seen=new Set(), small=new Set();
  for(let i=0;i<6000;i++) { seen.add(draw(random).id); small.add(draw(random,{small:true}).id); }
  assert.equal(seen.size,TREASURES.length);
  assert.ok([...small].every(id=>TREASURES.find(t=>t.id===id).small));
  const count=found=>{ const r=Rand(31); let n=0; for(let i=0;i<4000;i++) n+=draw(r,{found}).id==='idol'; return n; };
  assert.ok(count(new Map([['coin',1],['pearl',1],['key',1]]))>count(new Map([['idol',1]]))*1.6);
});

test('storms and the slain often leave nothing, and an empty belt is looked after',()=>{
  const random=Rand(77), bag=createBag();
  const storms=Array.from({length:3000},()=>haul(random,bag).filter(id=>id!==POTION.id).length);
  const share=n=>storms.filter(k=>k===n).length/storms.length;
  assert.ok(share(0)>.3 && share(0)<.42);
  assert.ok(share(3)>.03 && share(3)<.11);
  assert.ok(haul(random,bag,{first:true}).length>=1);
  const left=kind=>Array.from({length:3000},()=>remains(random,bag,{kind})).filter(Boolean).length/3000;
  assert.ok(left('rat')>.24 && left('rat')<.36);
  assert.equal(left('vent'),1);
  assert.ok(potionOdds({potions:0})>potionOdds({potions:3}) && potionOdds({potions:9})<.1);
});
