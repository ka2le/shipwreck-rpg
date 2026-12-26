import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {SPAWN} from '../valley-01/layout.js';
import {makeTerrain} from '../valley-01/terrain.js';
import {Noise} from '../valley-01/util.js';
import {lowerTerrain} from '../living-grove-01/landscape/terrain.js';
import {createRace} from './loot/race.js';
import {createSkyEvent} from './sky-event.js';
import {groundPoint,remains,clearPath} from './trail.js';
import {CAVE} from './environment/valley/gorge.js';

function setup() {
  const terrain=lowerTerrain(makeTerrain(Noise(17653)));
  const player={...SPAWN,vx:0,vz:0,hp:100};
  const carrion=remains.map(site=>groundPoint(terrain,site));
  const world={avoidDebris(points) {
    this.alerts=points;
    if(points.some(p=>p.eta===0)) this.hit=true;
  }};
  const ctx={player,world,renderer:{toneMappingExposure:1.05},
    scene:new Scene(),terrain,targets:[],shared:{uNoise:{value:null}},
    height:terrain.height,constrain:terrain.constrain,carrion,
    clearPath:(...p)=>clearPath(terrain,...p)};
  const sky=ctx.sky=createSkyEvent(ctx);
  const race=createRace(ctx,undefined,701);
  sky.reset();
  function run(seconds) {
    for(let i=0;i<Math.round(30*seconds);i++) {
      sky.update(1/30);
      race.update(1/30);
    }
  }
  return {...ctx,sky,race,run};
}

test('the cave excludes falling debris and treasure but leaves the approach open',()=>{
  const {sky}=setup();
  assert.equal(sky.clear(CAVE.x,CAVE.z),false);
  assert.equal(sky.clear(CAVE.x,CAVE.z+8),true);
  sky.dispose();
});

test('darkness and rain precede a moving shower, with only one meal left for scavengers',()=>{
  const {sky,run,carrion,scene,player,world,renderer}=setup();
  const permanent=[...carrion];
  const fish=scene.getObjectByName('Silverfish');
  const points=fish.geometry.attributes.position;
  run(4.5);
  assert.ok(sky.state().darkness>0 && sky.state().rain===0);
  run(1);
  assert.ok(sky.state().rain>0 && sky.state().drops.length===0);
  const from=sky.state().eye;
  run(.8);
  const pose=points.array.slice();
  const airborne=sky.state().drops.find(d=>d.kind==='fish');
  assert.ok(!airborne.landed && airborne.position[1]>airborne.site.y+5);
  assert.deepEqual(carrion,permanent);
  run(.3);
  assert.notDeepEqual(points.array,pose);
  assert.notDeepEqual(sky.state().eye,from);
  run(1.7);
  assert.ok(world.alerts.length<=8 && world.alerts.length>0);
  assert.ok(world.alerts.every(p=>p.radius>0 && p.eta>=0 && Number.isFinite(p.x+p.z)));
  assert.ok(renderer.toneMappingExposure<.6);
  sky.clearForecast();
  assert.deepEqual(world.alerts,[]);
  run(1.9);
  const fallen=sky.state().drops;
  assert.ok(fallen.filter(d=>d.kind==='fish').length>=7);
  assert.ok(fallen.filter(d=>d.kind==='plank').length>=10);
  assert.ok(fallen.some(d=>!d.landed));
  assert.ok(fallen.some(d=>d.landed && d.meal && Math.abs(d.position[1]-d.site.y)<.2));
  assert.ok(world.hit);
  assert.deepEqual(carrion,[...permanent,airborne.site]);
  const still=points.array.slice();
  run(.6);
  assert.deepEqual(points.array,still);
  const paused=sky.state();
  player.hp=0;
  run(1.5);
  assert.deepEqual(sky.state(),paused);
  player.hp=100;
  run(3.6);
  assert.deepEqual(carrion,permanent);
  assert.equal(sky.state().eye,null);
  assert.equal(sky.state().rain,0);
  assert.equal(renderer.toneMappingExposure,1.05);
  assert.deepEqual(world.alerts,[]);
  sky.reset();
  run(10);
  assert.equal(carrion.length,3);
  sky.dispose();
  assert.deepEqual(carrion,permanent);
  assert.equal(scene.children.length,0);
});

test('no shower interrupts combat, then the same trinket falls, lands and can be claimed once',()=>{
  const {sky,race,run,targets,player}=setup();
  targets.push({x:40,z:40,engaged:true,hp:1});
  run(47);
  assert.equal(sky.state().showers,0);
  targets[0].engaged=false;
  for(let i=0;i<100&&!race.item;i++) run(.1);
  assert.ok(race.item.source.y>race.item.y+12);
  assert.equal(sky.state().showers,1);
  assert.ok(sky.state().drops.length>=2);
  Object.assign(player,{x:race.item.x,z:race.item.z});
  run(.6);
  assert.equal(race.state().collected,0);
  run(2);
  assert.equal(race.state().collected,1);
  run(41);
  assert.equal(sky.state().showers,1);
  assert.equal(race.state().stolen,0);
  sky.dispose();
});
