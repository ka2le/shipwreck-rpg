import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {Group, Scene} from 'three';
import {createBag} from '../satchel/bag.js';
import {createGear} from '../sword/gear.js';
import {MATERIALS} from '../sword/progression.js';
import {createDrops, creatureParts} from './drops.js';

test('only the right creature can yield each part, with misses, protection from bad luck and a recipe cap',()=>{
  const gear=createGear(), unlucky=creatureParts(gear,()=>.999);
  assert.equal(unlucky('snail'),0);
  for(const [id,{need}] of Object.entries(MATERIALS)) {
    assert.ok(existsSync(new URL('../satchel/pictures/'+id+'.webp',import.meta.url)));
    assert.equal(unlucky(id),0);
    for(let i=1;i<need*2;i++) for(let n=unlucky(id);n>0;n--) assert.ok(gear.gather(id));
    assert.equal(gear.stock[id],need);
    assert.equal(unlucky(id),0);
  }
  gear.take('sword');
  assert.equal(gear.forge().length,5);
  for(const id of Object.keys(MATERIALS)) assert.equal(creatureParts(gear,()=>0)(id),0);
});

test('one visible material per resident survives re-streaming and only fills a recipe on approach',t=>{
  const canvas={getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})};
  globalThis.document={createElement:()=>canvas};
  t.after(()=>{delete globalThis.document;});
  const gear=createGear(), scene=new Scene(), targets=[], player={x:0,y:1.62,z:0,hp:100};
  const ctx={scene,gear,targets,player,height:()=>0,constrain:(x,z)=>({x,z}),
    stock:{piece:()=>Object.assign(new Group(),{become(){}})},satchel:{bag:createBag(),gather(){}}};
  const drops=createDrops(ctx,7);
  for(let i=0;i<2;i++) {
    targets[0]={id:'rat-'+i,hp:0,kind:'rat',x:3,z:-2};
    drops.update(.01);
  }
  drops.update(2);
  const count=drops.state().filter(d=>d.id==='rat' && d.landed).length;
  assert.ok(count>=1);
  assert.equal(gear.stock.rat,0);
  player.x=2; player.z=-1.5;
  drops.update(.1);
  assert.equal(gear.stock.rat,count);
  for(let i=0;i<2;i++) {
    targets[0]={id:'rat-'+i,hp:0,kind:'rat',x:3,z:-2};
    drops.update(2);
  }
  assert.equal(gear.stock.rat,count);
  drops.dispose();
});
