import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {startPose} from '../../../shared/walk.js';
import {habitat} from '../sites.js';
import {createEncounter} from './index.js';

function setup() {
  const x=132,z=-331,yaw=-1.38;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const height=(u,v)=>18-.051*(u-x)+.03*(v-z);
  const site={id:'lanternwyrm',x,z,yaw,seed:1919,point(u,v){
    const px=x+c*u+s*v,pz=z+c*v-s*u;
    return {x:px,y:height(px,pz),z:pz};
  }};
  const world={height,constrain:(x,z)=>({x,z})};
  const start={...site.point(0,4.15),yaw,pitch:-.27};
  const player={maxHp:100};
  const ctx={...world,quality:'phone',player,hostile:()=>true,clearPath:()=>true,hurt:event=>blade.hurt(event)};
  const actor=createEncounter(ctx,site);
  const blade=combat({player,targets:actor.targets});
  const move=walker(world,actor.targets);
  function reset(){
    Object.assign(player,startPose(world,start));
    blade.reset();
    actor.reset();
  }
  function play(seconds,forward=0,side=0,swing=false,hz=30){
    for(let i=0;i<Math.round(seconds*hz);i++){
      const dt=blade.timeStep(1/hz);
      move(player,side,forward,dt,swing,false);
      blade.update(dt,swing);
      actor.update(dt);
    }
  }
  reset();
  return {actor,play,player,blade,ctx,reset};
}

test('Lantern Wyrm spits one ballistic ember at a fixed point and leaves time for a sidestep',()=>{
  const {actor,play,player,blade,reset}=setup();
  for(const hz of [30,60]){
    for(const side of [0,1,-1]){
      reset();
      play(.31,1,0,false,hz);
      play(1.11,0,0,false,hz);
      assert.equal(actor.state().flight,true);
      assert.equal(player.hp,100);
      play(.78,0,side,false,hz);
      assert.equal(actor.state().flight,false);
      assert.equal(actor.state().state,'recover');
      assert.equal(blade.state().taken,side?0:1);
      assert.equal(player.hp,side?100:73);
      if(!side)assert.equal(blade.state().lastHurt.kind,'ember');
    }
  }
});

test('Lantern Wyrm can be escaped, interrupted, killed, retried and reset',()=>{
  const {actor,play,blade,player,ctx,reset}=setup();
  const [target]=actor.targets;
  play(.31,1);
  play(.33);
  play(.85,-1);
  play(1.05);
  assert.equal(player.hp,100);
  reset();
  play(.31,1);
  play(.6);
  assert.equal(actor.state().locked,true);
  play(.28,0,0,true);
  assert.equal(target.hp,target.maxHp-20);
  assert.equal(target.state,'flinch');
  play(1.8,0,0,true);
  assert.equal(blade.state().kills,1);
  assert.equal(actor.state().attempts,0);
  assert.equal(target.engaged,false);
  reset();
  target.hp=0;
  actor.update(0);
  assert.equal(target.state,'dead');
  reset();
  assert.equal(target.hp,target.maxHp);
  play(.31,1);
  play(1.14);
  assert.equal(actor.state().flight,true);
  ctx.hostile=()=>false;
  play(3);
  assert.equal(target.hit({damage:20}),'miss');
  assert.equal(actor.state().flight,false);
  assert.equal(player.hp,100);
  reset();
  play(.31,1);
  play(3);
  assert.equal(actor.state().state,'bask');
  ctx.hostile=()=>true;
  ctx.clearPath=()=>false;
  play(2);
  assert.equal(actor.state().attempts,0);
});

// The Full world on level ground, with somebody seven metres off who keeps an eye on the animal.
function hunt(constrain=(x,z)=>({x,z})) {
  const site=habitat('lanternwyrm',0,0,0,1919).ground(()=>0);
  const player={maxHp:2000},world={height:()=>0,constrain};
  const actor=createEncounter({...world,quality:'phone',fullWorld:true,player,
    hostile:()=>true,clearPath:()=>true,hurt:event=>sword.hurt(event)},site);
  const [target]=actor.targets,move=walker(world,actor.targets);
  const sword=combat({player,targets:actor.targets,fullWorld:true});
  const gap=()=>Math.hypot(player.x-target.x,player.z-target.z);
  Object.assign(player,startPose(world,{x:0,z:7}));
  sword.reset();
  actor.reset();
  function step(forward=0,side=0) {
    player.yaw=Math.atan2(player.x-target.x,player.z-target.z);
    move(player,side,forward,1/30,false,false);
    sword.update(1/30,false);
    actor.update(1/30);
    return actor.state();
  }
  return {player,sword,step,gap};
}

test('In the Full world the wyrm whips its tail and runs to another place after each ember',()=>{
  const {sword,step}=hunt(),shots=[],before=new Set();
  let last='bask',side=1,dodge=0;
  for(let i=0;i<420;i++) {
    const s=step(0,dodge-->0 ? side : 0);
    if(s.locked && dodge<=0) {
      side=-side;
      dodge=22;
    }
    if(s.state==='scoot' && last!=='scoot') before.add(last);
    if(s.state==='lunge' && last!=='lunge') shots.push(s);
    last=s.state;
    assert.ok(Math.hypot(s.x,s.z)<4.2,'left its ledge behind');
  }
  assert.ok(shots.length>=3);
  assert.deepEqual([...before],['signal']);
  for(let i=1;i<shots.length;i++) assert.ok(Math.hypot(shots[i].x-shots[i-1].x,shots[i].z-shots[i-1].z)>1.5);
  assert.equal(sword.state().taken,0,'a step to the side after the lock avoids every ember');
});

test('Whoever stays at its heels corners the wyrm and gets an opening without an ember',()=>{
  const {step,gap}=hunt();
  let s=step(1);
  for(let i=0;i<360 && !s.cornered;i++) s=step(1);
  assert.ok(s.cornered);
  assert.ok(gap()<2.9);
  const {attempts}=s;
  for(let i=0;i<30;i++) {
    s=step();
    assert.equal(s.state,'recover');
  }
  assert.equal(s.attempts,attempts);
});

test('The wyrm keeps to open ground and goes back to its ledge when it is left alone',()=>{
  const {player,step}=hunt((x,z)=>({x:Math.max(-1.5,Math.min(1.5,x)),z:Math.max(-1.5,z)}));
  let s;
  for(let i=0;i<300;i++) {
    s=step();
    assert.ok(Math.abs(s.x)<2 && s.z>-2);
  }
  assert.ok(s.attempts>=2);
  player.z=40;
  for(let i=0;i<270;i++) s=step();
  assert.equal(s.state,'bask');
  assert.ok(Math.hypot(s.x,s.z)<.5);
});
