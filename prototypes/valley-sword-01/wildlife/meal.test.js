import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Group, Mesh, MeshStandardMaterial, NumberKeyframeTrack, Scene, Vector3 } from 'three';
import { bloomRig } from './bloom-rig.js';
import { createBites } from './bites.js';
import { FALL, OPEN, REST, SHUT, SWALLOW, createMeal, silverfish } from './meal.js';
import { scale } from './rosette.js';

const STEP=1/60;

// The real rig on a stand-in for the model, with the timing of its folding clip.
function fixture() {
  const model=new Group(), pad=new Group(), scene=new Scene();
  for (const name of ['Bill','Pouch','Armour']) {
    const mesh=new Mesh(new BufferGeometry(),new MeshStandardMaterial({name}));
    mesh.name=name;
    mesh.morphTargetInfluences=[0,0,0,0,0];
    model.add(mesh);
  }
  const folded=[0,0,1,1,0,0].flatMap(k=>[0,0,0,0,k]);
  const brace=new NumberKeyframeTrack('Bill.morphTargetInfluences',[0,.38,2.56,3.38,5.72,6],folded);
  model.scale.setScalar(scale);
  pad.add(model);
  const bites=createBites({muted:true},()=>{});
  const rig=bloomRig({scene:model,animations:[{name:'Brace',tracks:[brace]}]},pad,{bites,quality:'phone',reduced:false});
  const meal=rig.meal=createMeal(rig,silverfish(scene,{uNoise:{value:null}}),{x:0,z:-1});
  rig.place('waterfall-bloom');
  const seen={hits:0,splashes:0,deferred:0};
  const player={x:-6,y:1.62,z:0,yaw:-Math.PI/2,pitch:0,bob:0,hp:100,maxHp:100};
  const sky={raging:false,defer(s) {seen.deferred=s;},dust:{splash() {seen.splashes++;}}};
  const ctx={player,bites,sky,targets:[],obstacles:[],height:()=>0,constrain:(x,z)=>({x,z}),
    clearPath:()=>true,terrain:{normal:()=>({y:1}),pond:()=>2}};
  const sword={clear() {},hurt() {seen.hits++;}};
  function frame() {
    bites.step(STEP,ctx,sword);
    rig.update(STEP);
  }
  function run(seconds,each) {
    for (let i=0; i<Math.round(seconds/STEP); i++) { frame(); each?.(); }
  }
  // Runs until the bloom does what is asked and returns the seconds that took.
  function until(phase,each) {
    for (let i=1; i<2000; i++) {
      frame();
      each?.();
      if (meal.phase===phase) return i*STEP;
    }
    assert.fail('never '+phase);
  }
  return {run,until,rig,meal,bites,player,sky,ctx,seen,scene,model};
}

test('the first fish waits for somebody to watch, then falls out of the sky into the open jaws',()=>{
  const {run,until,rig,meal,player,seen}=fixture();
  player.yaw=Math.PI/2;
  run(5);
  assert.equal(meal.phase,null);
  player.yaw=-Math.PI/2;
  until('Catching');
  assert.ok(seen.deferred>FALL+SHUT+OPEN);
  assert.equal(rig.state(),'Catching');
  const lip=new Vector3(), way=new Vector3(), at=new Vector3(), last=new Vector3().fromArray(meal.state().fish);
  assert.ok(last.y>10 && last.z<-25,'high and far '+last.toArray());
  let longest=0;
  until('Swallowing',()=>{
    at.fromArray(meal.state().fish);
    if (meal.phase==='Catching') {
      assert.ok(Math.abs(at.x-last.x)<1e-6,'the turning bill should not steer the fish');
      assert.ok(at.y<last.y && at.z>last.z,'the fish should fall towards the bill');
    }
    longest=Math.max(longest,at.distanceTo(last));
    last.copy(at);
  });
  assert.ok(longest>.15 && longest<.4,'one unbroken fall '+longest);
  rig.gullet(0,0,lip,way);
  assert.ok(at.distanceTo(lip)<.3,'missed by '+at.distanceTo(lip));
  assert.ok(way.y<-.3,'the open bill looks up');
  // The tail still shows before the gulps take it down and the water out.
  run(.3);
  assert.ok(meal.state().fish);
  until('Digesting');
  assert.equal(meal.state().fish,null);
  assert.equal(seen.splashes,4);
});

test('the wet clap lands in the pouch and the three gulp sounds respect mute',()=>{
  const {meal,ctx}=fixture();
  const tones=[], noise=[];
  const audio={
    ctx:{}, out(){},
    tone(_out,{from}) { tones.push(from); },
    hiss(_out,{from}) { noise.push(from); }
  };
  function runTo(t) {
    for (let i=0; i<450; i++) {
      meal.step(1/30,ctx,audio,false);
      if (meal.state().age>=t) return;
    }
    assert.fail('meal never reached '+t);
  }
  runTo(FALL);
  assert.deepEqual(tones,[]);
  assert.deepEqual(noise,[3000]);
  runTo(FALL+.15);
  assert.deepEqual(tones,[236]);
  runTo(FALL+SWALLOW);
  assert.deepEqual(tones,[236,188,174,160]);
  const count=noise.length;
  meal.reset();
  audio.ctx=null;
  runTo(FALL+SHUT+.5);
  assert.equal(tones.length,4);
  assert.equal(noise.length,count);
});

test('the rim is safe while the bloom digests, and its usual warning follows once it is open',()=>{
  const {run,until,meal,bites,player,seen}=fixture();
  until('Swallowing');
  player.x=-3.6;
  const shut=until('Opening');
  assert.ok(Math.abs(shut-SHUT)<.1);
  const open=until(null);
  assert.ok(Math.abs(open-OPEN)<.1);
  assert.equal(seen.hits,0);
  run(.5);
  assert.equal(bites.state().phase,'Warning');
  assert.equal(bites.captured,false);
  run(2.5);
  assert.equal(bites.captured,true);
  assert.equal(seen.hits,1);
  assert.equal(meal.phase,null);
});

test('walking up to it again brings no fish, and one that falls unseen is gone',()=>{
  const {run,until,meal,player}=fixture();
  until('Opening');
  until(null);
  let time=0;
  run(REST-1,()=>{
    time+=STEP;
    player.x=time%10<5 ? -6 : -20;
    assert.equal(meal.phase,null);
  });
  run(2);
  assert.equal(meal.phase,'Catching');
  until(null);
  player.x=-60;
  run(REST+1);
  player.x=-6;
  run(30,()=>assert.equal(meal.phase,null));
});

test('storms, fights and a hunt come first. A retry keeps it fed and a fresh walk starts again',()=>{
  const {run,until,rig,meal,bites,player,sky,ctx,scene}=fixture();
  sky.raging=true;
  run(2);
  assert.equal(meal.phase,null);
  sky.raging=false;
  ctx.targets.push({x:20,z:0,hp:5,engaged:true});
  run(2);
  assert.equal(meal.phase,null);
  ctx.targets.length=0;
  player.x=-3.6;
  run(.8);
  assert.equal(bites.state().phase,'Warning');
  assert.equal(meal.phase,null);
  bites.reset();
  player.x=-6;
  until('Catching');
  run(1);
  bites.reset(true); // before the catch, so it is still to come
  assert.equal(rig.state(),'Feeding');
  assert.equal(meal.state().fish,null);
  until('Swallowing');
  bites.reset(true);
  run(5);
  assert.equal(meal.phase,null);
  bites.reset();
  until('Catching');
  bites.remove(rig);
  assert.equal(meal.phase,null);
  meal.dispose();
  assert.equal(scene.children.length,0);
});

test('every movement of the meal runs into the next',()=>{
  const {until,run,model}=fixture();
  const jaw=model.getObjectByName('Pelican hinge'), petals=model.getObjectByName('Armour');
  const pose=()=>[jaw.rotation.y,jaw.rotation.z,jaw.scale.x,jaw.scale.z,petals.morphTargetInfluences[4]];
  let last=pose(), jump=0, turned=0, folded=0;
  function measure() {
    const now=pose();
    jump=Math.max(jump,...now.map((v,i)=>Math.abs(v-last[i])));
    turned=Math.max(turned,Math.abs(now[0]));
    folded=Math.max(folded,now[4]);
    last=now;
  }
  until('Catching',measure);
  const all=until(null,measure);
  run(1,measure);
  assert.ok(Math.abs(all-FALL-SHUT-OPEN)<.1 && SHUT>SWALLOW);
  assert.ok(turned>1 && folded>.99);
  assert.ok(jump<.09,'a jump of '+jump);
  assert.deepEqual(last.slice(0,4),[0,0,1,1]);
});
