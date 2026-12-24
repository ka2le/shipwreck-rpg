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
import {valleyTrail, meadowTrail, approach} from './sites.js';
import {creatures, models} from './creatures.js';
import {plantSnow} from './snow.js';

const noise=Noise(17653);
const {terrain}=finish(openValley(noise,lowerTerrain(makeTerrain(noise))));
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
  duskcoil: [.4, 'bite', 28],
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
