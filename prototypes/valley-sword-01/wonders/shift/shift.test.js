import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { mountains } from '../../environment/valley/mountains.js';
import { VIEWS } from '../../environment/valley/geography.js';
import { sites } from './place.js';
import { create } from './index.js';
import { rumble } from './sound.js';

function visit(quality='phone') {
  const scene=new Scene(),deferred=[],targets=[];
  const sky={defer:seconds=>deferred.push(seconds)},player={...sites[0].start};
  const walk=create({quality,scene,sky,targets,player,forest:{},shared:{},tex:{}});
  const [ridge,flock]=scene.getObjectByName('moving-mountain').children;
  walk.reset();
  function advance(dt) {
    walk.update(dt);
    walk.view(0,dt);
    return walk.state();
  }
  return {walk,advance,player,sky,targets,deferred,scene,ridge,flock};
}

test('looking across the lake in quiet weather starts one slide and gives it clear skies',()=>{
  const {player,sky,targets,deferred,walk,advance,scene}=visit();
  Object.assign(player,{x:0,z:-70});
  advance(6);
  Object.assign(player,VIEWS.find(v=>v.id==='lake-south'),{yaw:Math.PI});
  advance(2);
  player.yaw=.25;
  targets.push({hp:20,engaged:true});
  advance(3);
  targets.length=0;
  sky.raging=true;
  advance(8);
  assert.deepEqual(deferred,[]);
  sky.raging=false;
  advance(.2);
  assert.deepEqual(deferred,[]);
  assert.equal(advance(.2).x,-326);
  assert.deepEqual(deferred,[40]);
  // Looking away, pausing and retrying an encounter keep this same journey.
  player.yaw=Math.PI;
  const midway=advance(18);
  assert.ok(midway.x>-120 && midway.x<0);
  walk.reset(true);
  assert.deepEqual(advance(0),midway);
  assert.equal(advance(20).x,214);
  player.yaw=.2;
  assert.equal(advance(80).x,214);
  assert.deepEqual(deferred,[40]);
  walk.reset();
  assert.deepEqual(walk.state(),{age:0,x:-326,birds:false});
  advance(.5);
  assert.deepEqual(deferred,[40,40]);
  walk.dispose();
  assert.equal(scene.children.length,0);
});

test('the cliff flock takes off before the water birds, with each pair of wings opening',()=>{
  const {walk,advance,flock}=visit();
  const birds=flock.children[0].geometry.attributes.position;
  const spread=()=>{
    const active={cliff:0,lake:0};
    for(let i=0;i<birds.count;i+=16) {
      if(Math.hypot(birds.getX(i+8)-birds.getX(i+14),birds.getZ(i+8)-birds.getZ(i+14))>.01)
        active[birds.getZ(i)<-1000 ? 'cliff' : 'lake']++;
    }
    return active;
  };
  assert.equal(advance(2).birds,false);
  assert.equal(advance(3).birds,true);
  assert.ok(spread().cliff>=27);
  assert.equal(spread().lake,0);
  advance(5);
  assert.deepEqual(spread(),{cliff:45,lake:21});
  assert.equal(advance(63.5).birds,false);
  walk.dispose();
});

test('the sound arrives later across the lake and leaves on mute, travel or settling',()=>{
  let playing=0,pan=0;
  const chain={connect:node=>node};
  const forest={ctx:{
    currentTime:50,
    createBufferSource:()=>({...chain,start(){playing++;},stop(){playing--;}}),
    createStereoPanner:()=>({...chain,pan:{setTargetAtTime:value=>pan=value}}),
    createGain:()=>({...chain,gain:{setTargetAtTime(){}}}),
    createBiquadFilter:()=>({...chain,frequency:{}}),
  }};
  const ridge={x:-326,z:-1740},sound=rumble(forest,sites[0].start,ridge);
  sound.update(4);
  assert.equal(playing,0);
  sound.update(7);
  assert.ok(pan<0 && playing===1);
  ridge.x=214;
  sound.update(36);
  assert.ok(pan>0 && playing===1);
  forest.muted=true;
  sound.update(36);
  assert.equal(playing,0);
  forest.muted=false;
  sound.update(36);
  sound.stop();
  assert.equal(playing,0);
  sound.update(36);
  sound.update(43);
  assert.equal(playing,0);
});

test('the complete ridge and falls clear the final snowy range at every terrain detail',()=>{
  // An unbroken high cliff anywhere outside the pass makes the test more
  // demanding than the actual foothills. Include each triangle and morph
  // target touching the rock plus three metres for wind on the ribbons.
  const cliff=()=>900;
  for(const [quality,step] of [['phone',24],['low',16],['high',12]]) {
    const {walk,advance,ridge}=visit(quality);
    const {y,z}=ridge.position, s=ridge.scale.x;
    const west=ridge.position.x;
    let previous=west;
    for(let i=0;i<380;i++) {
      const {x}=advance(.1);
      assert.ok(x>=previous && x-previous<2);
      assert.equal(ridge.position.y,y);
      assert.equal(ridge.position.z,z);
      previous=x;
    }
    const east=ridge.position.x;
    assert.equal(east-west,540);
    let base=0,top=-Infinity;
    for(const mesh of ridge.children) {
      const p=mesh.geometry.attributes.position;
      for(let i=0;i<p.count;i++) {
        const dx=s*p.getX(i),dy=s*p.getY(i),dz=s*p.getZ(i);
        // The swept clearing is convex. Its outermost endpoint for every
        // vertex bounds the full continuous path and every face in between.
        const x=dx+(dx<0 ? west-step-3 : east+step+3), north=z+dz+(dz<0 ? -step : step);
        assert.equal(mountains(x,north,cliff(),cliff),112);
        assert.equal(mountains(x,north,cliff(),cliff,true),null);
        assert.ok(y+dy>=112);
        if(y+dy===112) base++;
        top=Math.max(top,y+dy);
      }
    }
    assert.ok(base>=200 && top>480 && top<570);
    walk.dispose();
  }
});
