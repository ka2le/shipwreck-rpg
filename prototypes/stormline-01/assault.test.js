import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { separate, arrange, distance } from './battlefield.js';
import { armory, strike, weapons } from './guns.js';
import { createSoldier } from './model.js';
import { CHECKPOINTS, ROLES } from './campaign.js';
import { REALMS, realmAt } from '../valley-sword-01/realms.js';

test('every region has at least two defended posts with distinct deployment points',()=>{
  const counts=new Map(REALMS.map(({id})=>[id,0]));
  const keys=new Set();
  const world={constrain:(x,z)=>({x,z}),height:()=>0,loose:{level:()=>-100}};
  for(const site of CHECKPOINTS) {
    assert.ok(counts.has(site.area),site.area);
    assert.equal(realmAt(site.x,site.z).id,site.area);
    counts.set(site.area,counts.get(site.area)+1);
    assert.ok(!keys.has(site.id));
    keys.add(site.id);
    assert.ok(site.squad.length>=3);
    const cover=[];
    const {start,slots}=arrange(site,world,cover,()=>true);
    assert.ok(cover.length>=3);
    assert.equal(slots.length,site.squad.length);
    for(const slot of slots) {
      assert.ok(ROLES[slot.role].hp>0 && ROLES[slot.role].damage>0);
      assert.ok(distance(start,slot)>5);
      assert.ok(distance(slot,separate(slot,cover))<.001);
    }
  }
  for(const [area,count] of counts) assert.ok(count>=2,area);
});

test('both sides slide along a barricade, including the corner',()=>{
  const cover=[{x:0,z:0,w:2,d:1}];
  assert.deepEqual(separate({x:.9,z:.12},cover,.3),{x:1.3,z:.12});
  assert.deepEqual(separate({x:.72,z:-.46},cover,.3),{x:.72,z:-.8});
  const p=separate({x:1.1,z:.6},cover,.3);
  assert.ok(Math.abs(Math.hypot(p.x-1,p.z-.5)-.3)<1e-6);
});

test('cover stops a shot, fallen guards no longer shield a living one, and helmets follow the rig',()=>{
  const soldiers=[-8,-4].map(z=>{
    const rig=createSoldier('rifle');
    rig.root.position.z=z;
    rig.root.updateMatrixWorld(true);
    return {hp:96,rig};
  });
  const dir=new Vector3(0,0,-1), eye=new Vector3(0,1.71,0);
  assert.equal(strike(soldiers,eye,dir,3),undefined);
  assert.equal(strike(soldiers,eye,dir,10).enemy,soldiers[1]);
  assert.ok(strike(soldiers,eye,dir,10).head);
  soldiers[1].hp=0;
  assert.equal(strike(soldiers,eye,dir,10).enemy,soldiers[0]);
  soldiers[0].rig.pelvis.position.y-=.42;
  soldiers[0].rig.root.updateMatrixWorld(true);
  assert.equal(strike(soldiers,eye,dir,10),undefined);
  eye.y-=.42;
  assert.ok(strike(soldiers,eye,dir,10).head);
});

test('weapon swaps interrupt a reload without refilling the other magazine',()=>{
  const view={equip(){},shoot(){},reset(){}},sound={reload(){},switch(){},shot(){}};
  const guns=armory(view,sound), player={yaw:0,pitch:0,vx:0,vz:0};
  let hits=0;
  const tick=(fire=false)=>guns.step(player,1/60,{fire,aim:true},()=>hits++);
  tick(true);
  guns.load();
  for(let i=0;i<32;i++) tick(true);
  assert.equal(hits,1);
  guns.equip();
  assert.equal(guns.reload,0);
  assert.equal(guns.ammo,weapons.pistol.mag);
  for(let i=0;i<20;i++) tick(true);
  assert.equal(hits,2);
  guns.equip('rifle');
  assert.equal(guns.ammo,weapons.rifle.mag-1);
  for(let i=0;i<21;i++) tick();
  guns.load();
  for(let i=0;i<126;i++) tick();
  assert.equal(guns.ammo,weapons.rifle.mag);
});
