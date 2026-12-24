import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startPose} from '../../../shared/walk.js';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {createEncounter} from './index.js';

test('Mantleback braces on a slope, locks the shove, yields to a cut and leaves safe ground',()=>{
  const player={maxHp:100},yaw=-1.172,c=Math.cos(yaw),s=Math.sin(yaw);
  const height=(x,z)=>.11*x-.073*z;
  const terrain={height,constrain:(x,z)=>({x,z})};
  const site={id:'mantleback',x:-44,z:13,yaw,seed:1313,point(u,w){
    const x=this.x+u*c+w*s,z=this.z+w*c-u*s;
    return {x,z,y:height(x,z)};
  }};
  let enabled=true,clear=true;
  const actor=createEncounter({player,quality:'phone',...terrain,
    clearPath:()=>clear,hostile:()=>enabled,hurt:event=>sword.hurt(event)
  },site);
  const {targets}=actor,[target]=targets,walk=walker(terrain,targets);
  const sword=combat({player,targets});
  function step(time,forward=0,side=0,attack=false) {
    for(let i=0;i<Math.round(time*30);i++) {
      const dt=sword.timeStep(1/30);
      walk(player,side,forward,dt,!!sword.swing,false);
      sword.update(dt,attack);
      actor.update(dt);
    }
  }
  function approach() {
    Object.assign(player,startPose(terrain,{...site.point(0,5.25),yaw,pitch:-.15}));
    sword.reset();
    actor.reset();
    step(.47,1);
    step(.83);
    assert.equal(target.state,enabled&&clear?'windup':'feed');
    assert.equal(actor.state().locked,enabled&&clear);
    assert.equal(player.hp,100);
  }
  for(const action of ['stay','left','right','back','peace','blocked']) {
    approach();
    if(action==='peace') enabled=false;
    if(action==='blocked') clear=false;
    step(.4,action==='back'?-1:0,action==='left'?-1:action==='right'?1:0);
    step(1.07);
    assert.equal(player.hp,action==='stay'?69:100,action);
    assert.equal(sword.state().taken,action==='stay'?1:0);
    assert.equal(target.engaged,false);
    if(action==='stay') assert.equal(sword.state().lastHurt.kind,'shove');
    enabled=clear=true;
  }
  approach();
  step(.32,0,0,true);
  assert.equal(target.state,'flinch');
  step(3.66,0,0,true);
  assert.equal(target.state,'dead');
  assert.equal(target.engaged,false);
  assert.equal(sword.state().kills,1);
  assert.equal(player.hp,100);
  actor.reset();
  assert.equal(target.hp,target.maxHp);
  target.hp=0;
  actor.update(0);
  assert.equal(target.state,'dead');
  assert.ok(target.y-height(target.x,target.z)<.7);

  enabled=false;
  approach();
  step(7,0,0,true);
  assert.equal(target.hp,target.maxHp);
  assert.equal(actor.state().attempts,0);
  enabled=true;
  clear=false;
  approach();
  step(2);
  assert.equal(target.state,'feed');
});
