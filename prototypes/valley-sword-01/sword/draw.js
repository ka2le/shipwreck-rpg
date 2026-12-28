// The only action using RightArm so far. The glove first finds a world
// contact. As the wood lets go, the shoulder, elbow and wrist take over.
import * as T from 'three';
import {RightArm} from './arm-rig.js';

const {smoothstep, lerp} = T.MathUtils;
const V = (...xyz) => new T.Vector3(...xyz);
const Q = () => new T.Quaternion();
const basis = (x, y, z) => Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));

export const PULL = 1.44;

export class Draw {
  constructor(arm) {
    this.arm = arm;
    this.rig = new RightArm(arm.hand.material);
    this.gripHeight = this.rig.socket.position.y;
    // The weapon pass clears depth after the forest. Restore the planted
    // hilt's depth only, so the far fingers can pass behind the wrapping.
    this.hilt = new T.Mesh(new T.CylinderGeometry(.0165, .0165, .19, 24),
      new T.MeshBasicMaterial({colorWrite: false}));
    this.hilt.renderOrder = -1;
    this.rig.root.add(this.hilt);
    this.rig.root.visible = false;
    arm.arm.add(this.rig.root);
  }

  plant(pull, site, camera, turn, lens) {
    const {rig, hilt} = this, {t} = pull;
    this.depth = 1 / lens;
    const {at: origin, point, edge} = site.hilt();
    const at = origin.clone().sub(camera.position).applyQuaternion(turn);
    const y = point.clone().applyQuaternion(turn).normalize();
    const x = edge.clone().applyQuaternion(turn).projectOnPlane(y).normalize();
    pull.reverse ??= x.x < 0;
    if (pull.reverse) x.negate();
    const shaft = basis(x, y, V().crossVectors(x, y));
    hilt.position.copy(at).addScaledVector(y, -.01);
    hilt.quaternion.copy(shaft);

    // Seat the web between thumb and index from the near side. Once
    // seated the wrist is free to bend, but the hand cannot spin on the grip.
    if (!pull.seat) {
      const z = V(.62, 0, .78).projectOnPlane(y).normalize();
      const palm = basis(V().crossVectors(y, z), y, z);
      pull.seat = shaft.clone().invert().multiply(palm);
      rig.socket.quaternion.copy(pull.seat).invert();
    }
    const palm = shaft.multiply(pull.seat);
    const reach = 1 - smoothstep(t, .03, .53), raise = 1 - smoothstep(t, .045, .345);
    const hand = at.addScaledVector(y, -rig.socket.position.y);
    hand.add(V(.18 * reach, 0, .16 * reach).applyQuaternion(palm));
    hand.x += .05 * reach;
    // At first the player is still walking in, possibly looking straight
    // down. Start below the eye rather than at an offset from the tree.
    hand.lerp(V(.305, -.51, -.42), raise);
    palm.multiply(Q().setFromEuler(new T.Euler(-raise * .27, raise * .48 - reach * .51, -reach * .78)));
    // Elbow rises out to the side before either tug moves the hilt.
    const brace = smoothstep(t, .69, .93) - .55 * smoothstep(t, .94, 1.13) + .72 * smoothstep(t, 1.11, 1.41);
    const open = smoothstep(t, .19, .45) - smoothstep(t, .56, .84);
    const shoulder = V(.214 + brace * .02, -.255 + brace * .07 + open * .055, -.15 * (1 - raise) - .025 * brace);
    const pole = V(.95, -.58 - raise * .65 + open * 1.18 + brace * .56, .12);
    rig.reach(shoulder, pole, hand, palm);

    const relax = .4 * (1 - smoothstep(t, .04, .28));
    for (const [i, start] of [.503, .464, .437, .473, .59].entries()) {
      const close = lag => relax + smoothstep(t, start + lag, start + lag + .183);
      rig.curl(i, close(0), close(.024), close(.053));
    }
  }

  release() {
    const {rig, arm} = this;
    this.releaseDepth = this.depth;
    this.base = rig.shoulder.position.clone();
    this.upper = rig.shoulder.quaternion.clone();
    this.lower = this.upper.clone().multiply(rig.elbow.quaternion);
    this.hand = this.lower.clone().multiply(rig.roll.quaternion).multiply(rig.wrist.quaternion);
    arm.act = {draw: true, release: true, t: 0};
    arm.carry = 0;
  }

  lift(dt) {
    const {arm, rig} = this, {act} = arm;
    const t = act.t += dt, phase = (a, b) => smoothstep(t, a, b);
    const narrow = Math.min(1, arm.camera.aspect / 1.53);
    const bend = phase(.12, .61), load = phase(.51, .966), settle = phase(.95, 1.34);
    const recover = phase(1.24, 1.69);
    const check = phase(.79, 1.12) - .77 * phase(1.16, 1.55);
    this.depth = lerp(this.releaseDepth, 1, phase(1.34, 1.96));
    // Draw the elbow back, then tuck it below the forearm. The wrist
    // lags the shoulder as the point comes round. Pronation, deviation
    // and flexion are in the frame of the forearm, in radians.
    const tuck = phase(.12, .52), close = 1 - narrow;
    const shoulder = V(.25, -.18, -.09).lerp(V(.22, -.21, -.13), bend);
    const upper = V(.57, .21, -.83).lerp(V(-.025, -.64, -.81), bend);
    upper.y -= .21 * (phase(.15, .35) - phase(.35, .59));
    upper.y += .305 * load - .082 * settle - .18 * recover;
    upper.x += .90 * load;
    shoulder.x += .052 * load;
    const forearm = V(-.66, .04, -.75).lerp(V(.64, .31, -.85), tuck);
    forearm.x -= .96 * phase(.57, 1.025);
    forearm.y -= .16 * load + .025 * settle + .07 * recover;
    shoulder.x -= close * (.20 + .29 * tuck - .158 * load);
    shoulder.z -= .09 * close;
    shoulder.y -= .065 * close;
    upper.y += .205 * close * load;
    const roll = 2.96 - 1.01 * phase(.20, .62) - 2.37 * phase(.52 - close * .04, .94) - .05 * check;
    const deviation = -.29 - .675 * phase(.13, .55) + .135 * load - .058 * settle;
    const flex = .32 - .36 * bend + .78 * load + .244 * check;
    const z = forearm.clone().normalize().negate(), x = V(0, 1, 0).cross(z).normalize();
    const hand = basis(x, V().crossVectors(z, x), z)
      .multiply(Q().setFromEuler(new T.Euler(deviation, flex, roll, 'ZXY')));
    const first = phase(0, .26);
    rig.orient(this.base.clone().lerp(shoulder, first),
      V(0, -1, 0).applyQuaternion(this.upper).lerp(upper, first),
      V(0, -1, 0).applyQuaternion(this.lower).lerp(forearm, first),
      this.hand.clone().slerp(hand, first));

    // Rejoin the existing carry under the bottom of the view.
    act.over = phase(1.4, 2.01);
    if (act.over) {
      const grip = rig.grip(new T.Matrix4()), rest = arm.matrixFor(arm.rest);
      const q = Q().setFromRotationMatrix(grip).slerp(Q().setFromRotationMatrix(rest), act.over)
        .multiply(rig.socket.quaternion.clone().invert());
      const pos = V().setFromMatrixPosition(grip).lerp(arm.rest[0], act.over)
        .sub(rig.socket.position.clone().applyQuaternion(q));
      const pole = upper.normalize().sub(forearm.normalize()).lerp(V(.83, -.75, .1), act.over);
      rig.reach(shoulder, pole, pos, q);
      if (act.over === 1) arm.act = null;
    }
  }

  // A cut can start with the point still down. Follow the shorter palm
  // rotation to the first wind-up pose instead of blending opposite blade
  // directions through zero. A queued setting uses its own slower rise.
  handoff() {
    const {arm, rig} = this, {swing, act} = arm;
    const end = swing ? .09 : act.keys[0][0];
    const age = swing ? swing.t * (swing.spec.pace ?? 1) : act.t;
    if (age >= end) return false;
    if (!this.join || this.join.action !== (swing || act)) {
      const pose = swing ? arm.sample(swing.n, end, arm.temp) : act.keys[0].slice(1);
      const target = arm.matrixFor(pose).multiply(arm.hand.matrix);
      const from = rig.grip(new T.Matrix4()).multiply(rig.socket.matrix.clone().invert());
      this.join = {
        action: swing || act, depth: this.depth, socket: rig.socket.quaternion.clone(),
        from: V().setFromMatrixPosition(from), rotation: Q().setFromRotationMatrix(from),
        to: V().setFromMatrixPosition(target), turn: Q().setFromRotationMatrix(target),
        base: rig.shoulder.position.clone(), pole: rig.elbow.position.clone().applyQuaternion(rig.shoulder.quaternion)
      };
    }
    const a = this.join, k = smoothstep(age, 0, end);
    this.depth = lerp(a.depth, 1, k);
    rig.socket.quaternion.copy(a.socket).slerp(arm.hand.quaternion.clone().invert(), k);
    rig.socket.position.y = lerp(this.gripHeight, -arm.hand.position.y, k);
    rig.reach(a.base.clone().lerp(V(.24, -.25, 0), k), a.pole.clone().lerp(V(.5, -.8, .2), k),
      a.from.clone().lerp(a.to, k), a.rotation.clone().slerp(a.turn, k));
    return true;
  }

  present(active, planted) {
    const {rig, arm, hilt} = this;
    if (!active && rig.root.visible && arm.armed && (arm.swing || arm.act)) active = this.handoff();
    if (!active && this.join) {
      this.join = null;
      rig.socket.position.y = this.gripHeight;
    }
    rig.root.visible = active;
    hilt.visible = planted;
    arm.hand.visible = !active;
    arm.arm.scale.z = active ? this.depth : 1;
    if (!active) return;
    arm.forearm.visible = false;
    if (planted) {
      arm.arm.position.setScalar(0);
      arm.arm.rotation.set(0, 0, 0);
    }
    // Both the rendered sword and any interrupting swing start at the
    // socket carried by the palm.
    const m = rig.grip(arm.held.matrix);
    arm.now[0].setFromMatrixPosition(m);
    arm.now[1].setFromMatrixColumn(m, 1);
    arm.now[2].setFromMatrixColumn(m, 0);
  }
}
