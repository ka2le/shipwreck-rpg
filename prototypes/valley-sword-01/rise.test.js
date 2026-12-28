import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshLambertMaterial} from 'three';
import {Noise} from '../valley-01/util.js';
import {makeTerrain} from '../valley-01/terrain.js';
import {lowerTerrain} from './environment/terrain.js';
import {finish} from './environment/valley/land.js';
import {openValley} from './environment/valley/roam.js';
import {BRIDGE,BROW,FALLS,SLIDE} from './environment/valley/gorge.js';
import {RISE,TOUCH,WHOLE,course,drift,moment} from './environment/valley/rise.js';
import {risingWater} from './environment/valley/rising.js';
import {createFooting,EYE} from './footing.js';
import {clearings,trailStart} from './routes.js';

// The great fall upside down: the way up it, the way back down beside it, and the ways out on foot.
const noise=Noise(17653), {land,terrain,loose}=finish(openValley(noise,lowerTerrain(makeTerrain(noise)),{beds:{clearings},rising:true}));
const world={...terrain,land,loose}, {abs,hypot,max,PI}=Math, WEST=PI/2, EAST=-PI/2, NORTH=0, SOUTH=PI;
// This also registers the shoal stones the swimmer has to clear.
risingWater({land,noise,seed:17653,Q:{name:'phone'},mats:{rock:new MeshLambertMaterial()},shared:{},tex:{}},{value:1});

function stand(x,z,yaw=0,y=loose.floor(x,z,world.height(x,z))) {
  const p={x,z,yaw,pitch:0,y:y+EYE,vx:0,vz:0,walked:0,bob:0,hp:100,maxHp:100}, heard=[];
  const felt=Object.fromEntries(['land','plunge','climb','jump','caught'].map(name=>[name,what=>heard.push([name,what])]));
  const footing=createFooting({world,targets:[],obstacles:[],bruise({damage}) { p.hp=max(0,p.hp-damage); }},felt);
  footing.move(p,0,0,1/90,false,false);
  return {p,footing,heard,mode:()=>footing.state().mode,feet:()=>footing.state().feet,
    go(seconds,forward=1,side=0,until,fps=60) {
      for(let t=0;t<seconds;t+=1/fps) {
        const {x,y,z}=p;
        footing.move(p,side,forward,1/fps,false,false);
        assert.ok(Number.isFinite(p.x+p.y+p.z) && hypot(p.x-x,p.y-y,p.z-z)<46/fps+.35,`a jump of ${hypot(p.x-x,p.y-y,p.z-z)} at ${p.x} ${p.y} ${p.z}`);
        if(until?.()) return t;
      }
      return until ? null : seconds;
    }};
}
const above=w=>w.mode()==='swim' && w.feet()>BROW.level-4;

test('the river leaves the pool, clears the edge and comes down in the pool behind it',()=>{
  let last=course(0,{});
  assert.ok(abs(last.y-FALLS.pool)<1e-6);
  for(let t=.02;t<=WHOLE;t+=.02) {
    const at=course(t,{}), way=hypot(at.x-last.x,at.y-last.y);
    assert.ok(abs(way-hypot(at.vx,at.vy)*.02)<.02,'the line has no corners and runs as fast as it says');
    if(t<RISE) { assert.ok(at.y>last.y); assert.ok(abs(moment(at.y)-t)<1e-6); assert.ok(at.x>FALLS.x-2+.12*(FALLS.top-at.y),'in front of the rock'); }
    last=at;
  }
  assert.ok(abs(last.y-BROW.level)<.5 && abs(last.x-TOUCH.x)<.2);
  assert.ok(BROW.level-world.height(TOUCH.x,TOUCH.z)>2,'deep enough to dive into');
  // A rim all around it, and nothing that would run dry or over.
  for(let a=0;a<2*PI;a+=PI/24) assert.ok(world.height(BROW.x+BROW.rx*1.22*Math.cos(a),BROW.z+BROW.rz*1.22*Math.sin(a))>BROW.level,'bank at '+a);
});

test('whoever steps off the log is taken to the foot, up the cliff and into the upper pool',()=>{
  for(const fps of [20,60]) for(const push of [0,1]) {
    const {x,z,yaw}=trailStart('falls'), w=stand(x,z,yaw,BRIDGE.y);
    assert.ok(w.go(4,1,0,()=>w.mode()==='swim',fps)!==null);
    const hp=w.p.hp;
    assert.equal(hp,100);
    const swim=w.go(30,push,0,()=>w.mode()==='ride',fps);
    assert.ok(swim!==null && swim<(push ? 9 : 17),'the river takes its time: '+swim);
    const up=w.go(14,0,0,()=>above(w),fps);
    assert.ok(up>5 && up<10,'the way up: '+up);
    assert.equal(w.p.hp,hp,'it does not hurt');
    assert.ok(hypot((w.p.x-BROW.x)/BROW.rx,(w.p.z-BROW.z)/BROW.rz)<.9);
  }
});

test('a short step from either half of the log clears the solid shoals even after letting go',()=>{
  assert.ok(land.holds.blocks(FALLS.x+44.3,FALLS.z-4.91,FALLS.pool-1.27));
  for(const z of [BRIDGE.z-5,BRIDGE.z+5]) {
    const w=stand(BRIDGE.x,z,WEST,BRIDGE.y);
    assert.ok(w.go(1,1,0,()=>w.mode()==='air')!==null);
    assert.ok(w.go(19,0,0,()=>w.mode()==='ride')!==null);
    assert.equal(w.p.hp,100);
    assert.equal(w.heard.filter(([name])=>name==='caught').length,1);
    w.go(2,0);
    // Teleport and flight both release the river before handing the
    // walker to the new ground.
    w.footing.release();
    assert.equal(w.footing.ride,null);
    const rim=trailStart('rim');
    Object.assign(w.p,rim,{y:world.height(rim.x,rim.z)+EYE,vx:0,vz:0});
    w.go(.5,0);
    assert.equal(w.mode(),'walk');
    assert.ok(w.feet()>BROW.level);
  }
});

test('on the way up one can move across the stream, and leave it with a leap',()=>{
  for(const side of [-1,1]) {
    const w=stand(-100,-155,WEST,FALLS.pool-1.3);
    w.go(20,0,0,()=>w.mode()==='ride'); w.go(3.5,0,side);
    assert.equal(w.mode(),'ride');
    assert.ok((w.p.z-FALLS.z)*-side>1.5,'to the '+side+': '+w.p.z);
    w.footing.jump(); w.go(.3,0);
    assert.equal(w.mode(),'air');
    w.p.yaw=EAST; w.go(20,1,0,()=>w.mode()!=='air');
    assert.ok(w.p.hp>90,'lands softly: '+w.p.hp);
  }
});

test('a leap back into the current resumes the ascent without a second camera turn',()=>{
  const w=stand(-100,-155,WEST,FALLS.pool-1.3);
  w.go(20,0,0,()=>w.mode()==='ride');
  assert.equal(w.footing.ride.returning,false);
  w.go(2.85,0);
  w.footing.jump();
  w.go(.3,0);
  assert.equal(w.mode(),'air');
  assert.ok(w.go(12,0,0,()=>w.mode()==='ride')!==null);
  assert.equal(w.footing.ride.returning,true);
  assert.equal(w.p.hp,100);
});

test('beside the river the air carries, all the way down',()=>{
  for(const [z,yaw] of [[-163.5,EAST],[-146,EAST],[-165,-1.2]]) {
    const w=stand(-124,z,yaw);
    let y=w.feet();
    const t=w.go(24,1,0,()=>w.feet()<FALLS.pool+3 && w.mode()!=='air');
    assert.ok(t!==null && t>3,`from ${z}: ${t} ${w.mode()} ${w.p.x} ${w.feet()} from ${y}`);
    assert.ok(w.p.hp>75,`from ${z}: ${w.p.hp}`);
  }
});

test('through the middle of the edge the river throws one back',()=>{
  const w=stand(-126.4,-155.4,EAST);
  assert.ok(w.go(6,1,0,()=>w.mode()==='ride')!==null,w.mode()+' '+w.p.x);
  assert.ok(w.go(8,0,0,()=>above(w))!==null);
  assert.equal(w.p.hp,100);
});

test('the upper pool can be left on every side, and the wood behind it reached on foot',()=>{
  for(const yaw of [WEST,NORTH,SOUTH,WEST+.8,WEST-.8]) {
    const w=stand(BROW.x,BROW.z,yaw,BROW.level-1.3);
    assert.equal(w.mode(),'swim');
    assert.ok(w.go(12,1,0,()=>w.mode()==='walk' && w.feet()>BROW.level)!==null,'out to '+yaw+': '+w.mode()+' '+w.p.x+' '+w.p.z);
  }
  const w=stand(BROW.x-3,BROW.z+11,SOUTH);
  for(let i=0;i<40 && w.p.z<-112;i++) { w.p.yaw=SOUTH+[0,.5,-.5,1,-1][i%5]; w.go(1.5); }
  assert.ok(w.p.z>-118 && w.p.hp>60,`${w.p.x} ${w.p.z} ${w.p.hp}`);
});

test('the cleft below the bridge still leads out of the gorge',()=>{
  const still=drift(SLIDE.foot,FALLS.z,FALLS.pool-1.3);
  assert.ok(!still.x && !still.z);
  // Off the other side of the log.
  const w=stand(BRIDGE.x,BRIDGE.z,EAST,BRIDGE.y);
  w.go(4,1,0,()=>w.mode()==='swim');
  const t=w.go(60,1,0,()=>w.p.x>SLIDE.head+1);
  assert.ok(t!==null,`${w.mode()} ${w.p.x} ${w.p.z}`);
  // And off this side, for somebody who turns round at once.
  const b=stand(BRIDGE.x,BRIDGE.z,WEST,BRIDGE.y);
  b.go(4,1,0,()=>b.mode()==='swim'); b.p.yaw=EAST;
  assert.ok(b.go(70,1,0,()=>b.p.x>SLIDE.head+1)!==null,`${b.mode()} ${b.p.x} ${b.p.z}`);
});
