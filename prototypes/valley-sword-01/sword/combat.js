// The same three cuts, buffer, step and grace as Sword Island.
// The Grove has left-positive yaw and live targets at several different heights.
import { clamp } from '../../../shared/walk.js';
import { createFire } from './fire.js';
import { impacts } from './impacts.js';

export const SWINGS = [
  {time: .52, hit: [.13, .235], chain: .35, damage: 20, arc: 1.2, reach: 2.75, from: 1, to: -1, push: 2.4},
  {time: .52, hit: [.12, .225], chain: .35, damage: 20, arc: 1.2, reach: 2.75, from: -1, to: 1, push: 2.4},
  {time: .82, hit: [.215, .315], chain: .6, damage: 34, arc: .8, reach: 3, from: .35, to: -.35, push: 5.5, heavy: true},
];

export function bearing(p, target) {
  const a = p.yaw + Math.atan2(target.x - p.x, p.z - target.z);
  return Math.atan2(Math.sin(a), Math.cos(a));
}

const alive = target => target.hp > 0;
const hunting = target => alive(target) && target.engaged;
const range = (p, target) => Math.hypot(target.x - p.x, target.z - p.z);

// Give the wrist room to drop for a rat at the player's feet, including on
// slopes, but a swing into the sky or down into the dirt should still whiff.
function inPlane(p, target, distance) {
  const scale = p.scale ?? 1;
  const height = target.y - (p.y - .48 * scale);
  const tilt = Math.atan2(height, Math.max(1.25 * scale, distance));
  return Math.abs(height) < 1.65 * scale + target.radius &&
    Math.abs(tilt - p.pitch) < .78 + Math.atan2(target.radius, Math.max(scale, distance)) && !target.covered;
}

// gear says what the hero fights with, see gear.js. Without it this is the plain sword.
export function combat(ctx, effects = {}) {
  const {player: p, targets, bites, clearPath = () => true, fullWorld = false, gear = {swings: SWINGS}} = ctx;
  const fire = createFire();
  const magic = impacts(ctx,effects);
  let swing, combo, comboTime, buffer, grace, calm, stop, stats;
  let shield, charge;

  // Spring adds room for a potion. Only a new life starts full. Storm keeps
  // one charge across all five presets and only recharges while worn.
  function equip() {
    if (gear.health) {
      p.maxHp = gear.health;
      p.hp = Math.min(p.hp, p.maxHp);
    }
    if (!gear.has?.('tailwind')) gear.gust = 0;
    gear.shield = gear.has?.('ward') ? shield : 0;
    gear.charge = charge;
  }
  gear.watch?.(equip);

  function reset() {
    swing = null;
    fire.clear();
    magic.clear();
    shield = charge = gear.gust = 0;
    equip();
    combo = comboTime = buffer = grace = calm = stop = 0;
    stats = {swings: 0, hits: 0, kills: 0, taken: 0, lastHit: null, lastHurt: null};
    p.hp = p.maxHp;
  }
  reset();

  function hurt({source, x, z, kind, damage, knockback = 4.5}) {
    if (ctx.ring?.safe || p.debugFlight || p.hp <= 0 || grace > 0 || !(damage > 0)) return 'miss';
    const a = bearing(p, {x, z}), blocked = Math.min(gear.shield, damage);
    shield -= blocked;
    gear.shield -= blocked;
    damage -= blocked;
    gear.gust = gear.charge = charge = 0;
    p.hp = Math.max(0, p.hp - damage);
    grace = .3;
    calm = 0;
    knockback *= p.scale ?? 1;
    p.vx -= Math.sin(a - p.yaw) * knockback;
    p.vz += Math.cos(a - p.yaw) * knockback;
    if (!p.hp) swing = null;
    stop = Math.max(stop, .04);
    stats.taken++;
    stats.lastHurt = {source: source?.id ?? source, kind, damage};
    effects.hurt?.(a, damage, !p.hp, blocked > 0);
    return 'hit';
  }

  // A drop has no attacker to face or flee from, and neither a blow a moment
  // earlier nor any ward softens the ground.
  function bruise({source, kind, damage}) {
    if (ctx.ring?.safe || p.debugFlight || p.hp <= 0 || !(damage > 0)) return 'miss';
    if (kind === 'fall' && gear.has?.('milkweed')) return 'miss';
    gear.gust = gear.charge = charge = 0;
    p.hp = Math.max(0, p.hp - damage);
    calm = 0;
    if (!p.hp) swing = null;
    stats.taken++;
    stats.lastHurt = {source, kind, damage};
    effects.hurt?.(null, damage, !p.hp);
    return 'hit';
  }

  // Returns what the wounds took up, so a full flask is never wasted.
  function heal(amount) {
    if (p.hp <= 0) return 0;
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + amount);
    return p.hp - before;
  }

  // What the hero carries makes the same cut quicker, harder and longer.
  function tuned(cut) {
    const {pace = 1, reach = 0, through = fullWorld ? .32 : .5, burn = 0, edge = 0} = gear;
    return {...cut, pace, time: cut.time / pace, hit: cut.hit.map(t => t / pace), chain: cut.chain / pace,
      damage: cut.damage + (gear.bare ? 0 : edge), reach: cut.reach + reach, through, burn};
  }

  function start() {
    const {swings, reach = 0} = gear;
    const n = comboTime > 0 ? combo % swings.length : 0;
    const spec = tuned(swings[n]);
    // A preset switch changes the next stroke, even between two contacts in a sweep.
    swing = {n, spec, bare: !!gear.bare, stones: new Set(gear.set), t: 0, struck: new Set(), tilt: 0, aim: 0};
    combo = n + 1;
    comboTime = spec.time + .35;
    buffer = 0;
    stats.swings++;

    // Measure the opening step in the walker's metres. Targets, cover
    // and both velocities stay in the shared valley coordinate system.
    const scale = p.scale ?? 1;
    let distance = 4.3;
    for (const target of targets) {
      if (!alive(target) || target.prop) continue; // a barrel is no reason to lunge
      const d = range(p, target);
      if (d >= distance * scale || Math.abs(bearing(p, target)) >= .6 || !inPlane(p, target, d)) continue;
      if (clearPath(p.x, p.z, target.x, target.z)) distance = d / scale;
    }
    // Let a boxer already stepping in carry a little weight into the next
    // punch. Leave a retreat or sidestep alone. The walker resolves the step
    // against actual terrain before contact, including at the garden scale.
    const forward = -p.vx * Math.sin(p.yaw) - p.vz * Math.cos(p.yaw);
    const follow = fullWorld && n > 0;
    const stepping = gear.bare && forward > 1.2 * scale && distance < 2.8;
    if (!p.debugFlight && (!follow || stepping) && (!gear.bare || forward >= 0) && distance > 1.7 + reach && distance < 4.3) {
      const step = Math.min(follow ? 2 : 4.6, (distance - 1.5 - reach) * 3.4) * scale;
      p.vx -= Math.sin(p.yaw) * step;
      p.vz -= Math.cos(p.yaw) * step;
    }
    effects.swing?.(n);
  }

  function cut(before) {
    const {spec, struck, t, bare} = swing;
    const scale = p.scale ?? 1;
    const {through, burn} = spec;
    const [opening, end] = spec.hit;
    if (before >= end) return;
    const k = clamp((t - opening) / (end - opening), 0, 1);
    const blade = (spec.from + (spec.to - spec.from) * k) * spec.arc;
    const contacts = [];
    let best = Infinity;
    for (const target of targets) {
      if (!alive(target) || struck.has(target.id)) continue;
      const d = range(p, target);
      if (d - target.radius > spec.reach * scale || !inPlane(p, target, d)) continue;
      const a = bearing(p, target);
      const slack = Math.asin(Math.min(1, target.radius / Math.max(d, .001)));
      if (Math.abs(a) > spec.arc + slack * .5) continue;
      if (!clearPath(p.x, p.z, target.x, target.z)) continue;
      // A straight punch meets the first surface along the line of aim.
      // With two bodies either side, favour the one closer to that line.
      const score = bare ? (d - target.radius) / scale + 3 * Math.max(0, Math.abs(a) - slack)
        : Math.abs(a) * 2 + d / scale;
      if (!struck.size && score < best) {
        best = score;
        swing.tilt = clamp(Math.atan2(target.y - p.y, Math.max(1.2 * scale, d)) - p.pitch + .07, -.44, .38);
        if (bare) swing.aim = clamp(a, -.32, .32);
      }
      const passed = spec.from > 0 ? blade <= a + slack : blade >= a - slack;
      if (t >= opening && (bare || passed || k >= 1)) contacts.push({target, a, d, score});
    }
    // A long frame can span several bodies. Resolve them in blade order.
    contacts.sort(bare ? (a, b) => a.score - b.score : (a, b) => spec.from * (b.a - a.a) || a.d - b.d);
    for (const {target, a} of contacts) {
      if (struck.size && !through) break; // a fist stops in the first body
      // The follow-through can nick a second body but cannot stagger a
      // whole group. A clean answer to a missed leap catches exposed flesh.
      const dx=Math.sin(a-p.yaw),dz=-Math.cos(a-p.yaw);
      const breakGuard=spec.heavy && swing.stones.has('aftershock') && !struck.size && Math.abs(a)<=.84;
      const guarded=fullWorld && !breakGuard && target.engaged && target.guard?.(dx,dz,spec.heavy);
      const glancing=fullWorld && (guarded || !!struck.size || Math.abs(a)>.84);
      const heavy = !!spec.heavy && !glancing;
      const counter=fullWorld && !glancing && (target.state==='recover' || target.state==='reel');
      const force=struck.size ? through : guarded ? .4 : glancing ? .55 : counter ? 1.5 : 1;
      const damage = Math.round(spec.damage*force);
      const hit = {kind:bare ? 'fist' : 'sword',damage,heavy,glancing,counter,dx,dz,side:spec.to,flame:burn>0,
        knockback:spec.push*scale*(glancing ? .3 : 1)};
      const outcome = target.hit(hit);
      if (outcome === 'miss') continue;
      struck.add(target.id);
      if (outcome !== 'hit') continue;

      const killed = !alive(target);
      if (!glancing) swing.clean=true;
      if (!killed && !target.prop) magic.strike(swing,target);
      if (burn && !killed && !target.prop) fire.light(target, damage * burn);
      stop = Math.max(stop, killed ? .1 : heavy ? .085 : counter ? .068 : glancing ? .023 : bare ? .041 : .052);
      stats.hits++;
      if (killed && !target.prop) stats.kills++;
      stats.lastHit = {id: target.id, kind: target.kind, damage, heavy, killed};
      effects.hit?.(target, hit, killed, a);
    }
  }

  function burnt(target) {
    stats.kills++;
    effects.burnt?.(target);
  }

  function update(dt, attack, held = false, handDt = dt) {
    if (p.hp <= 0) return;
    grace = Math.max(0, grace - dt);
    if (gear.has?.('ward') && shield < 25) {
      charge = Math.min(6, charge + dt);
      if (charge > 6 - 1e-8) { charge = 6; shield = gear.shield = 25; }
      gear.charge = charge;
    }
    fire.update(dt, burnt);
    magic.update(dt);
    if (bites?.captured) {
      swing=null;
      combo=comboTime=buffer=calm=0;
      return;
    }
    // Let a committed cut finish. Do not spend a buffered tap when the
    // ring releases the walker, even if it came just before the crossing.
    if (ctx.ring?.locked) {
      attack = held = false;
      buffer = 0;
    }
    calm = targets.some(hunting) || (fullWorld && (attack || held || swing)) ? 0 : calm + dt;
    // Wounds stay with the walker in the Full world until a potion closes
    // them. The single encounters let them heal between two attempts.
    if (!fullWorld && calm > 2.2 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 26 * dt);
    // A deliberate tap can queue the next blow. Holding repeats only as
    // long as the button stays down, so releasing it frees the next step.
    buffer = attack ? .22 : Math.max(0, buffer - dt);
    const wants = held || buffer > 0;
    // Inside the ring the raised sword uses the hand clock. Finish a cut
    // on that clock too, without speeding up a burn, tether or shield.
    comboTime -= handDt;
    if (swing) {
      const before = swing.t;
      swing.t += handDt;
      cut(before);
      magic.wave(swing);
      const {t, spec} = swing;
      // A missed swing has to finish its arc. Chaining on contact rewards
      // closing the distance before committing to the first cut.
      const chain=!fullWorld || (!spec.heavy && swing.struck.size);
      if (t >= spec.time || (t >= spec.chain && wants && chain)) swing = null;
    }
    if (!swing && wants) start();
  }

  // Account for fractions of a frame on slower devices, so a heavy blow
  // still stops the action when the next frame arrives 90 ms later.
  function timeStep(dt) {
    const held = Math.min(stop, dt);
    stop -= held;
    return dt - held * .94;
  }

  return {
    reset, update, timeStep, hurt, bruise, heal,
    clear: () => { buffer = 0; },
    get swing() { return swing; },
    burning: fire.lit,
    bonds: magic.bonds, frost: magic.frost,
    get calm() { return calm; },
    state: () => ({...stats, hp: p.hp, maxHp: p.maxHp, shield: gear.shield, charge, gust: gear.gust, attacking: !!swing, time: swing?.t ?? 0,
      combo: comboTime > 0 ? combo : 0, grace, calm,
      tethers:[...magic.bonds].map(pair=>[pair.first,pair.second]),
      frost:[...magic.frost.values()].map(ice=>({...ice}))})
  };
}
