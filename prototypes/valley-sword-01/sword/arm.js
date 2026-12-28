// First-person sword arm: the sword of blade.js, a gloved hand, and hand-keyed
// swings that follow the rules' timing.
import * as THREE from 'three';
import {Sculpt} from './sculpt.js';
import {makeHand as makeWorldHand, makeForearm as makeWorldForearm} from './hands.js';
import {SWINGS} from './combat.js';
import {BLADE, makeSword} from './blade.js';

const {clamp, lerp} = THREE.MathUtils;
const smoothstep = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function makeHand() {
  // The grip has a 16 mm radius. Sculpt with +Y towards the guard and
  // +Z towards the wrist, palm on the right and thumb opposing the fingers.
  const s = new Sculpt(), hide = '#71442a', pad = '#835739', lining = new THREE.Color('#342117');
  const wrist = V(.028, -.048, .079);
  s.ball([.034, -.002, .002], [.019, .045, .035], hide, .012);
  s.chain([[.033, -.023, .004, .019], [.03, -.026, .036, .025], [...wrist.toArray(), .029]], hide, .018);
  s.chain([[.033, .023, -.006, .018], [.032, .012, .018, .02], [.027, -.007, .044, .024]], hide, .012);

  // Stagger the knuckles and bring each fingertip back to the near face.
  const fingers = [
    [.035, .0116, -.011, .023], [.013, .012, -.006, .024],
    [-.009, .0114, -.009, .023], [-.029, .01, -.015, .018]
  ];
  for (const [y, r, x, z] of fingers) {
    s.chain([[.034, y, 0, r * 1.25], [.026, y, -.019, r * 1.12], [.005, y, -.028, r],
      [-.014, y - .001, -.024, r], [-.027, y - .003, -.004, r * .94],
      [-.023, y - .003, .012, r * .94], [x, y - .002, z, r * .9]], hide, .003);
  }
  // Heel of the thumb, web and folded tip over the first two fingers.
  s.chain([[.022, -.008, .044, .022], [.012, .016, .037, .019], [.003, .03, .035, .015]], pad, .012);
  s.chain([[.005, .029, .035, .015], [-.017, .032, .037, .014],
    [-.032, .026, .027, .013], [-.039, .013, .011, .0115]], pad, .004);
  function wear(color, p, n, ao) {
    const distance = Math.hypot(p.x, p.z);
    color.lerp(lining, 1 - smoothstep(.016, .034, distance));
    const grain = Math.sin(p.x * 1390 + p.z * 465) * Math.cos(p.y * 1125 - p.z * 318);
    const crease = smoothstep(.034, .038, distance) * smoothstep(.001, .005, Math.abs(p.z - .003 + p.y * .12));
    color.multiplyScalar((.92 + .12 * grain + .22 * Math.max(0, n.y) + .11 * crease) * ao);
  }
  const hand = new THREE.Mesh(s.mesh({cell: .0026, margin: .006, occlusion: .018, paint: wear}),
    new THREE.MeshStandardMaterial({vertexColors: true, roughness: .72}));
  hand.rotation.y = Math.PI + 1.16;
  hand.position.y = .024;
  hand.updateMatrix();
  return {hand, wrist: wrist.applyMatrix4(hand.matrix)};
}

function makeForearm() {
  // Points down -Y from the wrist: leather bracer over a deep teal sleeve.
  const s = new Sculpt(), teal = '#1f5c5e', leather = '#54341f', bronze = '#b98a45';
  s.chain([[0, -.04, 0, .037], [0, -.09, 0, .044], [0, -.19, .004, .053]], leather, .012);
  s.chain([[0, -.17, .002, .058], [0, -.27, .004, .068], [.004, -.42, .008, .082], [.01, -.62, .01, .09]], teal, .008);
  s.ball([0, -.165, .002], [.061, .0085, .061], bronze, .004);
  s.chain([[0, -.03, -.042, .006], [0, -.09, -.05, .009], [0, -.15, -.056, .005]], bronze, .006);
  for (const x of [-1, 1]) for (let i = 0; i < 3; i++) s.limb([0, -.055 - i * .035, -.045 - i * .003], [x * .022, -.04 - i * .035, -.04 - i * .003], .0055, .003, bronze, .004);
  s.relief = (x, y, z) => y < -.18 ? Math.sin(y * 62 + Math.sin(Math.atan2(x, z) * 3) * 1.4) * .0042 + Math.sin(Math.atan2(x, z) * 7 + y * 30) * .0016 : 0;
  const arm = new THREE.Mesh(s.mesh({cell: .0095, margin: .012, occlusion: .035}), new THREE.MeshStandardMaterial({vertexColors: true, roughness: .8}));
  // Turn the cuff around the wrist pivot so the leather still overlaps
  // the glove when the wrist bends. Dimensions in millimetres.
  const edge = '#2c1a14', trim = '#d9a95f', segments = 48;
  const rings = [
    [35, -39, edge], [41, -37, bronze], [42, -35, trim], [42, -32, bronze], [40, -31, edge],
    [40, -29, leather], [39, -15, leather], [39, -14, edge], [41, -13, bronze], [41, -10, trim],
    [40, -9, bronze], [39, -8, edge], [39, 0, leather], [38, 3, '#905735'], [35, 5, leather], [23, 5, edge], [21, 0, edge]
  ];
  const cuff = new THREE.LatheGeometry(rings.map(([r, y]) => new THREE.Vector2(r / 1000, y / 1000)), segments);
  const colors = [], strip = rings.flatMap(([, , color]) => new THREE.Color(color).toArray());
  for (let i = 0; i <= segments; i++) colors.push(...strip);
  cuff.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  arm.add(new THREE.Mesh(cuff, new THREE.MeshStandardMaterial({vertexColors: true, roughness: .52, metalness: .24})));
  return arm;
}

// Keys: [time, hand position, blade direction, cutting edge direction].
const REST = [V(.37, -.29, -.69), V(-.15, .76, -.63), V(-.8, -.1, -.5)];
const KEYS = [
  [[.1, V(.4, -.0, -.44), V(.6, .76, .24), V(-.55, .1, -.8)], [.18, V(.15, -.13, -.68), V(.2, .26, -.94), V(-.93, -.3, -.2)], [.235, V(-.13, -.25, -.62), V(-.7, -.1, -.7), V(-.7, -.36, .6)], [.33, V(-.29, -.34, -.48), V(-.93, -.3, -.16), V(-.15, -.5, .85)], [.39, V(-.27, -.36, -.48), V(-.9, -.24, -.3), V(-.25, -.5, .8)]],
  // The backhand cuts with the other edge, so the wrist never has to flip.
  [[.09, V(-.27, -.2, -.46), V(-.92, .3, .1), V(-.2, .2, .95)], [.17, V(-.02, -.19, -.68), V(-.24, .14, -.96), V(-.95, -.15, .22)], [.225, V(.2, -.14, -.62), V(.68, .16, -.7), V(-.7, -.22, -.66)], [.33, V(.38, -.08, -.48), V(.92, .38, -.02), V(-.05, -.25, -.96)], [.39, V(.38, -.11, -.49), V(.84, .5, -.16), V(.1, -.3, -.94)]],
  [[.17, V(.31, .12, -.42), V(.5, .7, .5), V(-.4, .5, -.76)], [.255, V(.12, .0, -.68), V(.16, .32, -.93), V(-.5, -.8, -.36)], [.315, V(-.05, -.24, -.66), V(-.34, -.42, -.84), V(-.5, -.72, .5)], [.4, V(-.17, -.4, -.56), V(-.52, -.66, -.54), V(-.3, -.5, .8)], [.58, V(-.16, -.39, -.55), V(-.5, -.63, -.58), V(-.3, -.52, .78)]],
];

// A smooth curve through four keys keeps the tip on an arc instead of a zigzag.
function curvePose(a, b, c, d, t, out) {
  const t2 = t * t, t3 = t2 * t;
  for (let i = 0; i < 3; i++) for (const k of ['x', 'y', 'z'])
    out[i][k] = .5 * (2 * b[i][k] + (c[i][k] - a[i][k]) * t + (2 * a[i][k] - 5 * b[i][k] + 4 * c[i][k] - d[i][k]) * t2 + (3 * b[i][k] - a[i][k] - 3 * c[i][k] + d[i][k]) * t3);
  out[1].normalize(); return out;
}
const blendPose = (a, b, t, out) => { for (let i = 0; i < 3; i++) out[i].copy(a[i]).lerp(b[i], t); out[1].normalize(); return out; };
const pose = () => [V(0, 0, 0), V(0, 1, 0), V(1, 0, 0)];

// old asks for the sword that was lost in the forest, with its settings for the emeralds, see blade.js.
export class SwordArm {
  constructor(lowCarry = false, old = false) {
    this.lowCarry = lowCarry;
    this.armed = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(54, 1, .02, 6);
    this.arm = new THREE.Group();
    const world = lowCarry && old;
    const {hand, wrist, wristAxis} = world ? makeWorldHand() : makeHand();
    this.sword = makeSword(old);
    this.wrist = wrist; this.hand = hand; this.wristAxis = wristAxis; this.gripAngle = hand.rotation.y;
    this.held = new THREE.Group(); this.held.add(this.sword.sword, hand);
    this.forearm = world ? makeWorldForearm(hand.material) : makeForearm();
    this.arm.add(this.held, this.forearm); this.scene.add(this.arm);
    this.sun = new THREE.DirectionalLight('#ffdfb0', 3.1); this.sky = new THREE.HemisphereLight('#cfe6ff', '#6c5a48', 1.15);
    this.scene.add(this.sun, this.sun.target, this.sky);
    this.rest = blendPose(REST, REST, 0, pose());
    this.now = pose(); this.start = pose(); this.temp = pose(); this.lag = V(0, 0, 0);
    this.makeTrail();
    this.reset();
  }

  reset() {
    blendPose(this.rest, this.rest, 0, this.now);
    this.carry = 1; this.act = null; this.far = this.roll = this.align = 0;
    this.points.length = 0; this.lag.setScalar(0); this.swing = null;
    this.lastT = this.step = this.stride = this.jolt = this.heat = this.drop = this.time = this.tilt = 0;
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    // Keep the glove on screen and the point clear of the sight line even
    // when an upright phone only has a few degrees of peripheral vision.
    const narrow = Math.min(1, aspect / 1.53);
    const portrait = 1 - smoothstep(.4, 1, aspect);
    this.rest[0].x = (this.lowCarry ? .445 : REST[0].x) * narrow;
    this.rest[0].z = REST[0].z - .17 * portrait;
    this.rest[0].y = (this.lowCarry ? -.264 : REST[0].y) - .045 * portrait;
    this.rest[1].x = REST[1].x * narrow;
    this.rest[1].y = REST[1].y - .14 * portrait;
    if (this.lowCarry) {
      // Rotate the two-thirds mark onto the bottom edge of the sword camera.
      const edge = this.rest[1].clone().setLength(lerp(BLADE.from, BLADE.to, 2 / 3)).add(this.rest[0]);
      this.carryPitch = -Math.atan2(edge.y, -edge.z) - THREE.MathUtils.degToRad(this.camera.fov / 2);
      this.carrySide = narrow * lerp(.145, .045, portrait);
    }
    if (!this.swing) blendPose(this.rest, this.rest, 0, this.now);
  }

  makeTrail() {
    const N = this.trailMax = 90, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aTrail', new THREE.BufferAttribute(new Float32Array(N * 4), 2).setUsage(THREE.DynamicDrawUsage));
    const index = []; for (let i = 0; i < N - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(index);
    this.trail = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {heat: {value: 0}, woken: {value: new THREE.Vector3()}},
      vertexShader: 'attribute vec2 aTrail; varying vec2 v; void main() { v = aTrail; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      // woken: how much of the flame, the frost and the gold is in the blade.
      fragmentShader: `varying vec2 v; uniform float heat; uniform vec3 woken;
        void main() { float age = v.x, along = v.y; float edge = smoothstep(0., .8, along) * (1. - smoothstep(.97, 1., along));
          float streak = .72 + .28 * sin(along * 58. + sin(along * 17.) * 3.); float a = pow(1. - age, 1.7) * (edge * .8 + smoothstep(0., .3, along) * .22) * streak;
          vec3 c = mix(vec3(.85, .93, 1.), vec3(1., .66, .3), clamp(heat + along * .25, 0., 1.));
          float lick = .5 + .5 * sin(along * 31. + age * 19. + sin(age * 23. - along * 11.) * 2.);
          c = mix(c, mix(vec3(1., .68, .22), vec3(1., .13, .015), clamp(age * 1.5 + lick * .35, 0., 1.)) * (1.1 + lick * .8), woken.x * .92);
          c = mix(c, vec3(.2, .62, 1.) * 1.7, woken.y * smoothstep(.42, .66, along));
          c += vec3(1., .74, .2) * woken.z * pow(.5 + .5 * sin(along * 95.), 9.) * 2.2 * (1. - age);
          gl_FragColor = vec4(c * a * (.5 + pow(along, 6.) * 1.1), a); }`,
    }));
    this.trail.frustumCulled = false; this.scene.add(this.trail); this.points = [];
  }

  struck(heavy) { this.heat = Math.min(1.4, this.heat + (heavy ? 1 : .55)); }
  hurt() { this.jolt = 1; }

  sample(n, t, out) {
    const keys = KEYS[n], spec = SWINGS[n], list = [[0, ...this.start], ...keys, [spec.time, ...this.rest]];
    let i = 0; while (i < list.length - 2 && t > list[i + 1][0]) i++;
    const a = list[i], b = list[i + 1], raw = clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    // Ease out of the wind-up, stay fast through the cut, settle back gently.
    const k = i === 0 ? raw * (2 - raw) : i === 1 ? raw * raw * .3 + raw * .7 : i >= list.length - 3 ? smoothstep(0, 1, raw) : i === 3 ? raw * (2 - raw) : raw;
    const at = j => list[clamp(j, 0, list.length - 1)].slice(1);
    return curvePose(at(i - 1), at(i), at(i + 1), at(i + 2), k, out);
  }

  matrixFor(p, m = new THREE.Matrix4()) {
    const y = p[1].clone().normalize(), x = p[2].clone().addScaledVector(y, -p[2].dot(y)).normalize(), z = V(0, 0, 0).crossVectors(x, y);
    return m.makeBasis(x, y, z).setPosition(p[0]);
  }

  // A little scene the hand plays by itself, unless a swing cuts it short. keys are [time, ...pose].
  play(keys, from) {
    if (from) { blendPose(from, from, 0, this.now); this.carry = 0; }
    this.act = {keys, t: 0, draw: !!from, release: !!from, start: pose().map((v, i) => v.copy(this.now[i]))};
  }
  stage(dt) {
    const {act} = this, {keys, start} = act, list = [[0, ...start], ...keys, [keys.at(-1)[0] + .5, ...this.rest]];
    act.t += dt;
    if (act.t >= list.at(-1)[0]) { this.act = null; return; }
    let i = 0;
    while (i < list.length - 2 && act.t > list[i + 1][0]) i++;
    const at = j => list[clamp(j, 0, list.length - 1)].slice(1), k = clamp((act.t - list[i][0]) / (list[i + 1][0] - list[i][0]), 0, 1);
    // Accelerate out of the wood without stopping on the first key.
    const u = act.draw && !i ? k * k * (2 - k) : i === 0 || i === list.length - 2 ? smoothstep(0, 1, k) : k;
    curvePose(at(i - 1), at(i), at(i + 1), at(i + 2), u, this.now);
    act.over = i === list.length - 2 ? k : 0;
  }

  // `look` is how far the view turned this frame, sunDir is in view space.
  // woken says how much of the flame, the frost and the gold is in the blade. longer is what the frost adds to it.
  update(player, dt, look, sunDir, speed, strafe, {woken, longer = 0} = {}) {
    this.time += dt;
    const swing = player.swing?.bare ? null : player.swing;
    if (swing && swing !== this.swing) { for (let i = 0; i < 3; i++) this.start[i].copy(this.now[i]); this.lastT = 0; }
    this.swing = swing;
    if (swing) this.act = null;
    // The grove has already drawn the planted sword on the release frame.
    const release = this.act?.release;
    const pace = swing?.spec.pace ?? 1, t = swing ? swing.t * pace : 0;
    // Let the guard rise as the pack closes. A cut can interrupt the lift.
    if (this.lowCarry) {
      const change = swing ? -(t - this.lastT) / KEYS[swing.n][0][0] :
        this.act && !this.act.over ? -dt / .2 : player.ready && !player.dead ? -dt / .34 : dt / .48;
      this.carry = clamp(this.carry + change, 0, 1);
    }
    this.jolt = Math.max(0, this.jolt - dt * 4); this.heat = Math.max(0, this.heat - dt * 2.4);
    this.drop = lerp(this.drop, player.dead ? 1 : 0, 1 - Math.exp(-5 * dt));
    for (const p of this.points) p.age += dt;
    if (swing) {
      const {n} = swing, [opening, end] = SWINGS[n].hit, from = opening - .035, to = end + .035;
      for (let s = Math.max(this.lastT, from); s <= Math.min(t, to); s += 1 / 420) {
        const m = this.matrixFor(this.sample(n, s, this.temp));
        this.points.push({a: V(0, .26, 0).applyMatrix4(m), b: V(0, BLADE.to * .995 + longer, 0).applyMatrix4(m), age: Math.max(0, t - s) / pace});
      }
      this.lastT = t; this.sample(n, t, this.now);
    } else if (release) this.act.release = false;
    else if (this.act) this.stage(dt);
    else blendPose(this.now, this.rest, 1 - Math.exp(-11 * dt), this.now);
    // On the edge of a ledge the fist holds on to the stone, see grip.js. The same when it pulls the sword out.
    const brace = this.brace?.weight || 0;
    if (brace) { this.carry *= 1 - brace; blendPose(this.now, this.brace.pose, brace, this.now); }
    while (this.points.length && (this.points[0].age > .15 || this.points.length > this.trailMax)) this.points.shift();

    // Weight: the arm trails the view, bobs with each step and leans into strafes.
    const ease = 1 - Math.exp(-13 * dt);
    this.lag.x += (clamp(look.x * 1.5, -.13, .13) - this.lag.x) * ease; this.lag.y += (clamp(look.y * 1.5, -.1, .1) - this.lag.y) * ease; this.lag.z += (strafe * .05 - this.lag.z) * ease;
    if (this.brace?.draw) this.lag.setScalar(0);
    this.stride += (Math.min(1, speed / 4) - this.stride) * (1 - Math.exp(-9 * dt)); this.step = player.stride * 1.95;
    const calm = swing ? .3 : this.act ? .3 + .7 * (this.act.over ?? 0) : 1 - brace, bobX = Math.cos(this.step) * .014 * this.stride * calm, bobY = -Math.abs(Math.sin(this.step)) * .02 * this.stride * calm, breath = Math.sin(this.time * 1.6) * .0045 * calm, jolt = this.jolt * this.jolt;
    this.arm.position.set(bobX - this.lag.x * .32, bobY + breath + this.lag.y * .3 - jolt * .06 - this.drop * .7, jolt * .05);
    const lean = player.swing && player.swing.t < player.swing.spec.hit[1] + .02 ? Math.max(player.swing.bare ? -.29 : -.44, player.swing.tilt) : 0;
    this.tilt = lerp(this.tilt, lean, 1 - Math.exp(-(lean ? 21 : 12) * dt));
    this.arm.rotation.set(this.tilt + this.lag.y * .55 + jolt * .18 - this.drop * .6, -this.lag.x * .75, -this.lag.z - this.lag.x * .45 + jolt * .1);
    if (this.lowCarry) {
      const low = smoothstep(0, 1, this.carry), sway = this.stride * low;
      this.arm.position.x += this.carrySide * low;
      this.arm.rotation.x += this.carryPitch * low + Math.cos(this.step * 2 - .65) * .012 * sway;
      this.arm.rotation.y += Math.sin(this.step) * .018 * sway;
    }

    this.held.visible = this.forearm.visible = this.armed || brace > 0;
    this.sword.sword.visible = this.armed && !release;
    this.held.matrixAutoUpdate = false; this.matrixFor(this.now, this.held.matrix); this.held.matrixWorldNeedsUpdate = true;
    // The thumb starts down. Roll the gloved palm around the shaft as
    // the point comes forward. Bring the elbow round with the wrist wraps.
    if (this.brace?.draw || this.act?.draw) {
      const age = this.act?.t ?? 0, basis = this.held.matrix.elements;
      // Grip from the right whichever side of the tree we came from.
      const approach = Math.atan2(-basis[8], basis[0]) * (1 - smoothstep(0, .17, age));
      this.roll = approach - 2.04 * (1 - smoothstep(.12, .74, age));
      this.align = lerp(.5, .76, smoothstep(.22, .7, age)) * (1 - (this.act?.over || 0));
    } else if (this.roll || this.align) {
      // A cut can interrupt the turn. Recover the fighting grip in the wind-up.
      this.roll += clamp(-this.roll, -dt * 26, dt * 26);
      this.align = Math.max(0, this.align - dt * 8);
    }
    this.hand.rotation.y = this.gripAngle + this.roll;
    const wrist = this.forearm.position.copy(this.wrist);
    if (this.roll) wrist.applyAxisAngle(V(0, 1, 0), this.roll);
    wrist.applyMatrix4(this.held.matrix);
    const forearm = V(.42 + wrist.x * .32, -.66, .02).sub(wrist);
    // Stretched out far, the elbow is still out of sight.
    this.far += (Math.max(brace, this.act ? 1 : 0) - this.far) * (1 - Math.exp(-14 * dt));
    this.forearm.scale.y = lerp(1, Math.max(1, forearm.length() / .58), Math.max(brace, this.far));
    forearm.normalize();
    if (this.align && this.wristAxis) {
      const along = this.wristAxis.clone().applyAxisAngle(V(0, 1, 0), this.roll).transformDirection(this.held.matrix);
      forearm.lerp(along, this.align).normalize();
    }
    // Keep the bracer at least 37 degrees off the wrist-to-pommel line.
    // Bias the elbow right when they line up so it doesn't flip sides.
    const pommel = V(0, -.128, 0).applyMatrix4(this.held.matrix).sub(wrist).normalize();
    const along = forearm.dot(pommel);
    if (along > .8) {
      forearm.x += (along - .8) * 2.5;
      forearm.projectOnPlane(pommel).setLength(.6).addScaledVector(pommel, .8);
    }
    this.forearm.quaternion.setFromUnitVectors(V(0, -1, 0), forearm);

    const g = this.trail.geometry, pos = g.attributes.position, info = g.attributes.aTrail; let i = 0;
    for (const p of this.points) { p.a.toArray(pos.array, i * 6); p.b.toArray(pos.array, i * 6 + 3); info.array.set([Math.min(1, p.age / .15), 0, Math.min(1, p.age / .15), 1], i * 4); i++; }
    g.setDrawRange(0, Math.max(0, (i - 1) * 6)); pos.needsUpdate = info.needsUpdate = true;
    this.trail.position.copy(this.arm.position); this.trail.rotation.copy(this.arm.rotation); this.trail.material.uniforms.heat.value = this.heat;
    if (woken) this.trail.material.uniforms.woken.value.copy(woken);
    this.sword.live(this.time, this.heat, swing?.spec.heavy, dt);
    this.sun.position.copy(sunDir).multiplyScalar(3);
  }
}
