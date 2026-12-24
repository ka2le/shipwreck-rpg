import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startPose} from '../../../shared/walk.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {createEncounter} from './index.js';

function visit() {
  const height=(x,z)=>.054*x-.067*z;
  const terrain={height,constrain:(x,z)=>({x,z})};
  const yaw=.72,c=Math.cos(yaw),s=Math.sin(yaw);
  const site={id:'duskcoil',seed:1234,x:-14,z:31,yaw,point(u,v) {
    const x=this.x+c*u+s*v,z=this.z+c*v-s*u;
    return {x,z,y:height(x,z)};
  }};
  const player={...startPose(terrain,{...site.point(0,4.65),yaw,pitch:-.31}),maxHp:100};
  const ctx={...terrain,player,quality:'phone',clearPath:()=>true,
    hostile:()=>true,hurt:event=>sword.hurt(event)};
  const animal=createEncounter(ctx,site);
  const sword=combat({player,targets:animal.targets});
  const move=walker(terrain,animal.targets,animal.obstacles);
  animal.reset();
  function walk(seconds,forward=0,side=0,attack=false) {
    for(let i=0;i<Math.round(30*seconds);i++) {
      const dt=sword.timeStep(1/30);
      move(player,side,forward,dt,false,false);
      sword.update(dt,attack);
      animal.update(dt);
    }
  }
  return {animal,player,target:animal.targets[0],walk,sword,ctx,site};
}

test('Duskcoil telegraphs, locks the bite line, and only connects inside the jaws',()=>{
  for(const action of ['stay','retreat','left','right','blocked','quiet']) {
    const {animal,walk,sword,ctx,target}=visit();
    walk(.4,1);
    walk(.57);
    assert.ok(animal.state().locked);
    if(action==='quiet') ctx.hostile=()=>false;
    if(action==='blocked') ctx.clearPath=()=>false;
    walk(.29,action==='retreat'?-1:0,action==='left'?-1:action==='right'?1:0);
    walk(.84);
    assert.equal(sword.state().taken,action==='stay'?1:0,action);
    if(action==='stay') {
      assert.equal(sword.state().lastHurt.kind,'bite');
      assert.equal(sword.state().lastHurt.damage,28);
    }
    assert.equal(target.engaged,false);
    if(action==='quiet') assert.equal(target.hit({damage:20}),'miss');
  }
});

test('A sword cut to the rising head breaks the strike and a kill survives a retry',()=>{
  const {animal,walk,sword,target}=visit();
  walk(.4,1);
  walk(.27,0,0,true);
  assert.equal(sword.state().hits,1);
  assert.equal(target.state,'flinch');
  walk(.91);
  assert.equal(sword.state().taken,0);
  assert.equal(target.hit({damage:54,heavy:true}),'hit');
  assert.equal(target.state,'dead');
  assert.equal(target.engaged,false);
  walk(1.15);
  assert.ok(animal.obstacles.every(o=>o.bodyRadius===0));
  const body=animal.root.getObjectByName('Copper rings');
  assert.ok(body.geometry.attributes.position.array.every(Number.isFinite));
  animal.reset();
  assert.equal(target.hp,target.maxHp);
  target.hp=0;
  animal.update(0);
  assert.equal(target.state,'dead');
});

test('The counter can land on the head after a sidestep without taking a return hit',()=>{
  const {animal,walk,sword,target}=visit();
  walk(.4,1);
  walk(.73);
  walk(.154,0,-1);
  walk(.42);
  assert.equal(target.state,'recover');
  walk(.28,0,0,true);
  assert.equal(sword.state().taken,0);
  assert.equal(sword.state().hits,1);
  assert.equal(animal.state().hp,54);
});

test('Leaving before the lock cancels the ambush and it never pursues into the refuge',()=>{
  const {animal,walk,sword,player,site}=visit();
  walk(.4,1);
  assert.equal(animal.state().state,'windup');
  walk(.6,-1);
  walk(1.7);
  assert.equal(animal.state().attempts,0);
  assert.equal(animal.state().state,'still');
  const p=site.point(0,-2.16);
  Object.assign(player,p,{y:p.y+1.62});
  walk(1.85);
  assert.equal(animal.state().attempts,0);
  assert.equal(sword.state().taken,0);
});
