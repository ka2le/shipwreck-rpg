import test from 'node:test';
import assert from 'node:assert/strict';
import {startPose} from '../../../shared/walk.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {habitat} from '../sites.js';
import {createEncounter} from './index.js';

test('Glassbrood guards the mineral egg with one interruptible, aimed spit',()=>{
  const player={maxHp:100},yaw=1.59,c=Math.cos(yaw),s=Math.sin(yaw);
  const height=(x,z)=>.054*x-.067*z;
  const terrain={height,constrain:(x,z)=>({x,z})};
  const site={id:'glassbrood',seed:1717,x:-97,z:24,yaw,point(u,w){
    const x=this.x+u*c+w*s,z=this.z+w*c-u*s;
    return {x,z,y:height(x,z)};
  }};
  let enabled=true,clear=true;
  const actor=createEncounter({player,quality:'phone',...terrain,hostile:()=>enabled,
    clearPath:()=>clear,hurt:event=>sword.hurt(event)
  },site);
  const {targets}=actor,[parent]=targets,move=walker(terrain,targets);
  const sword=combat({player,targets});
  function step(seconds,forward=0,side=0,attack=false) {
    for(let i=0;i<Math.round(30*seconds);i++){
      const dt=sword.timeStep(1/30);
      move(player,side,forward,dt,!!sword.swing,false);
      sword.update(dt,attack);
      actor.update(dt);
    }
  }
  function visit(distance=4.4) {
    Object.assign(player,startPose(terrain,{...site.point(0,distance),yaw,pitch:-.29}));
    sword.reset();
    actor.reset();
  }
  for(const side of [-1,0,1]){
    visit();
    step(.4,1);
    step(.38);
    assert.ok(actor.state().locked);
    step(.34,0,side);
    step(.3);
    assert.ok(actor.state().spit);
    step(.85);
    assert.equal(sword.state().taken,side?0:1);
    assert.equal(player.hp,side?100:79);
    assert.equal(parent.engaged,false);
    assert.equal(parent.state,'recover');
  }
  visit(3.55);
  step(1.16);
  const start=actor.state().spit;
  assert.ok(start);
  step(.099);
  assert.notDeepEqual(actor.state().spit,start);
  assert.equal(player.hp,100);
  step(.63,0,1);
  assert.equal(player.hp,100);
  assert.equal(actor.state().spit,null);
  visit(3.55);
  step(1.16);
  assert.ok(actor.state().spit);
  enabled=false;
  step(.55);
  assert.equal(player.hp,100);
  assert.equal(actor.state().spit,null);
  visit(2.77);
  const egg=actor.state().egg;
  step(.96,0,0,true);
  assert.notDeepEqual(actor.state().egg,egg);
  assert.equal(parent.hp,parent.maxHp);
  assert.equal(parent.state,'tend');
  enabled=true;
  visit(2.77);
  step(.43);
  step(.303,0,0,true);
  assert.equal(parent.state,'flinch');
  assert.equal(parent.hp,48);
  step(1.41,0,0,true);
  assert.equal(sword.state().kills,1);
  assert.equal(parent.state,'dead');
  assert.equal(player.hp,100);
  visit(2.77);
  parent.hp=0;
  step(.7);
  assert.equal(parent.state,'dead');
  assert.equal(parent.engaged,false);
  visit(3.1);
  step(.59);
  step(.83,-1);
  step(1.91);
  assert.equal(parent.state,'tend');
  assert.equal(player.hp,100);
  clear=false;
  visit(2.51);
  step(1.9);
  assert.equal(parent.state,'tend');
});

// The Full world on level ground, with somebody eight metres off who keeps an eye on the parent.
function hunt(constrain=(x,z)=>({x,z})) {
  const site=habitat('glassbrood',0,0,0,1717).ground(()=>0);
  const player={maxHp:2000},world={height:()=>0,constrain};
  const actor=createEncounter({...world,quality:'phone',fullWorld:true,player,
    hostile:()=>true,clearPath:()=>true,hurt:event=>sword.hurt(event)},site);
  const [parent]=actor.targets,move=walker(world,actor.targets);
  const sword=combat({player,targets:actor.targets,fullWorld:true});
  Object.assign(player,startPose(world,{x:0,z:8}));
  sword.reset();
  actor.reset();
  function step(side=0) {
    player.yaw=Math.atan2(player.x-parent.x,player.z-parent.z);
    move(player,side,0,1/30,false,false);
    sword.update(1/30,false);
    actor.update(1/30);
    return actor.state();
  }
  return {player,sword,step};
}

test('In the Full world the parent circles its egg to stand in the way and spits from both sides of it',()=>{
  const {player,sword,step}=hunt(),shots=[];
  let last='tend',side=1,dodge=0;
  for(let i=0;i<420;i++) {
    const s=step(dodge-->0 ? side : 0),[ex,,ez]=s.egg,far=Math.hypot(s.x-ex,s.z-ez);
    if(s.locked && dodge<=0) {
      side=-side;
      dodge=20;
    }
    assert.ok(far>1.35 && far<2.55,'left its egg');
    if(s.state==='windup' && last!=='windup') {
      const off=Math.atan2(s.x-ex,s.z-ez)-Math.atan2(player.x-ex,player.z-ez);
      assert.ok(Math.abs(Math.atan2(Math.sin(off),Math.cos(off)))<.9,'the egg lies open');
    }
    if(s.state==='lunge' && last!=='lunge') shots.push(s);
    last=s.state;
  }
  assert.ok(shots.length>=3);
  for(let i=1;i<shots.length;i++) assert.ok(Math.hypot(shots[i].x-shots[i-1].x,shots[i].z-shots[i-1].z)>1);
  assert.equal(sword.state().taken,0,'a step to the side after the lock avoids every spit');
});

test('Getting round behind the parent before its throat locks makes it start over',()=>{
  const {player,step}=hunt();
  let s=step();
  for(let i=0;i<120 && !(s.state==='windup' && s.age>.2);i++) s=step();
  assert.equal(s.state,'windup');
  player.x=s.x-(player.x-s.x)*.5;
  player.z=s.z-(player.z-s.z)*.5;
  s=step();
  assert.equal(s.state,'guard');
  assert.equal(s.spit,null);
});

test('The parent stops where the ground ends, still defends itself, and returns to its egg',()=>{
  const {player,sword,step}=hunt((x,z)=>({x:Math.max(-.5,x),z}));
  let s;
  for(let i=0;i<240;i++) {
    s=step();
    assert.ok(s.x>-.53);
  }
  assert.ok(sword.state().taken>=2);
  player.z=60;
  for(let i=0;i<180;i++) s=step();
  assert.equal(s.state,'tend');
  assert.ok(Math.hypot(s.x,s.z)<.05);
});
