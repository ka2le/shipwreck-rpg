import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {destination,destinations} from './places.js';
import {GATES,gateApproach} from '../portals/places.js';
import {clearings,worldSites,overlooks,trailStart} from '../routes.js';
import {createFooting} from '../footing.js';
import {startPose} from '../../../shared/walk.js';
import {EMERALDS,createGear} from '../sword/gear.js';
import {practice} from './trials.js';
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
  for(const s of [...overlooks,...VIEWS,...worldSites,...sites]) assert.equal(ids.includes(s.id),!s.hidden,s.id);
  for(const id of ['grove','storm','willow','rim','rats','vent','bloom','snails']) assert.ok(ids.includes(id),id);
  for(const kind of new Set(worldSites.map(s=>s.kind))) assert.equal(destination(guide,kind).kind,kind);
  for(const gate of GATES) assert.deepEqual(destination(guide,'gate-'+gate.id).start,gateApproach(gate.id));
  const finds=guide.filter(p=>p.find).map(p=>p.find);
  assert.deepEqual(finds,['sword',...EMERALDS.map(g=>g.id)]);
  assert.equal(destination(guide,'spring-room').find,'life');
  for(const s of sites.filter(s=>!s.hidden)) assert.deepEqual(destination(guide,s.id).start,s.start);
});

test('retired masts keep their original shore and river starts without advertising empty stops',()=>{
  for(const id of ['tidewheel','flying-fish','flying-squid']) {
    const site=sites.find(s=>s.id===id);
    assert.ok(site.start && site.hidden);
    assert.equal(destination(guide,id),undefined);
  }
});

test('old firing-line links still visit their own clutch, with just one menu choice per nest',()=>{
  const nests=worldSites.filter(site=>['glassbrood','lanternwyrm'].includes(site.kind));
  for(const {id} of nests) for(const link of [id+'-2',id+'-3']) {
    assert.equal(destination(guide,link).id,id,link);
    assert.equal(trailStart(link),trailStart(id),link);
    assert.ok(!ids.includes(link),link);
  }
});

test('searches lead to the changed places by action or appearance',()=>{
  const searches={
    'tree trials':'willow-bank','terrain culling':'rime-crest','wildlife streaming':'overlook',
    'compressed trees':'overlook','middle trees':'beck-ledge','hillside willows':'beck-ledge',
    'fourth stone':'fourth-stone','ghost hare':'fourth-stone','mushroom circle':'fairy-ring',
    'slow motion':'fairy-ring','briar socket':'fairy-ring','fang edge':'fairy-ring',
    'sword guard':'sword','moonbell meadow':'moss','frostrose emerald':'frostrose','running jump':'hare',
    'petals across':'tailwind','inverted roots':'aftershock','beads ribs':'hookthorn','rising seeds':'milkweed',
    'thorn prowler spikes':'thornprowler-cave','slime':'rats','barkjaw tooth':'barkjaw-beck',
    'singlewing wings':'singlewing-fern','tapping hunter claw':'tappinghunter-stair','ventback plate':'shed-scales',
    'bat roost':'singlewing-fern','spider tripwire':'spindler-jaw','spider net':'veilspinner-glade',
    'lone seedling':'seedling-elder','jump cache':'scavenger-bend','feeding fish':'bloom',
    'hearth':'flame','rimefold rocks':'rime-shelves','caster basalt':'lanternwyrm-steam',
    'caster eggs':'glassbrood-rim','sunlit glade':'woodland-glade',
    'fern thicket':'windthrow','frame warp':'windthrow','tall grass':'beck-grass','sparse grass':'hull',
    'grass gusts':'beck-grass','animal trails':'cuphorn-ridge',
    'drinking cuphorn':'drinking-cuphorn','feeding stag':'feeding-stag',
    'dry riverbed':'dry-riverbed','gravel bar':'gravel-bar',
    'water depth':'gravel-bar','debris splash':'rim','hoofprints ripples':'drinking-cuphorn',
    'distant erosion':'moving-mountain','painted clouds':'moving-mountain','snow gullies':'whiteback-gullies',
    'distant shade':'overlook','glade shadows':'woodland-glade','cloud banks':'moving-mountain',
    'butterflies':'butterflies','dragonflies':'dragonflies','snow moths':'snow-moths','steam moths':'steam-moths',
    'gnawed bark':'gnawed-bark','shed scales':'shed-scales','stag tracks':'stag-tracks','bull tracks':'bull-tracks',
    'extra high':'overlook','terrain footing':'rats-hill','weather showers':'storm'
  };
  for(const [query,id] of Object.entries(searches)) {
    const first=guide.find(p=>query.split(' ').every(word=>
      [p.group,p.label,p.tags,p.id].join(' ').toLowerCase().includes(word)));
    assert.equal(first?.id,id,query);
  }
});

test('practice restarts with a real draw, preserving the travelling guard and regular save',()=>{
  const gear=createGear();
  gear.take('sword');
  gear.take('haste');
  gear.gather('vent');
  const kept=gear.snapshot();
  const trial=practice(true,gear);
  trial.start('fourth-stone');
  assert.ok(!gear.sword && gear.trial);
  assert.equal(gear.slots.filter(Boolean).length,3);
  for(const id of ['sword','tailwind','hare','moss','flame']) gear.take(id);
  assert.ok(gear.has('moss'));
  gear.choose(1);
  assert.ok(gear.has('flame'));
  trial.start('fourth-stone');
  assert.ok(!gear.sword && !gear.found('flame'));
  trial.start('fairy-ring');
  assert.deepEqual(gear.ready(),['briar','fang']);
  gear.forge();
  trial.start('sword');
  assert.equal(gear.snapshot(),kept);
  practice(false,gear).start('fourth-stone');
  assert.equal(gear.snapshot(),kept);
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

test('the tree and crest comparisons start on safe ground, keeping the old shore and ridge views',()=>{
  const {start:willow}=destination(guide,'willow-bank'), {start:crest}=destination(guide,'rime-crest');
  const shore=destination(guide,'lake-south').start;
  assert.deepEqual([shore.x,shore.z],[110,-438]);
  assert.deepEqual([willow.x,willow.z],[111,-438]);
  assert.notEqual(willow.yaw,shore.yaw);
  assert.notEqual(crest.yaw,destination(guide,'rimefold').start.yaw);
  for(const {x,z} of [willow,crest,destination(guide,'beck-ledge').start]) {
    const floor=terrain.constrain(x,z);
    assert.ok(Math.hypot(x-floor.x,z-floor.z)<.06 && terrain.pond(x,z)>.96);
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

test('the climb search starts a straight walk onto a shelf high enough for both hands',()=>{
  const place=destination(guide,'shore-shelves');
  assert.match(place.tags,/climb/);
  // The rock shelves sit above the terrain used for wildlife approaches.
  const {terrain:ground,land,loose}=finish(openValley(noise,lowerTerrain(makeTerrain(noise)),{beds:{clearings},rising:true,breaker:true}));
  const world={...ground,land,loose};
  for(const fps of [20,60]) {
    const walker=startPose(world,place.start);
    const feet=createFooting({world,targets:[],obstacles:[],bruise:()=>assert.fail('fall on the approach')});
    let climb;
    for(let i=0;i<3*fps;i++) {
      feet.move(walker,0,1,1/fps,false,true);
      climb??=feet.hoist;
    }
    assert.equal(climb?.low,false,'walk forward to a two-handed climb');
    assert.equal(feet.state().mode,'walk');
    assert.ok(feet.state().feet>climb.y+1,'standing on the upper shelf');
  }
});
