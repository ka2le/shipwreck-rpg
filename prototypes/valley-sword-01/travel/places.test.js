import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {destination,destinations} from './places.js';
import {GATES,gateApproach} from '../portals/places.js';
import {worldSites,overlooks} from '../routes.js';
import {EMERALDS} from '../sword/gear.js';
import {VIEWS} from '../environment/valley/geography.js';
import {SPAWN} from '../../valley-01/layout.js';
import {Noise} from '../../valley-01/util.js';
import {makeTerrain} from '../../valley-01/terrain.js';
import {lowerTerrain} from '../environment/terrain.js';
import {openValley} from '../environment/valley/roam.js';
import {finish} from '../environment/valley/land.js';
import {remains} from '../trail.js';
import {ranges,settle} from '../wildlife/ranges.js';

const root=new URL('../wonders/',import.meta.url), sites=[];
for(const dir of await readdir(root,{withFileTypes:true})) {
  if(!dir.isDirectory()) continue;
  const feature=new URL(dir.name+'/',root);
  if((await readdir(feature)).includes('place.js')) sites.push(...(await import(new URL('place.js',feature))).sites);
}
const noise=Noise(17653);
const {terrain}=finish(openValley(noise,lowerTerrain(makeTerrain(noise)),{rising:true,breaker:true}));
const guide=destinations(sites,{spawn:SPAWN},terrain);
const ids=guide.map(item=>item.id);

test('the travel study covers every named approach, den, gate and find exactly once',()=>{
  assert.equal(new Set(ids).size,ids.length);
  for(const s of [...overlooks,...VIEWS,...worldSites,...sites]) assert.ok(ids.includes(s.id),s.id);
  for(const id of ['grove','storm','willow','rim','rats','vent','bloom','snails']) assert.ok(ids.includes(id),id);
  for(const kind of new Set(worldSites.map(s=>s.kind))) assert.equal(destination(guide,kind).kind,kind);
  for(const gate of GATES) assert.deepEqual(destination(guide,'gate-'+gate.id).start,gateApproach(gate.id));
  const finds=guide.filter(p=>p.find).map(p=>p.find);
  assert.deepEqual(finds,['sword',...EMERALDS.map(g=>g.id)]);
  assert.equal(destination(guide,'spring-room').find,'life');
  for(const s of sites) assert.deepEqual(destination(guide,s.id).start,s.start);
});

test('each destination has a complete bearing and each family can be approached from a safe distance',()=>{
  for(const place of guide) {
    const {x,z,yaw,pitch=0}=place.start;
    assert.ok(place.label && place.group && [x,z,yaw,pitch].every(Number.isFinite),place.id);
    const site=worldSites.find(s=>s.id===place.id);
    if(!site) continue;
    const dx=x-site.x, dz=z-site.z, d=Math.hypot(dx,dz);
    assert.ok(d>=4.99 && d<=26 && Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))<.01,place.id);
    assert.ok(dx*Math.sin(yaw)+dz*Math.cos(yaw)>0,place.id);
    const floor=terrain.constrain(x,z);
    assert.ok(Math.hypot(x-floor.x,z-floor.z)<.06 && terrain.pond(x,z)>.96,place.id);
  }
});

test('the first fish, both forks and the ridge pair start facing their own meal before the chase',()=>{
  const pair=settle(terrain,ranges().find(s=>s.id==='spur-rats-0'));
  const meals=remains.map(([x,z])=>({x,z})).concat(pair);
  for(const [i,id] of ['rats','rats-hill','rats-pond',pair.id].entries()) {
    const {label,start:{x,z,yaw}}=destination(guide,id);
    assert.match(label,i===3 ? /Octo-rat pair/ : /Octo-rat ·/);
    const dx=x-meals[i].x,dz=z-meals[i].z;
    assert.ok(Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))<.01,id);
    assert.ok(dx*Math.sin(yaw)+dz*Math.cos(yaw)>9,id);
    assert.ok(meals.every(m=>Math.hypot(x-m.x,z-m.z)>9),id);
  }
});
