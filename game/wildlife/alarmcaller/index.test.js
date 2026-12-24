import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {startPose} from '../../../shared/walk.js';
import {createEncounter} from './index.js';

function setup() {
  const height=(x,z)=>.11*x-.08*z;
  const terrain={height,constrain:(x,z)=>({x,z})};
  const yaw=-1.85, c=Math.cos(yaw), s=Math.sin(yaw);
  const site={id:'alarmcaller',x:10,z:-35,yaw,seed:2424,point(u,v) {
    const x=this.x+c*u+s*v, z=this.z-s*u+c*v;
    return {x,z,y:height(x,z)};
  }};
  const player={maxHp:100};
  let enabled=true, calls=0;
  const bird=createEncounter({quality:'phone',height,player,hostile:()=>enabled,
    clearPath:()=>true,hurt:event=>{
      assert.equal(target.state,'lunge');
      assert.ok(Math.hypot(event.x-player.x,event.z-player.z)<.41);
      return sword.hurt(event);
    },call:source=>{assert.equal(source,target); calls++;}},site);
  const [target]=bird.targets;
  const sword=combat({player,targets:bird.targets});
  const move=walker(terrain,bird.targets,bird.obstacles);
  function reset(){
    Object.assign(player,startPose(terrain,{...site.point(0,1.87),yaw,pitch:-.105}));
    sword.reset();
    bird.reset();
    calls=0;
    enabled=true;
  }
  function step(sec,side=0,forward=0,swing=false) {
    for(let i=0;i<Math.round(30*sec);i++){
      const dt=sword.timeStep(1/30);
      move(player,side,forward,dt,!!sword.swing,false);
      sword.update(dt,swing);
      bird.update(dt);
    }
  }
  return {bird,sword,player,target,reset,step,quiet:()=>{enabled=false;},calls:()=>calls};
}

test('the raised root commits to its own bank and spends a single lash per approach',()=>{
  const {bird,player,target,reset,step,quiet,calls,sword}=setup();
  for(const action of ['stand','left','right','quiet']){
    reset();
    step(.94);
    assert.equal(target.state,'call');
    assert.ok(bird.state().air>.9 && bird.state().lift>.9);
    assert.equal(player.hp,100);
    assert.equal(calls(),1);
    if(action==='quiet') quiet();
    step(.59,action==='left'?-1:action==='right'?1:0);
    assert.equal(player.hp,action==='stand'?78:100,action);
    assert.equal(target.engaged,false);
    step(8);
    assert.equal(calls(),1);
    assert.equal(sword.state().taken,action==='stand'?1:0);
    if(action==='stand'){
      step(.66,0,-1);
      assert.ok(bird.state().ready);
      step(.48,0,1);
      step(1);
      assert.equal(calls(),2);
    }
  }
});

test('a cut silences the warning, a second drops the bird, and retry preserves a kill',()=>{
  const {bird,sword,target,reset,step,quiet,calls}=setup();
  reset();
  step(.63);
  step(.29,0,0,true);
  assert.equal(target.state,'flinch');
  assert.equal(bird.state().result,'cut');
  assert.equal(target.hp,15);
  step(1,0,0,true);
  assert.equal(sword.state().taken,0);
  assert.equal(sword.state().kills,1);
  assert.equal(target.state,'dead');
  const landing=target.y;
  reset();
  target.hp=0;
  bird.update(0);
  assert.equal(target.state,'dead');
  assert.ok(Math.abs(target.y-landing)<.06);
  reset();
  quiet();
  step(1.7);
  assert.ok(bird.state().air>.9);
  assert.equal(calls(),0);
  assert.equal(target.hit({damage:20}),'miss');
  assert.equal(target.hp,target.maxHp);
  assert.equal(target.engaged,false);
});
