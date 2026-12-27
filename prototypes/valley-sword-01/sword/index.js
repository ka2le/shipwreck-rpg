import * as THREE from 'three';
import {SUN} from '../../valley-01/layout.js';
import {combat, bearing} from './combat.js';
import {SwordArm} from './arm.js';
import {Draught} from './draught.js';
import {Grip} from './grip.js';
import {swordHud, attackControls} from './hud.js';
import {Sound} from './audio.js';
import {sparks} from './sparks.js';

// The world is already lit and shadowed. Give polished steel a small
// environment of its own to reflect without redrawing the entire grove.
function canopy() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const g = canvas.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 128);
  for (const [at, color] of [[0, '#a3d8ff'], [.35, '#f7fff0'], [.46, '#829687'],
      [.51, '#3c5343'], [.58, '#696b4c'], [1, '#3d3122']]) sky.addColorStop(at, color);
  g.fillStyle = sky;
  g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 15; i++) {
    g.fillStyle = i % 2 ? '#0b241dc9' : '#203531bd';
    g.fillRect(i * 17, 15 + Math.sin(i * 4) * 11, 3 + i % 7, 45);
  }
  g.fillStyle = '#fff6db';
  g.fillRect(14, 14, 72, 26);
  const texture = new THREE.CanvasTexture(canvas, THREE.EquirectangularReflectionMapping);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createSword(ctx) {
  const {player, targets, renderer, camera, scene, reduced} = ctx;
  const arm = new SwordArm(ctx.fullWorld);
  arm.resize(camera.aspect);
  arm.scene.environment = canopy();
  const drinking = ctx.stock && new Draught(arm, ctx.stock), hoist = ctx.hoist || (() => null), grip = ctx.hoist && new Grip(arm);
  renderer.compile(arm.scene, arm.camera); // most of the arm is out of view until the first swing
  const hud = swordHud(ctx), controls = attackControls(ctx, hud.button);
  const fx = sparks(scene), audio = new Sound(ctx.forest);
  const inverse = new THREE.Quaternion(), sun = new THREE.Vector3();
  const intensity = reduced ? .2 : 1, fov = camera.fov;
  const states = new Map();
  let yaw, pitch, kick, roll, shake, punch, clock, fall, rush = 0, rushing = 0, lean = 1;

  const rules = combat(ctx, {
    swing(n) { audio.swing(n); },
    hit(target, hit, killed, a) {
      const slain = killed && !target.prop;
      arm.struck(hit.heavy);
      hud.struck(slain);
      audio.hit(Math.sin(a), hit.heavy, slain);
      fx.burst(player, target, hit, slain);
      punch = Math.max(punch, hit.heavy || slain ? 1 : .55);
      roll += hit.side * (hit.heavy ? .012 : .007);
    },
    // angle is null for a fall, which comes from below.
    hurt(angle, damage, dead) {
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

  function reset() {
    clear();
    rules.reset(); hud.reset(); fx.reset(); arm.reset(); drinking?.reset(); grip?.reset(); states.clear();
    yaw = player.yaw;
    pitch = player.pitch;
    kick = roll = shake = punch = clock = fall = rush = rushing = 0;
  }
  reset();

  function update(dt) {
    // Both hands are taken while they pull the walker up. In a hop the sword is free.
    const wants = controls.read();
    rules.update(dt, wants && !(hoist()?.low === false));
    for (const t of targets) {
      if (states.get(t.id) === t.state) continue;
      states.set(t.id, t.state);
      const distance = Math.hypot(t.x - player.x, t.z - player.z);
      if (distance > 14 || t.hp <= 0) continue;
      const pan = Math.sin(bearing(player, t));
      if (t.state === 'windup') audio.windup(pan, Math.min(1, 1.4 - distance / 14), t.kind);
      if (t.state === 'leap' || t.state === 'lunge') audio.lunge(pan);
    }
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
    camera.position.y -= fall * 1.1 * intensity;
    // Getting up on something: the head goes down over the edge and the shoulders follow one after the other.
    const up = hoist();
    if (up) {
      const {t, low} = up, arc = Math.sin(Math.PI * t);
      if (t < .1) lean = -Math.sign(lean) * (low ? .5 : 1) * Math.min(1, .55 + up.rise * .4);
      camera.rotation.x -= (low ? .055 * arc * arc : .17 * smoothstep(t, .16, .56) * (1 - smoothstep(t, .62, 1)) - .05 * smoothstep(t, 0, .12) * (1 - smoothstep(t, .12, .3))) * intensity;
      camera.rotation.z += lean * (low ? .022 * arc : .05 * Math.sin(2 * Math.PI * smoothstep(t, .1, 1))) * intensity;
    }
    camera.rotation.x += (kick + Math.sin(clock * 31) * tremor - (s?.spec.heavy ? cut * .022 : 0)) * intensity;
    camera.rotation.y += (Math.sin(clock * 40) * tremor + way * cut * .012) * intensity;
    camera.rotation.z += (roll + way * cut * .012 + fall * .46) * intensity;
    const next = fov + (rush * 11 - punch * 2.2) * intensity;
    if (camera.fov !== next) { camera.fov = next; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  }

  function render(dt) {
    if (arm.camera.aspect !== camera.aspect) arm.resize(camera.aspect);
    const speed = reduced ? 0 : Math.hypot(player.vx, player.vz);
    const side = (player.vx * Math.cos(player.yaw) - player.vz * Math.sin(player.yaw)) / 5;
    const look = {x: (yaw - player.yaw) * intensity, y: (pitch - player.pitch) * intensity};
    yaw = player.yaw; pitch = player.pitch;
    inverse.copy(camera.quaternion).invert();
    sun.copy(SUN).applyQuaternion(inverse);
    arm.scene.environmentRotation.setFromQuaternion(inverse);
    const pose = {swing: rules.swing, stride: player.walked, dead: player.hp <= 0};
    grip?.update(player.hp > 0 ? hoist() : null, player, camera, ctx.world.loose, !drinking?.busy);
    arm.update(pose, dt, look, sun, speed, side * intensity);
    // Arms go up on the way down.
    if (rush > .001) {
      arm.arm.position.y += rush * .13;
      arm.arm.position.x += rush * .05;
      arm.arm.rotation.z -= rush * .3 + Math.sin(clock * 23) * rush * .02;
    }
    drinking?.update(dt, camera.aspect);
    if (ctx.bites) {
      const lower=ctx.bites.lowerArm;
      arm.arm.position.y-=lower*.52;
      arm.arm.rotation.x-=lower*.54;
      arm.arm.rotation.z-=lower*.2;
      arm.trail.visible=!ctx.bites.captured;
      hud.button.hidden=ctx.bites.captured;
    }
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
    clear, reset, update, render, camera: react, hurt: rules.hurt, bruise: rules.bruise, heal: rules.heal, timeStep: rules.timeStep,
    hud: hud.root, refuse: hud.refuse, drinking,
    // The ground trembles under something heavy. strength 1 is a blow to the walker.
    quake(strength) { shake = Math.max(shake, strength); },
    // How fast the walker is falling, 0 to 1.
    hurl(speed) { rushing = speed; },
    get attacking() { return !!rules.swing; },
    state() { return {...rules.state(), held: controls.held}; }
  };
}
