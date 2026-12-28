import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {startPose} from '../../../shared/walk.js';
import {worldSites} from '../../../prototypes/valley-sword-01/routes.js';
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

test('Full world lip reaches the warning line uphill, commits and leaves room to counter',()=>{
  const fern=worldSites.find(site=>site.id==='silkslug-fern');
  // The path rises beyond the stone. Extending the ledge plane would bury the lip.
  const height=(x,z)=>.7*Math.max(0,Math.hypot(x-fern.x,z-fern.z)-3.4);
  const terrain={height,constrain:(x,z)=>({x,z})}, site=fern.ground(height);
  const player={maxHp:100};
  let clear=true;
  const ctx={...terrain,player,quality:'phone',fullWorld:true,hostile:()=>true,
    clearPath:()=>clear,hurt:event=>sword.hurt(event)};
  const slug=createEncounter(ctx,site), body=slug.targets[0];
  const sword=combat({...ctx,targets:slug.targets}), move=walker(terrain,slug.targets);
  const lip=slug.root.getObjectByName('Pedal wave 22');
  function frame(side=0,forward=0,cut=false) {
    const dt=sword.timeStep(1/60);
    move(player,side,forward,dt,!!sword.swing,false);
    sword.update(dt,cut);
    slug.update(dt);
  }
  for(const action of ['stand','back','rush','left','right','cover','heavy']) {
    Object.assign(player,startPose(terrain,site.start));
    clear=true;
    sword.reset();
    slug.reset();
    for(let i=0;i<30 && !body.engaged;i++) frame(0,1);
    assert.equal(body.state,'windup');
    let impact;
    const side=action==='left'?-1:action==='right'?1:0;
    for(let i=0;i<60;i++) {
      const {locked}=slug.state();
      if(action==='cover'&&locked) clear=false;
      if(action==='heavy'&&i===12) body.hit({heavy:true,damage:34});
      const rush=action==='rush';
      frame(locked?side:0,action==='back'&&i>=12?-1:rush&&i<9?1:0,rush);
      if(!impact && player.hp<100) {
        impact=(i+1)/60;
        const tip=lip.localToWorld(new Vector3(0,.099,0));
        assert.ok(Math.hypot(tip.x-player.x,tip.z-player.z)<.4,action);
        assert.ok(tip.y>height(player.x,player.z) && tip.y<player.y,action);
      }
      if(side && body.state==='recover') break;
    }
    if(side) {
      for(let i=0;i<16;i++) frame(0,1,i===0);
      assert.equal(sword.state().lastHit?.damage,30,action);
    }
    if(action==='rush') assert.ok(sword.state().hits>0);
    const hit=['stand','back','rush'].includes(action);
    assert.equal(sword.state().taken,hit?1:0,action);
    if(hit) assert.ok(impact>.45 && impact<.8,action);
  }
});
