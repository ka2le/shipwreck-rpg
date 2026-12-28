// Keep both contacts in a frame fixed to the lip for the whole climb.
// +Z points back towards the approach. Each arm solves with +X outwards.
import {DataTexture, Group, MathUtils, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3} from 'three';
import {ArmRig} from './arm-rig.js';

const {smoothstep, clamp, lerp, degToRad} = MathUtils;
const V = (...xyz) => new Vector3(...xyz);
const turn = (axis, angle) => new Quaternion().setFromAxisAngle(axis, angle);
const UP = V(0, 1, 0);

// The world and arms render separately. Darken just the sheltered stone
// under the pads as contact is made, with a soft edge outside the leather.
function makeShadows() {
  const data = new Uint8Array(32 * 32 * 4);
  for (let i = 0; i < 32 * 32; i++) {
    const r = Math.hypot((i % 32) - 15.5, (i >> 5) - 15.5);
    data[i * 4 + 3] = 170 * (1 - smoothstep(r, 2, 15.5));
  }
  const map = new DataTexture(data, 32, 32);
  map.needsUpdate = true;
  const pad = new Mesh(new PlaneGeometry(), new MeshBasicMaterial({map, transparent: true, depthWrite: false}));
  const group = new Group();
  for (let i = 0; i < 6; i++) group.add(pad.clone());
  return group;
}

function shade(mesh, a, b, normal, width) {
  const along = b.clone().sub(a).projectOnPlane(normal);
  mesh.scale.set(width, along.length() + .041, 1);
  mesh.position.copy(a).lerp(b, .5);
  along.normalize();
  mesh.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(V().crossVectors(along, normal), along, normal));
}

// Find room for the heel and knuckles. On rounded stones the top often
// starts further in on one side. Prefer a nearby patch with a gentle slope.
function patch(height, wide, depth) {
  let best, least = Infinity;
  for (const x of [wide, wide * .83, Math.max(.095, wide * .55)]) for (const z of [depth, 0, -.10, -.17, -.25]) {
    const y = height(x, z);
    const a = height(x - .043, z), b = height(x + .043, z);
    const c = height(x, z - .048), d = height(x, z + .048);
    const cost = 1.65 * Math.abs(x - wide) + Math.abs(z - depth) * .9 + Math.abs(y) * .3
      + Math.abs(a - b) + Math.abs(c - d) + Math.abs(a + b + c + d - 4 * y) * 2;
    if (cost < least) {
      least = cost;
      const normal = V(clamp((a - b) / .086, -.65, .65), 1, clamp((c - d) / .096, -.88, .88)).normalize();
      best = {point: V(x, y, z), normal};
    }
  }
  return best;
}

// Fit the pads, including the splayed thumb, to the actual profile. The
// proximal joints arch a little, the last joints follow the stone down.
function purchase(rig, height, wide, shadows) {
  const {point, normal} = patch(height, wide, rig.side < 0 ? -.09 : -.048);
  const back = V(rig.side < 0 ? .025 : .32, 0, 1).projectOnPlane(normal).normalize();
  const across = V().crossVectors(back, normal);
  const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(normal, across, back))
    .multiply(turn(UP, .245));
  shade(shadows.children[5], point.clone().addScaledVector(back, .047), point.clone().addScaledVector(back, -.06), normal, .16);
  const hand = point.addScaledVector(normal, -.011);
  const roots = [];
  let pivot;
  const fingers = rig.digits.map(({r}, i) => rig.fit(i, hand, rotation, (j, p, length) => {
    const direction = i === 4
      ? across.clone().addScaledVector(back, [-.08, -.51, -1.44][j])
      : back.clone().negate().addScaledVector(across, [.135, .025, -.08, -.19][i]);
    const pad = (r ?? 12.5) * [1.66, 1.04, .82][j] * .001;
    if (!j) roots[i] = p.clone().addScaledVector(normal, -.02);
    direction.setLength(length);
    for (let n = 0; n < 2; n++) {
      const dy = height(p.x + direction.x, p.z + direction.z) + pad / normal.y - p.y;
      const y = clamp(dy, -.75 * length, .75 * length);
      direction.y = 0;
      direction.setLength(Math.sqrt(length ** 2 - y ** 2)).y = y;
    }
    if (j === 2) {
      const tip = p.clone().add(direction);
      if (i === 1) pivot = tip.clone().sub(hand).applyQuaternion(rotation.clone().invert());
      shade(shadows.children[i], roots[i], tip.addScaledVector(normal, -pad), normal, .047);
    }
    return direction;
  }));
  return {hand, rotation, normal, fingers, pivot};
}

function climb(rig, site, shadows, eye, t) {
  const lead = rig.side < 0;
  const start = lead ? 0 : .095, land = lead ? .25 : .35, lift = lead ? .60 : .51;
  const reach = smoothstep(t, start + .025, land);
  const raise = smoothstep(t, start, land - .053);
  const heel = smoothstep(t, lift, lift + .075);
  const peel = smoothstep(t, lift + .043, lift + .185);
  const load = smoothstep(t, land, land + .135) * (1 - smoothstep(t, lift - .04, lift + .055));
  const palm = site.hand.clone();
  palm.x = lerp(.29, palm.x, reach) + (lead ? .025 : .063) * Math.sin(Math.PI * reach);
  palm.y = lerp(eye.y - .57, palm.y, raise) + (lead ? .131 : .116) * Math.sin(Math.PI * reach);
  palm.z = lerp(Math.max(.263, eye.z - .22), palm.z, smoothstep(t, start + .054, land));
  const rotation = site.rotation.clone().multiply(turn(UP, .27 * reach * (1 - raise) - .55 * (1 - raise) + .39 * heel + .23 * peel))
    .multiply(turn(V(0, 0, 1), .65 * (1 - reach) - .24 * peel));
  if (heel) {
    // Pivot about the longest fingertip before lifting it off the rock.
    palm.add(site.pivot.clone().applyQuaternion(site.rotation)).sub(site.pivot.clone().applyQuaternion(rotation));
    palm.addScaledVector(site.normal, .086 * Math.sin(Math.PI * peel));
    palm.lerp(V(.34, Math.max(site.hand.y + .16, eye.y - .67), eye.z - .04), peel);
  }

  // Open the fingers as they clear the lip. The index leads on the first
  // hand. Leave the fingertips behind the heel for the final push.
  for (let i = 0; i < 5; i++) {
    const wait = (lead ? [0, .008, .016, .023, .033] : [.014, 0, .008, .02, .026])[i];
    const spread = smoothstep(t, start + wait, land - .026 + wait);
    rig.curl(i, .46 * (1 - reach) + .32 * peel);
    const settle = spread * (1 - smoothstep(t, lift + .05 + wait, lift + .14));
    rig.digits[i].joints.forEach((joint, j) => joint.quaternion.slerp(site.fingers[i][j], settle));
  }
  const push = smoothstep(t, .39, .65);
  const shift = .037 * Math.sin(Math.PI * smoothstep(t, .1, .61));
  const tuck = 1 - reach + peel;
  const shoulder = V(.215 + .026 * tuck - rig.side * shift, eye.y - .236 - .061 * load, eye.z + .123 * tuck - .072 * load);
  const elbow = V(.91, -.77 + .55 * load + .42 * push, .55);
  rig.reach(shoulder, elbow, palm, rotation);
  shadows.children[0].material.opacity = smoothstep(t, land - .066, land) * (1 - smoothstep(t, lift, lift + .076));
}

export class Grip {
  constructor(arm) {
    this.arm = arm;
    this.frame = new Group();
    this.frame.matrixAutoUpdate = false;
    arm.scene.add(this.frame);
    this.hands = [-1, 1].map(side => {
      const rig = new ArmRig(arm.hand.material, side), shadows = makeShadows();
      rig.root.add(shadows);
      this.frame.add(rig.root);
      return {rig, shadows};
    });
    this.reset();
  }

  reset() {
    this.of = null;
    this.glance = null;
    this.frame.visible = false;
  }
  get on() { return !!this.of; }

  // The boots spring up early. Keep the head down while the knees tuck,
  // then straighten over the hands. The input pose and feet stay untouched.
  follow(hoist, camera, intensity) {
    const {t, edge, rise, x, y, z, way} = hoist;
    this.glance ??= clamp(.49 + camera.rotation.x, 0, .275);
    const brace = smoothstep(t, 0, .24) * (1 - smoothstep(t, .43, .83));
    const spring = .34 * smoothstep(t, 0, .26) + .66 * smoothstep(t, .24, .84);
    const stand = .16 * smoothstep(t, .16, .5) + .84 * smoothstep(t, .49, .9);
    const crouch = clamp(y + 1.42 - edge.y, -.40, .38);
    camera.position.y -= (Math.min(rise, 1.85) * (spring - stand) + crouch * brace) * intensity;
    // Catching from a jump can start much further out than walking into
    // the same lip. Let the chest take up that distance before the boots.
    const distance = Math.hypot(edge.x - x, edge.z - z);
    const gap = distance - .12 * way;
    const lean = clamp(gap - clamp(gap, .46, .645), -.23, .6) * brace * intensity;
    if (distance) camera.position.addScaledVector(V(edge.x - x, 0, edge.z - z), lean / distance);
    camera.rotation.x -= this.glance * brace * intensity;
  }

  start(hoist, camera, ground) {
    this.of = hoist;
    this.leftFree = true;
    this.frame.visible = true;
    const {edge, to} = hoist;
    const back = this.back = V(hoist.x - to.x, 0, hoist.z - to.z).normalize();
    const right = this.right = V().crossVectors(UP, back);
    const wide = lerp(.116, .237, smoothstep(camera.aspect, .45, 1.42));
    for (const hand of this.hands) {
      const {rig} = hand;
      const height = (x, z) => ground.floor(edge.x + x * rig.side * right.x + z * back.x,
        edge.z + x * rig.side * right.z + z * back.z, edge.y) - edge.y;
      hand.site = purchase(rig, height, wide, hand.shadows);
    }
  }

  // Run after the ordinary carry pose so that interrupts, combat and gear
  // continue to advance. Lower the sword out of view before the right reach.
  update(hoist, camera, ground, left = true) {
    if (!hoist || hoist.low) { if (this.on) this.reset(); return; }
    if (this.of !== hoist) this.start(hoist, camera, ground);
    // A hand already holding a flask must finish that action. Do not
    // introduce another glove halfway through a loaded push.
    this.leftFree &&= left;
    const {arm, back, right} = this, {t, edge} = hoist;
    const offset = camera.position.clone().sub(edge);
    const eye = V(offset.dot(right), offset.y, offset.dot(back));
    // The arm pass has a longer lens than the world. Match their projections
    // once, for the entire shoulder-to-fingertip chain.
    const depth = Math.tan(degToRad(camera.fov / 2)) / Math.tan(degToRad(arm.camera.fov / 2));
    this.frame.matrix.makeBasis(right, UP, back).setPosition(offset.negate())
      .premultiply(new Matrix4().makeRotationFromQuaternion(camera.quaternion.clone().invert()))
      .premultiply(new Matrix4().makeScale(1, 1, depth));
    this.frame.matrixWorldNeedsUpdate = true;

    for (const {rig, site, shadows} of this.hands) {
      rig.root.visible = (rig.side > 0 || this.leftFree) && t > (rig.side > 0 ? .10 : 0) && t < (rig.side > 0 ? .71 : .8);
      if (rig.root.visible) climb(rig, site, shadows, eye, t);
    }
    if (arm.armed) {
      const away = smoothstep(t, 0, .145) * (1 - smoothstep(t, .73, 1));
      arm.arm.position.y -= .91 * away;
      arm.arm.rotation.x -= .74 * away;
      arm.arm.rotation.z -= .45 * away;
    }
  }
}
