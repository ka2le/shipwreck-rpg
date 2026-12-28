import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {SwordArm} from './arm.js';
import {BLADE} from './blade.js';
import {SWINGS} from './combat.js';
import {makeHand} from './hands.js';
import {Moments} from './moments.js';
import {createGear} from './gear.js';

const V = (...xyz) => new T.Vector3(...xyz);
const at = joint => joint.getWorldPosition(V());
const dt = 1 / 60;

// Use the actual glove, sleeve and arm pass without painting the blade on a canvas.
function setup() {
  const arm = Object.assign(Object.create(SwordArm.prototype), {
    ...makeHand(), lowCarry: true, armed: false, scene: new T.Scene(), camera: new T.PerspectiveCamera(54),
    arm: new T.Group(), held: new T.Group(), forearm: new T.Group(), sun: new T.Group(), lag: V(),
    sword: {sword: new T.Group(), live() {}}, now: [V(), V(), V()], start: [V(), V(), V()], temp: [V(), V(), V()],
    rest: [V(), V(0, 0, -.63), V(-.8, -.1, -.5)]
  });
  arm.held.add(arm.hand, arm.sword.sword);
  arm.arm.add(arm.held, arm.forearm);
  arm.makeTrail();
  const camera = new T.PerspectiveCamera(68), gear = createGear();
  gear.watch(() => { arm.armed = gear.sword; });
  const moments = new Moments(arm, {camera, gear, audio: {creak() {}, drawn() {}}});
  function frame(swing) {
    moments.before(dt, !!swing, false);
    arm.update({stride: 0, swing}, dt, V(), V(0, 1, 0), 0, 0);
    arm.arm.updateMatrixWorld(true);
  }
  return {arm, camera, moments, rig: arm.pickup.rig, frame};
}

test('the open glove closes around the world hilt before either tug, then the socket carries the sword', () => {
  const {arm, camera, moments, rig, frame} = setup();
  const leather = rig.palm.children.find(p => p.isSkinnedMesh);
  assert.ok(leather && leather.geometry.attributes.skinWeight);
  const tip = name => at(rig.palm.getObjectByName(name + 'Tip'));
  const joint = name => rig.palm.getObjectByName(name);
  const closed = () => tip('thumb').distanceTo(tip('middle'));
  for (const aspect of [16 / 9, 390 / 844]) {
    moments.gear.drop();
    arm.resize(aspect);
    arm.reset();
    moments.reset();
    camera.aspect = aspect;
    camera.rotation.x = aspect > 1 ? -.39 : -.17;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const origin = V(0, -.42, -1.26), point = V(.06, -.99, -.07).normalize();
    let freed = 0, peak = -Infinity, open, before, previous, socket;
    moments.draw({
      hilt: () => ({at: origin, point, edge: V(1, .06, 0)}),
      strain(k) { origin.y = -.42 + .13 * k; },
      free() { freed++; }
    });
    for (let i = 1; i <= 220; i++) {
      const planted = !arm.armed;
      origin.z = Math.min(-.75, origin.z + .052);
      const hilt = origin.clone().project(camera);
      frame();
      assert.equal(arm.sword.sword.visible, !planted, 'only one blade on the release frame');
      if (i === 1) assert.ok(tip('index').project(arm.camera).y < -1, 'no flash before the reach');
      if (i === 23) {
        open = closed();
        assert.ok(open > .1 && !arm.hand.visible && rig.root.visible);
      }
      if (i === 32) {
        assert.ok(joint('ring0').quaternion.angleTo(new T.Quaternion()) > joint('index0').quaternion.angleTo(new T.Quaternion()));
        assert.ok(joint('thumb2').quaternion.angleTo(new T.Quaternion()) < .01, 'thumb waits for fingers');
      }
      if (i === 50) {
        assert.ok(closed() < .045 && closed() < open / 2);
        assert.equal(origin.y, -.42, 'grip has closed before applying force');
        // Contact is in the deformed leather, not just the joint positions.
        const p = V(), inverse = rig.socket.matrixWorld.clone().invert();
        let nearest = Infinity;
        for (let j = 0; j < leather.geometry.attributes.position.count; j++) {
          leather.getVertexPosition(j, p).applyMatrix4(leather.matrixWorld).applyMatrix4(inverse);
          nearest = Math.min(nearest, Math.hypot(p.x, p.z));
        }
        assert.ok(nearest > .014 && nearest <= .017, 'palm presses against the 33 mm wrap');
        before = at(rig.elbow);
      }
      if (i === 58) assert.ok(at(rig.elbow).y > before.y + .025, 'elbow loads the arm');
      if (i >= 32 && planted) {
        const grip = at(rig.socket).project(arm.camera);
        assert.ok(Math.hypot(grip.x - hilt.x, grip.y - hilt.y) < 1e-6);
        assert.equal(arm.pickup.hilt.material.colorWrite, false);
      }
      if (rig.root.visible) {
        assert.ok(rig.wrist.position.length() === .284 && rig.elbow.position.length() === .332);
        assert.ok(at(rig.wrist).distanceTo(at(rig.bracer)) < 1e-6, 'cuff follows wrist');
        if (previous) assert.ok(rig.roll.quaternion.angleTo(previous) < .42, 'forearm does not flip');
        previous = rig.roll.quaternion.clone();
        if (i > 12 && arm.carry < .3) {
          const wraps = V(-4, -18, 45).applyQuaternion(rig.wrist.quaternion);
          assert.ok(wraps.angleTo(V(0, 1, 0)) < .9, 'wrist stays within the cuff');
        }
        if (i >= 50) {
          socket ??= rig.socket.matrix.clone();
          assert.deepEqual(rig.socket.matrix, socket, 'no change of grip');
          assert.ok(at(arm.held).distanceTo(at(rig.socket)) < 1e-6);
        }
      }
      if (!arm.armed) continue;
      const project = y => V(0, y, 0).applyMatrix4(arm.held.matrixWorld).project(arm.camera);
      const pointOnScreen = project(BLADE.to);
      peak = Math.max(peak, pointOnScreen.y);
      if (pointOnScreen.y > -.4) assert.ok(Math.min(pointOnScreen.x, project(BLADE.from).x) > .14, 'blade stays right of centre');
    }
    assert.equal(freed, 1);
    assert.ok(peak > .45 && peak < .9, 'the entire point comes into view');
    assert.equal(arm.carry, 1);
    assert.ok(arm.hand.visible && !rig.root.visible);
  }
});

test('a cut takes over the draw in the wind-up', () => {
  const {arm, moments, rig, frame} = setup();
  arm.resize(16 / 9);
  arm.reset();
  moments.draw({
    hilt: () => ({at: V(0, -.24, -.78), point: V(0, -1, 0), edge: V(1, 0, 0)}),
    strain() {}, free() {}
  });
  for (let i = 0; i < 90; i++) frame();
  assert.ok(arm.armed && rig.root.visible);
  const swing = {n: 0, spec: SWINGS[0], tilt: 0, t: 0};
  const from = at(rig.socket);
  frame(swing);
  assert.ok(at(rig.socket).distanceTo(from) < .001, 'starts at the same hand');
  for (let i = 0; i < 7; i++) { swing.t += dt; frame(swing); }
  assert.ok(swing.t < swing.spec.hit[0] && arm.hand.visible && !rig.root.visible);
  assert.equal(arm.arm.scale.z, 1);
  assert.equal(arm.act, null);
});
