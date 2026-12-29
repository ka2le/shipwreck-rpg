import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Noise } from '../../valley-01/util.js';
import { makeTerrain } from '../../valley-01/terrain.js';
import { lowerTerrain } from '../environment/terrain.js';
import { openValley } from '../environment/valley/roam.js';
import { finish } from '../environment/valley/land.js';
import { createHunt } from '../rat/behavior.js';
import { createPack } from '../rivals/pack.js';
import { burrow, ranges, roamers, settle } from './ranges.js';
import { trailStart, worldSites } from '../routes.js';
import { REALMS, realmAt } from '../realms.js';
import { creatureParts } from '../loot/drops.js';
import { createGear } from '../sword/gear.js';
import { MATERIALS } from '../sword/progression.js';

const hunts=s=>s.kind!=='snails' && s.kind!=='bloom';

test('one pair on Moonbell ridge, then trios to the Elder, with red Cinders only in the autumn wood',()=>{
  const everybody=[...worldSites,...roamers(),...ranges()].filter(hunts), at=new Map(REALMS.map(r=>[r.id,new Map()]));
  assert.deepEqual(everybody.filter(s=>s.kind==='rats' && s.size===2).map(s=>s.id),['spur-rats-0']);
  for(const s of everybody) {
    const {id,level}=realmAt(s.x,s.z), many=s.many ?? s.size ?? 1;
    assert.equal(s.level,level,s.id);
    if(id==='moonbell') assert.deepEqual([s.kind,many],['rats',s.id==='spur-rats-0' ? 2 : 3],s.id);
    else if(s.kind==='rats') assert.ok(many>=5,s.id);
    if(s.kind==='cinder') assert.equal(id,'amber',s.id);
    at.get(id).set(s.kind,Math.max(many,at.get(id).get(s.kind) ?? 0));
  }
  // Every other region mixes packs with somebody who can hold their own alone.
  for(const [id,kinds] of at) if(id!=='moonbell') {
    assert.ok(kinds.size>=4 && kinds.size<=12,id+' has '+kinds.size+' kinds');
    assert.ok([...kinds.values()].some(n=>n>=3) && [...kinds.values()].some(n=>n===1),id);
  }
});

test('dens in the woods lie on dry open ground away from the trails, and some cells stay empty',()=>{
  const noise=Noise(17653);
  const {terrain}=finish(openValley(noise,lowerTerrain(makeTerrain(noise))));
  const wild=roamers(), dens=wild.map(s=>burrow(terrain,s)), kept=dens.filter(Boolean);
  assert.ok(kept.length>=60 && kept.length<wild.length);
  for(const s of kept) {
    assert.ok(terrain.pathDist(s.x,s.z)>=12 && terrain.pond(s.x,s.z)>1.05,s.id);
    const p=terrain.constrain(s.x,s.z);
    assert.ok(Math.hypot(p.x-s.x,p.z-s.z)<.03,s.id);
    assert.ok(kept.every(t=>t===s || Math.hypot(t.x-s.x,t.z-s.z)>27),s.id);
  }
});

test('the branches, lake, woods and snow routes all have separated dry encounters', () => {
  const noise=Noise(17653);
  const {terrain}=finish(openValley(noise,lowerTerrain(makeTerrain(noise))));
  const spots=ranges().map(s=>settle(terrain,s)).filter(Boolean);
  const predators=spots.filter(s=>s.homes || s.kind==='vent');
  for(const name of ['elder-door','hull','lantern','rimefold','shelves','shore-shelves','rime-shelves']) {
    const p=trailStart(name);
    for(const s of predators.filter(t=>t.kind==='rats')) {
      assert.ok(Math.hypot(s.x-p.x,s.z-p.z)>11,name+' starts too close to '+s.id);
    }
  }
  for(const name of ['spur','lake','winter','amber','high','river','rime','wild']) {
    assert.ok(predators.some(s=>s.region===name),name);
  }
  assert.equal(spots.filter(s=>s.fish).length,4);
  // The old 160-den minimum next to the tread counted each member of a
  // firing line separately. Keep destinations, but let the player choose
  // which of them to approach and leave room to disengage between fights.
  const named=[...worldSites,...predators.filter(s=>s.region!=='wild')];
  const nearby=named.filter(s=>terrain.pathDist(s.x,s.z)<14);
  assert.ok(named.length>=155);
  assert.ok(nearby.length>=90 && nearby.length<=115);
  assert.ok(named.length-nearby.length>=40);
  const shooters=named.filter(s=>['glassbrood','lanternwyrm'].includes(s.kind));
  assert.equal(shooters.length,11);
  for(const s of shooters) for(const t of shooters) if(s!==t) {
    assert.ok(Math.hypot(s.x-t.x,s.z-t.z)>26,s.id+' fires into '+t.id);
  }
  for(const s of named) {
    if(s.id==='thornprowler-cave') continue;
    for(const id of ['bridge','falls','cave']) {
      const p=trailStart(id);
      assert.ok(Math.hypot(s.x-p.x,s.z-p.z)>24,s.id+' crowds '+id);
    }
  }
  assert.ok(spots.filter(s=>s.kind==='snails').length>=25);
  assert.ok(spots.some(s=>s.kind==='bloom'));
  for(const s of spots) {
    assert.ok(s.z<-85 && terrain.pond(s.x,s.z)>1, s.id);
    if(s.kind==='rats') assert.equal(s.homes.length,s.size);
    if(s.kind==='cinder') assert.equal(s.homes.length,3);
    if(s.kind==='bloom') assert.ok(terrain.pathDist(s.x,s.z)>=4.4);
    if(s.kind==='snails') assert.ok(terrain.pathDist(s.x,s.z)>2.4);
  }
  for(const s of predators) for(const t of predators) {
    if(s===t) continue;
    assert.ok(Math.hypot(s.x-t.x,s.z-t.z)>(s.kind===t.kind?55:34),s.id+' near '+t.id);
  }
});

const clearing=()=>({
  player:{x:0,z:13,hp:100,vx:0,vz:0},targets:[],carrion:[],
  height:()=>0,constrain:(x,z)=>({x,z}),clearPath:()=>true
});

test('roaming rats search without a permanent fish, then find and leave a new fall', () => {
  const ctx=clearing();
  const den={x:0,z:0};
  const rat=createHunt(ctx,{x:1,z:0,id:'search',camp:den});
  const observe=()=>{
    const seen=new Set();
    for(let i=0;i<300;i++) { rat.update(1/60); seen.add(rat.target.state); }
    return seen;
  };
  assert.ok(observe().has('scout'));
  ctx.carrion.push({x:1,z:2});
  assert.ok(observe().has('feed'));
  assert.equal(rat.target.meal,ctx.carrion[0]);
  ctx.carrion.length=0;
  assert.ok(observe().has('scout'));
  assert.equal(rat.target.meal,null);
});

test('a scout calls the far side of the meal, then the pack lets go beyond its range',()=>{
  const ctx=clearing();
  const den={x:0,z:0},tracks={noise:0};
  Object.assign(ctx,{fullWorld:true,tracks});
  const rats=[2,-2].map(z=>createHunt(ctx,{x:0,z,id:'scout-'+z,camp:den}));
  ctx.targets.push(...rats.map(r=>r.target));
  const tick=()=>rats.forEach(r=>r.update(1/30));
  tick();
  assert.ok(ctx.targets.every(t=>!t.engaged));
  tracks.noise=3.2;
  tick();
  assert.ok(ctx.targets.every(t=>t.engaged));
  tracks.noise=0;
  ctx.player.z=17;
  tick();
  assert.ok(ctx.targets.every(t=>t.engaged));
  ctx.player.z=22;
  tick();
  assert.ok(ctx.targets.every(t=>!t.engaged));
});

test('a steep shelf where the full nest cannot fit stays empty',()=>{
  const room=most=>({...clearing(),pond:()=>4,pathDist:()=>2,blocked:(_x,_z,r)=>r>most,normal:()=>({y:.985})});
  const nest={id:'pass',x:3,z:-117,kind:'vent',region:'rime',seed:179};
  assert.equal(settle(room(5),nest).kind,'vent');
  assert.equal(settle(room(3),nest),null);
});

test('extended trails mix specialist hunters with packs and leave room for a rest',()=>{
  const noise=Noise(17653);
  const {land,terrain}=finish(openValley(noise,lowerTerrain(makeTerrain(noise))));
  const camps=ranges().map(s=>settle(terrain,s)).filter(s=>s && (s.homes || s.kind==='vent'));
  // Even the least lucky rolls have a source for every recipe without
  // repopulating a den. Count the opening nest and only fixed habitats.
  const gear=createGear(), collect=creatureParts(gear,()=>.999);
  for(const s of [{kind:'vent'},...camps,...worldSites]) {
    const kind=s.kind==='rats' ? 'rat' : s.kind;
    for(let i=0;i<(s.size ?? s.many ?? (kind==='barkjaw' ? 2 : 1));i++)
      for(let n=collect(kind);n>0;n--) gear.gather(kind);
  }
  for(const [kind,{need}] of Object.entries(MATERIALS)) assert.equal(gear.stock[kind],need,kind);
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  for(const trail of land.trails.filter(t=>t.pts.at(-1).s>300)) {
    const kinds=new Set();
    let breath=0,longest=0,quiet=0;
    for(let i=1;i<trail.pts.length;i++) {
      const p=trail.pts[i];
      let near=false;
      for(const s of worldSites) if(gap(p,s)<14) {kinds.add(s.kind);near=true;}
      if(near || camps.some(c=>gap(p,c)<14)) breath=0;
      else {
        const step=gap(p,trail.pts[i-1]);
        quiet+=step;
        breath+=step;
      }
      longest=Math.max(longest,breath);
    }
    assert.ok(kinds.size>=2,trail.id+' needs more than one type of specialist');
    assert.ok(quiet>trail.length*.5,trail.id+' less than half the path clear');
    assert.ok(longest>30 && longest<95,trail.id+' longest clear stretch '+Math.round(longest)+'m');
  }
});

test('a reused Cinder trio remembers casualties and gives up when the player leaves', () => {
  const ctx=clearing();
  const camp={id:'east',x:0,z:0,homes:[{x:1,z:0},{x:-1,z:0},{x:0,z:2}]};
  let clear=false;
  ctx.clearPath=()=>clear;
  const pack=createPack(ctx,312,camp);
  ctx.player.z=7;
  pack.update(1/60);
  assert.equal(pack.state().engaged,false);
  clear=true;
  pack.update(1/60);
  assert.ok(pack.state().engaged);
  ctx.player.z=15;
  pack.update(1/60);
  assert.equal(pack.state().engaged,false);
  Object.assign(camp,{id:'lake',hp:[0,47,212]});
  pack.reset();
  assert.equal(pack.state().alive,2);
  assert.equal(pack.targets[1].id,'lake-2');
  assert.equal(pack.targets[1].hp,47);
});

test('a regional Cinder hunt stays active beyond the old clearing and keeps its wounds',()=>{
  const ctx={...clearing(),fullWorld:true,tracks:{noise:3.2}};
  const camp={id:'ridge',x:0,z:0,homes:[{x:1,z:0},{x:-1,z:0},{x:0,z:2}]};
  const pack=createPack(ctx,312,camp);
  pack.update(1/30);
  assert.ok(pack.state().engaged);
  ctx.player.z=19;
  pack.targets[0].hit({damage:20,dx:0,dz:1,knockback:2});
  pack.update(1/30);
  assert.ok(pack.state().engaged);
  ctx.player.z=25;
  for(let i=0;i<90;i++) pack.update(1/30);
  assert.ok(!pack.state().engaged);
  assert.equal(pack.targets[0].hp,pack.targets[0].maxHp-20);
});
