import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {SwordArm} from './arm.js';
import {BLADE} from './blade.js';
import {makeHand} from './hands.js';
import {Moments} from './moments.js';
import {createGear} from './gear.js';

const V = (...xyz) => new T.Vector3(...xyz);

test('the draw keeps the wrist behind the grip and leaves the trail clear through the descent', () => {
  // Use the glove and arm rig without painting the blade on a browser canvas.
  const glove = makeHand(), gripAngle = glove.hand.rotation.y;
  for (const aspect of [16 / 9, 390 / 844]) {
    const arm = Object.assign(Object.create(SwordArm.prototype), {
      ...glove, gripAngle, lowCarry: true, armed: false, scene: new T.Scene(), camera: new T.PerspectiveCamera(54),
      arm: new T.Group(), held: new T.Group(), forearm: new T.Group(), sun: new T.Group(), lag: V(),
      sword: {sword: new T.Group(), live() {}}, now: [V(), V(), V()], rest: [V(), V(0, 0, -.63), V(-.8, -.1, -.5)]
    });
    arm.makeTrail();
    arm.resize(aspect);
    arm.reset();
    const camera = new T.PerspectiveCamera(68, aspect), gear = createGear();
    gear.watch(() => { arm.armed = gear.sword; });
    const moments = new Moments(arm, {camera, gear, audio: {creak() {}, drawn() {}}});
    const at = V(0, -.34, -.75);
    let freed = 0, peak = -Infinity;
    moments.draw({
      hilt: () => ({at, point: V(.06, -.96, -.24), edge: V(1, .06, 0)}),
      strain(k) { at.y = -.34 + .13 * k; },
      free() { freed++; }
    });
    for (let frame = 0; frame < 220; frame++) {
      const planted = !arm.armed;
      moments.before(1 / 60, false, false);
      arm.update({stride: 0}, 1 / 60, V(), V(0, 1, 0), 0, 0);
      assert.equal(arm.sword.sword.visible, !planted, 'only one blade on the release frame');
      if (arm.carry < .3) {
        const wraps = arm.wristAxis.clone().applyAxisAngle(V(0, 1, 0), arm.hand.rotation.y - gripAngle).transformDirection(arm.held.matrix);
        assert.ok(wraps.angleTo(V(0, -1, 0).applyQuaternion(arm.forearm.quaternion)) < Math.PI / 5);
      }
      if (!arm.armed) continue;
      arm.arm.updateMatrix();
      const project = y => V(0, y, 0).applyMatrix4(arm.held.matrix).applyMatrix4(arm.arm.matrix).project(arm.camera);
      const tip = project(BLADE.to);
      peak = Math.max(peak, tip.y);
      if (tip.y > -.4) assert.ok(Math.min(tip.x, project(BLADE.from).x) > .14, 'blade stays right of centre');
    }
    assert.equal(freed, 1);
    assert.ok(peak > .45 && peak < .9, 'the entire point comes into view');
    assert.equal(arm.carry, 1);
    assert.equal(arm.hand.rotation.y, gripAngle);
  }
});
