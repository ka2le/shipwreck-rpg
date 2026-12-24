import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startPose} from '../../../shared/walk.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {createEncounter} from './index.js';

test('Silk Slug commits to one contact and can be sidestepped or interrupted',()=>{
  const player={maxHp:100}, yaw=-1.829, c=Math.cos(yaw),s=Math.sin(yaw);
  const height=(x,z)=>.061*z-.07*x;
  const terrain={height,constrain:(x,z)=>({x,z})};
  const site={id:'silkslug',x:-52,z:13,yaw,seed:1234,point(u,v) {
    const x=this.x+u*c+v*s,z=this.z-u*s+v*c;
    return {x,z,y:height(x,z)};
  }};
  let active=true, clear=true, contacts=[];
  const slug=createEncounter({quality:'phone',player,...terrain,
    hostile:()=>active,clearPath:()=>clear,hurt:event=>{
      contacts.push(event);
      return sword.hurt(event);
    }
  },site);
  const body=slug.targets[0], walk=walker(terrain,[body]), sword=combat({player,targets:[body]});
  function step(seconds,forward=0,side=0,cut=false) {
    for(let i=0;i<Math.round(seconds*30);i++) {
      const dt=sword.timeStep(1/30);
      walk(player,side,forward,dt,!!sword.swing,false);
      sword.update(dt,cut);
      slug.update(dt);
    }
  }
  function approach() {
    Object.assign(player,startPose(terrain,{...site.point(0,3.8),yaw,pitch:-.31}));
    contacts=[];
    sword.reset();
    slug.reset();
    step(.4,1);
    step(.33);
    assert.equal(body.state,active?'windup':'crawl');
    assert.equal(slug.state().locked,active);
  }
  for(const [forward,side] of [[-1,0],[0,1],[0,-1]]) {
    approach();
    step(.62,forward,side);
    step(1.3);
    assert.equal(contacts.length,0);
    assert.equal(slug.state().strikes,1);
  }
  approach();
  step(.85);
  assert.equal(contacts.length,1);
  assert.equal(contacts[0].kind,'smear');
  assert.equal(contacts[0].snare,.56);
  assert.equal(player.hp,82);
  step(6);
  assert.equal(slug.state().strikes,1);
  assert.equal(body.engaged,false);
  step(.8,-1);
  assert.ok(slug.state().armed);

  approach();
  step(.3,0,0,true);
  assert.equal(body.state,'flinch');
  step(.46,0,0,true);
  assert.equal(body.state,'dead');
  assert.equal(body.hp,0);
  assert.equal(contacts.length,0);
  slug.reset();
  body.hp=0;
  slug.update(0);
  assert.equal(body.state,'dead');
  approach();
  clear=false;
  step(1);
  assert.equal(contacts.length,0);
  clear=true;
  approach();
  active=false;
  step(1);
  assert.equal(contacts.length,0);
  assert.equal(body.engaged,false);
  approach();
  step(1.95,0,0,true);
  assert.equal(body.hp,40);
  assert.equal(contacts.length,0);
});
