import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combat} from '../../../prototypes/valley-sword-01/sword/combat.js';
import {walker} from '../../../prototypes/valley-sword-01/trail.js';
import {startPose} from '../../../shared/walk.js';
import {createEncounter} from './index.js';

function setup() {
  const height=(x,z)=>.085*x+.06*z;
  const terrain={height,constrain:(x,z)=>({x,z})};
  const yaw=1.19,c=Math.cos(yaw),s=Math.sin(yaw);
  const site={id:'singlewing',seed:1234,x:57,z:-22,yaw,point(u,v) {
    const x=this.x+c*u+s*v, z=this.z-s*u+c*v;
    return {x,z,y:height(x,z)};
  }};
  const player={maxHp:100};
  let enabled=true;
  const bat=createEncounter({quality:'phone',height,player,hostile:()=>enabled,
    clearPath:()=>true,hurt:e=>sword.hurt(e)},site);
  const sword=combat({player,targets:bat.targets});
  const move=walker(terrain,bat.targets,bat.obstacles);
  const [target]=bat.targets;
  function reset(distance=2.44,hostile=true) {
    enabled=hostile;
    Object.assign(player,startPose(terrain,{...site.point(0,distance),yaw,pitch:.055}));
    sword.reset();
    bat.reset();
  }
  function step(seconds,side=0,fwd=0,attack=false) {
    for(let i=0;i<Math.round(30*seconds);i++){
      const dt=sword.timeStep(1/30);
      move(player,side,fwd,dt,!!sword.swing,false);
      sword.update(dt,attack);
      bat.update(dt);
    }
  }
  return {bat,sword,target,reset,step,height,player,peace:()=>{enabled=false;}};
}

test('the swoop commits before release, bites once and can be sidestepped',()=>{
  const {bat,sword,target,reset,step,player,peace}=setup();
  for(const action of ['stay','left','right','back','peace']) {
    reset();
    step(.77);
    assert.equal(target.state,'windup');
    assert.equal(bat.state().locked,true);
    assert.equal(sword.state().taken,0);
    step(.21);
    assert.equal(target.state,'lunge');
    if(action==='peace') peace();
    step(.48,action==='left'?-1:action==='right'?1:0,action==='back'?-1:0);
    step(.61);
    assert.equal(player.hp,action==='stay'?77:100,action);
    assert.equal(sword.state().taken,action==='stay'?1:0,action);
    assert.equal(target.engaged,false);
    if(action==='stay') {
      assert.equal(sword.state().lastHurt.kind,'swoop');
      assert.equal(target.state,'recover');
      step(.9,0,-1);
      step(1);
      assert.equal(target.state,'circle');
      assert.equal(bat.state().attempts,1);
    }
  }
});

test('sword interrupts the dive, repeated cuts drop the flier, reset honors retry health',()=>{
  const {bat,sword,target,reset,step,player,height}=setup();
  reset();
  step(.96);
  step(.27,0,0,true);
  assert.equal(target.state,'flinch');
  step(1.33,0,0,true);
  assert.equal(player.hp,100);
  assert.equal(sword.state().kills,1);
  assert.equal(target.state,'dead');
  assert.equal(target.engaged,false);
  step(1);
  const grounded=()=>assert.ok(Math.abs(target.y-height(target.x,target.z)-.19)<.035);
  grounded();
  reset(4.65);
  assert.equal(target.hp,target.maxHp);
  target.hp=0;
  bat.update(0);
  assert.equal(target.state,'dead');
  grounded();
  reset(2,false);
  assert.equal(target.hit({damage:20}),'miss');
  step(5);
  assert.equal(bat.state().attempts,0);
  assert.equal(target.state,'circle');
  assert.equal(target.hp,target.maxHp);
});
