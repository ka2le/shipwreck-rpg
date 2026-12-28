import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startPose} from '../../../shared/walk.js';
import {worldSites} from '../../../prototypes/valley-sword-01/routes.js';
import {bearing,combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {createEncounter} from './index.js';

// Keep the fern roost, the actual flight rig and the plain sword. Leave out the surrounding woods.
function fight(fps,many,visible=()=>true) {
  const terrain={height:(x,z)=>.085*x+.06*z,constrain:(x,z)=>({x,z})};
  const site=worldSites.find(s=>s.id==='singlewing-fern').ground(terrain.height);
  if(many) site.many=many;
  const player={...startPose(terrain,site.start),maxHp:100};
  let clear=true;
  const ctx={...terrain,player,quality:'phone',fullWorld:true,hostile:()=>true,
    clearPath:(x,z)=>clear && visible(player,{x,z}),hurt:hit=>sword.hurt(hit)};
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
  return {player,sword,frame,until,committed,flock,site,terrain,cover(){clear=false;}};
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

test('the back wall and both supports hide a walker behind the roost',()=>{
  const {player,site,frame,sword,flock}=fight(30);
  for(const x of [0,-1.7,1.7]) {
    Object.assign(player,site.point(x,-4.3),{yaw:site.yaw+Math.PI});
    player.y+=1.62;
    flock.reset();
    for(let i=0;i<300;i++) frame();
    assert.equal(sword.state().taken,0);
    assert.ok(flock.members.every(m=>m.state().attempts===0 && m.target.state==='roost'));
  }
});

test('a lone bat keeps rounding the cliff instead of turning back into cover',()=>{
  // One side of the wheel is clipped by a bank. A bat below the lip
  // can still travel round it, but cannot line up a strike through it.
  const visible=(player,bat)=>{
    const side=bearing(player,bat);
    return side<.74 || side>2.42;
  };
  const {player,frame,flock}=fight(30,2,visible);
  flock.targets[1].hp=0;
  let warnings=0;
  for(let i=0;i<30*18;i++) {
    frame();
    const bat=flock.members[0];
    if(bat.target.state==='windup' && bat.body.age===0) {
      assert.ok(Math.abs(bearing(player,bat.target))<.8);
      warnings++;
    }
  }
  assert.ok(warnings>=4);
});

test('two survivors give the same warning interval and line up in view',()=>{
  const {player,frame,flock}=fight(30,2);
  let last=-100,turns=0;
  for(let i=0;i<300;i++) {
    frame();
    const active=flock.members.filter(m=>m.target.state==='windup'||m.target.state==='lunge');
    assert.ok(active.length<=1);
    const [bat]=active;
    if(bat?.target.state==='windup' && bat.state().age===0) {
      assert.ok(i-last>=48,'next warning after '+(i-last)/30+' seconds');
      assert.ok(Math.abs(bearing(player,bat.target))<.8);
      const other=flock.targets.find(t=>t!==bat.target);
      const gap=t=>Math.hypot(player.x-t.x,player.z-t.z);
      if(gap(other)<2.4) {
        const sky=t=>Math.atan2(t.y-player.y,gap(t));
        assert.ok(Math.abs(bearing(player,bat.target)-bearing(player,other))>.44 ||
          Math.abs(sky(bat.target)-sky(other))>.19);
      }
      last=i;
      turns++;
    }
  }
  assert.ok(turns>=3);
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

test('a quiet approach shows the whole roost, then releases one sleeper at a time',()=>{
  const {player,flock,site,until,frame}=fight(30);
  Object.assign(player,site.point(0,8.6));
  player.y+=1.62;
  flock.reset();
  for(let i=0;i<120;i++) frame();
  assert.ok(flock.members.every(m=>m.state().state==='roost' && !m.target.engaged));
  for (const {body:a} of flock.members) {
    // Muzzle down, toes above. The closed wings should fit between neighbours.
    assert.ok(a.animal.muzzle().y<a.y-.17);
    assert.ok(a.animal.model.getObjectByName('Singlewing • patagium').morphTargetInfluences[0]>.95);
  }
  until(()=>flock.state().engaged,0,1);
  const first=until(()=>flock.members.find(m=>m.state().state==='release'));
  assert.equal(flock.targets.filter(t=>t.engaged).length,1);
  assert.equal(flock.targets.filter(t=>t.state==='roost').length,3);
  const launch=until(()=>flock.members.find(m=>m.state().state==='windup'));
  assert.equal(launch,first);
  let last=-100,passes=0;
  for(let i=0;i<175;i++) {
    const winding=flock.targets.filter(t=>t.state==='windup'||t.state==='lunge');
    assert.ok(winding.length<=1);
    const count=flock.state().members.reduce((n,m)=>n+m.attempts,0);
    if(count!==passes) {
      assert.ok(i-last>=43);
      passes=count;
      last=i;
    }
    frame();
  }
  assert.ok(passes>=3);
});

test('breaking sight sends survivors back to their own holds, keeping wounds',()=>{
  const {flock,frame,committed,cover}=fight(30);
  const {target}=committed();
  target.hit({damage:9});
  cover();
  for(let i=0;i<30*10;i++) frame();
  assert.equal(flock.state().engaged,false);
  assert.equal(target.hp,target.maxHp-9);
  for(const {body,state} of flock.members) {
    assert.equal(state().state,'roost');
    assert.equal(body.x,body.nest.x);
    assert.equal(body.z,body.nest.z);
  }
});

test('a cleared hold stays empty after a retry, with the fallen bat on the ground',()=>{
  const {flock,site,terrain}=fight(30);
  const {target,body}=flock.members[0];
  target.hp=0;
  flock.update(0);
  assert.equal(target.state,'dead');
  assert.equal(target.engaged,false);
  assert.equal(body.hang,0);
  const ground=terrain.height(body.x,body.z);
  assert.ok(Math.abs(target.y-ground-.19)<.002);
  assert.equal(flock.targets.length,site.many);
});
