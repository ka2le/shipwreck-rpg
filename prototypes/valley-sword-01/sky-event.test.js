import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Matrix4,Scene,Vector3} from 'three';
import {SPAWN} from '../valley-01/layout.js';
import {makeTerrain} from '../valley-01/terrain.js';
import {Noise} from '../valley-01/util.js';
import {lowerTerrain} from '../living-grove-01/landscape/terrain.js';
import {createRace} from './loot/race.js';
import {createSkyEvent} from './sky-event.js';
import {createDebris} from './sky-debris.js';
import {groundPoint,remains,clearPath} from './trail.js';
import {CAVE} from './environment/valley/gorge.js';
import {fairyRing} from './finds/fairy-ring.js';
import {inwardStep,STEP_TIME} from './finds/ring-step.js';
import {createGear} from './sword/gear.js';
import {walkStep} from './walk-step.js';

globalThis.document ??= {createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

function setup() {
  const terrain=lowerTerrain(makeTerrain(Noise(17653)));
  const player={...SPAWN,vx:0,vz:0,hp:100};
  const carrion=remains.map(site=>groundPoint(terrain,site));
  const world={shocks:[],bakes:0,
    avoidDebris(points) {
      this.alerts=points;
      if(points.some(p=>p.eta===0)) this.hit=true;
    },
    overcast(x,z,density,wind) { this.weather={density,wind}; },
    shock(x,z,force) { this.shocks.push({x,z,force}); },
    rebakeShadows() { this.bakes++; }};
  const hits=[], dropped=[];
  const ctx={player,world,renderer:{toneMappingExposure:1.05},
    scene:new Scene(),terrain,targets:[],obstacles:[],shared:{uNoise:{value:null}},
    height:terrain.height,constrain:terrain.constrain,carrion,
    clearPath:(...p)=>clearPath(terrain,...p),
    hurt(hit) { hits.push(hit); return 'hit'; },
    drops:{drop:(id,spot)=>dropped.push({id,...spot})}};
  player.y=ctx.height(player.x,player.z)+1.62;
  return {...ctx,ctx,hits,dropped};
}
function walk() {
  const made=setup(), {ctx}=made;
  delete ctx.drops;
  const sky=ctx.sky=createSkyEvent(ctx);
  const race=createRace(ctx,undefined,701);
  sky.reset();
  function run(seconds,each) {
    for(let i=0;i<Math.round(30*seconds);i++) {
      each?.();
      sky.update(1/30);
      race.update(1/30);
    }
  }
  return {...made,sky,race,run};
}

test('only the next storm offers a reachable circle and crossing spends its ready recipes once',()=>{
  const {ctx,player,run,sky}=walk();
  let saved=null;
  const gear=ctx.gear=createGear({save:text=>{saved=text;}});
  ctx.sword={call(){},sound(){},quake(){}};
  const ring=ctx.ring=fairyRing(ctx);
  ring.reset();
  Object.assign(player,{scale:1,steady:true});
  gear.take('sword');
  for(let i=0;i<5;i++) {gear.gather('rat');gear.gather('barkjaw');}
  run(18.9);
  assert.equal(ring.state().spot,null);
  run(.3);
  const {spot,ready}=ring.state();
  assert.deepEqual(ready,['fang']);
  assert.ok(gap(spot,player)>3 && gap(spot,player)<10);
  assert.ok(ctx.clearPath(player.x,player.z,spot.x,spot.z));
  assert.equal(sky.clear(spot.x,spot.z),false,'wreckage cannot bury it');
  for(let i=0;i<5;i++) gear.gather('thornprowler');
  Object.assign(player,spot,{y:spot.y+1.62,debugFlight:true});
  ring.update(.1);
  assert.equal(gear.edge,0);
  player.debugFlight=false;
  for(let i=0;i<200;i++) ring.update(1/30);
  assert.equal(gear.edge,4);
  assert.equal(gear.stock.barkjaw,0);
  assert.deepEqual(gear.ready(),['briar']);
  ring.storm();
  const missed=ring.state().spot;
  assert.ok(missed);
  ring.reset();
  assert.deepEqual(createGear({read:()=>saved}).ready(),['briar']);
  Object.assign(player,SPAWN,{y:ctx.height(SPAWN.x,SPAWN.z)+1.62,steady:false});
  ring.storm();
  assert.equal(ring.state().spot,null,'do not grow on a falling player');
  player.steady=true;
  ring.update(.05);
  const later=ring.state().spot;
  assert.ok(later);
  Object.assign(player,later,{y:later.y+1.62});
  ring.update(.05);
  assert.equal(gear.slots.filter(Boolean).length,3);
  assert.equal(gear.edge,4);
  assert.deepEqual(gear.ready(),[]);
  for(let i=0;i<200;i++) ring.update(1/30);
  ring.storm();
  assert.equal(ring.state().spot,null);
  ring.dispose();
  sky.dispose();
});

test('one protected step into a fairy ring leaves five whole seconds to turn at full speed before walking resumes',()=>{
  for(const fps of [30,60,120]) {
    const {ctx,player,sky}=walk();
    const gear=ctx.gear=createGear();
    const ring=ctx.ring=fairyRing(ctx);
    ctx.sword={call(){},sound(){},timeStep:t=>t};
    Object.assign(player,{scale:1,steady:true,bob:.008,walked:0});
    let steps=0,stops=0,turn=0,forges=0;
    ctx.footing={release(){stops++;}};
    gear.take('sword');
    for(let i=0;i<5;i++) for(const id of ['rat','thornprowler','barkjaw']) gear.gather(id);
    gear.watch((_,event)=>{
      if(event.type==='forge') {
        assert.ok(ring.safe,'even the spending step is protected');
        forges++;
      }
    });
    ring.storm();
    const {spot}=ring.state();
    const input={move(dt) {
      turn+=dt;
      player.yaw+=dt;
      player.pitch-=dt/4;
      return [1,1];
    }};
    ctx.wonders={move(p){
      steps++;
      const z=spot.z+1.56;
      Object.assign(p,{x:spot.x,z,y:ctx.height(spot.x,z)+1.62,walked:steps,vx:3,vz:-4});
    }};
    const step=()=>walkStep(ctx,1/fps,input,true,1);
    step();
    const {yaw,pitch}=player;
    assert.ok(ring.safe && ring.locked && ring.stepping);
    assert.equal(ring.remaining,5);
    assert.deepEqual([steps,stops,gear.edge,gear.opened.size],[1,1,4,2]);
    ring.storm(); // A second notification cannot restart the ceremony.
    const frozen=ring.state();
    ring.update(0);
    assert.deepEqual(ring.state(),frozen);
    let lastRate=1,d=gap(player,spot);
    const strideFrames=Math.ceil(STEP_TIME*fps);
    for(let i=0;i<strideFrames;i++) {
      step();
      assert.ok(Math.abs(lastRate-ring.rate)<.22,'ease in');
      lastRate=ring.rate;
      assert.ok(ring.safe && ring.locked);
      assert.ok(gap(player,spot)<d && gap(player,spot)>.6);
      d=gap(player,spot);
    }
    assert.ok(!ring.stepping && Math.abs(d-.62)<1e-6);
    const {x,y,z,walked}=player;
    assert.equal(y,ctx.height(x,z)+1.62);
    assert.equal(player.bob,0);
    assert.ok(Math.abs(walked-1.94)<1e-6);
    let worldTime=0;
    for(let i=0;i<5*fps-1;i++) {
      const before=ring.progress;
      worldTime+=step();
      assert.ok(ring.locked && ring.safe && !ring.stepping);
      assert.ok(ring.progress>before && Math.abs(ring.remaining-5*(1-ring.progress))<1e-6);
      assert.ok(Math.abs(ring.rate-.08)<1e-8);
      // Resolve an external body push after movement but before rendering.
      player.x+=3;
      player.y+=.4;
      player.z-=2;
      player.vx=2;
      ring.hold();
      assert.deepEqual([player.x,player.y,player.z,player.vx,player.vz,player.walked],[x,y,z,0,0,walked]);
    }
    const elapsed=(strideFrames+5*fps-1)/fps;
    assert.ok(Math.abs(player.yaw-yaw-elapsed)<1e-6 && Math.abs(player.pitch-pitch+elapsed/4)<1e-6);
    assert.ok(turn>5 && Math.abs(worldTime-.08*(5-1/fps))<1e-6);
    assert.equal(steps,1);
    step();
    assert.ok(!ring.locked && ring.safe && ring.remaining===0 && ring.progress===0);
    for(let i=0;i<fps*.97;i++) {
      step();
      assert.ok(ring.safe && steps>1,'movement returns before enemies can hit');
      assert.ok(Math.abs(lastRate-ring.rate)<.17,'ease out');
      lastRate=ring.rate;
    }
    assert.equal(ring.rate,1);
    for(let i=0;i<fps*.1;i++) step();
    assert.ok(!ring.safe && !ring.locked);
    assert.equal(forges,1);
    assert.equal(ring.state().spot,null);
    ring.dispose();
    sky.dispose();
  }
});

test('the fairy ring follows the ground, stops shy of hazards and cannot carry the walker past the centre',()=>{
  const floor=(x,z)=>2+.52*x-.21*z;
  for(const angle of [0,.37,Math.PI/2,Math.PI,-1.23]) for(const d of [0,.33,1.58]) {
    const x=d*Math.cos(angle),z=d*Math.sin(angle);
    const player={x,y:floor(x,z)+1.85,z,yaw:angle,vx:5,vz:0};
    const ctx={player,targets:[],obstacles:[],terrain:{pond:()=>1},world:{loose:{
      floor,fit:(x,z)=>({x,z}),free:()=>true
    }}};
    const spot={x:0,z:0};
    const {anchor,advance}=inwardStep(ctx,spot);
    let last=d;
    for(let i=1;i<=38;i++) {
      player.yaw+=.8;
      advance(i/100);
      assert.ok(gap(anchor,spot)<=last+1e-8 && anchor.x*x+anchor.z*z>=-1e-8);
      assert.ok(anchor.y>=floor(anchor.x,anchor.z)+1.62);
      last=gap(anchor,spot);
    }
    assert.ok(Math.abs(last-Math.max(0,d-.94))<1e-6);
    assert.equal(anchor.y,floor(anchor.x,anchor.z)+1.62);
    assert.equal(anchor.bob,0);
  }
  for(const hazard of ['wall','drop','roof','pool','body']) {
    const player={x:0,z:0,y:1.62,vx:5};
    const blocked=x=>x>.41 && x<.48;
    const ctx={player,targets:[],obstacles:[],terrain:{pond:x=>hazard==='pool' && blocked(x) ? 0 : 1},world:{loose:{
      floor:x=>hazard==='drop' && blocked(x) ? -3 : 0,
      fit:(x,z)=>hazard==='wall' && blocked(x) ? null : {x,z},
      free:x=>!(hazard==='roof' && blocked(x))
    }}};
    const {anchor,advance}=inwardStep(ctx,{x:1.6,z:0});
    advance(.04);
    if(hazard==='body') ctx.targets.push({x:.9,z:0,bodyRadius:.22,hp:3});
    advance(.17);
    advance(1);
    assert.ok(anchor.x>.36 && anchor.x<=.41,hazard);
  }
});

test('leaving during the lift clears every restraint and keeps exactly the paid upgrade',()=>{
  const {ctx,player,sky}=walk();
  let saved;
  const gear=ctx.gear=createGear({save:s=>{saved=s;}});
  const ring=ctx.ring=fairyRing(ctx);
  ctx.sword={call(){},sound(){}};
  Object.assign(player,{scale:1,steady:true});
  gear.take('sword');
  for(let i=0;i<4;i++) gear.gather('vent');
  ring.storm();
  const {spot}=ring.state();
  Object.assign(player,spot,{y:spot.y+1.62});
  ring.update(.02);
  ring.update(.7);
  assert.ok(ring.safe && ring.rate<.1);
  ring.reset();
  player.x+=50;
  ring.hold();
  assert.equal(player.x,spot.x+50);
  assert.ok(!ring.safe && !ring.locked && ring.rate===1);
  const restored=createGear({read:()=>saved});
  assert.deepEqual([...restored.opened],['shell']);
  assert.equal(restored.stock.vent,0);
  assert.deepEqual(restored.forge(),[]);
  ring.dispose();
  sky.dispose();
});

test('a passing sight delays the next shower and a fresh walk restores the opening',()=>{
  const {sky,run}=walk();
  sky.defer(40);
  run(39);
  assert.equal(sky.approach(),false);
  assert.equal(sky.raging,false);
  run(2);
  assert.equal(sky.raging,true);
  sky.reset();
  sky.defer(40);
  sky.reset();
  run(18.9);
  assert.equal(sky.raging,false);
  run(.2);
  assert.equal(sky.raging,true);
  sky.dispose();
});

test('storms leave several minutes between showers, even if the mole cannot find a landing',()=>{
  const {sky,run}=walk();
  const until=time=>run(time-sky.state().elapsed);
  until(19+259.9);
  assert.equal(sky.approach(),false);
  until(286);
  assert.equal(sky.state().showers,1);
  until(417);
  assert.equal(sky.state().showers,2);
  until(592);
  assert.equal(sky.state().showers,2);
  until(998);
  assert.equal(sky.state().showers,3);
  sky.dispose();
});

test('the cave excludes falling debris and treasure but leaves the approach open',()=>{
  const {sky}=walk();
  assert.equal(sky.clear(CAVE.x,CAVE.z),false);
  assert.equal(sky.clear(CAVE.x,CAVE.z+8),true);
  sky.dispose();
});

test('the sky darkens, the wind rises and wreckage comes down all around, and then it clears',()=>{
  const {sky,run,carrion,scene,player,world,renderer,obstacles,terrain}=walk();
  const permanent=[...carrion];
  run(18.9);
  assert.equal(sky.state().eye,null);
  run(1.4);
  assert.ok(sky.state().darkness>0 && sky.state().rain<.1);
  assert.ok(sky.state().drops.every(d=>!d.landed));
  const from=sky.state().eye;
  run(1.9);
  const airborne=sky.state().drops.find(d=>!d.landed && d.eta>1);
  assert.ok(airborne.position[1]>airborne.site.y+5);
  assert.notDeepEqual(sky.state().eye,from);
  assert.deepEqual(carrion,permanent);
  run(1.4);
  assert.ok(sky.state().rain>.9 && world.weather.density>.9 && world.weather.wind>1);
  assert.ok(world.alerts.length<=8 && world.alerts.length>0);
  assert.ok(world.alerts.every(p=>p.radius>0 && p.eta>=0 && Number.isFinite(p.x+p.z)));
  assert.ok(renderer.toneMappingExposure<.75);
  sky.clearForecast();
  assert.deepEqual(world.alerts,[]);
  const paused=sky.state();
  player.hp=0;
  run(1.5);
  assert.deepEqual(sky.state(),paused);
  player.hp=100;
  run(5.6);
  const lying=sky.state().drops, many=kind=>lying.filter(d=>d.kind===kind).length;
  assert.ok(world.hit && lying.every(d=>d.landed));
  assert.ok(many('fish')>=5 && many('plank')>=8 && many('mast')===1);
  for(const {site,heavy,position} of lying) {
    assert.ok(Math.abs(position[1]-site.y)<.2);
    assert.ok(gap(terrain.constrain(site.x,site.z),site)<.04);
    assert.ok(!heavy || gap(site,player)>10);
  }
  // Something as large as a mast stands in the way and is felt far around.
  assert.equal(obstacles.length,1);
  assert.equal(world.shocks.length,1);
  assert.ok(world.bakes>=1);
  run(4.4);
  // Every fish is a meal for somebody.
  const fresh=carrion.slice(permanent.length);
  assert.equal(fresh.length,many('fish'));
  assert.ok(fresh.every(site=>site.fallen && site.left===1));
  // It lies on the ground and not half inside it, and so do its bones.
  const above=(name,site)=>{
    let y=null;
    scene.traverse(o=>{ if(o.name!==name) return; for(let i=0;i<o.count;i++) { const m=new Matrix4(); o.getMatrixAt(i,m); const [x,h,z]=m.elements.slice(12,15); if(m.determinant() && Math.hypot(x-site.x,z-site.z)<.1) y=h-site.y; } });
    return y;
  };
  for(const {kind,site} of lying) if(kind==='fish' || kind==='plank') {
    const [least,most]=kind==='fish' ? [.06,.17] : [.02,.09], y=above(kind==='fish' ? 'Silverfish' : 'plank',site);
    assert.ok(y>least && y<most,kind+' '+y);
  }
  fresh[0].left=0;
  run(.1);
  assert.ok(above('Silverfish',fresh[0])>.01);
  assert.equal(carrion.includes(fresh[0]),false);
  assert.equal(sky.state().eye,null);
  assert.equal(sky.state().rain,0);
  assert.equal(renderer.toneMappingExposure,1.05);
  assert.equal(world.weather.density,0);
  assert.deepEqual(world.alerts,[]);
  sky.reset();
  assert.deepEqual(carrion,permanent);
  assert.equal(obstacles.length,0);
  run(34);
  assert.ok(carrion.length>permanent.length);
  sky.dispose();
  assert.deepEqual(carrion,permanent);
  assert.equal(scene.children.length,0);
});

test('the first storm spares whoever stands still, and a later one can be stepped out of',()=>{
  const {sky,race,run,player,hits,world,terrain}=walk();
  for(let i=0;i<5;i++) { sky.reset(); race.reset(); run(34); }
  assert.deepEqual(hits,[]);
  const later=each=>{
    const before=hits.length;
    for(let i=0;i<8;i++) {
      Object.assign(player,{...SPAWN,vx:0,vz:0,hp:100});
      sky.reset(); race.reset(); run(.1); sky.approach(false); run(19,each);
    }
    return hits.length-before;
  };
  const still=later();
  assert.ok(still>=5,'only '+still+' hits');
  assert.ok(hits.every(h=>h.source==='storm' && h.damage>0));
  // Shadows on the ground tell in time where not to be.
  const dodged=later(()=>{
    const soon=world.alerts.filter(p=>p.eta<1.6);
    if(!soon.some(p=>gap(p,player)<p.radius+.9)) return;
    let best=null;
    for(let a=0;a<6.28;a+=.39) {
      const x=player.x+.17*Math.cos(a), z=player.z+.17*Math.sin(a), spot=terrain.constrain(x,z);
      const room=Math.min(...soon.map(p=>gap(p,spot)-p.radius));
      if(!best || room>best.room) best={...spot,room};
    }
    Object.assign(player,{x:best.x,z:best.z,y:terrain.height(best.x,best.z)+1.62});
  });
  assert.ok(dodged<=1 && dodged<still/4,dodged+' of '+still);
  sky.dispose();
});

function shower() {
  const made=setup(), root=new Group(), debris=createDebris(made.ctx,root,()=>{});
  debris.reset(11);
  const run=seconds=>{ for(let i=0;i<Math.round(60*seconds);i++) debris.update(1/60,0); };
  const above=(x,z)=>new Vector3(x+5,made.ctx.height(x,z)+40,z);
  const put=(kind,how)=>debris.release(kind,above,{eta:1,ahead:true,from:4,to:9,...how});
  return {...made,debris,run,put};
}

test('one cut opens a chest, and what it held flies out',()=>{
  const {debris,run,put,targets,dropped}=shower();
  put('chest',{contents:['crown','potion']});
  run(.9);
  assert.equal(targets.length,0);
  run(.4);
  const [chest]=targets;
  assert.ok(chest.prop && chest.hp===1 && !chest.engaged && chest.bodyRadius>0);
  assert.equal(chest.hit({dx:1,dz:0,damage:20}),'hit');
  assert.equal(chest.hit({dx:1,dz:0,damage:20}),'miss');
  assert.deepEqual(dropped.map(d=>d.id),['crown','potion']);
  assert.ok(dropped.every(d=>gap(d,chest)<1.4));
  run(.6);
  assert.deepEqual([targets.length,debris.state().length],[0,0]);
});

test('a fish that fell is there until the last bite, and its bones a while longer',()=>{
  const {debris,run,put,carrion,player}=shower();
  const before=carrion.length;
  put('fish');
  run(2);
  assert.equal(carrion.length,before); // it still beats its tail
  run(3);
  const meal=carrion.at(-1);
  assert.ok(meal.fallen && meal.left===1);
  meal.left=.4;
  run(.1);
  assert.equal(debris.state()[0].left,.4);
  assert.ok(carrion.includes(meal));
  meal.left=0;
  run(.1);
  assert.equal(carrion.length,before);
  assert.equal(debris.state().length,1);
  player.x+=70;
  run(56);
  assert.equal(debris.state().length,0);
});

test('no storm interrupts combat, then the same trinket falls, lands and can be claimed once',()=>{
  const {sky,race,run,targets,player,terrain}=walk();
  targets.push({x:40,z:40,engaged:true,hp:1});
  run(400); // Delay both the opening and the first race.
  assert.equal(sky.state().showers,0);
  targets[0].engaged=false;
  run(20);
  assert.equal(sky.state().showers,1);
  // Walk past the first debris to give the mole a patch of open trail.
  Object.assign(player,{z:14,y:terrain.height(player.x,14)+1.62});
  run(242);
  assert.equal(sky.state().showers,1);
  assert.equal(race.item,null);
  for(let i=0;i<190 && !race.item;i++) run(.1);
  assert.ok(race.item);
  assert.ok(race.item.source.y>race.item.y+12);
  assert.ok(sky.state().showers>=2 && sky.state().drops.length>=2);
  const {showers}=sky.state(), {stolen}=race.state();
  Object.assign(player,{x:race.item.x,z:race.item.z});
  run(.6);
  assert.equal(race.state().collected,0);
  run(2);
  assert.equal(race.state().collected,1);
  run(40);
  assert.equal(sky.state().showers,showers);
  assert.equal(race.state().stolen,stolen);
  sky.dispose();
});

test('no wreckage comes down on the mole or on what it is after',()=>{
  const {ctx,debris,player}=shower();
  const item={x:player.x,z:player.z-3.6,site:{x:player.x+.5,z:player.z-3.9}}, mole={x:player.x+.5,z:player.z-3.9};
  const above=(x,z)=>new Vector3(x,player.y+40,z);
  function round(race) {
    let nearest=Infinity, landed=0;
    ctx.race=race;
    for(let seed=0;seed<40;seed++) {
      debris.reset(seed);
      for(const kind of ['plank','fish','barrel','crate','chest']) for(const how of [{ahead:true,from:2.7,to:5.5},{aim:true}]) {
        const piece=debris.release(kind,above,{eta:2,...how});
        if(!piece) continue;
        landed++;
        for(const spot of [item,item.site,mole]) nearest=Math.min(nearest,gap(piece.site,spot));
      }
    }
    return {nearest,landed};
  }
  const before=round({item:null,mole:null}), during=round({item,mole});
  assert.ok(before.nearest<.3,'they would come down there otherwise: '+before.nearest);
  assert.ok(during.nearest>1,'within '+during.nearest.toFixed(2)+' m');
  assert.ok(during.landed>.6*before.landed,during.landed+' of '+before.landed);
});
