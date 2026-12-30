import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { Noise } from '../../valley-01/util.js';
import { makeTerrain } from '../../valley-01/terrain.js';
import { lowerTerrain } from '../../living-grove-01/landscape/terrain.js';
import {openValley} from '../environment/valley/roam.js';
import {finish} from '../environment/valley/land.js';
import { createHunt } from './behavior.js';
import { createRat } from './index.js';
import { createGleaners } from './gleaners.js';
import { groundPoint, nests, remains, walker, clearPath } from '../trail.js';
import { combat } from '../sword/combat.js';
import { createGear } from '../sword/gear.js';

function setup(hz=60) {
  const terrain=lowerTerrain(makeTerrain(Noise(17653)));
  const home={id:'rat',x:2.5,z:-29}, meal={x:2.5,z:-25};
  const player={x:2.5,z:-12,vx:0,vz:0,hp:100};
  const hits=[];
  const ctx={...terrain,player,targets:[],carrion:[meal],hurt(hit){hits.push(hit);return 'hit';}};
  const rat=createHunt(ctx,home);
  ctx.targets.push(rat.target);
  const step = ()=>{
    player.x+=player.vx/hz;
    player.z+=player.vz/hz;
    player.y=terrain.height(player.x,player.z)+1.62;
    rat.update(1/hz);
  };
  const until=state=>{
    for (let i=0;i<3*hz && rat.target.state!==state;i++) step();
    assert.equal(rat.target.state,state);
  };
  return {ctx,player,home,meal,rat,t:rat.target,hits,step,until};
}

test('an octo-rat already in the air gives up the bite at the fairy ring',()=>{
  const {ctx,player,t,hits,step,until}=setup();
  player.z=-21;
  until('leap');
  ctx.ring={safe:true};
  for(let i=0;i<120;i++) {
    step();
    assert.equal(t.engaged,false);
    assert.notEqual(t.state,'leap');
  }
  ctx.ring.safe=false;
  for(let i=0;i<15;i++) step();
  assert.equal(hits.length,0);
  until('windup');
  until('leap');
  assert.equal(hits.length,0);
});

test('a fight on the west ridge prevents new chases but leaves existing ones intact',()=>{
  const player={x:-5,y:1.62,z:-32,vx:0,vz:0,hp:100};
  const rival={kind:'rival',engaged:true};
  const ctx={player,targets:[rival],carrion:[],height:()=>0,constrain:(x,z)=>({x,z})};
  const rat=createHunt(ctx,{x:2,z:-33,id:'east'});
  rat.update(.02);
  assert.equal(rat.target.engaged,false);
  rival.engaged=false;
  rat.update(.02);
  assert.equal(rat.target.engaged,true);
  rival.engaged=true;
  rat.update(.02);
  assert.equal(rat.target.engaged,true);
});

test('a new walker can pass the first meal or stop and defend it with bare hands',()=>{
  const terrain=lowerTerrain(makeTerrain(Noise(17653)));
  const carrion=remains.map(site=>groundPoint(terrain,site));
  for(const defend of [false,true]) {
    const player={x:.15,z:15.6,y:1.62,maxHp:100,vx:0,vz:0,yaw:-.03,pitch:.045,walked:0,bob:0};
    const targets=[],ctx={...terrain,carrion,targets,player,fullWorld:true,gear:createGear(),
      clearPath:(...p)=>clearPath(terrain,...p)};
    const sword=combat(ctx),move=walker(terrain,targets);
    ctx.hurt=sword.hurt;
    const rats=nests.map((home,i)=>{
      const rat=createHunt(ctx,{...groundPoint(terrain,home),id:'first-'+i});
      targets.push(rat.target);
      return rat;
    });
    for(let i=0;i<420 && player.hp>0 && player.z>-19 && !sword.state().kills;i++) {
      const dt=sword.timeStep(1/30);
      const stop=defend && player.walked>=12;
      move(player,0,stop?0:1,dt,!!sword.swing,false);
      sword.update(dt,stop);
      for(const rat of rats) rat.update(dt);
      if(player.walked<7) assert.ok(!targets.some(t=>t.engaged));
    }
    assert.ok(player.hp>0);
    if(defend) assert.equal(sword.state().kills,1);
    else assert.ok(player.z<=-19);
  }
});

test('each grove meal draws just one rat and lets a retreating player heal',()=>{
  const terrain=lowerTerrain(makeTerrain(Noise(17653)));
  const carrion=remains.map(site=>groundPoint(terrain,site));
  assert.equal(carrion.length,3);
  assert.ok(carrion[0].z-carrion[1].z>35);
  const player={x:0,z:15.6,hp:100,maxHp:100,vx:0,vz:0,yaw:0,pitch:0,walked:0,bob:0};
  const targets=[], ctx={...terrain,carrion,targets,player};
  const sword=combat(ctx), move=walker(terrain,targets);
  ctx.hurt=sword.hurt;
  const hunts=nests.map((site,index)=>{
    const rat=createHunt(ctx,{...groundPoint(terrain,site),id:'rat-'+index});
    targets.push(rat.target);
    return rat;
  });
  const tick=()=>{
    const dt=sword.timeStep(1/60);
    player.y=terrain.height(player.x,player.z)+1.62;
    move(player,0,0,dt,false,false);
    sword.update(dt,false);
    for (const rat of hunts) rat.update(dt);
    assert.ok(targets.filter(t=>t.state==='windup'||t.state==='leap').length<=1);
  };
  for(let i=0;i<60;i++) tick();
  assert.ok(targets.every(t=>t.state==='feed' && !t.engaged));
  for(const meal of carrion) {
    const pack=targets.filter(t=>t.meal===meal);
    assert.equal(pack.length,1);
    Object.assign(player,{x:meal.x,z:meal.z+4.5});
    const warnings=[];
    for(let i=0;i<245;i++) {
      tick();
      assert.deepEqual(targets.filter(t=>t.engaged),pack);
      if(hunts.some(h=>h.target.state==='windup' && h.age===0)) warnings.push(i);
    }
    assert.ok(warnings.length>=2);
    for(let i=1;i<warnings.length;i++) assert.ok(warnings[i]-warnings[i-1]>=63);
    assert.ok(player.hp<=78 && player.hp>0);
    Object.assign(player,{x:meal.x,z:meal.z+12});
    for(let i=0;i<360;i++) tick();
    assert.ok(targets.every(t=>!t.engaged));
    assert.ok(pack.every(t=>Math.hypot(t.x-meal.x,t.z-meal.z)<2));
    assert.equal(player.hp,100);
  }
});

test('in the first region the next pack waits until the fight nearby is over',()=>{
  const player={x:0,y:1.62,z:0,vx:0,vz:0,hp:100}, targets=[];
  const carrion=[{x:-6,z:0},{x:6,z:0}];
  const ctx={player,targets,carrion,fullWorld:true,height:()=>0,constrain:(x,z)=>({x,z}),clearPath:()=>true};
  const near=level=>{
    targets.length=0;
    player.x=-3;
    const rats=[-6,6].map((x,i)=>createHunt(ctx,{x,z:.6,id:'pack-'+i,level}));
    targets.push(...rats.map(r=>r.target));
    const run=seconds=>{ for(let i=0;i<seconds*60;i++) for(const rat of rats) rat.update(1/60); return targets.map(t=>t.engaged); };
    const alone=run(.4);
    player.x=1;
    const between=run(.5);
    targets[0].hp=0;
    targets[0].engaged=false;
    return [alone,between,run(.2)[1]];
  };
  assert.deepEqual(near(1),[[true,false],[true,false],true]);
  assert.deepEqual(near(4)[1],[true,true]);
});

test('the rat leaves its den, grips the slope at the carrion and springs when approached',()=>{
  const {rat,t,home,meal,step,until,hits,player}=setup();
  let fastest=0, y=t.y;
  for (let i=0;i<60;i++) {
    step();
    fastest=Math.max(fastest,rat.speed);
  }
  assert.ok(fastest>5.9 && t.y>y+.9);
  assert.equal(t.state,'feed');
  assert.ok(Math.hypot(t.x-meal.x,t.z-meal.z)<.8);
  assert.equal(t.engaged,false);
  player.z=-17.5;
  until('charge');
  for (let i=0;i<20;i++) step();
  assert.ok(rat.speed>6.9);
  until('windup');
  for(let i=0;i<24;i++) step();
  assert.equal(t.state,'windup');
  until('leap');
  assert.ok(Math.hypot(t.x-home.x,t.z-home.z)>7);
  assert.equal(hits.length,0);
  until('recover');
  assert.equal(hits.length,1);
  assert.equal(hits[0].kind,'bite');
  assert.equal(hits[0].damage,22);
  until('flank');
  until('leap');
  assert.equal(hits.length,1);
});

for (const hz of [30,60,120]) test('sidestepping the committed spring avoids all damage at '+hz+' Hz',()=>{
  const {player,rat,until,step,hits}=setup(hz);
  player.z=-20.8;
  until('leap');
  const direction=rat.yaw;
  let peak=0;
  for (let i=0;i<hz && rat.target.state==='leap';i++) {
    if (rat.age>=.045) player.vx+=(5.1-player.vx)*(1-Math.exp(-13/hz));
    step();
    peak=Math.max(peak,rat.lift);
    assert.ok(Math.abs(rat.yaw-direction)<.001);
  }
  assert.ok(peak>1 && rat.lift===0);
  assert.equal(hits.length,0);
  assert.equal(rat.target.state,'recover');
});

// Face a single rat on level ground. Let the actual fists, opening
// step, knockback and hit stops decide whether the two bodies meet.
function box(hz,distance,state,delay,punches=1) {
  const player={x:0,z:0,y:1.62,yaw:0,pitch:-.33,vx:0,vz:0,walked:0,bob:0,maxHp:100};
  const ctx={player,targets:[],carrion:[],gear:createGear(),fullWorld:true,
    height:()=>0,constrain:(x,z)=>({x,z})};
  const hands=combat(ctx), move=walker(ctx,ctx.targets);
  ctx.hurt=hands.hurt;
  const rat=createHunt(ctx,{x:0,z:-distance,id:'spring'});
  ctx.targets.push(rat.target);
  const contacts=[];
  let speed=0;
  for(let i=0;i<hz*2;i++) {
    const dt=hands.timeStep(1/hz), before=rat.target.state;
    const {swings,hits}=hands.state();
    const press=swings ? swings<punches : before===state && rat.age>=delay;
    move(player,0,0,dt,!!hands.swing,false);
    hands.update(dt,press);
    if(hands.state().hits>hits) contacts.push(before);
    rat.update(dt);
    if(rat.target.state==='leap') speed=Math.max(speed,rat.speed);
  }
  return {contacts,speed,...hands.state()};
}

for(const hz of [30,60,120]) {
  test('a close jab breaks a committed spring but an early one still costs a bite at '+hz+' Hz',()=>{
    const early=box(hz,1.65,'windup',.02), timed=box(hz,1.65,'windup',.24);
    assert.deepEqual(early.contacts,['windup']);
    assert.deepEqual(timed.contacts,['windup']);
    assert.equal(early.hp,74);
    assert.equal(timed.hp,100);
    assert.equal(box(hz,8,'windup',.24).hits,0);
  });

  test('a jab into a fast leap drops the rat within reach of the other fist at '+hz+' Hz',()=>{
    const reply=box(hz,8,'leap',.06,2);
    assert.ok(reply.speed>7);
    assert.deepEqual(reply.contacts,['leap','reel']);
    assert.equal(reply.taken,0);
  });
}

test('a cut into the leap breaks contact, a finishing blow drops the rat and retry restores it',()=>{
  const {player,rat,until,t,step,hits,home}=setup();
  player.z=-21;
  until('leap');
  for(let i=0;i<10;i++) step();
  const cut={kind:'sword',damage:20,dx:0,dz:-1,knockback:2.4,side:1};
  assert.equal(t.hit(cut),'hit');
  assert.equal(t.state,'reel');
  const z=t.z;
  for(let i=0;i<16;i++) step();
  assert.ok(t.z<z && rat.lift===0);
  assert.equal(t.hit({...cut,heavy:true,damage:34}),'hit');
  assert.equal(t.hp,0);
  assert.equal(t.engaged,false);
  assert.equal(t.bodyRadius,0);
  assert.equal(t.hit(cut),'miss');
  for(let i=0;i<120;i++) step();
  assert.equal(hits.length,0);
  rat.reset();
  assert.ok(t===rat.target && t.hp===t.maxHp && t.bodyRadius>0);
  assert.equal(t.z,home.z);
});

test('all four grips and their tips hold world positions across a sloping sprint',()=>{
  const ctx={height:(x,z)=>.16*z-.06*x,constrain:(x,z)=>({x,z}),targets:[],carrion:[],
    player:{x:0,z:8.95,y:3,hp:100,vx:0,vz:0}};
  // The bind points come from the approved rig. No GLB decoder is needed
  // to check the world transforms of its eight separate contact joints.
  const root=new Group(), scene=new Group(), geometry=new BoxGeometry(), material=new MeshStandardMaterial();
  scene.add(new Mesh(geometry,material));
  root.add(scene);
  const rat=createRat(ctx,{id:'sprint',root,gltf:{scene},x:0,z:0});
  const pads=scene.children.filter(o=>o.isBone).slice(3);
  assert.equal(pads.length,8);
  const pins=[], holds=pads.map(()=>0), lifts=pads.map(()=>0);
  for(let i=0;i<120;i++) {
    rat.update(1/120);
    if (rat.target.state!=='charge' || rat.state().speed<6.6) continue;
    for (const [j,pad] of pads.entries()) {
      const p=pad.getWorldPosition(new Vector3());
      const lift=p.y-ctx.height(p.x,p.z);
      if (lift>.001) {
        lifts[j]=Math.max(lifts[j],lift);
        pins[j]=null;
      } else {
        if (pins[j]) {
          assert.ok(pins[j].distanceTo(p)<.004,'grip drifted before release');
          holds[j]++;
        }
        pins[j]??=p;
      }
    }
  }
  assert.ok(holds.every(n=>n>6) && lifts.every(y=>y>.09));
  rat.dispose(); geometry.dispose(); material.dispose();
});

// Eats like the sky's debris does: a fish that is gone leaves the menu.
function table(carrion) {
  for(const fish of carrion.filter(c=>c.left===0)) carrion.splice(carrion.indexOf(fish),1);
}

test('fresh fish draws every rat to one of its own, and they pick it clean before they go back',()=>{
  const player={x:0,y:1.62,z:-160,yaw:0,vx:0,vz:0,hp:100}, den={x:0,z:-222}, targets=[], carrion=[den];
  const ctx={player,targets,carrion,fullWorld:true,height:()=>0,constrain:(x,z)=>({x,z}),clearPath:()=>true,hurt(){}};
  const rats=[-1.4,1.4].map((x,i)=>{
    const rat=createHunt(ctx,{id:'r'+i,x,z:-220});
    targets.push(rat.target);
    return rat;
  });
  const run=seconds=>{ for(let i=0;i<60*seconds;i++) { for(const rat of rats) rat.update(1/60); table(carrion); } };
  run(2);
  assert.ok(targets.every(t=>t.meal===den));
  const fish=[[14,-226],[-12,-211],[0,-172]].map(([x,z])=>({x,z,fallen:true,left:1}));
  carrion.push(...fish);
  run(1.2);
  assert.deepEqual(new Set(targets.map(t=>t.meal)),new Set(fish.slice(0,2))); // the last lies too far off
  run(6);
  assert.ok(targets.every(t=>t.meal.left<1 && Math.hypot(t.x-t.meal.x,t.z-t.meal.z)<1.2));
  run(16);
  assert.deepEqual(fish.map(f=>f.left),[0,0,1]);
  assert.ok(targets.every(t=>t.meal===den && !t.engaged));
});

test('a rat with fresh fish lets a walker pass but not come close',()=>{
  const player={x:0,y:1.62,z:-206,yaw:0,vx:0,vz:0,hp:100}, fish={x:0,z:-220,fallen:true,left:1}, targets=[];
  const ctx={player,targets,carrion:[fish],fullWorld:true,height:()=>0,constrain:(x,z)=>({x,z}),clearPath:()=>true,hurt(){}};
  const rat=createHunt(ctx,{id:'busy',x:0,z:-223});
  targets.push(rat.target);
  const run=seconds=>{ for(let i=0;i<60*seconds;i++) rat.update(1/60); };
  run(1.5);
  assert.equal(rat.target.meal,fish);
  player.z=-213.4;
  run(2);
  assert.ok(!rat.target.engaged && fish.left<.95);
  player.z=-217;
  run(.1);
  assert.ok(rat.target.engaged);
});

test('storm scavengers leave the sword trail clear and still come and go beyond it',()=>{
  const noise=Noise(17653);
  const {terrain}=finish(openValley(noise,lowerTerrain(makeTerrain(noise))));
  const player={x:1,z:-12,y:1.62,yaw:0,vx:0,vz:0,hp:100}, targets=[], carrion=[], geometry=new BoxGeometry();
  const ctx={...terrain,terrain,player,targets,carrion,scene:new Group(),fullWorld:true,quality:'low',clearPath:(...p)=>clearPath(terrain,...p),hurt(){}};
  const pack=createGleaners(ctx,id=>{
    const root=new Group(), scene=new Group();
    ctx.scene.add(root);
    scene.add(new Mesh(geometry,new MeshStandardMaterial()));
    root.add(scene);
    return {id,root,gltf:{scene},coverage:{value:1}};
  });
  const run=(seconds,each)=>{ for(let i=0;i<30*seconds;i++) { pack.update(1/30); table(carrion); each?.(); } };
  run(8);
  assert.equal(targets.length,0);
  assert.equal(ctx.scene.children.length,0);
  const fish=[[5,-19],[-3,-21],[7,-8],[-5,-5],[1,-27]].map(([x,z])=>({...groundPoint(terrain,[x,z]),fallen:true,left:1}));
  carrion.push(...fish);
  run(10);
  assert.equal(targets.length,0);
  player.z-=190;
  player.y=terrain.height(player.x,player.z)+1.62;
  for(const f of fish) Object.assign(f,groundPoint(terrain,[f.x,f.z-190]));
  let came=0;
  for(let i=0;i<300 && !targets.length;i++) run(1/30);
  for(const t of targets) {
    const dx=t.x-player.x, dz=t.z-player.z, d=Math.hypot(dx,dz);
    assert.ok(d>11 && -(dx*Math.sin(player.yaw)+dz*Math.cos(player.yaw))/d<.45); // nobody saw them arrive
    came++;
  }
  assert.equal(came,3);
  assert.equal(ctx.scene.children.length,came);
  run(9);
  assert.ok(fish.filter(f=>f.left<1).length>=2);
  assert.ok(!targets.some(t=>t.engaged));
  run(60);
  assert.ok(fish.filter(f=>f.left===0).length>=4);
  player.x+=90;
  run(2);
  assert.equal(targets.length,0);
  assert.equal(ctx.scene.children.length,0);
  pack.dispose(); geometry.dispose();
});
