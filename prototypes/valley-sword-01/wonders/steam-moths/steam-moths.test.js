import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { species } from '../insects/species/steam-moths.js';
import { population } from '../insects/population.js';
import { sites } from './place.js';

function habitat({hot=1,snow=0,level=-1,rock=.7}={}) {
  const land={
    probe:()=>({y:0,level,snow}),season:()=>({hot}),holds:{under:()=>rock}
  };
  const player={...sites[0].start,scale:1,y:1.6};
  const world={land,contacts:{epoch:0},eachPlant(){}};
  return {scene:new Scene(),seed:17653,player,world,height:()=>0,wonders:{}};
}

test('only exposed warm basalt hosts steam moths and their fungus',()=>{
  for(const ground of [{hot:0},{rock:-Infinity},{snow:1},{level:.3}]) {
    const ctx=habitat(ground), group=population(ctx,[species]);
    group.view(0,.01);
    assert.deepEqual(group.state(),[]);
    assert.ok(!ctx.scene.children.some(mesh=>mesh.visible));
    group.dispose();
    assert.equal(ctx.scene.children.length,0);
  }
});

test('steam moths spiral above the vent, visit another cup, scatter and settle after retreat',()=>{
  const ctx=habitat(), {scene,player,world}=ctx, group=population(ctx,[species]);
  function step() {
    group.view(0,1/60);
    const b=group.state()[0];
    assert.ok([b.x,b.y,b.z,b.wing].every(Number.isFinite));
    assert.ok(b.y>.7 && b.y<2.8);
    return b;
  }
  const first=step();
  assert.equal(first.mode,'perched');
  assert.equal(scene.children.length,2);
  const initial=group.state(), modes=new Set();
  let at;
  for(let i=0;i<580;i++) {
    at=step();
    modes.add(at.mode);
    if(at.mode==='circling' && at.y>1.5) assert.ok(Math.hypot(at.x-sites[0].x,at.z-sites[0].z)<1);
  }
  assert.deepEqual([...modes],['perched','circling','returning','landing']);
  assert.equal(at.mode,'perched');
  assert.ok(Math.hypot(at.x-first.x,at.z-first.z)>.4);
  player.x=at.x; player.z=at.z;
  assert.equal(step().mode,'scattering');
  for(let i=0;i<350;i++) at=step();
  assert.equal(at.mode,'circling');
  assert.ok(Math.hypot(at.x-player.x,at.z-player.z)>.9);
  Object.assign(player,sites[0].start);
  for(let i=0;i<180;i++) at=step();
  assert.equal(at.mode,'perched');
  assert.deepEqual([at.x,at.y,at.z],[first.x,first.y,first.z]);
  world.contacts.epoch++;
  step();
  assert.deepEqual(group.state(),initial);
  group.dispose();
  assert.equal(scene.children.length,0);
});
