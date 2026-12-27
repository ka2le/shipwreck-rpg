// Bare hands. Two gloved fists that hang low on the way and come up by themselves when somebody means harm. Both are
// worked out as right hands. The left one is mirrored, like the hand that holds the flask.
import * as THREE from 'three';
import {Sculpt} from './sculpt.js';
import {FISTS} from './gear.js';

const {clamp, lerp, smoothstep} = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z), DOWN = V(0, -1, 0);

// Palm down, knuckles along -Z, thumb to the left and the wrist towards +Z.
function makeFist(material) {
  const s = new Sculpt(), hide = '#71442a', pad = '#835739', wrist = V(.002, .012, .083);
  s.ball([0, .003, .002], [.044, .0225, .047], hide, .013);
  s.chain([[0, .005, .03, .026], [.001, .009, .058, .027], [...wrist.toArray(), .029]], hide, .016);
  s.ball([.006, -.017, .012], [.032, .02, .032], hide, .012); // the heel of the palm
  s.ball([-.006, -.019, -.022], [.041, .0235, .027], hide, .006); // nothing to hold on to, so the hand is closed
  for (const [x, l, r] of [[-.0315, .96, .0126], [-.0108, 1.05, .0131], [.0108, 1, .0127], [.0312, .84, .0114]]) {
    // Down from the knuckle, back under the palm and tucked in.
    s.chain([[x, .008, -.036, r * 1.24], [x * 1.02, -.002, -.041 - .014 * l, r * 1.12], [x * 1.02, -.03 * l, -.04 - .015 * l, r * 1.06],
      [x * .98, -.041 * l, -.026, r], [x * .95, -.036, -.008, r * .92]], hide, .0036);
    s.ball([x * 1.02, .0165, -.043], [r * .98, .0068, .0135], pad, .006, [-.35, 0, 0]); // sewn guard over each knuckle
  }
  // The thumb lies across the first two fingers.
  s.chain([[-.022, -.004, .034, .02], [-.041, -.012, .014, .0178], [-.0465, -.025, -.009, .0158], [-.034, -.041, -.03, .0142], [-.01, -.0475, -.039, .0128]], hide, .006);
  s.ball([-.0035, -.0535, -.0425], [.0075, .0045, .0075], pad, .003);
  const mesh = new THREE.Mesh(s.mesh({cell: .003, margin: .006, occlusion: .017, paint(color, p, n, ao) {
    color.multiplyScalar((.9 + .1 * Math.sin(p.x * 1390 + p.z * 465) * Math.cos(p.y * 1125 - p.z * 318) + .24 * Math.max(0, n.y)) * ao);
  }}), material);
  return {mesh, wrist};
}

// A pose is the place of the fist, where its knuckles point, where the back of the hand looks and where the elbow is.
const pose = (at, to, back, elbow) => [V(...at), V(...to), V(...back), V(...elbow)];
const LOW = pose([.235, -.335, -.5], [-.12, .1, -1], [.62, .72, .1], [.36, -.62, -.02]);
const GUARD = pose([.172, -.186, -.5], [-.3, .74, -.62], [.74, .48, .22], [.33, -.62, -.24]);
const COVER = pose([.15, -.165, -.43], [-.36, .84, -.42], [.74, .4, .3], [.3, -.62, -.24]);
// [when, …pose]. One straight, for either hand, and the uppercut of the right.
const STRAIGHT = [
  [.05, ...pose([.2, -.19, -.38], [-.2, .5, -.8], [.72, .6, .1], [.34, -.55, -.02])],
  [.1, ...pose([.115, -.125, -.63], [-.1, .16, -1], [.42, .9, .1], [.31, -.45, -.14])],
  [.135, ...pose([.024, -.062, -.8], [-.05, .05, -1], [.1, 1, .05], [.24, -.43, -.36])],
  [.18, ...pose([.016, -.064, -.81], [-.04, .04, -1], [.06, 1, .05], [.24, -.43, -.37])],
  [.27, ...pose([.09, -.135, -.66], [-.14, .3, -.95], [.42, .86, .1], [.31, -.48, -.2])]
];
const UPPERCUT = [
  [.13, ...pose([.29, -.36, -.36], [-.1, .1, -1], [.7, .3, -.4], [.4, -.6, .1])],
  [.2, ...pose([.16, -.26, -.62], [-.12, .6, -.8], [.3, -.3, -.9], [.32, -.62, -.24])],
  [.245, ...pose([.05, -.05, -.74], [-.12, .97, -.25], [.12, .2, -1], [.24, -.6, -.44])],
  [.29, ...pose([-.015, .1, -.7], [-.2, 1, .1], [.1, .05, -1], [.18, -.55, -.5])],
  [.42, ...pose([-.02, .12, -.62], [-.25, 1, .2], [.1, .1, -1], [.17, -.5, -.46])]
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
      return {side, group, palm, forearm, now: copy(LOW), from: copy(LOW), free: 1};
    });
    this.wrist = wrist.multiplyScalar(1.1);
    this.poses = {LOW: copy(LOW), GUARD: copy(GUARD), COVER: copy(COVER)};
    this.temp = copy(LOW);
    arm.scene.add(this.root);
    this.reset();
  }
  reset() {
    this.up = this.sway = 0;
    this.swing = null;
    for (const h of this.hands) { toward(h.now, this.poses.LOW, 1); h.free = 1; }
  }
  resize(aspect) {
    const narrow = Math.min(1, aspect / 1.53), portrait = 1 - smoothstep(aspect, .4, 1);
    this.narrow = lerp(narrow, 1, .22);
    this.back = .14 * portrait;
    for (const [name, from] of Object.entries({LOW, GUARD, COVER})) {
      const to = this.poses[name];
      toward(to, from, 1);
      for (const i of [0, 3]) to[i].x *= this.narrow;
      to[0].z -= this.back; to[0].y -= .02 * portrait;
    }
  }
  sample({keys}, spec, t, hand) {
    const list = [[0, ...hand.from], ...keys, [spec.time, ...this.poses.GUARD]];
    let i = 0;
    while (i < list.length - 2 && t > list[i + 1][0]) i++;
    const raw = clamp((t - list[i][0]) / (list[i + 1][0] - list[i][0]), 0, 1), k = i === 0 ? raw * (2 - raw) : i >= list.length - 3 ? raw * raw * (3 - 2 * raw) : raw;
    const at = j => list[clamp(j, 0, list.length - 1)].slice(1);
    return curve(at(i - 1), at(i), at(i + 1), at(i + 2), k, this.temp);
  }

  // ready: somebody close by means harm. free: how much of [right, left] is not busy with something else.
  update(dt, {swing, ready, dead}, free = [1, 1]) {
    const {arm} = this;
    this.root.visible = !arm.armed;
    if (!this.root.visible) return;
    if (swing && swing !== this.swing) for (const h of this.hands) toward(h.from, h.now, 1);
    this.swing = swing;
    this.up += ((ready || swing ? 1 : 0) - this.up) * (1 - Math.exp(-(ready || swing ? 11 : 3.2) * dt));
    const move = swing && MOVES[swing.n], spec = swing && FISTS[swing.n], t = swing ? swing.t * swing.spec.pace : 0;
    this.hands.forEach((h, i) => {
      const {LOW: low, GUARD: guard, COVER: cover} = this.poses;
      if (move?.hand === i) toward(h.now, this.sample(move, spec, t, h), 1);
      else {
        const goal = toward(toward(this.temp, low, 1), move ? cover : guard, smoothstep(this.up, 0, 1));
        toward(h.now, goal, 1 - Math.exp(-(move ? 16 : 10) * dt));
      }
      h.free += clamp(free[i] - h.free, -dt * 6, dt * 5);
      h.group.visible = h.free > .02;
      const [at, to, back, elbow] = h.now, z = to.clone().normalize().negate(), x = V(0, 0, 0).crossVectors(back, z).normalize(), y = V(0, 0, 0).crossVectors(z, x);
      // Arms swing against each other on the way. Fists that are up only breathe.
      const calm = 1 - this.up, stride = arm.stride * calm, beat = Math.sin(arm.step * .5 + (i ? Math.PI : 0));
      const place = at.clone();
      place.y += .034 * stride * beat - .012 * Math.abs(Math.cos(arm.step)) * arm.stride * this.up + .004 * Math.sin(arm.time * 1.7 + i * 2) - (1 - h.free) * .3;
      place.z -= .05 * stride * beat;
      h.palm.matrix.makeBasis(x, y, z).setPosition(place);
      h.palm.matrixWorldNeedsUpdate = true;
      const wrist = h.forearm.position.copy(this.wrist).applyMatrix4(h.palm.matrix);
      h.forearm.quaternion.setFromUnitVectors(DOWN, elbow.clone().sub(at).add(V(0, 0, .083)).normalize());
      h.forearm.position.copy(wrist);
    });
    // The whole body goes along: weight behind a blow, a flinch, the way down at the end.
    const jolt = arm.jolt * arm.jolt, drop = arm.drop, {lag} = arm;
    this.root.position.set(-lag.x * .3, lag.y * .28 - jolt * .05 - drop * .7, jolt * .05);
    this.root.rotation.set(arm.tilt + lag.y * .5 + jolt * .14 - drop * .6, -lag.x * .7, -lag.z - lag.x * .4 + jolt * .1);
  }
}
