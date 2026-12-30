import test from 'node:test';
import assert from 'node:assert/strict';
import { createFooting, EYE } from '../valley-sword-01/footing.js';
import { separate } from './battlefield.js';
import { createSlide } from './slide.js';

// Use the valley's real walker and Stormline's cover collision on a measured slope.
function course({grade=0,cover=[],fps=60}={}) {
  const player={x:0,y:EYE,z:0,yaw:0,vx:0,vz:0,walked:0,bob:0,scale:1,hp:100};
  const move=(x,z)=>separate({x,z},cover);
  const loose={walk:move,fall:move,beaten:()=>true,on:'soil',
    floor:(x,z)=>-z*grade,level:()=>-Infinity,free:()=>true,lean:()=>({x:0,z:-grade})};
  const world={loose},forest={},footing=createFooting({world,targets:[],obstacles:[]});
  const wonders={move:footing.move,outside:p=>p};
  const slide=createSlide({player,world,footing,wonders,forest},{scrape(){}});
  const tick=(crouch=false,side=0,forward=0,sprint=false)=>slide.move(side,forward,sprint,1/fps,crouch);
  function run() { for(let i=0;i<fps*.36;i++) tick(false,0,1,true); }
  function coast(side=0) {
    let remaining=fps*2;
    while(slide.active && remaining-->0) tick(false,side);
    assert.ok(!slide.active);
  }
  return {slide,player,footing,forest,loose,tick,run,coast};
}

test('a crouch tap needs real sprint momentum on dry ground',()=>{
  const w=course();
  w.tick(true);
  assert.ok(!w.slide.active);
  w.run();
  w.loose.level=()=>.7;
  w.tick(true);
  assert.ok(!w.slide.active);
  const pinned=course({cover:[{x:0,z:-.79,w:2,d:1}]});
  pinned.run();
  pinned.tick(true);
  assert.ok(!pinned.slide.active);
});

test('a slide carries past a turn, steers by the feet and spends speed uphill',()=>{
  function distance(grade,fps=60) {
    const w=course({grade,fps});
    w.run();
    const start=w.player.z;
    w.tick(true);
    assert.ok(w.slide.active);
    w.player.yaw=Math.PI/2;
    w.coast();
    assert.equal(w.player.x,0);
    assert.ok(w.forest.nextStep>w.player.walked);
    return start-w.player.z;
  }
  const flat=distance(0);
  assert.ok(flat>4.8 && flat<6);
  assert.ok(distance(-.25)>flat+1);
  assert.ok(distance(.25)<flat-.75);
  assert.ok(Math.abs(distance(0,45)-distance(0,144))<.4);
  const w=course();
  w.run();
  w.tick(true);
  w.coast(1);
  assert.ok(w.player.x>.8);
});

test('backpedal, a wall, a jump or cleared controls end the slide',()=>{
  for(const action of ['brake','wall','jump','clear']) {
    const w=course({cover:[{x:0,z:-5,w:2,d:1}]});
    w.run();
    w.tick(true);
    assert.ok(w.slide.active);
    if(action==='wall') {
      w.coast();
      assert.ok(Math.abs(w.player.z+4.21)<.001);
    } else if(action==='brake') w.tick(false,0,-1);
    else if(action==='jump') {
      w.footing.jump();
      w.tick();
      assert.ok(w.footing.airborne && w.player.vz<-6);
    } else {
      w.player.vx=w.player.vz=0;
      const z=w.player.z;
      w.tick();
      assert.equal(w.player.z,z);
    }
    assert.ok(!w.slide.active,action);
  }
});
