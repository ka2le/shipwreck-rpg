import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Group, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { combat } from '../sword/combat.js';
import { createGear } from '../sword/gear.js';
import { walker } from '../trail.js';
import { createVent } from './index.js';

// Exercise the actual guard rig, including jaw transforms used for damage.
// Node needs the mesh and animations but no image decoder.
const bytes=await readFile(new URL('../../ventback-02/model/ventback.glb',import.meta.url));
async function ledge(hz=60,gear) {
  const loader=new GLTFLoader().register(()=>({name:'omit-images',loadTexture:async()=>null}));
  const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const root=new Group(), clutch=new Group();
  root.add(gltf.scene);
  clutch.rotation.y=root.rotation.y=1;
  root.position.set(-12,-6.88,-60);
  clutch.position.copy(root.position);
  const player={x:-13.1,z:-56.4,y:-5.26,yaw:0,pitch:0,vx:0,vz:0,hp:100,maxHp:100,walked:0,bob:0};
  const ctx={player,gear,targets:[],height:()=>-6.88,constrain:(x,z)=>({x,z})};
  const sword=combat(ctx), move=walker(ctx,ctx.targets);
  ctx.hurt=sword.hurt;
  const vent=createVent(ctx,{id:'vent',root,gltf,clutch,x:-12,z:-60});
  ctx.targets.push(vent.target);
  vent.reset();
  function step(side=0,attack=false) {
    const dt=sword.timeStep(1/hz);
    move(player,side,0,dt,attack,false);
    sword.update(dt,attack);
    vent.update(dt);
    return vent.state();
  }
  return {player,root,clutch,step,vent,sword,ctx};
}

test('Aftershock on landing interrupts even a locked Ventback and throws it back',async()=>{
  const gear=createGear();
  gear.take('sword');
  gear.take('aftershock');
  const {ctx,vent,player,sword,step}=await ledge(60,gear);
  for(let i=0;i<100 && !vent.state().locked;i++) step();
  const before=vent.state();
  assert.ok(before.locked && before.state==='windup');
  ctx.footing={airborne:true};
  sword.update(.01,true);
  sword.update(.01,false);
  assert.equal(vent.state().state,'windup');
  ctx.footing={landing:6};
  sword.update(.01,false);
  assert.equal(vent.state().state,'flinch');
  assert.equal(vent.state().locked,false);
  for(let i=0;i<25;i++) vent.update(1/60);
  const after=vent.state();
  assert.ok(Math.hypot(after.x-before.x,after.z-before.z)>1,JSON.stringify({before,after}));
  assert.equal(player.hp,100);
});

test('a charging Ventback cannot push the walker off the ring or finish its thrust on release',async()=>{
  const {ctx,vent,player,step}=await ledge();
  for(let i=0;i<100 && vent.target.state!=='lunge';i++) step();
  assert.equal(vent.target.state,'lunge');
  ctx.ring={safe:true};
  player.x=vent.state().x+.2;
  player.z=vent.state().z+.2;
  const {x,z}=player;
  for(let i=0;i<50;i++) {
    vent.update(1/60);
    assert.equal(vent.target.engaged,false);
    assert.equal(vent.state().strike,0);
    assert.deepEqual([player.x,player.z],[x,z]);
  }
  ctx.ring.safe=false;
  for(let i=0;i<15;i++) vent.update(1/60);
  assert.equal(player.hp,100);
  assert.equal(vent.state().attacks,1);
});

test('the patrol transfers weight over four independently planted feet, clear of the eggs',async()=>{
  const {player,root,clutch,step}=await ledge(30);
  player.z=-51;
  const eggs=clutch.localToWorld(new Vector3(1.97,0,1.68));
  let hide;
  root.traverse(o=>{if(o.isSkinnedMesh && !hide) hide=o;});
  const {skinIndex,position}=hide.geometry.attributes;
  const pins=new Map();
  for(let i=0;i<position.count;i++) {
    if (position.getY(i)>.001) continue;
    const joint=skinIndex.getX(i);
    if (joint>=39) pins.set(joint,{i,lift:0,holds:0});
  }
  assert.equal(pins.size,4);
  const p=new Vector3();
  let far=-Infinity;
  for(let frame=0;frame<330;frame++) {
    const state=step();
    assert.ok(!state.engaged && Math.hypot(state.x-eggs.x,state.z-eggs.z)>3.17);
    far=Math.max(far,state.z);
    let supported=0;
    for(const pin of pins.values()) {
      hide.getVertexPosition(pin.i,p).applyMatrix4(hide.matrixWorld);
      pin.lift=Math.max(pin.lift,p.y+6.88);
      if (p.y+6.88>.002) {
        pin.last=null;
      } else {
        supported++;
        if (pin.last) {
          assert.ok(p.distanceTo(pin.last)<.005);
          pin.holds++;
        }
        pin.last=p.clone();
      }
    }
    assert.ok(supported>=2);
  }
  assert.ok(far>-59 && root.position.z<-60.5);
  for(const pin of pins.values()) assert.ok(pin.holds>80 && pin.lift>.09);
});

test('one 90-point hit per thrust, a long opening, then a lethal second hit',async()=>{
  const {player,step,vent,sword}=await ledge();
  let recovery=0;
  for(let i=0;i<250;i++) {
    const s=step();
    if(s.hits===1) {
      assert.equal(player.hp,10);
      assert.equal(sword.state().lastHurt.damage,90);
    }
    if(s.state==='recover') recovery++;
    if(s.hits===2) break;
  }
  assert.equal(vent.state().attacks,2);
  assert.equal(sword.state().taken,2);
  assert.equal(player.hp,0);
  assert.ok(recovery>45);
});

test('withdrawing from the clutch ends pursuit',async()=>{
  const {player,step,vent}=await ledge();
  for(let i=0;i<80;i++) step();
  assert.equal(vent.state().hits,1);
  player.z=-50;
  for(let i=0;i<120;i++) step();
  assert.ok(!vent.target.engaged && vent.target.hp>0);
});

test('either sidestep clears the committed tusks',async()=>{
  for(const side of [-1,1]) {
    const {player,vent,step}=await ledge(side===1?30:60);
    for(let i=0;i<160;i++) {
      const state=step(vent.state().strike>.475?side:0);
      if(state.state==='recover') break;
    }
    assert.equal(vent.target.state,'recover');
    assert.equal(vent.state().attacks,1);
    assert.equal(player.hp,100);
  }
});

test('the Ventback survives a full minute of uninterrupted light, light, heavy combos',async t=>{
  for(const hz of [30,60,144]) {
    const {vent,sword}=await ledge(hz);
    const target=vent.target;
    // Hold the rig in its opening pose, in reach. Advance the actual sword
    // and hit pauses alone to measure perfect contact without time spent dodging.
    let frame=0,hits=0,heavy=0,damage=0;
    while(target.hp && frame<100*hz) {
      sword.update(sword.timeStep(1/hz),true);
      frame++;
      const state=sword.state();
      if(state.hits>hits) {
        hits++;
        const hit=state.lastHit;
        assert.equal(hit.heavy,hits%3===0);
        assert.equal(hit.damage,hit.heavy ? 34 : 20);
        damage+=hit.damage;
        if(hit.heavy) heavy++;
      }
      if(frame===60*hz) {
        assert.ok(target.hp>0 && heavy>=39);
        assert.equal(target.hp,target.maxHp-damage);
        t.diagnostic(hz+' Hz, 60s: '+hits+' hits, '+heavy+' heavy, '+(damage/60).toFixed(2)+' DPS, '+target.hp+' HP left');
      }
    }
    t.diagnostic(hz+' Hz, defeat in '+(frame/hz).toFixed(2)+'s after '+hits+' hits');
    assert.ok(frame>60*hz && !target.hp && !target.engaged);
    assert.equal(sword.state().swings,hits);
    assert.equal(target.state,'dead');
    assert.equal(sword.state().kills,1);
    assert.equal(target.hit({damage:20}),'miss');
    vent.reset();
    assert.equal(vent.target,target);
    assert.equal(target.hp,3900);
    assert.equal(target.state,'patrol');
    assert.equal(vent.state().attacks,0);
  }
});
