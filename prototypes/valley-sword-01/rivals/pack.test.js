import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPack,CINDER} from './pack.js';
import {combat} from '../sword/combat.js';
import {startPose} from '../../../shared/walk.js';
import {walker} from '../trail.js';

function setup() {
  const world={height:(x,z)=>.16*z-.05*x,constrain:(x,z)=>({x,z})};
  const player={...startPose(world,{x:-8,z:-34}),hp:100,maxHp:100};
  const ctx={...world,player,clearPath:()=>true,hurt:hit=>sword.hurt(hit)};
  const pack=createPack(ctx);
  const targets=ctx.targets=pack.targets;
  const walk=walker(world,targets);
  const sword=combat(ctx);
  const dt=1/60;
  function tick(side=0) {
    walk(player,side,0,dt,false,false);
    sword.update(dt,false);
    pack.update(dt);
    assert.ok(targets.filter(e=>['windup','lunge'].includes(e.state)).length<=2);
  }
  function until(predicate,side=0) {
    for(let i=0;i<1200;i++) {
      if(predicate()) return;
      tick(side);
    }
    assert.fail('Timed out waiting for the pack');
  }
  return {ctx,pack,player,targets,sword,tick,until};
}

test('a Cinder pack drops every committed hook when the fairy ring takes hold',()=>{
  const {ctx,targets,pack,player,tick,until}=setup();
  until(()=>targets.some(t=>t.state==='lunge'));
  ctx.ring={safe:true};
  for(let i=0;i<90;i++) {
    tick();
    assert.ok(targets.every(t=>!t.lunge && !t.engaged));
  }
  ctx.ring.safe=false;
  for(let i=0;i<18;i++) tick();
  assert.equal(player.hp,100);
  assert.equal(pack.state().lunges,1);
  until(()=>player.hp<100);
  assert.ok(pack.state().lunges>1);
});

test('Both ridge approaches alert the three together, the shore and nest remain independent',()=>{
  const {pack,player,targets,tick}=setup();
  for(const [x,z] of [[2.42,-26.2],[4.25,-32],[8.52,-40.7],[1,-51],[-7.65,-56.2],[-12,-60]]) {
    Object.assign(player,{x,z});
    for(let t=0;t<120;t++) tick();
    assert.equal(pack.state().engaged,false);
  }
  for(const [x,z] of [[-6.65,-33.5],[-7.32,-47.6]]) {
    Object.assign(player,{x,z});
    tick();
    assert.equal(targets.length,3);
    assert.ok(targets.every(e=>e.engaged && e.state==='alert'));
    assert.equal(pack.state().hits,0);
    Object.assign(player,{x:6,z:-40});
    tick();
    assert.ok(targets.every(e=>!e.engaged && ['idle','home'].includes(e.state)));
    pack.reset();
  }
});

test('A committed Cinder lunge hits once, while a late physical sidestep clears its hook',()=>{
  for(const step of [0,1]) {
    const {pack,player,targets,until}=setup();
    until(()=>targets.some(e=>e.state==='windup' && e.t<.2));
    const attacker=targets.find(e=>e.state==='windup');
    const lock=attacker.heading;
    player.yaw=-lock-Math.PI;
    until(()=>attacker.state==='recover',step);
    assert.equal(attacker.heading,lock);
    assert.equal(pack.state().lunges,1);
    assert.equal(player.hp,step?100:100-CINDER.damage);
    assert.equal(pack.state().dodged,step);
    assert.equal(pack.state().hits,1-step);
  }
});

test('Light cuts do damage, the heavy cut can interrupt a warning, and defeat ends pursuit',()=>{
  const {pack,targets,until,sword}=setup();
  const ids=targets.slice();
  until(()=>targets.some(e=>e.state==='windup'));
  const attacker=targets.find(e=>e.state==='windup');
  const blow={damage:20,dx:1,dz:0,knockback:2.4,side:1,heavy:false};
  attacker.hit(blow);
  assert.equal(attacker.state,'windup');
  attacker.hit({...blow,damage:34,heavy:true});
  assert.equal(attacker.hp,attacker.maxHp-54);
  assert.equal(attacker.state,'reel');
  assert.equal(pack.state().interrupted,1);
  for(const e of targets) {
    while(e.hp) e.hit(blow);
    assert.equal(e.hit(blow),'miss');
  }
  assert.equal(pack.state().engaged,false);
  assert.equal(pack.state().alive,0);
  pack.reset();
  assert.ok(ids.every((e,i)=>targets[i]===e && e.hp===e.maxHp));
  until(()=>!sword.state().hp);
  assert.equal(pack.state().hits,8);
});
