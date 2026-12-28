// Right arm in metres. In the palm's frame +X is the back of the hand,
// +Y runs from little finger to index and +Z leads back towards the wrist.
// Only the glove sculpt and its bind landmarks are in millimetres.
import * as T from 'three';
import {makeForearm, makeJointedGlove, makeUpperSleeve} from './hands.js';

const {clamp, smoothstep} = T.MathUtils;
const V = (...xyz) => new T.Vector3(...xyz);
const Q = () => new T.Quaternion();
const X = V(1, 0, 0), Y = V(0, 1, 0);
const WRIST = V(28, -34, 79), UPPER = .332, LOWER = .284;
const rotate = (axis, angle) => Q().setFromAxisAngle(axis, angle);

function bone(parent, name, offset = V()) {
  const part = new T.Bone();
  part.name = name;
  part.position.copy(offset);
  parent.add(part);
  return part;
}

// Flex each phalanx to the tangent of the cylinder plus its own pad.
// Thus the long middle finger reaches further round than the little one.
function digit(name, root, lengths, r, spread, radius) {
  const points = [root], turns = [];
  let contact = V(...root), previous = Q();
  for (let i = 0; i < lengths.length; i++) {
    const {x, z} = contact, length = lengths[i], pad = r * [1.035, .96, .865][i];
    const bend = Math.atan2(-z, x) + Math.acos(clamp((radius + pad) / Math.hypot(x, z), -1, 1));
    const closed = rotate(Y, bend);
    const open = rotate(X, spread).multiply(rotate(Y, [.11, .38, .56][i] + Math.abs(spread) * .64));
    const next = V(0, 0, -length);
    contact.add(next.clone().applyQuaternion(closed));
    points.push(next.applyQuaternion(open).add(V(...points[i])).toArray());
    const change = closed.multiply(open.invert());
    turns.push(previous.invert().multiply(change));
    previous = change;
  }
  return {name, r, points, turns};
}

// The thumb crosses the near face from its own saddle joint, then folds
// over index and middle. Its last joint bends obliquely to the other four.
function thumb() {
  const closed = [[26, -8, 48], [-6, 28, 44], [-36, 26, 30], [-44, 9, 6]];
  const points = [closed[0]], turns = [];
  let previous = Q();
  const open = [V(-20, 43, 9), V(-29, 14, -1), V(-25, -1, -5)];
  for (let i = 0; i < 3; i++) {
    const to = V(...closed[i + 1]).sub(V(...closed[i]));
    points.push(open[i].setLength(to.length()).add(V(...points[i])).toArray());
    const from = V(...points[i + 1]).sub(V(...points[i]));
    const change = Q().setFromUnitVectors(from.normalize(), to.normalize());
    turns.push(previous.invert().multiply(change));
    previous = change;
  }
  return {name: 'thumb', points, turns};
}

// Bind the continuous leather and its rivets to the same skeleton. A vertex
// belongs to its nearest digit and blends across a short zone at each hinge.
function skin(mesh, digits) {
  const g = mesh.geometry, pos = g.attributes.position;
  const ids = new Uint16Array(pos.count * 4), weights = new Float32Array(ids.length);
  const p = V(), q = V();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).multiplyScalar(1000);
    let best = Infinity, at = 0, mix = 1;
    for (const {lines, first} of digits) {
      for (let j = 0; j < lines.length; j++) {
        const line = lines[j], u = line.closestPointToPointParameter(p, true);
        const d = line.at(u, q).distanceToSquared(p);
        if (d >= best) continue;
        best = d;
        const end = j < 2 && u > .5 ? 1 : 0, k = j + end;
        const width = k ? 10 : 14;
        // Outside a joint, use the signed distance along the bone so
        // the heel and cuff stay attached to the palm.
        const side = line.closestPointToPointParameter(p, false);
        mix = smoothstep((side - end) * line.distance(), -width, width);
        at = first + k;
      }
    }
    ids[i * 4] = at;
    ids[i * 4 + 1] = (at - 1) % 3 ? at - 1 : 0;
    weights[i * 4] = mix;
    weights[i * 4 + 1] = 1 - mix;
  }
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(ids, 4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  return {geometry: g, material: mesh.material};
}

// A pair of hands and the draw share the same leather, sleeve and weights.
// Joint transforms and skinning palettes belong to each arm independently.
const outfits = new WeakMap();
function bindGlove(palm, material, radius, outfit) {
  const digits = [
    digit('index', [32, 34, -19], [43, 29, 21], 11.45, .16, radius),
    digit('middle', [32, 11, -21], [45, 30, 22], 11.7, .042, radius),
    digit('ring', [31, -11, -18], [42, 27, 21], 10.9, -.073, radius),
    digit('little', [29, -31, -13], [34, 23, 18], 9.7, -.21, radius),
    thumb()
  ];
  const bones = [palm];
  for (const digit of digits) {
    const points = digit.points.map(p => V(...p));
    digit.first = bones.length;
    digit.lines = [];
    digit.joints = [];
    for (let j = 0; j < 3; j++) {
      const offset = points[j].clone().sub(points[j - 1] || V()).multiplyScalar(.001);
      const joint = bone(digit.joints[j - 1] || palm, digit.name + j, offset);
      digit.joints.push(joint);
      digit.lines.push(new T.Line3(points[j], points[j + 1]));
      bones.push(joint);
    }
    bone(digit.joints[2], digit.name + 'Tip', digit.lines[2].delta(V()).multiplyScalar(.001));
  }
  palm.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(bones);
  if (!outfit.glove) {
    const glove = makeJointedGlove(material, WRIST.toArray(), digits.slice(0, 4), digits[4].points);
    outfit.glove = [skin(glove, digits), skin(glove.children[0], digits)];
  }
  for (const part of outfit.glove) {
    const mesh = new T.SkinnedMesh(part.geometry, part.material);
    mesh.bind(skeleton);
    mesh.frustumCulled = false;
    palm.add(mesh);
  }
  return digits;
}

export class ArmRig {
  constructor(material, side = 1, radius = .0165) {
    const outfit = outfits.get(material) ?? {
      upper: makeUpperSleeve(material, UPPER * 1000), lower: makeForearm(material, LOWER * 1000)
    };
    outfits.set(material, outfit);
    this.root = new T.Group();
    // Solve in the same anatomical space for both hands. Reflect the full
    // chain at the shoulder, including the thumb and its saddle joint.
    this.root.scale.x = this.side = side;
    this.shoulder = bone(this.root, 'shoulder');
    this.elbow = bone(this.shoulder, 'elbow', V(0, -UPPER, 0));
    this.roll = bone(this.elbow, 'forearm');
    this.wrist = bone(this.roll, 'wrist', V(0, -LOWER, 0));
    this.palm = new T.Bone();
    this.palm.name = 'palm';
    this.digits = bindGlove(this.palm, material, radius * 1000, outfit);
    this.palm.position.copy(WRIST).multiplyScalar(-.001);
    this.wrist.add(this.palm);
    this.socket = bone(this.palm, 'grip', V(0, -.012, 0));
    this.shoulder.add(outfit.upper.clone());
    this.bracer = outfit.lower.clone();
    this.bracer.position.y = -LOWER;
    this.bracer.rotation.x = Math.PI;
    this.roll.add(this.bracer);
  }

  // Each finger accepts independent curl values from knuckle to tip.
  curl(finger, base, middle = base, tip = middle) {
    const {turns, joints} = this.digits[finger];
    for (let i = 0; i < 3; i++) joints[i].quaternion.identity().slerp(turns[i], [base, middle, tip][i]);
  }

  // Fit a digit to another shape. Guide each segment in the palm's parent
  // frame, keeping the bind length. Store the turns relative to one another.
  fit(finger, hand, rotation, guide) {
    const {joints, lines} = this.digits[finger];
    const point = joints[0].position.clone().applyQuaternion(rotation).add(hand);
    const inverse = rotation.clone().invert();
    let parent = Q();
    return lines.map((line, i) => {
      const length = line.distance() * .001;
      const direction = guide(i, point, length).setLength(length);
      point.add(direction);
      const change = Q().setFromUnitVectors(line.delta(V()).normalize(), direction.normalize().applyQuaternion(inverse));
      const local = parent.invert().multiply(change);
      parent = change;
      return local;
    });
  }

  // Two-bone reach. The pole steers the elbow round the shoulder-wrist
  // axis. At full extension lean the shoulder forward, never stretch a bone.
  reach(shoulder, pole, hand, rotation) {
    const wrist = hand.clone().add(this.palm.position.clone().negate().applyQuaternion(rotation));
    const axis = wrist.clone().sub(shoulder), d = clamp(axis.length(), .22, UPPER + LOWER - .013);
    axis.normalize();
    const base = wrist.clone().addScaledVector(axis, -d);
    const along = (UPPER * UPPER - LOWER * LOWER + d * d) / (2 * d);
    const upper = pole.clone().projectOnPlane(axis).setLength(Math.sqrt(UPPER * UPPER - along * along)).addScaledVector(axis, along);
    const lower = wrist.sub(base).sub(upper);
    this.orient(base, upper, lower, rotation);
  }

  // +Z is the elbow hinge. The radius and ulna turn the cuff with the
  // hand, leaving only flexion and sideways deviation at the wrist.
  orient(shoulder, upper, lower, rotation) {
    const y = upper.clone().normalize().negate();
    const z = V().crossVectors(upper, lower).normalize();
    const basis = new T.Matrix4().makeBasis(V().crossVectors(y, z), y, z);
    this.shoulder.position.copy(shoulder);
    this.shoulder.quaternion.setFromRotationMatrix(basis);
    this.elbow.rotation.z = upper.angleTo(lower);
    const relative = this.shoulder.quaternion.clone().multiply(this.elbow.quaternion).invert().multiply(rotation);
    // Glove +Z faces the elbow. Factor its twist out of the remaining bend.
    const neutral = relative.clone().multiply(rotate(X, Math.PI / 2));
    this.roll.rotation.y = 2 * Math.atan2(neutral.y, neutral.w);
    this.wrist.quaternion.copy(this.roll.quaternion).invert().multiply(relative);
  }

  // Read back a socket from the actual joint chain, in the rig's space.
  grip(out) {
    out.identity();
    for (let joint = this.socket; joint !== this.root; joint = joint.parent) {
      joint.updateMatrix();
      out.premultiply(joint.matrix);
    }
    return out;
  }
}
