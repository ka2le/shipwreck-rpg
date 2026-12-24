import test from 'node:test';
import assert from 'node:assert/strict';
import {startPose} from '../../../shared/walk.js';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {createEncounter} from './index.js';

test('Briar Seedlings take turns, commit to the raised thorns and recoil when cut',()=>{
  const player={maxHp:100},yaw=1.7,c=Math.cos(yaw),s=Math.sin(yaw);
  const height=(x,z)=>.044*x-.06*z;
  const terrain={height,constrain:(x,z)=>({x,z})};
  const site={id:'seedling',x:10,z:-19,yaw,seed:467,point(u,w){
    const x=this.x+u*c+w*s,z=this.z+w*c-u*s;
    return {x,z,y:height(x,z)};
  }};
  let enabled=true;
  const group=createEncounter({player,quality:'phone',...terrain,
    clearPath:()=>true,hostile:()=>enabled,hurt:event=>sword.hurt(event)
  },site);
  const {targets}=group, lead=targets[0], walk=walker(terrain,targets);
  const sword=combat({player,targets});
  function step(time,forward=0,side=0,attack=false) {
    for(let i=0;i<Math.round(time*30);i++){
      const dt=sword.timeStep(1/30);
      walk(player,side,forward,dt,!!sword.swing,false);
      sword.update(dt,attack);
      group.update(dt);
      assert.ok(targets.filter(t=>t.engaged).length<=1);
      assert.ok(targets.every(t=>Number.isFinite(t.y)));
    }
  }
  function approach() {
    Object.assign(player,startPose(terrain,{...site.point(0,4.25),yaw,pitch:-.35}));
    sword.reset();
    group.reset();
    step(.43,1);
    step(.33);
    assert.equal(lead.state,enabled?'windup':'dig');
  }
  for(const side of [-1,0,1]){
    approach();
    step(.38,0,side);
    step(1.3);
    assert.equal(sword.state().taken,side?0:1);
    if(!side) assert.equal(player.hp,83);
  }
  approach();
  step(.32,0,0,true);
  assert.equal(lead.state,'flinch');
  assert.equal(lead.hp,20);
  step(.46,0,0,true);
  assert.equal(lead.state,'dead');
  assert.equal(lead.hp,0);
  assert.equal(player.hp,100);
  group.reset();
  lead.hp=0; // retry preserves defeated targets
  step(.7);
  assert.equal(lead.state,'dead');
  enabled=false;
  approach();
  step(1.8,0,0,true);
  assert.equal(lead.hp,40);
  assert.equal(sword.state().taken,0);
  enabled=true;
  step(.28);
  enabled=false;
  step(1.8);
  assert.equal(sword.state().taken,0);
  // Inside all three awareness circles, the nearest alone can attack.
  group.reset();
  Object.assign(player,startPose(terrain,{...site.point(-.47,-.28),yaw,pitch:-.5}));
  enabled=true;
  step(.61);
  assert.equal(targets.filter(t=>t.engaged).length,1);
  step(1.4);
  assert.equal(targets.filter(t=>t.engaged).length,0);
  assert.equal(sword.state().taken,1);
});
