import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {startPose} from '../../../shared/walk.js';
import {createEncounter} from './index.js';

test('Spindler feels the thread, commits to a bite and can be interrupted',()=>{
  const world={height:(x,z)=>x*.056+z*.13,constrain:(x,z)=>({x,z})};
  const yaw=-2.76,c=Math.cos(yaw),s=Math.sin(yaw);
  const site={x:34,z:-197,yaw,id:'spindler',seed:2121,point(u,w) {
    const x=this.x+c*u+s*w,z=this.z-s*u+c*w;
    return {x,z,y:world.height(x,z)};
  }};
  const player={maxHp:100};
  let active;
  const actor=createEncounter({...world,player,quality:'phone',clearPath:()=>true,
    hostile:()=>active,hurt:event=>sword.hurt(event)},site);
  const move=walker(world,actor.targets,actor.obstacles);
  const sword=combat({player,targets:actor.targets});
  const [target]=actor.targets;
  function advance(frames,side=0,forward=0,swing=false) {
    for(let i=0;i<frames;i++) {
      const dt=sword.timeStep(1/30);
      move(player,side,forward,dt,swing,false);
      sword.update(dt,swing);
      actor.update(dt);
    }
  }
  function approach(hostile=true) {
    active=hostile;
    Object.assign(player,startPose(world,{...site.point(0,4.76),yaw,pitch:-.31}));
    sword.reset();
    actor.reset();
    advance(16,0,1);
    advance(14);
    assert.ok(actor.state().vibration>0);
  }

  approach(false);
  assert.equal(target.state,'listen');
  assert.equal(target.hit({damage:20}),'miss');

  approach();
  assert.ok(actor.state().locked);
  advance(26);
  assert.equal(actor.state().hits,1);
  assert.equal(player.hp,72);
  assert.equal(target.state,'recover');
  assert.equal(target.engaged,false);

  for(const side of [-1,1]) {
    approach();
    const heading=actor.state().yaw;
    advance(11,side);
    assert.equal(actor.state().yaw,heading);
    advance(22);
    assert.equal(target.state,'recover');
    assert.equal(player.hp,100);
    advance(51,0,-1);
    assert.equal(target.state,'listen');
  }

  approach();
  advance(8,0,0,true);
  assert.equal(target.state,'flinch');
  advance(36,0,0,true);
  assert.equal(player.hp,100);
  assert.equal(target.state,'dead');
  actor.reset();
  target.hp=0;
  actor.update(0);
  assert.equal(target.state,'dead');
  assert.equal(target.engaged,false);
  actor.reset();
  assert.equal(target.hp,target.maxHp);
  assert.equal(target.state,'listen');
});
