import assert from 'node:assert/strict';
import test from 'node:test';
import { combat } from './combat.js';
import { createGear } from './gear.js';
import { Scene, Vector3 } from 'three';
import { createAura } from './aura.js';

function strike(scale,items,distance,pitch=0,height=.55) {
  const gear=createGear();
  for(const id of items) gear.take(id);
  const player={x:0,z:0,y:1.62*scale,vx:0,vz:0,yaw:0,pitch,scale};
  const foe={id:'foe',x:0,z:-distance*scale,y:height*scale,radius:.4*scale,hp:100,
    hit(blow) { this.hp-=blow.damage; this.force=blow.knockback; return 'hit'; }};
  const sword=combat({player,gear,targets:[foe],fullWorld:true});
  for(let i=0;i<17;i++) sword.update(1/60,true);
  return {hits:sword.state().hits,step:-player.vz,force:foe.force,tilt:sword.swing.tilt};
}

test('feet, fist, blade, Winter reach and contact plane all follow the current scale',()=>{
  for(const scale of [1,.41,.082]) {
    const armed=['sword'];
    assert.equal(strike(scale,[],1.89).hits,1);
    assert.equal(strike(scale,[],1.91).hits,0);
    assert.equal(strike(scale,armed,3.14).hits,1);
    assert.equal(strike(scale,armed,3.16).hits,0);
    assert.equal(strike(scale,[...armed,'reach'],4.14).hits,1);
    assert.equal(strike(scale,[...armed,'reach'],4.16).hits,0);
    assert.equal(strike(scale,armed,1.9,1).hits,0);
    assert.equal(strike(scale,armed,1.9,.7,3.25).hits,0);
    const normal=strike(1,armed,2.1);
    const small=strike(scale,armed,2.1);
    assert.ok(Math.abs(small.tilt-normal.tilt)<1e-8);
    assert.ok(Math.abs(small.step-scale*normal.step)<1e-8);
    assert.equal(small.force,scale*normal.force);
  }
});

test('Storm stays at the feet and catches the blow at the right size after shrinking and growing',()=>{
  const scene=new Scene(), player={hp:100,x:3,z:-2,yaw:0};
  const aura=createAura({scene,player,height:x=>x*.25});
  const ring=scene.getObjectByName('aura-ring'), wisps=scene.getObjectByName('aura-wisps');
  for(const size of [1,.082,1]) {
    player.scale=size;
    player.y=.75+1.62*size;
    const eye=new Vector3(player.x,player.y,player.z);
    aura.struck(0,20);
    aura.update(.1,{on:1,danger:1,eye});
    assert.ok(Math.abs(wisps.position.y-.75)<1e-8);
    assert.equal(wisps.scale.x,size);
    assert.equal(ring.scale.x,size);
    assert.ok(Math.abs(ring.geometry.attributes.position.getY(0)-(.25*.78+.045))<1e-6);
    const shield=scene.getObjectByName('aura').children.find(o=>o.name==='aura-shield' && o.visible);
    assert.equal(shield.scale.x,size);
    assert.ok(shield.position.equals(eye));
  }
});
