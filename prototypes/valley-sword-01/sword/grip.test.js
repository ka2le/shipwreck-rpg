import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createFooting, EYE} from '../footing.js';
import {Grip} from './grip.js';

const V = (...xyz) => new T.Vector3(...xyz);
const camera = new T.PerspectiveCamera(68);
const arm = {
  scene: new T.Scene(), arm: new T.Group(), camera: new T.PerspectiveCamera(54),
  hand: {material: new T.MeshStandardMaterial()}
};
const grip = new Grip(arm);
const [left, right] = grip.hands.map(h => h.rig);
const leather = rig => rig.palm.children.find(p => p.isSkinnedMesh);

// Undo the arm lens and view. Read back rendered joints in the same frame
// as the stone, even while the player turns their head during a climb.
function worldMatrix() {
  const scale = Math.tan(T.MathUtils.degToRad(27)) / Math.tan(T.MathUtils.degToRad(34));
  return camera.matrixWorld.clone().scale(V(1, 1, scale));
}
const world = bone => bone.getWorldPosition(V()).applyMatrix4(worldMatrix());
const tip = (rig, name) => world(rig.palm.getObjectByName(name + 'Tip'));

function frame(hoist, ground, player, leftFree = true) {
  camera.position.copy(player);
  camera.rotation.set(-.21, .08 * Math.sin(hoist.t * 6), -.025, 'YXZ');
  if (!hoist.low) grip.follow(hoist, camera, 1);
  camera.updateMatrixWorld();
  arm.arm.position.setScalar(0);
  arm.arm.rotation.set(0, 0, 0);
  grip.update(hoist, camera, ground, leftFree);
  arm.scene.updateMatrixWorld(true);
}

function checkContact(rig, ground) {
  const index = world(rig.digits[0].joints[0]), thumb = tip(rig, 'thumb');
  assert.ok((index.x - thumb.x) * rig.side > .03, 'thumb faces the other hand');
  for (const {name} of rig.digits) {
    const p = tip(rig, name);
    const h = p.y - ground.floor(p.x, p.z);
    assert.ok(h > .005 && h < .014, name + ' pad rests on the local surface');
  }
  const skin = leather(rig), transform = worldMatrix().multiply(skin.matrixWorld), p = V();
  let clearance = Infinity;
  for (let i = 0; i < skin.geometry.attributes.position.count; i++) {
    skin.getVertexPosition(i, p).applyMatrix4(transform);
    clearance = Math.min(clearance, p.y - ground.floor(p.x, p.z));
  }
  assert.ok(clearance > -.005 && clearance < .002, 'glove touches the rock ' + clearance);
}

test('walking and jumping to a lip plant the two gloves separately, then push off without slipping', () => {
  assert.equal(leather(left).geometry, leather(right).geometry);
  assert.notEqual(leather(left).skeleton, leather(right).skeleton);
  for (const jump of [false, true]) {
    arm.armed = jump;
    camera.aspect = arm.camera.aspect = jump ? 390 / 844 : 16 / 9;
    camera.updateProjectionMatrix();
    arm.camera.updateProjectionMatrix();
    const ground = {
      on: 'rock', free: () => true, beaten: () => true, level: () => -Infinity,
      walk: (x, z) => ({x, z}), fit: (x, z) => ({x, z}),
      floor: (x, z) => z > 0 ? 0 : jump ? 1.8 - .22 * x ** 2 - .36 * (z + .3) ** 2 : 1.35
    };
    const feet = createFooting({world: {loose: ground}, targets: [], obstacles: []});
    const player = {x: 0, y: EYE, z: 1.14, yaw: 0, vx: 0, vz: 0, hp: 100, bob: 0, walked: 0};
    feet.move(player, 0, 0, 0, false, false);
    if (jump) feet.jump();
    let first, hold, loaded, peel, released, curl;
    for (let i = 0; i < 120; i++) {
      feet.move(player, 0, 1, 1 / 90, false, false);
      if (!feet.hoist) { if (first) break; else continue; }
      const {t} = feet.hoist;
      frame(feet.hoist, ground, player);
      assert.ok(Math.abs(camera.rotation.x + .21) < .12, 'slight nod while the input look is preserved');
      if (!jump && t > .12 && t < .55) {
        for (const rig of [left, right]) {
          if (!rig.root.visible) continue;
          const cuff = V(0, -.145, 0).applyMatrix4(rig.bracer.matrixWorld).project(arm.camera);
          assert.ok(cuff.y < -1, 'sleeve end of the bracer stays below the view');
          const middle = tip(rig, 'middle');
          assert.ok(middle.y > ground.floor(middle.x, middle.z) + .005, 'finger clears the lip');
        }
      }
      if (t > .05 && t < .09) first = left.root.visible && !right.root.visible;
      if (t > .11 && !curl) curl = left.digits[4].joints[1].quaternion.clone();
      if (t > .27 && !hold) {
        hold = tip(left, 'middle');
        assert.ok(tip(right, 'middle').y > hold.y + .02, 'right hand still approaching');
        assert.ok(curl.angleTo(left.digits[4].joints[1].quaternion) > .25);
        checkContact(left, ground);
      }
      if (hold && t < .59) assert.ok(hold.distanceTo(tip(left, 'middle')) < 1e-6);
      if (t > .365 && !loaded) {
        loaded = {tip: tip(right, 'middle'), elbow: world(right.elbow)};
        checkContact(right, ground);
        for (const rig of [left, right]) {
          const p = rig.wrist.getWorldPosition(V()).project(arm.camera);
          const pad = rig.palm.getObjectByName('middleTip').getWorldPosition(V()).project(arm.camera);
          assert.ok(Math.abs(p.x) < 1 && p.y > -1 && p.y < -.45);
          assert.ok(pad.y < -.24 && pad.y - p.y > (jump ? .2 : .28), 'hand reads large below the centre');
        }
        if (jump) assert.ok(arm.arm.position.y < -.5, 'sword lowered');
      }
      if (loaded && t < .525) assert.ok(loaded.tip.distanceTo(tip(right, 'middle')) < 1e-6);
      if (t > .52 && !peel) peel = loaded.elbow.distanceTo(world(right.elbow)) > .05;
      if (t > .585 && t < .6) released = tip(right, 'middle').y > loaded.tip.y + .03;
    }
    assert.ok(first && peel && released);
    assert.equal(feet.hoist, null);
    grip.update(null);
    assert.ok(!grip.frame.visible && !grip.on);
  }
});

test('a flask reserves its hand and a reset or short hop releases the climb', () => {
  const hoist = {x: 0, y: 0, z: .6, to: V(0, 1.3, -.35), edge: V(0, 1.3, 0), t: .3, rise: 1.3, way: .95};
  const ground = {floor: () => 1.3};
  frame(hoist, ground, V(0, 2, .5), false);
  hoist.t = .42;
  frame(hoist, ground, V(0, 2, .5));
  assert.ok(grip.on && right.root.visible && !left.root.visible);
  grip.reset();
  assert.ok(!grip.on && !grip.frame.visible);
  frame(hoist, ground, V(0, 2, .5));
  assert.ok(left.root.visible);
  frame({...hoist, low: true}, ground, V(0, 2, .5));
  assert.ok(!grip.on && !grip.frame.visible);
  assert.equal(arm.arm.position.y, 0);
});
