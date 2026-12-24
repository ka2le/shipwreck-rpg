import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Texture, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {startPose} from '../../../shared/walk.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {createEncounter} from './index.js';

function visit(model) {
  const height=(x,z)=>.074*x-.058*z;
  const terrain={height,constrain:(x,z)=>({x,z})};
  const site={id:'cuphorn',seed:7921,x:0,z:0,yaw:0,point:(x,z)=>({x,z,y:height(x,z)})};
  const player={...startPose(terrain,{z:5.1,x:0,pitch:-.19}),maxHp:100};
  const ctx={...terrain,player,cuphorn:model,quality:'phone',clearPath:()=>true,
    hostile:()=>true,hurt:event=>sword.hurt(event)};
  const animal=createEncounter(ctx,site);
  const sword=combat({player,targets:animal.targets});
  const move=walker(terrain,animal.targets);
  animal.reset();
  function walk(seconds,forward=0,side=0,attack=false) {
    for(let i=0;i<Math.round(30*seconds);i++) {
      const dt=sword.timeStep(1/30);
      move(player,side,forward,dt,false,false);
      sword.update(dt,attack);
      animal.update(dt);
    }
  }
  return {animal,player,target:animal.targets[0],walk,sword,ctx};
}

test('Cuphorn commits to the lowered horn line and only hits once',()=>{
  for (const action of ['stay','retreat','left','right','peace','blocked']) {
    const {ctx,walk,animal,sword,target}=visit();
    walk(.46,1);
    walk(.41);
    assert.ok(animal.state().locked);
    if(action==='peace') ctx.hostile=()=>false;
    if(action==='blocked') ctx.clearPath=()=>false;
    walk(.85,action==='retreat' ? -1 : 0,action==='left' ? -1 : action==='right' ? 1 : 0);
    walk(.72);
    assert.equal(sword.state().taken,action==='stay' ? 1 : 0,action);
    if(action==='stay') {
      assert.equal(sword.state().lastHurt.kind,'scoop');
      assert.equal(sword.state().lastHurt.damage,31);
      assert.equal(target.state,'recover');
    }
    if(action==='peace') assert.equal(target.hit({damage:20}),'miss');
  }
});

test('The rim reaches across the lane but a player beyond its tip is safe',()=>{
  for(const x of [-1.12,1.12,1.87]) {
    const {walk,animal,player,sword}=visit();
    walk(.46,1);
    walk(.48);
    assert.ok(animal.state().locked);
    player.x=x;
    walk(1.34);
    assert.equal(sword.state().taken,x===1.87 ? 0 : 1);
  }
});

test('A cut interrupts the warning. Only a heavy cut stops a committed scoop.',()=>{
  const {animal,walk,target,sword}=visit();
  walk(.46,1);
  walk(.26,0,0,true);
  assert.equal(sword.state().hits,1);
  assert.equal(target.state,'flinch');
  sword.reset();
  animal.reset();
  walk(.63);
  assert.ok(animal.state().locked);
  target.hit({damage:20});
  assert.equal(target.state,'windup');
  target.hit({damage:34,heavy:true});
  assert.equal(target.state,'flinch');
  walk(.89);
  assert.equal(sword.state().taken,0);
  target.hit({damage:60});
  assert.equal(target.state,'dead');
  assert.equal(target.engaged,false);
  animal.reset();
  assert.equal(target.hp,target.maxHp);
  target.hp=0;
  animal.update(0);
  assert.equal(target.state,'dead');
});

test('Skinned hoof holds the bank on a slope and both cups slosh above their floors',async()=>{
  const data=await readFile(new URL('./cuphorn.glb',import.meta.url));
  const loader=new GLTFLoader().register(()=>({name:'headless',loadTexture:async()=>new Texture()}));
  const {scene}=await loader.parseAsync(data.buffer,'');
  const {animal,ctx,walk}=visit(scene);
  ctx.hostile=()=>false;
  const hoof=scene.getObjectByName('ForeHoofL');
  const p=hoof.getWorldPosition(new Vector3());
  const bowls=[];
  scene.traverse(o=>{if(o.name==='Mineral water') bowls.push(o.geometry.attributes.position);});
  assert.equal(bowls.length,2);
  assert.equal(animal.state().spilling,true);
  const before=bowls[1].getY(0);
  walk(2.4);
  assert.ok(hoof.getWorldPosition(new Vector3()).distanceTo(p)<.012);
  assert.equal(animal.state().spilling,false);
  assert.notEqual(before,bowls[1].getY(0));
  for (const mesh of bowls) assert.ok(mesh.array.every(Number.isFinite));
  animal.reset();
  assert.equal(before,bowls[1].getY(0));
});
