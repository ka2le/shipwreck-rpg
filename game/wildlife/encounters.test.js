import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Texture} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {startPose} from '../../shared/walk.js';
import {Noise} from '../../prototypes/valley-01/util.js';
import {makeTerrain} from '../../prototypes/valley-01/terrain.js';
import {lowerTerrain} from '../../prototypes/valley-sword-01/environment/terrain.js';
import {openValley} from '../../prototypes/valley-sword-01/environment/valley/roam.js';
import {finish} from '../../prototypes/valley-sword-01/environment/valley/land.js';
import {combat} from '../../prototypes/valley-sword-01/sword/combat.js';
import {walker, clearPath} from '../../prototypes/valley-sword-01/trail.js';
import {worldSites, trailStart, paintStart} from '../../prototypes/valley-sword-01/routes.js';
import {valleyTrail, meadowTrail, approach} from './sites.js';
import {creatures, models} from './creatures.js';
import {plantSnow} from './snow.js';

const noise=Noise(17653);
const {terrain,land}=finish(openValley(noise,lowerTerrain(makeTerrain(noise))));
const attacks = {
  barkjaw: [.83, 'sweep', 29],
  claspwood: [.55, 'clasp', 24],
  scavenger: [.42, 'rush', 24],
  snowkeel: [.64, 'plow', 29],
  stormbell: [.55, 'static', 25],
  tappinghunter: [.4, 'rake', 26],
  singlewing: [.46, 'swoop', 23],
  seedling: [.43, 'thorn', 17],
  cuphorn: [.46, 'scoop', 31],
  rimeantler: [.48, 'antler', 31],
  mantleback: [.47, 'shove', 31],
  duskcoil: [.4, 'bite', 68],
  glassbrood: [.4, 'spit', 21],
  veilspinner: [.46, 'silk', 21],
  lanternwyrm: [.31, 'ember', 27],
  spindler: [.53, 'fang', 28],
  silkslug: [.4, 'smear', 18],
  thornprowler: [.42, 'slash', 28],
  alarmcaller: [.4, 'lash', 22]
};

// The renderer decodes images in the browser. Collision needs the actual
// rig, skin and animated bones but no pixels.
async function loadRig(url) {
  const data = await readFile(new URL(url));
  const loader = new GLTFLoader().register(()=>({
    name:'headless', loadTexture:async()=>new Texture()
  }));
  return (await loader.parseAsync(data.buffer, '')).scene;
}

test('full-world encounters have independent, reachable starts',()=>{
  assert.equal(new Set(worldSites.map(s=>s.id)).size,worldSites.length);
  assert.equal(trailStart('unknown'),undefined);
  for(const site of worldSites) {
    const start=trailStart(site.id);
    const p=terrain.constrain(start.x,start.z);
    assert.ok(Math.hypot(p.x-start.x,p.z-start.z)<.1,site.id+' starts outside walkable ground');
    assert.ok(clearPath(terrain,start.x,start.z,site.x,site.z),site.id+' approach is blocked');
  }
});

test('a painter can preview a hunt or approach a mark in deep water from shore',()=>{
  const start=query=>paintStart({...terrain,land},new URLSearchParams(query));
  assert.equal(start('x=&z=-380'),undefined);
  assert.equal(start('x=255&z=NaN'),undefined);
  const hunt=start('x=255&z=-380');
  assert.equal(hunt.x,255);
  assert.equal(hunt.z,-380);
  const lake=start('x=40&z=-640');
  assert.ok(terrain.height(lake.x,lake.z)>=land.LAKE-1);
  assert.equal(lake.yaw,Math.atan2(lake.x-40,lake.z+640));
});

test('hunters close on a stationary visitor and can be killed by ordinary sword cuts',async()=>{
  for(const kind of ['cuphorn','rimeantler','scavenger','tappinghunter','thornprowler','mantleback','snowkeel']) {
    const habitat=worldSites.find(s=>s.id===kind);
    const snow=plantSnow(habitat,terrain.height,'phone');
    const height=snow?.height ?? terrain.height;
    const site=habitat.ground(height);
    const player={...startPose(terrain,site.start),maxHp:100};
    const context={...terrain,height,snow,player,quality:'phone',fullWorld:true,
      hostile:()=>true,clearPath:(...p)=>clearPath(terrain,...p),hurt:event=>sword.hurt(event),
      [kind]:models[kind] ? await loadRig(models[kind]) : undefined};
    const actor=creatures[kind](context,site);
    await actor.ready;
    const move=walker(terrain,actor.targets,actor.obstacles);
    const sword=combat({...context,targets:actor.targets});
    const [target]=actor.targets;
    actor.reset();
    for(let i=0;i<180&&!sword.state().taken;i++) {
      sword.update(1/30,false);
      actor.update(1/30);
    }
    assert.equal(sword.state().lastHurt?.kind,attacks[kind][1],kind);
    assert.ok(Math.hypot(target.x-site.x,target.z-site.z)>1.5,kind+' did not pursue');
    Object.assign(player,startPose(terrain,site.start));
    sword.reset();
    actor.reset();
    for(let i=0;i<450&&target.hp;i++) {
      const dt=sword.timeStep(1/30);
      const d=Math.hypot(player.x-target.x,player.z-target.z);
      player.yaw=Math.atan2(player.x-target.x,player.z-target.z);
      player.pitch=Math.atan2(target.y-player.y,Math.max(1.25,d));
      move(player,0,d>2.2?1:0,dt,!!sword.swing,false);
      sword.update(dt,true);
      actor.update(dt);
    }
    assert.equal(sword.state().kills,1,kind);
    assert.equal(target.engaged,false,kind);
    actor.dispose?.();
  }
});

for (const [name, sites] of [['valley', valleyTrail],
    ['clearing', meadowTrail({x:-169,z:-446})]]) {
  test(name+' approaches allow an attack, a retreat and a peaceful visit', async () => {
    assert.equal(approach(sites, null), undefined);
    assert.deepEqual(sites.map(s=>s.kind).sort(),Object.keys(creatures).sort());
    for (const habitat of sites) {
      const kind=habitat.kind, [seconds, attack, damage]=attacks[kind];
      const start=approach(sites, kind);
      for (const other of sites) {
        if (habitat===other) continue;
        assert.ok(Math.hypot(start.x-other.x,start.z-other.z)>other.r,
          kind+' approach enters '+other.name);
      }
      const snow=plantSnow(habitat,terrain.height,'phone');
      const height=snow?.height ?? terrain.height;
      const site=habitat.ground(height);
      const player={maxHp:100};
      let enabled;
      const actor=creatures[kind]({
        quality:'phone', height, snow, player, constrain:terrain.constrain,
        [kind]:models[kind] ? await loadRig(models[kind]) : undefined,
        hostile:()=>enabled, clearPath:(...p)=>clearPath(terrain,...p),
        hurt:event=>sword.hurt(event)
      },site);
      await actor.ready;
      const move=walker(terrain,actor.targets,actor.obstacles);
      const sword=combat({player,targets:actor.targets});
      function walk(seconds,forward=0) {
        for(let i=0;i<Math.round(30*seconds);i++) {
          const dt=sword.timeStep(1/30);
          move(player,0,forward,dt,false,false);
          sword.update(dt,false);
          actor.update(dt);
        }
      }
      for(const action of ['stay','retreat','peace']) {
        Object.assign(player,startPose(terrain,start));
        enabled=action!=='peace';
        sword.reset();
        actor.reset();
        walk(seconds,1);
        walk(.33);
        walk(.85,action==='retreat' ? -1 : 0);
        walk(1.05);
        const stats=sword.state();
        assert.equal(stats.taken,action==='stay'?1:0,kind+' '+action);
        if(action==='stay') {
          assert.equal(stats.lastHurt.kind,attack);
          assert.equal(player.hp,100-damage);
        }
      }
      if(kind==='scavenger') {
        walk(24);
        assert.ok(actor.state().meals>=2);
      }
      if(kind==='snowkeel') {
        walk(4.5);
        assert.equal(actor.state().state,'swim');
        assert.equal(actor.targets[0].hit({damage:20}),'miss');
        assert.ok(snow.geometry.attributes.position.array.every(Number.isFinite));
      }
      actor.dispose?.();
    }
  });
}
