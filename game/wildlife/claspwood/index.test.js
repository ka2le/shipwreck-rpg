import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {startPose} from '../../../shared/walk.js';
import {winterTrail} from '../sites.js';
import {createEncounter} from './index.js';

test('only a planted step loads the yew, and one contraction spends its energy', async () => {
  const ground = {height:(x,z)=>.054*x+.11*z,constrain:(x,z)=>({x,z})};
  const site = winterTrail.find(s=>s.kind==='claspwood').ground(ground.height);
  const player = {...startPose(ground,site.start),maxHp:100};
  const hits = [];
  let hostile = true;
  const tree = createEncounter({
    quality:'low',player,hostile:()=>hostile,clearPath:()=>true,
    hurt(event) { hits.push(event); return sword.hurt(event); }
  },site);
  await tree.ready;
  const move = walker(ground,tree.targets,tree.obstacles);
  const sword = combat({player,targets:tree.targets});
  function reset(x,z) {
    Object.assign(player,startPose(ground,{...site.start,...site.point(x,z)}));
    tree.reset();
    sword.reset();
    hits.length = 0;
  }
  function step(seconds,side=0,fwd=0,attack=false) {
    for (let i=0; i<Math.round(60*seconds); i++) {
      const dt = sword.timeStep(1/60);
      move(player,side,fwd,dt,!!sword.swing,false);
      sword.update(dt,attack);
      tree.update(dt);
    }
  }

  reset(-2,2.1);
  step(1,1);
  assert.equal(tree.state().state,'rest');
  reset(0,4.75);
  step(1,0,1);
  assert.equal(tree.state().state,'windup');
  assert.equal(hits.length,0);
  step(1);
  assert.equal(hits.length,1);
  assert.equal(hits[0].snare,.65);
  assert.equal(player.hp,76);
  step(1.7);
  assert.equal(tree.state().state,'recover');
  assert.ok(tree.targets.every(t=>!t.engaged));
  step(18);
  assert.equal(hits.length,1);
  assert.equal(tree.state().ready,false);
  step(.8,0,-1);
  assert.equal(tree.state().ready,true);
  step(.61,0,1);
  step(2);
  assert.equal(hits.length,2);

  for (const action of ['retreat','cut','peace']) {
    reset(0,2.13);
    step(.67);
    assert.equal(tree.state().state,'windup');
    if (action==='peace') hostile = false;
    step(.57,0,action==='retreat' ? -1 : 0,action==='cut');
    step(2);
    assert.equal(hits.length,0);
    if (action==='cut') {
      assert.equal(tree.state().result,'cut');
      assert.equal(sword.state().hits,1);
      assert.equal(sword.state().kills,0);
    }
  }
  reset(0,2.13);
  step(2.5);
  assert.equal(hits.length,0);
  assert.equal(tree.state().state,'rest');
  tree.dispose();
});
