import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startPose} from '../../../shared/walk.js';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {worldSites} from '../../../prototypes/valley-sword-01/routes.js';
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

test('Full world Mantleback runs into the brace, commits at the puff and leaves a counter',()=>{
  const terrain={height:(x,z)=>.06*x-.04*z,constrain:(x,z)=>({x,z})};
  const site=worldSites.find(s=>s.id==='mantleback-shore').ground(terrain.height);
  const player={maxHp:100};
  const ctx={...terrain,player,fullWorld:true,quality:'phone',clearPath:()=>true,
    hostile:()=>true,hurt:event=>sword.hurt(event)};
  const actor=createEncounter(ctx,site);
  const {targets}=actor,[target]=targets,walk=walker(terrain,targets);
  const sword=combat({...ctx,targets});

  function trial(hz,action) {
    Object.assign(player,startPose(terrain,site.start));
    sword.reset();
    actor.reset();
    let time=0,tell,puff,contact,cuts;
    for(let i=0;i<hz*5;i++) {
      const state=actor.state();
      if(state.state==='windup') tell??=time;
      if(state.locked) puff??=time;
      const gap=Math.hypot(player.x-target.x,player.z-target.z);
      const [side=0,forward=0,swing=false]=action({tell:time-(tell??Infinity),puff:time-(puff??Infinity),gap});
      player.yaw=Math.atan2(player.x-target.x,player.z-target.z);
      const dt=sword.timeStep(1/hz);
      walk(player,side,forward,dt,!!sword.swing,false);
      sword.update(dt,swing);
      actor.update(dt);
      time+=dt;
      if(player.hp<player.maxHp && contact===undefined) {
        contact=time;
        cuts=sword.state().hits;
      }
      if(target.state==='recover' && actor.state().age>.3) break;
    }
    assert.equal(target.state,'recover');
    assert.equal(actor.state().attempts,1);
    return {...sword.state(),tell,puff,contact,cuts};
  }
  for(const hz of [30,60]) {
    const still=trial(hz,()=>[]);
    assert.ok(still.puff-still.tell>=.28 && still.contact-still.puff>=.32);
    assert.ok(still.contact-still.tell<.8);
    assert.equal(still.taken,1);
    const rush=trial(hz,({gap})=>[0,+(gap>2.65),gap<4.2]);
    assert.equal(rush.taken,1);
    assert.ok(rush.cuts>0 && rush.cuts<3,'shoves before a full combo lands');
    assert.ok(rush.contact-rush.tell<.8);
    assert.equal(trial(hz,()=>[0,-1]).taken,1,'backs away from the start');
    assert.equal(trial(hz,({puff})=>[0,puff>=0?-1:0]).taken,1,'backs away at the puff');
    assert.equal(trial(hz,({tell})=>[+(tell>=0 && tell<.2)]).taken,1,'steps too early');
    assert.equal(trial(hz,({puff})=>[+(puff>=.3)]).taken,1,'steps too late');
    for(const side of [-1,1]) {
      const dodge=trial(hz,({puff})=>[puff>=.17 && puff<.53?side:0,0,target.state==='recover']);
      assert.equal(dodge.taken,0);
      assert.equal(dodge.lastHit.damage,30,'clean counter');
    }
  }
  let staggered=false;
  const heavy=trial(60,({tell})=>{
    if(!staggered && tell>=.16) {
      target.hit({damage:34,heavy:true});
      assert.equal(target.state,'flinch');
      staggered=true;
    }
    return [];
  });
  assert.ok(staggered);
  assert.equal(heavy.taken,1,'resumes pursuit after a heavy interrupt');
  const late=trial(60,({puff})=>{
    if(puff===0) target.hit({damage:34,heavy:true});
    return [];
  });
  assert.ok(late.contact-late.tell<.8,'a heavy after the puff cannot cancel the shove');
});
