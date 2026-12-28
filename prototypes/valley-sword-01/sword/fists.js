// Bare hands. Two gloved fists that hang low on the way and come up by themselves when somebody means harm. Both are
// worked out as right hands. The left one is mirrored, like the hand that holds the flask.
import * as THREE from 'three';
import {makeFist} from './hands.js';
import {FISTS} from './gear.js';

const {clamp, lerp, smoothstep} = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z), DOWN = V(0, -1, 0);

// A pose is the place of the fist, where its knuckles point, where the back of the hand looks and where the elbow is.
const pose = (at, to, back, elbow) => [V(...at), V(...to), V(...back), V(...elbow)];
const LOW = pose([.235, -.335, -.5], [-.12, .1, -1], [.62, .72, .1], [.36, -.62, -.02]);
const GUARD = pose([.218, -.143, -.477], [-.25, .89, -.34], [.66, -.05, -.74], [.425, -.56, -.21]);
const COVER = pose([.231, -.123, -.435], [-.33, .9, -.28], [.59, -.09, -.81], [.38, -.54, -.17]);
// [when, …pose]. One straight, for either hand, and the uppercut of the right.
const STRAIGHT = [
  [.04, ...pose([.222, -.166, -.412], [-.32, .66, -.74], [.9, .1, -.36], [.4, -.52, -.08])],
  [.075, ...pose([.13, -.09, -.602], [-.35, .45, -.85], [.68, .69, .03], [.36, -.41, -.18])],
  [.105, ...pose([.041, -.027, -.763], [-.33, .36, -.86], [.26, .95, .19], [.31, -.41, -.38])],
  [.15, ...pose([.006, -.018, -.816], [-.36, .34, -.86], [.04, .99, .32], [.29, -.4, -.41])],
  [.211, ...pose([-.014, -.028, -.794], [-.35, .37, -.86], [.02, .98, .36], [.29, -.4, -.37])],
  [.294, ...pose([.155, -.118, -.558], [-.29, .49, -.77], [.85, .36, -.25], [.39, -.48, -.15])]
];
const UPPERCUT = [
  [.122, ...pose([.278, -.297, -.433], [-.15, .55, -.8], [.54, -.6, -.59], [.4, -.59, -.14])],
  [.2, ...pose([.051, -.069, -.668], [-.25, .85, -.46], [.28, -.39, -.92], [.24, -.61, -.34])],
  [.255, ...pose([.01, .01, -.717], [-.17, .97, -.26], [.12, -.24, -1], [.2, -.6, -.42])],
  [.32, ...pose([-.032, .077, -.685], [-.24, 1, .04], [.09, .05, -1], [.17, -.49, -.49])],
  [.398, ...pose([-.058, .139, -.611], [-.31, .99, .16], [.13, .1, -1], [.13, -.45, -.43])],
  [.55, ...pose([.12, -.057, -.476], [-.34, .93, -.18], [.54, -.19, -.8], [.32, -.51, -.18])]
];
const MOVES = [{hand: 0, keys: STRAIGHT}, {hand: 1, keys: STRAIGHT}, {hand: 0, keys: UPPERCUT}];

const copy = p => p.map(v => v.clone());
const toward = (from, to, k) => { from.forEach((v, i) => v.lerp(to[i], k)); return from; };
// A smooth curve through four keys, like the sword's.
function curve(a, b, c, d, t, out) {
  const t2 = t * t, t3 = t2 * t;
  for (let i = 0; i < 4; i++) for (const k of ['x', 'y', 'z'])
    out[i][k] = .5 * (2 * b[i][k] + (c[i][k] - a[i][k]) * t + (2 * a[i][k] - 5 * b[i][k] + 4 * c[i][k] - d[i][k]) * t2 + (3 * b[i][k] - a[i][k] - 3 * c[i][k] + d[i][k]) * t3);
  return out;
}

export class Fists {
  constructor(arm) {
    this.arm = arm;
    this.root = new THREE.Group();
    this.root.visible = false;
    const {mesh, wrist} = makeFist(arm.hand.material);
    this.hands = [1, -1].map(side => {
      const group = new THREE.Group(), palm = new THREE.Group(), forearm = arm.forearm.clone(), glove = mesh.clone();
      group.scale.x = side;
      palm.matrixAutoUpdate = false;
      glove.scale.setScalar(1.1);
      palm.add(glove);
      group.add(palm, forearm);
      this.root.add(group);
      return {group, palm, forearm, now: copy(LOW), from: copy(LOW), free: 1,
        poses: {LOW: copy(LOW), GUARD: copy(GUARD), COVER: copy(COVER)}};
    });
    this.wrist = wrist.multiplyScalar(1.1);
    this.temp = copy(LOW);
    arm.scene.add(this.root);
    this.reset();
  }
  reset() {
    this.up = 0;
    this.swing = null;
    for (const h of this.hands) {
      toward(h.now, h.poses.LOW, 1);
      h.group.rotation.set(0, 0, 0);
      h.free = 1;
    }
  }
  resize(aspect) {
    const narrow = Math.min(1, aspect / 1.53), portrait = 1 - smoothstep(aspect, .4, 1);
    const spread = lerp(narrow, 1, .18);
    this.maxAim = Math.min(.32, aspect * .26);
    this.moves = MOVES.map(({hand, keys}) => ({hand, keys: keys.map(([t, at, ...axes]) => {
      const p = at.clone();
      p.x *= spread;
      p.z -= .145 * portrait * smoothstep(p.z, -.78, -.42);
      return [t, p, ...axes];
    })}));
    this.hands.forEach(({poses}, hand) => {
      for (const [name, from] of Object.entries({LOW, GUARD, COVER})) {
        const to = toward(poses[name], from, 1);
        for (const i of [0, 3]) to[i].x *= spread;
        to[0].z -= .145 * portrait;
        to[0].y -= .041 * portrait;
      }
      // Lead with the left. Keep the rear hand close under the cheek.
      if (hand) {
        poses.GUARD[0].z -= .069;
        poses.GUARD[1].z -= .13;
        poses.GUARD[2].x += .25;
      }
    });
  }
  sample({keys}, spec, t, hand) {
    const list = [[0, ...hand.from], ...keys, [spec.time, ...hand.poses.GUARD]];
    let i = 0;
    while (i < list.length - 2 && t > list[i + 1][0]) i++;
    const raw = clamp((t - list[i][0]) / (list[i + 1][0] - list[i][0]), 0, 1), k = i === 0 ? raw * (2 - raw) : i >= list.length - 3 ? raw * raw * (3 - 2 * raw) : raw;
    const at = j => list[clamp(j, 0, list.length - 1)].slice(1);
    return curve(at(i - 1), at(i), at(i + 1), at(i + 2), k, this.temp);
  }

  // ready: somebody close by means harm. free: how much of [right, left] is not busy with something else.
  update(dt, {swing, ready}, free = [1, 1]) {
    const {arm} = this;
    this.root.visible = !arm.armed;
    if (!this.root.visible) return;
    if (swing && swing !== this.swing) {
      this.impact = null;
      for (const h of this.hands) toward(h.from, h.now, 1);
    }
    this.swing = swing;
    this.up += ((ready || swing ? 1 : 0) - this.up) * (1 - Math.exp(-(ready || swing ? 11 : 3.2) * dt));
    const move = swing && this.moves[swing.n], spec = swing && FISTS[swing.n], t = swing ? swing.t * swing.spec.pace : 0;
    this.hands.forEach((h, i) => {
      const {LOW: low, GUARD: guard, COVER: cover} = h.poses;
      let aim = 0, tilt = 0, contact = 0, recoil = 0;
      const strike = move?.hand === i;
      if (strike) {
        toward(h.now, this.sample(move, spec, t, h), 1);
        const [start, end] = spec.hit;
        const extend = smoothstep(t, start - .085, start) * (1 - smoothstep(t, end, spec.chain));
        // The arm camera uses a 54° lens and the grove uses 68°.
        // Match the projected offset on both, leaving room for the cover hand.
        aim = clamp(Math.atan(Math.tan(swing.aim) * .755), -this.maxAim, this.maxAim) * extend;
        tilt = arm.tilt;
        if (swing.struck.size) {
          // A rat can leap into the blow at either end of the hit window.
          // Catch that crossing on the knuckles, then let the wrist spring back.
          this.impact ??= {t, x: h.now[0].x, y: h.now[0].y};
          const age = t - this.impact.t;
          contact = 1 - smoothstep(age, .018, .112);
          tilt = lerp(tilt, clamp((swing.tilt - .05) * .755, -.29, .29), contact);
          recoil = Math.sin(Math.PI * smoothstep(age, 0, .138)) * (spec.heavy ? .103 : .062);
        }
      } else {
        const goal = toward(toward(this.temp, low, 1), move ? cover : guard, smoothstep(this.up, 0, 1));
        toward(h.now, goal, 1 - Math.exp(-(move ? 16 : 10) * dt));
      }
      h.free += clamp(free[i] - h.free, -dt * 6, dt * 5);
      h.group.visible = h.free > .02;
      const [at, to, back, elbow] = h.now, z = to.clone().normalize().negate(), x = V(0, 0, 0).crossVectors(back, z).normalize(), y = V(0, 0, 0).crossVectors(z, x);
      // Arms swing against each other on the way. Fists that are up only breathe.
      const calm = 1 - this.up, stride = arm.stride * calm, beat = Math.sin(arm.step * .5 + (i ? Math.PI : 0));
      const place = at.clone().addScaledVector(z, recoil);
      if (contact) {
        place.x -= this.impact.x * contact;
        place.y -= this.impact.y * contact;
      }
      place.y += .034 * stride * beat - .012 * Math.abs(Math.cos(arm.step)) * arm.stride * this.up + .004 * Math.sin(arm.time * 1.7 + i * 2) - (1 - h.free) * .3;
      place.z -= .05 * stride * beat;
      h.palm.matrix.makeBasis(x, y, z).setPosition(place);
      h.palm.matrixWorldNeedsUpdate = true;
      const wrist = h.forearm.position.copy(this.wrist).applyMatrix4(h.palm.matrix);
      const sleeve = elbow.clone().sub(wrist);
      sleeve.y -= .46 * Math.max(0, tilt); // keep the elbow below the view even when punching upwards
      h.forearm.quaternion.setFromUnitVectors(DOWN, sleeve.normalize());
      // Turn only the punching shoulder into the target. The near hand still protects the face.
      h.group.rotation.x = tilt;
      h.group.rotation.y = lerp(h.group.rotation.y, -aim, 1 - (1 - contact) * Math.exp(-44 * dt));
    });
    // The whole body goes along: weight behind a blow, a flinch, the way down at the end.
    const jolt = arm.jolt * arm.jolt, drop = arm.drop, {lag} = arm;
    this.root.position.set(-lag.x * .3, lag.y * .28 - jolt * .05 - drop * .7, jolt * .05);
    this.root.rotation.set(lag.y * .5 + jolt * .14 - drop * .6, -lag.x * .7, -lag.z - lag.x * .4 + jolt * .1);
  }
}
