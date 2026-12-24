import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {startPose} from '../../../shared/walk.js';
import {createEncounter} from './index.js';

function visit() {
  const height=(x,z)=>.074*x-.041*z;
  const terrain={height,constrain:(x,z)=>({x,z})};
  const yaw=-2.4,s=Math.sin(yaw),c=Math.cos(yaw);
  const site={x:45,z:-67,id:'rimeantler',seed:1111,yaw,point(u,v) {
    const x=this.x+u*c+v*s,z=this.z-u*s+v*c;
    return {x,z,y:height(x,z)};
  }};
  let armed=true,open=true;
  const player={...startPose(terrain,{...site.point(0,4.85),yaw,pitch:-.085}),maxHp:100};
  const actor=createEncounter({...terrain,quality:'phone',player,
    hostile:()=>armed,clearPath:()=>open,hurt:event=>sword.hurt(event)},site);
  const sword=combat({player,targets:actor.targets});
  const move=walker(terrain,actor.targets);
  function walk(seconds,forward=0,side=0,strike=false) {
    for(let i=0;i<Math.round(seconds*60);i++) {
      const dt=sword.timeStep(1/60);
      move(player,side,forward,dt,false,false);
      sword.update(dt,strike);
      actor.update(dt);
    }
  }
  actor.reset();
  walk(.48,1);
  walk(.54);
  assert.equal(actor.state().state,'windup');
  assert.equal(actor.state().locked,true);
  return {actor,sword,walk,player,peace:()=>armed=false,block:()=>open=false};
}

test('Both sidesteps escape the same committed arc that hits a stationary player once',()=>{
  const ends=[];
  for(const side of [-1,0,1]) {
    const {actor,walk,player,sword}=visit();
    walk(.84,0,side);
    walk(.3);
    const {state,x,z,yaw,attempts}=actor.state();
    assert.equal(state,'recover');
    assert.equal(attempts,1);
    ends.push({x,z,yaw});
    assert.equal(sword.state().taken,side?0:1);
    assert.equal(player.hp,side?100:69);
    walk(1,-1);
    assert.equal(actor.targets[0].engaged,false);
    actor.dispose();
  }
  assert.deepEqual(ends[1],ends[0]);
  assert.deepEqual(ends[2],ends[0]);
});

test('A cut interrupts the windup, the combo kills, retry keeps the corpse and reset revives',()=>{
  const {actor,walk,player,sword}=visit();
  walk(.23,0,0,true);
  assert.equal(actor.state().state,'flinch');
  walk(1.63,0,0,true);
  assert.equal(player.hp,100);
  assert.equal(actor.state().state,'dead');
  assert.equal(sword.state().kills,1);
  actor.reset();
  actor.targets[0].hp=0;
  actor.update(0);
  assert.equal(actor.state().state,'dead');
  actor.reset();
  assert.equal(actor.targets[0].hp,74);
  actor.dispose();
});

test('A blocked path stops contact and peace cancels the threat before release',()=>{
  const {actor,player,walk,block}=visit();
  block();
  walk(1.3);
  assert.equal(player.hp,100);
  assert.equal(actor.state().attempts,1);
  actor.dispose();
  const calm=visit();
  calm.peace();
  calm.walk(2.4,0,0,true);
  assert.equal(calm.player.hp,100);
  assert.equal(calm.actor.state().attempts,0);
  assert.equal(calm.actor.state().state,'graze');
  assert.equal(calm.actor.targets[0].hp,74);
  calm.actor.dispose();
});
