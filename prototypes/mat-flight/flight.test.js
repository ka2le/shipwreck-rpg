import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, at, heading, length, levels, newFlight, offset, presets, steer, turns, waitsForPilot } from './flight.js';
import { customized, savedSettings } from './settings.js';

test('older presets upgrade once and manual steering, lives and mute survive reloads',()=>{
  const legacy={level:'weave',sound:false,speed:14,duration:1.5,grace:.25,hidden:false,crashes:false,fails:2};
  assert.deepEqual(savedSettings(legacy),{...presets.speedy,level:'weave',sound:false});
  const manual=savedSettings({...legacy,speed:12,hidden:true,crashes:true,fails:0});
  assert.equal(manual.speed,12);
  assert.equal(manual.hidden,true);
  assert.equal(manual.crashes,true);
  assert.equal(manual.lives,1);
  assert.equal(manual.sound,false);
  assert.ok(customized(manual));
  assert.deepEqual(savedSettings(manual),manual);
  const hare={...presets.breezy,level:'forest',sound:false,hidden:false};
  assert.deepEqual(savedSettings(hare),hare);
  assert.equal(customized(hare),true);
  assert.equal(customized(presets.speedy),false);
});

function approach(config) {
  const f=newFlight();
  for(let i=0;i<500 && !f.prompt;i++) advance(f,config,.01);
  assert.equal(f.prompt,true);
  return f;
}

test('even a fast mat waits safely with the gentle timing option',()=>{
  const config={...presets.gentle,speed:16};
  const f=approach(config);
  for(let i=0;i<900;i++) advance(f,config,.1);
  assert.ok(f.distance<=turns[0].s-9);
  assert.equal(f.prompt,true);
  assert.equal(steer(f,'Left'),false);
  assert.equal(steer(f,'Right'),true);
  assert.equal(steer(f,'Right'),false);
  for(let i=0;i<10;i++) advance(f,config,.1);
  assert.equal(f.index,1);
});

test('arrow time and grace run independently of speed and allow retrying the same turn',()=>{
  for(const speed of [4,16]) {
    const config={speed,duration:1.5,grace:.5};
    const f=approach(config);
    for(let i=0;i<15;i++) advance(f,config,.125);
    assert.ok(f.prompt);
    assert.ok(steer({...f},turns[0].dir));
    advance(f,config,.125);
    assert.equal(f.prompt,false);
    assert.equal(steer(f,turns[0].dir),false);
    for(let i=0;i<9;i++) advance(f,config,.125);
    assert.equal(f.index,0);
    assert.ok(steer(f,turns[0].dir));
    for(let i=0;i<50 && !f.index;i++) advance(f,config,.125);
    assert.equal(f.index,1);
    assert.equal(f.firstTries,0);
  }
});

const tight={speed:28,duration:.25,grace:0};
test('Turbo and custom taps are judged from the first visible frame, even between slow frames',()=>{
  assert.ok(presets.turbo.speed>16);
  for (const [config,deadline] of [[presets.turbo,.6],[tight,.25],[{...tight,duration:.35,grace:.1},.45]]) {
    const f=approach(config);
    const dir=turns[0].dir;
    assert.equal(f.time,0);
    assert.equal(steer({...f},dir,config,-.001),false);
    assert.equal(steer({...f},dir,config,deadline-.001),true);
    assert.equal(steer({...f},dir,config,deadline),false);
    advance(f,config,.12,deadline);
    assert.ok(!f.prompt && f.retry);
    flyUntil(f,config,()=>f.prompt);
    assert.equal(f.time,0);
    assert.ok(steer(f,dir,config,.2));
    flyUntil(f,config,()=>f.index===1);
    assert.equal(f.firstTries,0);
  }
});

test('all four directions steer through every star, then the path ends above the lake',()=>{
  assert.equal(new Set(turns.map(t=>t.dir)).size,4);
  const f=newFlight();
  for(let i=0;i<1000 && f.distance<length;i++){
    if(f.prompt) {
      const gate=turns[f.index];
      assert.ok(steer(f,gate.dir));
      const target=offset({...f,distance:gate.s});
      assert.equal(target.x,gate.x);
      assert.equal(target.y,gate.y);
    }
    const before=heading(f.distance);
    advance(f,presets.gentle,.1);
    assert.ok(Math.abs(heading(f.distance)-before)<.12);
  }
  assert.equal(f.distance,length);
  assert.equal(f.firstTries,turns.length);
  assert.ok(at(length).z<-500);
});

const fast={speed:16,duration:1,grace:0,crashes:true,lives:1};
const manual={...fast,hidden:true};
function flyUntil(f,settings,done) {
  for(let i=0;i<1000 && !done();i++) advance(f,settings,.025);
  assert.ok(done(),`Stopped at ${f.distance} m, star ${f.index+1}`);
}

test('all levels can be flown with arrows or by steering to the stars',()=>{
  assert.equal(newFlight({level:'unknown'}).turns,turns);
  assert.equal(new Set(levels.map(l=>l.turns.map(g=>g.dir).join())).size,levels.length);
  for (const level of levels) {
    for (const hidden of [true,false]) {
      for (const timing of [fast,presets.turbo,tight,{speed:4,duration:7,grace:4}]) {
        const settings={...timing,level:level.id,hidden,crashes:true,lives:1};
        const f=newFlight(settings);
        assert.equal(f.turns,timing===presets.turbo ? level.longTurns : level.turns);
        for (const [i,gate] of f.turns.entries()) {
          assert.ok(gate.s-(f.turns[i-1]?.s??0)>=30);
          flyUntil(f,settings,()=>hidden?gate.s-f.distance<=18:f.prompt);
          assert.equal(f.prompt,!hidden);
          assert.ok(steer(f,gate.dir,settings));
          flyUntil(f,settings,()=>f.index===i+1);
          assert.equal(f.fails,0);
          const p=offset(f);
          assert.ok(Math.hypot(p.x-gate.x,p.y-gate.y)<.2);
        }
        flyUntil(f,settings,()=>f.distance===f.length);
        assert.equal(f.firstTries,f.turns.length);
        assert.equal(steer(f,'Up',settings),false);
      }
    }
  }
});

test('Turtle keeps the original route, Hare and Cheetah fly twice as far at full speed',()=>{
  const {gentle,breezy,speedy}=presets;
  assert.equal(gentle.speed,10);
  assert.equal(waitsForPilot(gentle),true);
  assert.equal(breezy.speed,14);
  assert.equal(breezy.crashes,false);
  assert.ok(speedy.speed>breezy.speed);
  for(const level of levels) {
    const short=newFlight({...gentle,level:level.id,hidden:true,speed:22});
    assert.equal(short.length,length);
    assert.equal(short.turns,level.turns);
    for(const mode of [breezy,speedy]) {
      const settings={...mode,level:level.id};
      const f=newFlight(settings);
      assert.equal(f.turns.length,level.turns.length*2);
      assert.equal(f.length,length*2);
      for(const [i,gate] of f.turns.entries()) {
        flyUntil(f,settings,()=>gate.s-f.distance<=18);
        assert.equal(f.prompt,false);
        assert.ok(steer(f,gate.dir,settings));
        const before=f.distance;
        advance(f,settings,.1);
        assert.ok(Math.abs(f.distance-before-settings.speed*.1)<1e-8);
        flyUntil(f,settings,()=>f.index===i+1);
      }
      flyUntil(f,settings,()=>f.distance===f.length);
      assert.equal(f.firstTries,f.turns.length);
    }
  }
});

test('Cheetah loses a heart on each miss and ends on the third',()=>{
  const f=newFlight(presets.speedy);
  assert.equal(presets.speedy.lives,3);
  for(let n=1;n<=3;n++) {
    flyUntil(f,presets.speedy,()=>f.fails===n);
    assert.equal(f.fatal,n===3);
    flyUntil(f,presets.speedy,()=>!f.crash);
    assert.equal(f.over,n===3);
  }
  assert.equal(newFlight(presets.speedy).fails,0);
});

test('free steering banks before the prompt range and can reverse a wrong turn',()=>{
  const f=newFlight(manual);
  assert.ok(steer(f,'Left'));
  flyUntil(f,manual,()=>f.distance>=11);
  assert.ok(offset(f).x<-2.8);
  const x=offset(f).x;
  assert.ok(steer(f,'Right'));
  assert.equal(offset(f).x,x);
  advance(f,manual,.12);
  assert.ok(offset(f).x>x && offset(f).x<0);
  flyUntil(f,manual,()=>f.index===1);
  assert.equal(f.fails,0);
});

test('a late correction still moves, but a full reversal needs more room',()=>{
  for (const wrong of [false,true]) {
    const f=newFlight(manual);
    flyUntil(f,manual,()=>f.distance>=13);
    if (wrong) assert.ok(steer(f,'Left'));
    flyUntil(f,manual,()=>f.distance>=26);
    const before=offset(f).x;
    assert.ok(steer(f,'Right'));
    advance(f,manual,.1);
    assert.ok(offset(f).x>before);
    flyUntil(f,manual,()=>f.index || f.crash);
    assert.equal(f.index,wrong?0:1);
    assert.equal(f.fatal,wrong);
  }
});

test('an early bank drifts back, and a last instant tap cannot teleport to the star',()=>{
  for (const distance of [0,31]) {
    const f=newFlight(manual);
    flyUntil(f,manual,()=>f.distance>=distance);
    assert.ok(steer(f,'Right'));
    flyUntil(f,manual,()=>f.crash);
    assert.ok(offset(f).x<1);
    assert.equal(f.index,0);
    assert.equal(f.retry,0);
    const hit=offset(f);
    assert.equal(steer(f,'Right'),false);
    flyUntil(f,{...manual,lives:4},()=>f.over);
    assert.deepEqual(offset(f),hit);
    assert.equal(f.fails,1);
  }
});

test('a missed hidden turn with free retries gives the full approach back, even on Turtle',()=>{
  const settings={...presets.gentle,hidden:true};
  const f=newFlight(settings);
  assert.equal(waitsForPilot(settings),false);
  flyUntil(f,settings,()=>f.distance>=12);
  assert.ok(steer(f,'Up'));
  for(let i=0;i<64;i++) advance(f,settings,.125);
  assert.ok(!f.prompt && !f.retry);
  flyUntil(f,settings,()=>f.retry);
  assert.ok(offset(f).y>2);
  assert.equal(f.fails,0);
  flyUntil(f,settings,()=>!f.retry);
  assert.equal(f.distance,12);
  assert.ok(steer(f,'Right'));
  flyUntil(f,settings,()=>f.index===1);
  assert.equal(f.firstTries,0);
});

test('crash allowance is per run, keeps collected stars and resets on replay',()=>{
  const settings={...fast,level:'weave',lives:2};
  const f=newFlight(settings);
  flyUntil(f,settings,()=>f.prompt);
  assert.ok(steer(f,f.turns[0].dir));
  flyUntil(f,settings,()=>f.crash);
  assert.equal(f.fails,1);
  assert.equal(f.index,1);
  assert.equal(f.retry,0);
  assert.equal(f.fatal,false);
  flyUntil(f,settings,()=>f.prompt);
  assert.ok(steer(f,f.turns[1].dir));
  flyUntil(f,settings,()=>f.over);
  assert.equal(f.fails,2);
  assert.equal(f.index,2);
  assert.equal(f.firstTries,1);
  const replay=newFlight(settings);
  assert.equal(replay.level,'weave');
  assert.equal(replay.index,0);
  assert.equal(replay.fails,0);
  flyUntil(replay,settings,()=>replay.crash);
  assert.equal(replay.fatal,false);
});

test('changing controls during a pause preserves a committed turn and gives timed grace',()=>{
  const f=approach(presets.gentle);
  assert.ok(steer(f,'Right'));
  flyUntil(f,manual,()=>f.index===1);
  const settings={...presets.gentle,crashes:true,lives:1};
  assert.equal(waitsForPilot(settings),false);
  flyUntil(f,settings,()=>f.prompt);
  for (let i=0;i<100;i++) advance(f,presets.gentle,.125);
  for (let i=0;i<31;i++) advance(f,settings,.125);
  assert.ok(f.prompt);
  advance(f,settings,.125);
  assert.ok(!f.prompt && !f.retry && !f.crash);
  const hover=f.distance;
  flyUntil(f,settings,()=>f.crash);
  assert.ok(f.distance>hover && f.distance>f.turns[1].s-2);
  assert.equal(f.fatal,true);
});
