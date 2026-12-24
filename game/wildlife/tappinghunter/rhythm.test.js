import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {startPose} from '../../../shared/walk.js';
import {createEncounter} from './index.js';

test('paired three-tap imitation, committed rake, sidestep and sword interruption',()=>{
  const world={height:(x,z)=>.085*x-.041*z,constrain:(x,z)=>({x,z})};
  const site={x:0,z:0,yaw:0,id:'tappinghunter',seed:714,
    point:(x,z)=>({x,z,y:world.height(x,z)})};
  const player={maxHp:100};
  const taps=[];
  const forest={ctx:{},sound(tone,pan){if(!tone) taps.push(pan);}};
  let hostile=false;
  const actor=createEncounter({...world,player,forest,quality:'phone',clearPath:()=>true,
    hostile:()=>hostile,hurt:event=>sword.hurt(event)},site);
  const target=actor.targets[0];
  const sword=combat({player,targets:actor.targets});
  const move=walker(world,actor.targets);
  function reset() {
    Object.assign(player,startPose(world,{x:0,z:2.31,pitch:-.27}));
    sword.reset();
    actor.reset();
  }
  function play(seconds,side=0,attack=false) {
    for(let i=0;i<Math.round(seconds*60);i++) {
      const dt=sword.timeStep(1/60);
      move(player,side,0,dt,!!sword.swing,false);
      sword.update(dt,attack);
      actor.update(dt);
    }
  }
  reset();
  play(1.34);
  assert.equal(actor.state().taps,3);
  assert.equal(taps.length,3);
  assert.ok(taps.every(pan=>Math.abs(pan)<=1));
  forest.muted=true;
  play(2.21);
  assert.equal(actor.state().taps,6);
  assert.equal(taps.length,3);
  assert.equal(target.hit({damage:20}),'miss');

  hostile=true;
  for(const side of [-1,0,1]) {
    reset();
    play(.76);
    assert.equal(target.state,'windup');
    const yaw=actor.state().yaw;
    play(.53,side);
    assert.equal(target.state,'lunge');
    assert.equal(actor.state().yaw,yaw);
    play(.58);
    assert.equal(target.state,'recover');
    assert.equal(target.engaged,false);
    assert.equal(sword.state().taken,side?0:1);
    assert.equal(player.hp,side?100:74);
  }
  reset();
  play(.47);
  play(.33,0,true);
  assert.equal(target.state,'flinch');
  play(1.51,0,true);
  assert.equal(target.state,'dead');
  assert.equal(sword.state().taken,0);
  reset();
  assert.equal(target.hp,74);
  play(1.05);
  assert.equal(target.state,'lunge');
  hostile=false;
  play(2.27);
  assert.equal(target.state,'drum');
  assert.equal(player.hp,100);
});
