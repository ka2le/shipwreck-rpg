import assert from 'node:assert/strict';
import {test} from 'node:test';
import {startPose} from '../../../shared/walk.js';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {createEncounter} from './index.js';

function approach(hz=60) {
  const height=(x,z)=>.074*x-.041*z;
  const terrain={height,constrain:(x,z)=>({x,z})};
  const yaw=-1.79,s=Math.sin(yaw),c=Math.cos(yaw);
  const site={x:-147,z:-420,id:'thornprowler',seed:2323,yaw,point(u,v) {
    const x=this.x+u*c+v*s,z=this.z-u*s+v*c;
    return {x,z,y:height(x,z)};
  }};
  let armed=true,open=true;
  const player={...startPose(terrain,{...site.point(0,4.65),yaw,pitch:-.32}),maxHp:100};
  const actor=createEncounter({...terrain,quality:'phone',player,
    hostile:()=>armed,clearPath:()=>open,hurt:event=>sword.hurt(event)},site);
  const sword=combat({player,targets:actor.targets});
  const move=walker(terrain,actor.targets);
  function walk(seconds,forward=0,side=0,strike=false) {
    for(let i=0;i<Math.round(seconds*hz);i++) {
      const dt=sword.timeStep(1/hz);
      move(player,side,forward,dt,false,false);
      sword.update(dt,strike);
      actor.update(dt);
    }
  }
  actor.reset();
  walk(.42,1);
  walk(.47);
  assert.equal(actor.state().state,'windup');
  assert.equal(actor.state().locked,true);
  return {actor,sword,walk,player,peace:()=>armed=false,block:()=>open=false};
}

test('Both sidesteps escape the same planted slash at 30 and 60 Hz',()=>{
  for(const hz of [30,60]) {
    const ends=[];
    for(const side of [-1,0,1]) {
      const {actor,walk,player,sword}=approach(hz);
      walk(.52,0,side);
      walk(.69);
      const {state,x,z,yaw,attempts}=actor.state();
      assert.equal(state,'recover');
      assert.equal(attempts,1);
      ends.push({x,z,yaw});
      assert.equal(sword.state().taken,side?0:1);
      assert.equal(player.hp,side?100:72);
      assert.equal(actor.targets[0].engaged,false);
      walk(.75,-1);
      walk(2.27);
      assert.equal(actor.state().state,'watch');
      actor.dispose();
    }
    assert.deepEqual(ends[1],ends[0]);
    assert.deepEqual(ends[2],ends[0]);
  }
});

test('A counter interrupts the leap, three cuts kill and retry preserves the defeat',()=>{
  const {actor,walk,player,sword}=approach();
  walk(.52);
  assert.equal(actor.state().state,'lunge');
  walk(.25,0,0,true);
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

test('A blocked path prevents contact and neutral mode cancels an airborne slash',()=>{
  const {actor,player,walk,block}=approach();
  block();
  walk(1.3);
  assert.equal(player.hp,100);
  assert.equal(actor.state().attempts,1);
  actor.dispose();
  const calm=approach();
  calm.walk(.65);
  assert.equal(calm.actor.state().state,'lunge');
  calm.peace();
  calm.walk(2.4,0,0,true);
  assert.equal(calm.player.hp,100);
  assert.equal(calm.actor.state().state,'watch');
  assert.equal(calm.actor.targets[0].hp,74);
  calm.actor.dispose();
});
