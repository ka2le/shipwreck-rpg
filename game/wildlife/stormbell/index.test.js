import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {startPose} from '../../../shared/walk.js';
import {createEncounter} from './index.js';

test('Stormbell commits to a line before the three stings leave its arms',()=>{
  const ground={height:(x,z)=>18+.045*x-.025*z,constrain:(x,z)=>({x,z})};
  const site={id:'pool',x:13,z:-21,yaw:.61,seed:1234};
  const player={maxHp:100};
  let hostile,blocked;
  const bell=createEncounter({...ground,player,quality:'phone',hostile:()=>hostile,
    clearPath:()=>!blocked,hurt:event=>sword.hurt(event)},site);
  const sword=combat({player,targets:bell.targets});
  const move=walker(ground,bell.targets);
  const target=bell.targets[0];

  function reset(distance=3.6) {
    Object.assign(player,startPose(ground,{
      x:site.x+Math.sin(site.yaw)*distance,z:site.z+Math.cos(site.yaw)*distance,
      yaw:site.yaw,pitch:-.09
    }));
    hostile=true;
    blocked=false;
    sword.reset();
    bell.reset();
  }
  function step(seconds,side=0,fwd=0,swing=false) {
    for(let i=0;i<Math.round(seconds*30);i++) {
      const dt=sword.timeStep(1/30);
      move(player,side,fwd,dt,!!sword.swing,false);
      sword.update(dt,swing);
      bell.update(dt);
    }
  }

  for(const action of ['stay','sidestep','retreat','peace','cover']) {
    reset();
    step(.9);
    assert.equal(bell.state().locked,true);
    assert.equal(target.state,'windup');
    step(.44,action==='sidestep'?1:0,action==='retreat'?-1:0);
    assert.equal(target.state,'lunge');
    assert.equal(player.hp,100);
    blocked=action==='cover';
    hostile=action!=='peace';
    step(1);
    assert.equal(player.hp,action==='stay'?75:100,action);
    assert.equal(target.engaged,false);
    if(action==='stay') {
      assert.equal(sword.state().lastHurt.kind,'static');
      assert.equal(sword.state().taken,1);
    }
  }
  reset(5.35);
  step(1);
  assert.equal(target.state,'drift');
  step(.61,0,1);
  step(.28);
  assert.equal(target.state,'windup');
  step(1.48,0,0,true);
  assert.equal(target.state,'dead');
  assert.equal(sword.state().kills,1);
  assert.equal(bell.state().attacks,0);
  assert.equal(target.hit({damage:20}),'miss');

  reset();
  target.hp=0; // retry restores the previous encounter's HP
  bell.update(0);
  assert.equal(target.state,'dead');
  reset();
  hostile=false;
  step(3);
  assert.equal(target.hit({damage:20}),'miss');
  assert.equal(target.hp,74);
  assert.equal(bell.state().attacks,0);
  assert.equal(target.state,'drift');
  bell.dispose();
});
