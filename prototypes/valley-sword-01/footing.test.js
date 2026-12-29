import test from 'node:test';
import assert from 'node:assert/strict';
import {Noise} from '../valley-01/util.js';
import {makeTerrain} from '../valley-01/terrain.js';
import {lowerTerrain} from './environment/terrain.js';
import {finish} from './environment/valley/land.js';
import {openValley} from './environment/valley/roam.js';
import {BRIDGE,FALLS,SLIDE} from './environment/valley/gorge.js';
import {looseStone} from './environment/valley/mineral.js';
import {place} from '../valley-01/util.js';
import {createFooting,EYE,fallen,toll} from './footing.js';
import {clearings,trailStart,worldSites} from './routes.js';
import {walker} from './trail.js';
import {createGear} from './sword/gear.js';
import {combat} from './sword/combat.js';
import {tracks} from '../../game/wildlife/pursuit.js';
import {createEncounter as prowlers} from '../../game/wildlife/thornprowler/index.js';

const noise=Noise(17653), {land,terrain,loose,solids}=finish(openValley(noise,lowerTerrain(makeTerrain(noise)),{beds:{clearings}}));
const world={...terrain,land,loose}, {hypot,max,min,sin,cos,PI}=Math;

function stand(x,z,yaw=0,y=loose.floor(x,z,world.height(x,z))) {
  const p={x,z,yaw,pitch:0,y:y+EYE,vx:0,vz:0,walked:0,bob:0,hp:100,maxHp:100}, heard=[];
  const ctx={world,targets:[],obstacles:[],bruise({damage}) { p.hp=max(0,p.hp-damage); }};
  const felt=Object.fromEntries(['land','plunge','climb','jump'].map(name=>[name,what=>heard.push([name,what])]));
  const footing=createFooting(ctx,felt);
  footing.move(p,0,0,1/90,false,false);
  return {p,ctx,footing,heard,feet:()=>footing.state().feet,mode:()=>footing.state().mode,
    go(seconds,forward=1,side=0,fps=60,until) {
      for(let t=0;t<seconds;t+=1/fps) { footing.move(p,side,forward,1/fps,false,false); if(until?.()) return t; }
    }};
}

test('three metres are a jump, ten cost half a life and seventeen are the end',()=>{
  assert.equal(toll(3),0);
  assert.ok(toll(10)>=45 && toll(10)<=55);
  assert.ok(toll(18)>=100);
  assert.ok(toll(21,3)<30,'deep water catches a fall from the bridge');
  for(let h=0,last=0;h<40;h+=.5) { assert.ok(toll(h)>=last && toll(h,2)<=toll(h)); last=toll(h); }
  assert.ok(Math.abs(fallen(Math.sqrt(2*13*7))-7)<1e-9);
});

test('open ground carries the walker exactly as it did, at any frame rate',()=>{
  for(const id of ['overlook','shelves','snow-pass','bones']) {
    const start=trailStart(id);
    for(const fps of [20,60]) for(let k=0;k<6;k++) {
      const yaw=(start.yaw??0)+k*PI/3, a=stand(start.x,start.z,yaw), b=stand(start.x,start.z,yaw), old=walker(world,[],[]);
      a.p.y=b.p.y=world.height(start.x,start.z)+EYE;
      for(let i=0;i<fps;i++) {
        // Only as long as the old walk keeps to the open, where neither feels an edge.
        old(b.p,0,1,1/fps,false,true);
        if(!loose.beaten(b.p.x,b.p.z) || Math.abs(loose.floor(b.p.x,b.p.z,b.p.y-EYE)-world.height(b.p.x,b.p.z))>.01) break;
        a.footing.move(a.p,0,1,1/fps,false,true);
        if(a.mode()!=='walk') break;
        assert.ok(hypot(a.p.x-b.p.x,a.p.z-b.p.z)<.02,`${id} ${k} ${fps}: ${hypot(a.p.x-b.p.x,a.p.z-b.p.z)}`);
        assert.ok(Math.abs(a.p.y-b.p.y)<.05,`${id} ${k} ${fps}: ${a.p.y-b.p.y}`);
      }
    }
  }
});

test('landing after flight puts the feet back on the same ground',()=>{
  const {x,z}=trailStart('overlook'), w=stand(x,z);
  w.go(.5,0);
  const y=w.p.y;
  w.p.y=y+30; w.p.x+=9;                    // the plane, or anything else that moves the walker
  w.p.y=world.height(w.p.x,w.p.z)+EYE;
  w.go(.1,0);
  assert.equal(w.p.y,world.height(w.p.x,w.p.z)+EYE);
  assert.equal(w.mode(),'walk');
  assert.equal(w.p.hp,100);
});

test('a low shelf is a step down, a high one hurts, and nothing holds the walker back',()=>{
  const low=stand(-99.17,-339.25,4.33), from=low.feet();
  low.go(2);
  assert.ok(from-low.feet()>2,'went over the edge');
  assert.equal(low.p.hp,100);
  const high=stand(-301.2,-606.29,.4), top=high.feet();
  high.go(3);
  assert.ok(top-high.feet()>8,'went over the edge');
  assert.ok(high.p.hp<80 && high.p.hp>30,`${high.p.hp} left`);
  assert.equal(high.heard.filter(([name,{damage}])=>name==='land' && damage>0).length,1);
});

test('Milkweed glides automatically off the same high shelf without a toll',()=>{
  const w=stand(-301.2,-606.29,.4), top=w.feet();
  w.ctx.gear=createGear();
  w.ctx.gear.take('sword'); w.ctx.gear.take('milkweed');
  let worst=0;
  w.go(6,1,0,60,()=>{worst=min(worst,w.footing.state().vy);});
  assert.ok(top-w.feet()>8);
  assert.equal(worst,-3.2);
  assert.equal(w.p.hp,100);
});

test('a running Hare leaps one third higher and carries the gust until a turn or a hit',()=>{
  const w=stand(-79,-176), {p,ctx,footing}=w;
  const gear=ctx.gear=createGear();
  for(const id of ['sword','tailwind','hare']) gear.take(id);
  const sword=combat({...ctx,player:p,fullWorld:true});
  w.go(1.95);
  assert.ok(gear.gust<2 && -p.vz<5.11);
  w.go(.5);
  assert.ok(gear.gust===2 && -p.vz>6.1);
  const before=w.feet();
  footing.jump();
  w.go(.42);
  assert.ok(Math.abs(w.feet()-before-1.2)<.04);
  assert.ok(-p.vz>6.1);
  w.go(.6); assert.equal(gear.gust,2);
  p.yaw=PI/2; w.go(.1);
  assert.ok(gear.gust<.2);
  gear.gust=2;
  sword.hurt({damage:1,x:p.x,z:p.z-1});
  assert.equal(gear.gust,0);
});

test('Ghost Hare can jump past the cave pack in silence, but walking at the sentry or switching to Ember gives you away',async()=>{
  const site=worldSites.find(s=>s.id==='thornprowler-cave').ground(world.height);
  for(const [x,active,alert] of [[-79,0,false],[-81,0,true],[-79,1,true]]) {
    const {ctx,p,footing}=stand(x,-176);
    Object.assign(ctx,world,{player:p,gear:createGear({read:()=>JSON.stringify({trial:true,sword:true})}),
      footing,quality:'phone',fullWorld:true,hostile:()=>true,clearPath:()=>true,hurt:e=>sword.hurt(e)});
    for(const id of ['tailwind','hare','moss','flame']) ctx.gear.take(id);
    ctx.gear.choose(active);
    ctx.tracks=tracks(ctx);
    const actor=prowlers(ctx,site);
    await actor.ready;
    ctx.targets.push(...actor.targets);
    const sword=combat(ctx);
    actor.reset();
    let jumped=false,noticed=false;
    for(let i=0;i<165;i++) {
      if(!jumped && p.z< -198) {footing.jump();jumped=true;}
      footing.move(p,0,1,1/30,false,false);
      sword.update(1/30,false); ctx.tracks.update(1/30,false);
      if(i===40) assert.equal(ctx.tracks.noise,active?3.2:1.6);
      if(footing.landing && !active) assert.equal(ctx.tracks.noise,0);
      actor.update(1/30);
      noticed||=actor.state().engaged;
    }
    assert.equal(noticed,alert);
    if(!alert) {assert.equal(p.hp,100);assert.ok(p.z< -202);}
    actor.dispose();
  }
});

test('a rock face higher than the walker is closed, until somebody has fallen down it',()=>{
  const w=stand(-99.17,-339.25,4.33), top=w.feet();
  w.go(1.6); w.go(.6,0);
  const {x,z}=w.p, back=w.p.yaw+PI;
  assert.ok(w.feet()<top-2);
  assert.equal(w.footing.state().astray,true);
  w.p.yaw=back; w.go(6,1,0,60,()=>w.mode()==='walk' && w.feet()>top-1);
  assert.ok(w.heard.some(([name])=>name==='climb'));
  assert.ok(Math.abs(w.feet()-top)<1,'back on the shelf');
  // The same face, met on a walk.
  const again=stand(x,z,back);
  again.go(3);
  assert.equal(again.heard.length,0);
  assert.ok(again.feet()<top-2);
});

test('off the log bridge into the river, and out through the cleft',()=>{
  const w=stand(BRIDGE.x,BRIDGE.z,-PI/2,BRIDGE.y);
  assert.ok(Math.abs(w.feet()-BRIDGE.y)<.01,'on the trunk');
  w.go(6,1,0,60,()=>w.mode()==='swim');
  assert.ok(w.p.hp>60 && w.p.hp<95,`${w.p.hp} left`);
  assert.ok(w.feet()<FALLS.pool);
  const t=w.go(30,1,0,60,()=>w.p.x>SLIDE.head+1);
  assert.ok(t,`stopped at ${w.p.x.toFixed(1)}, ${w.p.z.toFixed(1)}`);
  assert.ok(Math.abs(w.feet()-world.height(w.p.x,w.p.z))<.5);
});

test('cliffs all over the valley can be walked off, and every fall ends on ground that can be left',()=>{
  let seed=11, over=0, dead=0, tried=0;
  const R=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let n=0;n<300000 && tried<70;n++) {
    const x=-600+1200*R(), z=-1440+1330*R(), yaw=R()*2*PI, dx=-sin(yaw), dz=-cos(yaw);
    if(!loose.beaten(x,z) || land.trail(x,z).d>25 || solids.hits(x,z,.5)) continue;
    const y=loose.floor(x,z,world.height(x,z)), drop=y-loose.floor(x+dx*5,z+dz*5,y);
    if(drop<5 || loose.level(x+dx*5,z+dz*5)>y-drop+.5 || Math.abs(loose.floor(x+dx*.5,z+dz*.5,y)-y)>.6) continue;
    tried++;
    const w=stand(x,z,yaw,y);
    w.p.hp=1e6;
    w.go(5);
    for(let i=0;i<10 && w.mode()!=='walk';i++) w.go(1,0);
    if(y-w.feet()>3) over++;
    if(w.p.hp<1e6-99) dead++;
    assert.ok([w.p.x,w.p.y,w.p.z,w.feet()].every(Number.isFinite));
    assert.ok(['walk','swim'].includes(w.mode()),`${w.mode()} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    assert.ok(w.feet()>=loose.soil(w.p.x,w.p.z)-.02,'never under the ground');
  }
  assert.ok(tried>=50,`${tried} found`);
  assert.ok(over>tried*.85,`${over} of ${tried} went over`);
  assert.ok(dead<tried*.35,`${dead} of ${tried} were deadly`);
});

// A loose stone on the flat trail by the overlook, as wide and as high as asked.
const flat=trailStart('overlook'), stone=looseStone(noise,5,13,0);
function boulder(x,z,r,h) {
  const seat=place(x,world.height(x,z)-.1*h,z,0,r,null,0,h,r).toArray(new Float32Array(16));
  land.holds.stone(stone,seat);
  solids.add(x,z,r*.86);
  land.holds.claim(solids.all);
  return land.holds.under(x,z,1e4)-world.height(x,z);
}
let row=0;
// Each test has its own piece of level ground, with the stone three metres ahead.
function approach(r,h) {
  for(;;row++) {
    const x=flat.x+(row%9-4)*2.5, z=flat.z-Math.floor(row/9)*7, y=world.height(x,z);
    if([0,1,2,3,4,5].every(d=>loose.beaten(x,z-d) && Math.abs(world.height(x,z-d)-y)<.35) && !solids.hits(x,z-3,3.4) && !solids.hits(x,z,1)) break;
    assert.ok(row<400,'level ground');
  }
  const x=flat.x+(row%9-4)*2.5, z=flat.z-Math.floor(row/9)*7, top=boulder(x,z-3,r,h), w=stand(x,z,0);
  row+=2;
  return {...w,x,z:z-3,top,over:()=>w.feet()-world.height(w.p.x,w.p.z)};
}

test('a stone up to the height of the walker is climbed by walking at it',()=>{
  for(const [r,h,low] of [[.7,.75,true],[1,.95,true],[1.1,1.3,false],[1.3,1.7,false]]) for(const fps of [20,60]) {
    const w=approach(r,h);
    let highest=0, sudden=0, y=w.p.y;
    w.go(3,1,0,fps,()=>{ highest=max(highest,w.over()); sudden=max(sudden,Math.abs(w.p.y-y)*fps); y=w.p.y; return w.p.z<w.z+.1 && w.mode()==='walk'; });
    assert.ok(highest>w.top-.25,`${r} ${h}: ${highest.toFixed(2)} of ${w.top.toFixed(2)}`);
    assert.equal(w.heard.filter(([name])=>name==='climb').length,1,`${r} ${h}`);
    assert.ok(sudden<8,`the eyes move at ${sudden.toFixed(1)} m/s`);
    assert.equal(w.p.hp,100);
    assert.equal(low,w.heard.find(([name])=>name==='climb')[1]<.95);
    w.go(3);
    assert.ok(w.over()<.05 && w.p.z<w.z-1,'and down on the other side');
  }
});

test('a taller stone is walked round, and nobody climbs backwards, sideways or in passing',()=>{
  const tall=approach(.75,4);
  tall.go(3);
  assert.equal(tall.heard.filter(([name])=>name==='climb').length,0);
  assert.ok(tall.over()<.3);
  const back=approach(1,1);
  back.p.yaw=PI; back.go(3,-1);
  assert.equal(back.heard.length,0,'backwards');
  const past=approach(1,1);
  past.p.x+=1.25; past.go(2);
  assert.equal(past.heard.length,0,'past it');
  assert.ok(past.p.z<past.z-2);
});

test('Hare catches a ledge higher than a walker can normally reach',()=>{
  const w=approach(1.1,2.4);
  w.ctx.gear=createGear();
  w.ctx.gear.take('sword'); w.ctx.gear.take('hare');
  w.go(3,1,0,60,()=>w.over()>1.9);
  assert.ok(w.over()>1.9);
});

test('the jump key leaves the ground once, and means the edge when there is one',()=>{
  const w=approach(1.1,1.3), start=w.p.z;
  w.footing.jump();
  let peak=0;
  w.go(.4,0,0,60,()=>{ peak=max(peak,w.over()); });
  assert.ok(peak>.75 && peak<1.05,`${peak.toFixed(2)} m`);
  w.footing.jump(); // still in the air
  w.go(.5,0);
  assert.equal(w.mode(),'walk');
  assert.ok(w.over()<.02 && Math.abs(w.p.z-start)<.2);
  assert.equal(w.p.hp,100);
  assert.deepEqual(w.heard.map(([name])=>name),['jump','land']);
  w.go(3,1,0,60,()=>w.p.z<w.z+1.9);
  w.go(.3,0); w.footing.jump(); w.go(1.2,0);
  assert.equal(w.heard.at(-1)[0],'climb');
  assert.ok(w.over()>w.top-.3);
});
