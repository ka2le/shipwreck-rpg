import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Scene} from 'three';
import {startPose} from '../../../shared/walk.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {createEncounter} from './index.js';
import {habitat} from '../sites.js';

// The roamer is met as strong as it lives beside the lake.
function visit(fullWorld=false,distance=4.65) {
  const height=(x,z)=>.054*x-.067*z;
  const terrain={height,constrain:(x,z)=>({x,z})};
  const yaw=.72,c=Math.cos(yaw),s=Math.sin(yaw);
  const site={id:'duskcoil',kind:'duskcoil',level:3,seed:1234,x:-14,z:31,yaw,point(u,v) {
    const x=this.x+c*u+s*v,z=this.z+c*v-s*u;
    return {x,z,y:height(x,z)};
  }};
  const player={...startPose(terrain,{...site.point(0,distance),yaw,pitch:-.31}),maxHp:100};
  const ctx={...terrain,player,fullWorld,quality:'phone',clearPath:()=>true,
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
      assert.equal(sword.state().lastHurt.damage,68);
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
  assert.equal(target.hit({damage:target.hp,heavy:true}),'hit');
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
  assert.equal(animal.state().hp,target.maxHp-20);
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

test('A step wakes the hunter. Freezing and looking around lets it pass, moving again recalls it',()=>{
  const {animal,player,target,walk,sword}=visit(true,17);
  walk(.15,1);
  walk(.73);
  assert.equal(target.state,'hunt');
  assert.ok(animal.state().travel>7);
  player.yaw+=1.38;
  walk(3.2);
  assert.equal(target.state,'withdraw');
  assert.equal(sword.state().taken,0);
  const range=()=>Math.hypot(target.x-player.x,target.z-player.z);
  const before=range();
  walk(1.2);
  assert.ok(range()>before+4);
  walk(.28,0,1);
  assert.equal(target.engaged,true);
  assert.ok(animal.root.getObjectByName('Copper rings').geometry.attributes.position.array.every(Number.isFinite));
});

test('Two bites kill a fleeing player, while standing still after one lets the hunter go',()=>{
  for(const flee of [false,true]) {
    const {walk,sword,player,animal}=visit(true,12);
    walk(.5,1);
    walk(1.3);
    assert.equal(player.hp,39);
    walk(flee?5:3.4,flee?-1:0);
    assert.equal(sword.state().taken,flee?2:1);
    if(flee) assert.equal(player.hp,0);
    else assert.equal(animal.state().state,'withdraw');
  }
});

test('Repeated cuts cannot stun the roamer indefinitely or finish it with one combo',()=>{
  const {walk,target,player,sword}=visit(true,12);
  walk(.5,1,0,true);
  walk(5.5,0,0,true);
  assert.ok(sword.state().hits>3 && target.hp>0);
  assert.equal(player.hp,0);
});

test('A roamer can follow the walker over a full streaming radius, then withdraw and stay cleared on retry',async()=>{
  // The shared renderer imports other species' assets through Vite. Resolve
  // those URL imports without the bundler while exercising the real streamer.
  const hook=registerHooks({load(url,options,next) {
    if(url.endsWith('.glb?url')) return {format:'module',shortCircuit:true,source:'export default import.meta.url'};
    return next(url,options);
  }});
  const {hollowWildlife}=await import('../index.js').finally(()=>hook.deregister());
  const start={...habitat('duskcoil',0,0,0,1234),level:3};
  const player={x:0,z:16,y:1.62,hp:100};
  const ctx={player,fullWorld:true,quality:'phone',scene:new Scene(),targets:[],obstacles:[],
    height:(x,z)=>Math.sin(z*.37)+.15*x,constrain:(x,z)=>({x,z}),active:()=>true,
    clearPath:()=>true,hurt:()=> 'miss'};
  const stream=hollowWildlife(ctx,[start]);
  await stream.prepare();
  for(let i=0;i<30*14;i++) {
    player.z+=5.1/30;
    player.y=ctx.height(player.x,player.z)+1.62;
    player.vz=5.1;
    stream.update(1/30);
  }
  const [snake]=stream.state();
  assert.ok(snake.travel>70 && snake.attempts>=3);
  assert.ok(Math.abs(snake.z-player.z)<12);
  assert.ok(ctx.scene.children.length);
  for(let i=0;i<120;i++) stream.update(1/30);
  assert.equal(stream.state()[0].state,'withdraw');
  ctx.targets[0].hit({damage:700});
  player.z=start.start.z;
  stream.reset(true);
  assert.equal(stream.state()[0].state,'dead');
  stream.reset(false);
  assert.equal(stream.state()[0].hp,496);
  stream.dispose();
});
