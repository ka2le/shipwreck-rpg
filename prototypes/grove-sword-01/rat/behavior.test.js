import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { Noise } from '../../valley-01/util.js';
import { makeTerrain } from '../../valley-01/terrain.js';
import { lowerTerrain } from '../../living-grove-01/landscape/terrain.js';
import { createHunt } from './behavior.js';
import { createRat } from './index.js';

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
  return {player,home,meal,rat,t:rat.target,hits,step,until};
}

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
  player.z=-17;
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
  assert.equal(hits[0].damage,15);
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
