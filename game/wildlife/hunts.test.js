import {test} from 'node:test';
import assert from 'node:assert/strict';
import {habitat} from './sites.js';
import {creatures} from './creatures.js';
import {tracks} from './pursuit.js';
import {startPose} from '../../shared/walk.js';
import {combat} from '../../prototypes/valley-sword-01/sword/combat.js';
import {createFooting} from '../../prototypes/valley-sword-01/footing.js';

function visit(kind,z,{x=0,hz=30,many=1}={}) {
  const constrain=(x,z)=>({x,z}),height=()=>0;
  const site={...habitat(kind,0,0,0,277),many}.ground(height);
  const player={...startPose({height},{x,z}),maxHp:100};
  const ctx={player,quality:'phone',fullWorld:true,constrain,height,
    clearPath:()=>true,hostile:()=>true,hurt:event=>sword.hurt(event)};
  ctx.tracks=tracks(ctx);
  const actor=creatures[kind](ctx,site);
  const {targets,obstacles=[]}=actor;
  const sword=combat({...ctx,targets});
  const loose={floor:height,level:()=>-10,walk:constrain,fall:constrain,beaten:()=>true,
    free:()=>true,on:'soil',lean:()=>({x:0,z:0})};
  const footing=createFooting({world:{loose},targets,obstacles});
  actor.reset();
  function step(side=0,forward=0,attack=false) {
    const dt=sword.timeStep(1/hz);
    footing.move(player,side,forward,dt,!!sword.swing,false);
    sword.update(dt,attack);
    ctx.tracks.update(dt,!!sword.swing);
    actor.update(dt);
    return actor.state();
  }
  return {actor,targets,player,sword,step,jump:footing.jump};
}

test('a sword can take one seedling from the edge without waking the others',()=>{
  const {step,targets,actor,sword}=visit('seedling',3.95,{x:-2.4,many:6});
  const engaged=()=>targets.filter(t=>t.engaged);
  for(let i=0;i<18;i++) step();
  assert.equal(engaged().length,1);
  const [first]=engaged();
  for(let i=0;i<80;i++) {
    step(0,i<12 ? -1 : 0,i>=16);
    assert.ok(engaged().every(t=>t===first));
  }
  assert.equal(sword.state().kills,1);
  assert.equal(engaged().length,0);
  assert.ok(actor.state().members.every(m=>m.state==='dead'||m.state==='dig'));
});

test('one keeper rushes low while its neighbours keep stocking the caches',()=>{
  for(const hz of [20,60]) for(const dodge of [false,true]) {
    const {step,actor,player,jump,sword}=visit('scavenger',4.2,{many:3,hz});
    let locked=false;
    for(let i=0;i<3*hz;i++) {
      const [keeper,...others]=step().members;
      assert.ok(others.every(m=>!m.engaged));
      if(!locked && keeper.locked) {
        locked=true;
        if(dodge) jump();
      }
    }
    assert.ok(locked);
    assert.ok(actor.state().members.slice(1).every(m=>m.state==='store'));
    assert.equal(sword.state().taken,dodge ? 0 : 1);
    assert.ok(player.steady);
  }
});

test('the Cuphorn passes a sidestep and stays exposed, but runs down a retreat',()=>{
  for(const hz of [20,60]) for(const dodge of [false,true]) {
    const {step,player,sword,actor}=visit('cuphorn',5.1,{hz});
    let elapsed=0;
    for(let i=0;i<4*hz;i++) {
      const a=actor.state();
      if(a.state==='recover') break;
      if(a.locked) elapsed+=1/hz;
      step(dodge && elapsed>0 && elapsed<.45 ? 1 : 0,!dodge && a.state==='windup' ? -1 : 0);
    }
    assert.equal(sword.state().taken,dodge ? 0 : 1);
    assert.equal(actor.state().state,'recover');
    if(dodge) {
      const {x,z}=actor.state();
      assert.ok(z>player.z+1);
      player.yaw=Math.atan2(player.x-x,player.z-z);
      for(let j=0;j<hz*1.35;j++) step(0,0,true);
      assert.equal(actor.state().state,'recover');
      assert.ok(sword.state().hits>=2);
    }
  }
});

test('backing off a planted antler sweep works, backing off the running thrust does not',()=>{
  for(const sweep of [true,false]) for(const back of [true,false]) {
    const {step,actor,sword}=visit('rimeantler',sweep?2.1:5.1);
    for(let i=0;i<120;i++) {
      const a=actor.state();
      if(a.state==='recover') break;
      if(a.state==='windup') assert.equal(a.sweeping,sweep);
      step(0,back && a.state==='windup' ? -1 : 0);
    }
    assert.equal(actor.state().attempts,1);
    assert.equal(sword.state().taken,sweep && back ? 0 : 1);
    actor.dispose();
  }
});

test('bells fire in turn, sink within reach and change flanks before the next volley',()=>{
  const {step,actor}=visit('stormbell',8.2,{many:3});
  const shots=new Set();
  let low,wide=0;
  for(let i=0;i<170;i++) {
    const {members}=step();
    assert.ok(members.filter(m=>m.state==='windup'||m.state==='lunge').length<=1);
    members.forEach((m,index)=>{if(m.attacks) shots.add(index);});
    const first=members[0];
    if(first.state==='recover' && first.y<1.2) low??=first;
    if(low && first.state==='hunt') wide=Math.max(wide,Math.hypot(first.x-low.x,first.z-low.z));
  }
  assert.ok(low && wide>1.3);
  assert.ok(shots.size>=2);
  actor.dispose();
});

test('a visible bell leads the pair but turning away cannot silence the last one',()=>{
  for(const away of [false,true]) {
    const {step,actor,player,targets}=visit('stormbell',0,{many:2});
    const front=away ? 0 : 1, behind=1-front;
    player.yaw=Math.atan2(-targets[front].x,-targets[front].z);
    for(let i=0;i<15;i++) step();
    assert.equal(targets[front].state,'windup');
    assert.equal(targets[behind].state,'hunt');
    targets[front].hit({damage:999});
    for(let i=0;i<110;i++) step();
    assert.ok(actor.state().members[behind].attacks>0);
    actor.dispose();
  }
});

test('leaving a cornered wyrm alone lets it bask and prepare a fresh ember',()=>{
  const {step,player}=visit('lanternwyrm',2.2);
  assert.ok(step().cornered);
  player.z=40;
  for(let i=0;i<150;i++) step();
  assert.equal(step().state,'bask');
  player.z=7;
  assert.equal(step().state,'windup');
});

test('a spring lands on the chosen foothold and does not start a throw after escape',()=>{
  for(const hz of [20,30,60]) {
    const {step,player}=visit('veilspinner',2.2,{hz});
    let a=step();
    for(let i=0;i<hz && a.state==='stalk';i++) a=step();
    assert.equal(a.state,'spring');
    player.z=40;
    const start=a;
    for(let i=0;i<hz && a.state==='spring';i++) a=step();
    assert.equal(a.state,'home');
    assert.ok(Math.abs(Math.hypot(a.x-start.x,a.z-start.z)-2.9)<.001);
    for(let i=0;i<5*hz;i++) a=step();
    assert.equal(a.state,'collect');
    assert.equal(a.casts,0);
  }
});
