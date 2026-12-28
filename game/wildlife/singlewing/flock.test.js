import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startPose} from '../../../shared/walk.js';
import {worldSites} from '../../../prototypes/valley-sword-01/routes.js';
import {bearing,combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {createEncounter} from './index.js';

// Keep the fern roost, the actual flight rig and the plain sword. Leave out the surrounding woods.
function fight(fps,many) {
  const terrain={height:(x,z)=>.085*x+.06*z,constrain:(x,z)=>({x,z})};
  const site=worldSites.find(s=>s.id==='singlewing-fern').ground(terrain.height);
  if(many) site.many=many;
  const player={...startPose(terrain,site.start),maxHp:100};
  let clear=true;
  const ctx={...terrain,player,quality:'phone',fullWorld:true,hostile:()=>true,
    clearPath:()=>clear,hurt:hit=>sword.hurt(hit)};
  const flock=createEncounter(ctx,site);
  const sword=combat({...ctx,targets:flock.targets});
  const move=walker(terrain,flock.targets,flock.obstacles);
  flock.reset();
  function frame(side=0,forward=0,attack=false) {
    const dt=sword.timeStep(1/fps);
    move(player,side,forward,dt,!!sword.swing,false);
    sword.update(dt,attack);
    flock.update(dt);
  }
  function until(check,side=0,forward=0) {
    for(let i=0;i<fps*4;i++) {
      const result=check();
      if(result) return result;
      frame(side,forward);
    }
    assert.fail('The flock did not reach the expected part of the dive');
  }
  const committed=()=>until(()=>flock.members.find(m=>m.state().locked));
  return {player,sword,frame,until,committed,cover(){clear=false;}};
}

test('Full world dives warn in front, bite once at speed and leave the body in reach of a reply',()=>{
  for(const fps of [15,30,60]) {
    const {player,sword,frame,until,committed}=fight(fps);
    const {target,state}=committed();
    assert.equal(target.state,'windup');
    assert.ok(Math.abs(bearing(player,target))<.7);
    until(()=>target.state==='lunge');
    const distance=()=>Math.hypot(target.x-player.x,target.z-player.z);
    let speed=0;
    for(let i=0;i<fps && target.state==='lunge';i++) {
      const before=distance();
      frame();
      speed=Math.max(speed,(before-distance())*fps);
      assert.ok(distance()>.72 && Math.abs(bearing(player,target))<.7);
    }
    assert.ok(speed>8);
    assert.equal(state().hits,1);
    assert.equal(sword.state().lastHurt.kind,'swoop');
    for(let i=0;i<fps*.6;i++) {
      assert.equal(target.state,'recover');
      assert.ok(distance()<2.75 && Math.abs(bearing(player,target))<.8);
      frame(0,0,i===Math.floor(fps*.25));
    }
    assert.equal(sword.state().taken,1);
    assert.equal(sword.state().lastHit?.id,target.id);
    assert.equal(sword.state().lastHit.damage,30);
  }
});

test('the last surviving bat comes back into view for its next passes',()=>{
  const {player,committed,until}=fight(30,1);
  for(let pass=1;pass<=4;pass++) {
    const {target,state}=committed();
    assert.ok(Math.abs(bearing(player,target))<.8);
    until(()=>target.state==='recover');
    assert.ok(Math.abs(bearing(player,target))<.8);
    assert.equal(state().hits,pass);
  }
});

test('the committed line catches a retreat, misses a sidestep either way and respects cover',()=>{
  for(const action of ['back','left','right','cover']) {
    const {player,sword,frame,until,committed,cover}=fight(30);
    const {target,state}=committed();
    player.yaw-=bearing(player,target);
    if(action==='cover') cover();
    const side=action==='left'?-1:action==='right'?1:0;
    for(let i=0;i<8;i++) frame(side,action==='back'?-1:0);
    until(()=>target.state==='recover',0,action==='back'?-1:0);
    assert.equal(state().hits,action==='back'?1:0,action);
    if(side) {
      assert.ok(Math.abs(bearing(player,target))<Math.PI/2);
      for(let i=0;i<15;i++) frame(0,0,i===5);
      assert.equal(sword.state().lastHit?.id,target.id,action);
      assert.equal(sword.state().lastHit.damage,30,action);
      assert.equal(player.hp,100);
    }
  }
});
