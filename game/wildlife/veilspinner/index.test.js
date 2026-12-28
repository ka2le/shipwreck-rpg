import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startPose} from '../../../shared/walk.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {habitat} from '../sites.js';
import {createEncounter} from './index.js';

function visit() {
  const x=38, z=-41, yaw=2.04;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const height=(x,z)=>.074*x-.041*z;
  const terrain={height,constrain:(x,z)=>({x,z})};
  const site={x,z,yaw,id:'veilspinner',seed:1818,point(u,w) {
    const px=x+c*u+s*w,pz=z-s*u+c*w;
    return {x:px,z:pz,y:height(px,pz)};
  }};
  const player={maxHp:100};
  let active=true;
  const actor=createEncounter({...terrain,quality:'phone',player,hostile:()=>active,
    clearPath:()=>true,hurt:event=>sword.hurt(event)},site);
  const {targets}=actor;
  const move=walker(terrain,targets);
  const sword=combat({player,targets});
  function reset() {
    Object.assign(player,startPose(terrain,{...site.point(0,4.35),yaw,pitch:-.09}));
    active=true;
    actor.reset();
    sword.reset();
  }
  function walk(seconds,forward=0,side=0,cut=false) {
    for(let i=0;i<Math.round(30*seconds);i++) {
      const dt=sword.timeStep(1/30);
      move(player,side,forward,dt,cut,false);
      sword.update(dt,cut);
      actor.update(dt);
    }
  }
  reset();
  return {actor,player,walk,reset,target:targets[0],peace(){active=false;}};
}

test('Veilspinner commits its cast before release and only hits along that line',()=>{
  const {actor,player,walk,reset,peace}=visit();
  for(const action of ['stay','sidestep','retreat','peace']) {
    reset();
    walk(.46,1);
    walk(.33);
    assert.ok(actor.state().locked);
    if(action==='peace') peace();
    walk(.46,action==='retreat'?-1:0,action==='sidestep'?1:0);
    walk(1.33);
    assert.equal(actor.state().hits,action==='stay'?1:0);
    assert.equal(player.hp,action==='stay'?79:100);
    if(action==='sidestep') assert.equal(actor.state().casts,1);
    if(action==='peace') assert.equal(actor.state().casts,0);
  }
});

test('A cut interrupts the weave, a full combo drops both fans, and retry respects saved health',()=>{
  const {target,actor,walk,reset,peace,player}=visit();
  walk(.46,1);
  assert.equal(target.state,'windup');
  walk(.34,0,0,true);
  assert.equal(target.state,'flinch');
  assert.equal(target.hp,47);
  walk(1.96,0,0,true);
  assert.equal(target.hp,0);
  assert.equal(target.state,'dead');
  assert.equal(target.engaged,false);
  assert.equal(actor.state().watering,false);
  assert.equal(player.hp,100);
  reset();
  target.hp=0;
  actor.update(0);
  assert.equal(target.state,'dead');
  reset();
  peace();
  walk(.46,1);
  walk(2);
  assert.equal(target.hit({damage:20}),'miss');
  assert.equal(target.hp,target.maxHp);
  assert.equal(actor.state().watering,true);
  assert.equal(actor.state().casts,0);
});

// The Full world on level ground, with somebody who keeps an eye on the spider.
function hunt(constrain=(x,z)=>({x,z})) {
  const site=habitat('veilspinner',0,0,0,1818).ground(()=>0);
  const player={maxHp:2000},world={height:()=>0,constrain};
  const actor=createEncounter({...world,quality:'phone',fullWorld:true,player,
    hostile:()=>true,clearPath:()=>true,hurt:event=>sword.hurt(event)},site);
  const [target]=actor.targets,move=walker(world,actor.targets);
  const sword=combat({player,targets:actor.targets,fullWorld:true});
  const gap=()=>Math.hypot(player.x-target.x,player.z-target.z);
  Object.assign(player,startPose(world,{x:0,z:6.5}));
  sword.reset();
  actor.reset();
  function step(forward=0,side=0) {
    player.yaw=Math.atan2(player.x-target.x,player.z-target.z);
    move(player,side,forward,1/30,false,false);
    sword.update(1/30,false);
    actor.update(1/30);
    return actor.state();
  }
  return {sword,step,gap};
}

test('In the Full world the spider circles its prey and throws each net from another side',()=>{
  const {sword,step}=hunt(),throws=[];
  let last='collect',side=1,dodge=0;
  for(let i=0;i<420;i++) {
    const s=step(0,dodge-->0 ? side : 0);
    if(s.locked && dodge<=0) {
      side=-side;
      dodge=22;
    }
    if(s.state==='lunge' && last!=='lunge') throws.push(s);
    last=s.state;
  }
  assert.ok(throws.length>=3);
  for(let i=1;i<throws.length;i++) assert.ok(Math.hypot(throws[i].x-throws[i-1].x,throws[i].z-throws[i-1].z)>1.5);
  assert.equal(sword.state().taken,0,'a step to the side after the lock avoids every net');
});

test('A chased spider springs away twice at most and is then caught out of breath',()=>{
  const {step,gap}=hunt();
  let last={state:'collect',hits:0},side=1,dodge=0,springs=0,caught=0;
  for(let i=0;i<900;i++) {
    const evading=dodge-->0,s=step(evading ? 0 : 1,evading ? side : 0);
    if(s.locked && dodge<=0) {
      side=-side;
      dodge=22;
    }
    if(s.hits>last.hits) springs=0;
    if(s.state==='spring' && last.state!=='spring') springs++;
    assert.ok(springs<=2);
    if(s.winded) {
      if(!last.winded) caught++;
      if(s.age>.9) assert.ok(gap()<1.3,'nobody could reach it');
      springs=0;
    }
    last=s;
  }
  assert.ok(caught>=1);
});

test('The spider turns round where the ground ends and still throws',()=>{
  const {step}=hunt((x,z)=>({x:Math.max(-3,Math.min(3,x)),z:Math.max(-1.5,z)}));
  let s;
  for(let i=0;i<300;i++) {
    s=step();
    assert.ok(Math.abs(s.x)<3.01 && s.z>-1.51);
  }
  assert.ok(s.casts>=2);
});
