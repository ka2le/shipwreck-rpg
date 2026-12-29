import * as THREE from 'three';
import {SUN} from '../../valley-01/layout.js';
import {combat, bearing} from './combat.js';
import {SwordArm} from './arm.js';
import {Fists} from './fists.js';
import {Moments} from './moments.js';
import {Powers} from './powers.js';
import {Draught} from './draught.js';
import {Grip} from './grip.js';
import {swordHud, attackControls} from './hud.js';
import {Sound} from './audio.js';
import {sparks} from './sparks.js';
import {impactLight} from './impact-light.js';
import {canopy} from './canopy.js';
import {MOON} from '../portals/night.js';
import {inGrove} from '../../living-grove-01/wildlife/index.js';

// ctx.gear is what the hero of the Full world carries, see gear.js. Without it this is the sword of the studies.
export function createSword(ctx) {
  const {player, targets, renderer, camera, scene, reduced, gear} = ctx;
  const arm = new SwordArm(ctx.fullWorld, !!gear), fists = gear && new Fists(arm), has = id => !!gear?.has(id);
  arm.resize(camera.aspect);
  fists?.resize(camera.aspect);
  arm.scene.environment = canopy();
  const drinking = ctx.stock && new Draught(arm, ctx.stock), hoist = ctx.hoist || (() => null), grip = ctx.hoist && new Grip(arm);
  const fx = sparks(scene), impacts = gear && impactLight(ctx), audio = new Sound(ctx.forest);
  const moments = gear && new Moments(arm, {camera, audio, gear, ring:ctx.ring, quake: k => { shake = Math.max(shake, k); }});
  const powers = gear && new Powers(arm);
  renderer.compile(arm.scene, arm.camera); // most of the arm is out of view until the first swing
  const hud = swordHud(ctx), controls = attackControls(ctx, hud.button);
  const inverse = new THREE.Quaternion(), sun = new THREE.Vector3(), moon = new THREE.Vector3(...MOON);
  const warm = [arm.sun.color.clone(), arm.sky.color.clone(), arm.sky.groundColor.clone()], cold = [0xa9ccff, 0x7f92dc, 0x3f4470].map(c => new THREE.Color(c));
  // In the snow hollow the moon lights the arm. k goes from 0 to 1 on the way in.
  let chill = 0;
  function moonlight(k) {
    if (k === chill) return;
    chill = k;
    [arm.sun.color, arm.sky.color, arm.sky.groundColor].forEach((c, i) => c.lerpColors(warm[i], cold[i], k));
    arm.sun.intensity = 3.1 - 1.5 * k;
    arm.sky.intensity = 1.15 - .45 * k;
    arm.scene.environmentIntensity = 1 - .62 * k;
  }
  const intensity = reduced ? .2 : 1, fov = camera.fov;
  const states = new Map();
  let yaw, pitch, kick, roll, shake, punch, clock, fall, rush = 0, rushing = 0, lean = 1, wary = 0;
  const woken = new THREE.Vector3(), up = new THREE.Vector3(), LONGER = .75; // the part of its reach the frost shows

  const rules = combat(ctx, {
    swing(n) { if (gear?.bare) audio.punch(n); else audio.swing(n, gear); },
    wave(centre,radius) {
      impacts.wave(centre,radius);
      shake=Math.max(shake,.56);
      audio.thud(0,true,false);
    },
    snap(leader,other) {
      audio.crackle(Math.sin(bearing(player,other)),.7);
    },
    hit(target, hit, killed, a) {
      const slain = killed && !target.prop, pan = Math.sin(a);
      if (!hit.glancing || slain) arm.struck(hit.heavy || hit.counter);
      hud.struck(slain);
      // What stands in a place of its own, such as a block of ice, has a sound of its own as well.
      if (target.rings) target.rings(pan, hit);
      else if (hit.glancing && !slain) audio.glance(pan, hit.kind === 'fist');
      else {
        if (hit.kind === 'fist') audio.thud(pan, hit.heavy, slain); else audio.hit(pan, hit.heavy, slain);
        if (hit.flame && !hit.glancing) audio.ignite(pan);
      }
      fx.burst(player, target, hit, slain, id=>rules.swing.stones.has(id));
      const weight = hit.heavy || slain ? 1 : hit.glancing ? .18 : hit.counter ? .82 : .55;
      punch = Math.max(punch, weight);
      roll += hit.side * .012 * weight;
    },
    // The fire has finished somebody the sword had already left alone.
    burnt(target) {
      const far = Math.hypot(target.x - player.x, target.z - player.z) / (player.scale ?? 1);
      fx.flames(target, 0, true);
      if (far < 16) { audio.burnt(Math.sin(bearing(player, target))); hud.struck(true); }
    },
    // angle is null for a fall, which comes from below.
    hurt(angle, damage, dead, warded) {
      if (warded) audio.ward(Math.sin(angle));
      if (!damage) { shake = Math.max(shake, .32); return; }
      hud.hurt(angle, damage);
      arm.hurt();
      audio.hurt(Math.sin(angle));
      if (dead) audio.death();
      shake = 1;
      kick += angle === null ? -.09 : .05;
      roll -= Math.sin(angle) * .06;
    }
  });

  function clear() {
    controls.clear();
    rules.clear();
  }

  // The hands hold what the hero has. What an emerald changes on the sword, moments.js shows.
  function equip(id, change) {
    arm.armed = gear.sword;
    if (id === null || id === 'sword') arm.sword.carry(gear.set, gear, change?.type === 'forge' || change?.type === 'gather');
    hud.arm(gear.bare);
  }

  function reset() {
    clear();
    audio.hushAll();
    moments?.reset();
    powers?.reset();
    impacts?.reset();
    if (gear) equip(null);
    fists?.reset();
    wary = 0;
    rules.reset(); hud.reset(); fx.reset(); arm.reset(); drinking?.reset(); grip?.reset(); states.clear();
    yaw = player.yaw;
    pitch = player.pitch;
    kick = roll = shake = punch = clock = fall = rush = rushing = 0;
  }
  gear?.watch(equip);
  reset();

  function update(dt,handDt=dt) {
    // Both hands are taken while they pull the walker up. In a hop the sword is free.
    const press = controls.readPress(), free = hoist()?.low !== false && !moments?.pull;
    rules.update(dt, free && (press || (!ctx.fullWorld && controls.held)), free && controls.held,handDt);
    const scale = player.scale ?? 1, gathering = audio.live();
    for (const t of targets) {
      const was = states.get(t.id), changed = was !== t.state;
      if (!changed && !gathering.has(t.id)) continue;
      states.set(t.id, t.state);
      if (changed) audio.hush(t.id);
      const distance = Math.hypot(t.x - player.x, t.z - player.z) / scale;
      if (distance > 14 || t.hp <= 0) continue;
      const angle = bearing(player, t), near = Math.min(1, 1.4 - distance / 14);
      if (!ctx.fullWorld) {
        if (t.state === 'windup') audio.windup(Math.sin(angle), near, t.kind);
        else if (t.state === 'leap' || t.state === 'lunge') audio.lunge(Math.sin(angle));
      } else if (!changed) audio.follow(t, angle, near);
      else if (t.state === 'windup') audio.tell(t, angle, near, was === 'lunge');
      else if (t.state === 'leap' || t.state === 'lunge') audio.launch(t.kind, angle, near);
    }
    // Raise the guard when somebody means harm. Keep it up briefly after a blow.
    wary = Math.max(0, wary - dt);
    if (fists && (rules.swing || targets.some(t => t.hp > 0 && t.engaged && Math.hypot(t.x - player.x, t.z - player.z) < 9 * scale))) wary = rules.swing ? 2.6 : Math.max(wary, 1.2);
    for (const target of rules.burning.keys()) fx.flames(target, dt);
    impacts?.update(dt,rules);
    fx.update(dt);
  }

  // View-only recoil. The input pose used by walking and aiming stays intact.
  function react(dt) {
    const s = rules.swing;
    clock += dt;
    kick *= Math.exp(-9 * dt); roll *= Math.exp(-9 * dt);
    shake *= Math.exp(-5 * dt); punch *= Math.exp(-11 * dt);
    fall += ((player.hp ? 0 : 1) - fall) * (1 - Math.exp(-3.2 * dt));
    rush += (rushing - rush) * (1 - Math.exp(-(rushing > rush ? 5 : 11) * dt));
    const {smoothstep} = THREE.MathUtils;
    const cut = s ? smoothstep(s.t, 0, s.spec.hit[0]) * (1 - smoothstep(s.t, s.spec.hit[1], s.spec.time)) : 0;
    const way = s ? s.spec.from : 0, tremor = shake * shake * .028;
    camera.position.y -= fall * 1.1 * intensity * (player.scale ?? 1);
    // Getting up on something: the head goes down over the edge and the shoulders follow one after the other.
    const up = hoist();
    if (up && (up.low || player.hp > 0 && !moments?.pull)) {
      const {t, low} = up, arc = Math.sin(Math.PI * t);
      if (t < .1) lean = -Math.sign(lean) * (low ? .5 : 1) * Math.min(1, .55 + up.rise * .4);
      if (low) camera.rotation.x -= .055 * arc * arc * intensity;
      else grip.follow(up, camera, intensity);
      camera.rotation.z += (low ? lean * .022 * arc : .009 * Math.sin(2 * Math.PI * smoothstep(t, .05, .91))) * intensity;
    }
    camera.rotation.x += (kick + Math.sin(clock * 31) * tremor - (s?.spec.heavy ? cut * .022 : 0)) * intensity;
    camera.rotation.y += (Math.sin(clock * 40) * tremor + way * cut * .012) * intensity;
    camera.rotation.z += (roll + way * cut * .012 + fall * .46) * intensity;
    if (moments) camera.rotation.x -= moments.glance(dt) * intensity;
    const next = fov + (rush * 11 - punch * 2.2) * intensity;
    if (camera.fov !== next) { camera.fov = next; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  }

  function render(dt) {
    if (arm.camera.aspect !== camera.aspect) { arm.resize(camera.aspect); fists?.resize(camera.aspect); }
    const speed = reduced ? 0 : Math.hypot(player.vx, player.vz);
    const side = (player.vx * Math.cos(player.yaw) - player.vz * Math.sin(player.yaw)) / 5;
    const look = {x: (yaw - player.yaw) * intensity, y: (pitch - player.pitch) * intensity};
    yaw = player.yaw; pitch = player.pitch;
    inverse.copy(camera.quaternion).invert();
    moonlight(ctx.portals?.chill.value ?? 0);
    sun.copy(SUN).normalize().lerp(moon, chill).applyQuaternion(inverse);
    arm.scene.environmentRotation.setFromQuaternion(inverse);
    const pose = {swing: rules.swing, stride: player.walked, dead: player.hp <= 0, ready: wary > 0};
    moments?.before(dt, !!rules.swing, pose.dead);
    const active = pose.swing ? id => pose.swing.stones.has(id) : has;
    arm.update(pose, dt, look, sun, speed, side * intensity, {woken: woken.set(+active('flame'), +active('reach'), +active('haste')), longer: active('reach') ? LONGER : 0});
    const step = player.hp > 0 && !moments?.pull ? hoist() : null, climbing = step && !step.low;
    fists?.update(dt, pose, [climbing || moments?.pull ? 0 : 1, climbing || drinking?.busy ? 0 : 1]);
    const arms = fists ? [arm.arm, fists.root] : [arm.arm];
    // Arms go up on the way down.
    if (rush > .001) for (const part of arms) {
      part.position.y += rush * .13;
      part.position.x += rush * .05;
      part.rotation.z -= rush * .3 + Math.sin(clock * 23) * rush * .02;
    }
    drinking?.update(dt, camera.aspect);
    grip?.update(step, camera, ctx.world.loose, !drinking?.busy);
    moments?.after(dt);
    if (ctx.bites) {
      const lower=ctx.bites.lowerArm;
      for (const part of arms) {
        part.position.y-=lower*.52;
        part.rotation.x-=lower*.54;
        part.rotation.z-=lower*.2;
      }
      arm.trail.visible=!ctx.bites.captured;
      hud.button.hidden=ctx.bites.captured;
    }
    powers?.update(dt, {swing: rules.swing, up: up.set(0, 1, 0).applyQuaternion(inverse), alert: rules.calm < 2 ? 1 : 0, longer: LONGER});
    hud.update(dt, rules.calm, !!rules.swing);

    // Keep Sword Island's independent depth pass so the blade never sinks
    // into the ground. Include both passes in the Grove's frame counters.
    const {autoClear, info} = renderer, {autoReset} = info;
    renderer.autoClear = info.autoReset = false;
    try {
      renderer.clearDepth();
      renderer.render(arm.scene, arm.camera);
    } finally {
      renderer.autoClear = autoClear;
      info.autoReset = autoReset;
    }
  }

  return {
    dispose() { impacts?.dispose(); },
    // The walker was turned round without moving their head. The arm has nothing to catch up with.
    turned(angle) { yaw += angle; },
    clear, reset, update, render, camera: react, hurt: rules.hurt, bruise: rules.bruise, heal: rules.heal, timeStep: rules.timeStep,
    hud: hud.root, refuse: hud.refuse, drinking,
    // The ground trembles under something heavy. strength 1 is a blow to the walker.
    quake(strength) { shake = Math.max(shake, strength); },
    // How fast the walker is falling, 0 to 1.
    hurl(speed) { rushing = speed; },
    get attacking() { return !!rules.swing; },
    // Let little creatures duck a passing hand without registering as targets.
    get striking() {
      const s=rules.swing;
      return s && s.t>=s.spec.hit[0] && s.t<=s.spec.hit[1] ? s.spec : null;
    },
    // How far the blow that is under way can be heard, see pursuit.js.
    get noise() { return rules.swing && (gear?.noise ?? true); },
    // The same sword for the world, where it waits to be found.
    replica() {
      const copy = arm.sword.sword.clone(), here = {value: 1}, skins = new Map();
      copy.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true;
        if (o.material.isShaderMaterial) return;
        if (!skins.has(o.material)) {
          const skin = o.material.clone(), woken = o.material.onBeforeCompile, key = o.material.customProgramCacheKey();
          skin.metalness *= .4; // nothing out here is mirrored in it, so bare metal would be black
          inGrove(skin, ctx.shared, here);
          const grove = skin.onBeforeCompile;
          // Rust and vine come with the material of the blade, the light and the air with the grove. It stands in a
          // light of its own as well.
          skin.onBeforeCompile = shader => {
            if (o.name === 'blade') woken(shader);
            grove(shader);
            shader.fragmentShader = shader.fragmentShader.replace('diffuseColor.rgb*.14*(1.-metalnessFactor)', 'diffuseColor.rgb*.42');
          };
          skin.customProgramCacheKey = () => key + '-found';
          skins.set(o.material, skin);
        }
        o.material = skins.get(o.material);
      });
      return copy;
    },
    // The same sword once more for the satchel, as it is now. live keeps its light moving while the world stands still.
    exhibit() { return {model: arm.sword.sword.clone(), live(dt) { arm.time += dt; arm.sword.live(arm.time, 0, false, dt); }}; },
    call(id, {x, z}, near) { audio.call(id, Math.sin(bearing(player, {x, z})), near); },
    // One of the cues in audio.js by name. at is a pan from -1 to 1 or a place in the world.
    sound(name, at, ...rest) { audio[name](typeof at === 'number' ? at : Math.sin(bearing(player, at)), ...rest); },
    // The hands pull the old sword out of its place, or hold it up for an emerald. See moments.js.
    draw: site => moments.draw(site),
    set(id, from) {
      if (gear.sword) { moments.set(id, from); return; }
      gear.take(id);
      ctx.satchel.pocket(id, from.at);
    },
    get pace() { return moments?.pace ?? 1; },
    get busy() { return !!moments?.busy; },
    state() { return {...rules.state(), held: controls.held, ...(gear && {armed: gear.sword, emeralds: [...gear.set], loose: [...gear.loose]})}; }
  };
}
