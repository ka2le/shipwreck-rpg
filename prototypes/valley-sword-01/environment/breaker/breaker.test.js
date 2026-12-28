import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, MeshLambertMaterial } from 'three';
import { Noise } from '../../../valley-01/util.js';
import { makeTerrain } from '../../../valley-01/terrain.js';
import { lowerTerrain } from '../terrain.js';
import { finish } from '../valley/land.js';
import { openValley } from '../valley/roam.js';
import { clearings, trailStart, worldSites } from '../../routes.js';
import { createFooting, EYE } from '../../footing.js';
import { BREAKER } from './earth.js';
import { aisle, plantBreaker } from './grove.js';
import { sowBreaker } from './meadow.js';
import { throwSpray } from './spray.js';

const SEED=17653, { abs, hypot }=Math, deg=180/Math.PI;
const build=breaker=>{ const noise=Noise(SEED), old=lowerTerrain(makeTerrain(noise)); return { noise, ...finish(openValley(noise,old,{ beds:{ clearings },breaker })) }; };
const plain=build(false), valley=build(true), { land, terrain, loose, noise }=valley, wave=land.breaker, world={ ...terrain,land,loose };
const { list,source }=plantBreaker(wave,SEED);

// Hold one key from a point on the ground in the wave's own axes and note where the walker has been.
function walk([x,z],[tx,tz],{ seconds=45,fps=60,until=()=>false,yaw }={}) {
  const a=wave.world(x,z,{}), b=wave.world(tx,tz,{}), p={ x:a.x,z:a.z,yaw:Math.atan2(a.x-b.x,a.z-b.z),pitch:0,vx:0,vz:0,walked:0,bob:0,hp:100,maxHp:100 };
  p.y=loose.floor(a.x,a.z,world.height(a.x,a.z)+.2)+EYE;
  p.yaw=yaw ?? p.yaw;
  const feet=createFooting({ world,targets:[],obstacles:[],bruise({ damage }) { p.hp-=damage; } },{}), trail=[];
  for (let t=0;t<seconds;t+=1/fps) {
    feet.move(p,0,1,1/fps,false,false);
    const s=feet.state(), l=wave.local(p.x,p.z,{}), step={ t,mode:s.mode,x:l.x,z:l.z,y:p.y,turn:feet.lean(p)*deg,flight:s.wave?.flight,v:s.wave?.v };
    trail.push(step); if (until(step)) break;
  }
  return { trail,p,feet };
}

function fromShore(until,fps=30) {
  const {x,z,yaw}=trailStart('earth-wave'), local=wave.local(x,z);
  return walk([local.x,local.z],[0,0],{yaw,until,fps});
}

test('the valley is as it was outside the wave, and the way to the wave is open',()=>{
  for (let x=-260;x<=90;x+=6.1) for (let z=-640;z<=-270;z+=6.1) if (wave.within(x,z)<=-1) assert.equal(land.height(x,z),plain.land.height(x,z),`${x}, ${z}`);
  const s=trailStart('earth-wave'), to=terrain.constrain(s.x,s.z); assert.ok(hypot(to.x-s.x,to.z-s.z)<.01);
  assert.ok(wave.within(s.x,s.z)<-5);
});

test('holding forward carries a walker under the curl, over the ceiling and across the top',()=>{
  for (const [from,to,fps] of [[[0,30],[0,-60],60],[[-6,30],[-6,-60],60],[[4,30],[4,-60],24]]) {
    const { trail, p }=walk(from,to,{ fps,until:s=>s.z<-28 }), last=trail.at(-1);
    assert.ok(last.z<-28,`came out at ${last.x.toFixed(1)}, ${last.z.toFixed(1)}`);
    assert.ok(Math.max(...trail.map(s=>s.turn))>190,'hung upside down');
    assert.equal(p.hp,100);
    for (let i=1;i<trail.length;i++) assert.ok(abs(trail[i].turn-trail[i-1].turn)*fps<95,'the world turns gently');
  }
});

test('one key from the shore path takes the full turn, flies over the lip and returns to regular ground',()=>{
  const {trail,p}=fromShore(s=>s.t>12 && s.mode==='walk');
  assert.ok(trail.some(s=>s.turn>190));
  assert.ok(trail.some(s=>s.flight>.5));
  assert.equal(trail.at(-1).mode,'walk');
  assert.ok(trail.at(-1).z<-10);
  assert.equal(p.hp,100);
});

test('let go over the edge and land upright, step back off the top to fall safely to the meadow',()=>{
  const {p,feet,trail}=fromShore(s=>s.flight>.04);
  assert.ok(trail.at(-1).flight);
  const walked=p.walked;
  for(let i=0;i<240;i++) feet.move(p,0,0,1/60,false,false);
  assert.equal(p.walked,walked);
  assert.ok(!feet.state().wave.flight && feet.lean(p)<.001);
  const top=p.y;
  for(let i=0;i<360;i++) {
    feet.move(p,0,feet.state().mode==='wave' ? -1 : 0,1/60,false,false);
    assert.ok(feet.lean(p)<.001,'no second rotation while dropping');
  }
  assert.equal(feet.state().mode,'walk');
  assert.ok(p.y<top-26 && wave.within(p.x,p.z)<0);
  assert.equal(p.hp,100);
  const roost=worldSites.find(site=>site.id==='singlewing-jaw');
  assert.ok(hypot(p.x-roost.x,p.z-roost.z)>21,'outside the Singlewings’ patrol on landing');
  // The same edge approached from the far side.
  const back=walk([0,-32],[0,60],{until:s=>s.z>42 && s.mode==='walk'});
  assert.ok(back.trail.some(s=>s.mode==='air'));
  assert.ok(back.trail.at(-1).z>42);
  assert.equal(back.p.hp,100);
});

test('backtrack from the ceiling through the seam, or travel out mid-turn without carrying gravity',()=>{
  for(const [until,travel] of [[s=>s.turn>180,false],[s=>s.turn>180,true],[s=>s.flight>.25,true]]) {
    const {p,feet}=fromShore(until);
    assert.ok(feet.lean(p)>1);
    if(travel) {
      feet.release();
      assert.equal(feet.lean(p),0);
      Object.assign(p,trailStart('earth-wave'),{vx:0,vz:0});
      p.y=world.height(p.x,p.z)+EYE;
      feet.move(p,0,0,.03,false,false);
      assert.equal(feet.state().mode,'walk');
      assert.ok(!feet.state().wave);
    } else {
      for(let i=0;i<430;i++) feet.move(p,0,-1,1/30,false,false);
      assert.equal(feet.state().mode,'walk');
      assert.ok(wave.local(p.x,p.z).z>30,'walk all the way off the hill');
    }
    assert.equal(p.hp,100);
  }
});

test('whoever stands still stays where they are, whichever way is down',()=>{
  const { p, feet, trail }=walk([0,30],[0,-60],{ until:s=>s.turn>150 }); assert.ok(trail.at(-1).turn>150);
  for (let i=0;i<30;i++) feet.move(p,0,0,1/60,false,false);
  const at=[p.x,p.y,p.z]; for (let i=0;i<240;i++) feet.move(p,0,0,1/60,false,false);
  assert.ok(hypot(p.x-at[0],p.y-at[1],p.z-at[2])<.05);
});

test('the shore approach has room to stop upside down with clear sky and ground ahead',()=>{
  const {p,feet,trail}=fromShore(s=>s.v>.47);
  assert.ok(trail.at(-1).v>.47);
  for(let i=0;i<240;i++) feet.move(p,0,0,1/60,false,false);
  assert.ok(abs(feet.lean(p)-Math.PI)<.001 && !feet.state().wave.flight);
  assert.ok(p.y>land.height(p.x,p.z)+24);
  const eye=wave.local(p.x,p.z), a=-p.yaw-Math.PI/4;
  for(const slope of [.66,-.5]) for(let d=.1;d<12;d+=.1) {
    assert.ok(!wave.wave.solid(eye.x+Math.sin(a)*d,p.y+d*slope,eye.z+Math.cos(a)*d));
  }
  const {trail:through}=fromShore(s=>s.flight);
  assert.ok(through.at(-1).t-through.find(s=>s.v>.465).t>1,'time to let go before the turn');
});

test('the floating stones bob independently while roots fixed to the hill stay put',()=>{
  const group=new Group(), mat=new MeshLambertMaterial();
  const {drops,bob}=throwSpray({Q:{name:'low'},seed:SEED,noise,root:new Group(),mats:{bark:mat,rock:mat}},wave,group,mat);
  const rock=drops.geometry.attributes.position, roots=group.getObjectByName('breaker-roots').geometry.attributes.position;
  const original=rock.array.slice(), attached=roots.getY(0), tips=roots.getY(roots.count-1);
  bob(1);
  const offsets=Array.from({length:rock.count},(_,i)=>rock.getY(i)-original[3*i+1]);
  assert.ok(Math.max(...offsets)>.1 && Math.min(...offsets)<-.1);
  assert.ok(offsets.every(d=>abs(d)<.31));
  assert.equal(roots.getY(0),attached);
  assert.notEqual(roots.getY(roots.count-1),tips);
  const first=rock.array.slice();
  bob(3);
  assert.notEqual(rock.getY(0),first[1]);
  bob(1);
  assert.deepEqual(rock.array,first);
});

test('trees grow up from the crest and down from the ceiling, clear of the way over',()=>{
  const up=list.filter(t=>t.uy>.9), down=list.filter(t=>t.uy<-.8), side=list.filter(t=>abs(t.uy)<.5);
  assert.ok(up.length>=12 && down.length>=6 && side.length>=3,`${up.length} up, ${down.length} down, ${side.length} sideways`);
  for (const t of list) assert.ok(abs(t.x-aisle(t.v))>1.6,`${t.x}, ${t.v}`);
  const gold=list.filter((t,i)=>source.autumn[i]>.7);
  assert.ok(gold.some(t=>t.uy>.9 && t.v<.67) && gold.some(t=>t.uy<-.8 && t.v>.44));
  assert.ok(gold.length<list.length/2,'other trees keep the colour of the valley');
});

test('plants stand on the surface and follow it round',()=>{
  const g=sowBreaker(wave,noise,1); let r; while (!(r=g.next()).done); const all=[...r.value.values()].flat();
  assert.ok(all.length>9000);
  assert.ok(all.every(p=>p.matrix.every(Number.isFinite) && p.card.every(Number.isFinite)));
  assert.ok(all.filter(p=>p.matrix[5]<-.5*hypot(p.matrix[4],p.matrix[5],p.matrix[6])).length>600,'some hang');
  for(const name of ['anemone','raked-leaves']) {
    assert.ok(all.some(p=>p.name===name && p.matrix[5]<0 && p.luck<.38),name+' under the curl in Light mode');
  }
});

test('it is dry under the curl and wet on top and in front',()=>{
  const at=(x,y,z)=>{ const w=wave.world(x,z,{}); return wave.dry(w.x,land.height(w.x,w.z)+y,w.z); };
  assert.ok(at(0,1.7,18)); assert.ok(at(-6,6,20));
  assert.ok(!at(0,1.7,38)); assert.ok(!at(0,1.7,-26)); assert.ok(!at(0,36,20)); assert.ok(!wave.dry(BREAKER.x+90,-90,BREAKER.z));
});
