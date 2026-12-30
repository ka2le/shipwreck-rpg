import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene, Vector2, Vector3 } from 'three';
import { createFrameWarp } from './warp.js';

// Inspect the uniforms actually passed to the screen draw.
function setup() {
  const scene = new Scene(), camera = new PerspectiveCamera(68, 16 / 9, .06, 1100);
  const size = new Vector2(1280, 720);
  const renderer = {
    extensions: { has: () => true }, capabilities: { maxTextureSize: 4096 },
    getDrawingBufferSize: v => v.copy(size),
    getRenderTarget() { return this.target; },
    setRenderTarget(target) { this.target = target; },
    target: null, captures: 0,
    render(object, eye) {
      if (object === scene) {
        this.captures++;
        this.source = eye;
        this.depth = this.target.depthTexture;
        eye.updateMatrixWorld();
      } else {
        assert.equal(this.target, null);
        this.screen = object.material.uniforms;
        assert.ok(this.depth.isDepthTexture);
        assert.equal(this.screen.sceneDepth.value, this.depth);
      }
    }
  };
  const warp = createFrameWarp(renderer);
  const draw = (refresh = false, enabled = true) => warp.present(scene, camera, refresh, enabled);
  return { renderer, camera, size, warp, draw };
}

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} vs ${b}`);

// Evaluate the shader's ray on a surface with known source depth.
function lookup({ toSource, shift, inverseRange }, x, y, depth) {
  const ray = new Vector3(x, y, 0).applyMatrix4(toSource.value);
  const s = shift.value, range = inverseRange.value;
  const inverse = range.x * (1 - depth) + range.y * depth;
  return new Vector2(ray.x + (s.x - ray.x * s.w) * inverse,
    ray.y + (s.y - ray.y * s.w) * inverse);
}

test('a strafe moves the nearby trunk four times as far as a trunk four times farther away', () => {
  const { renderer, camera, draw } = setup();
  draw();
  camera.position.x = .1;
  draw();
  const sample = metres => {
    const point = new Vector3(0, 0, -metres).project(renderer.source);
    return lookup(renderer.screen, 0, 0, .5 + .5 * point.z).x;
  };
  assert.ok(sample(2) > 0);
  near(sample(2), 4 * sample(8));
  camera.position.x = 0;
  draw();
  near(sample(2), 0);
  assert.equal(renderer.captures, 1);
});

test('turn, forward step, sidestep and bob agree with a fresh projection together', () => {
  const { renderer, camera, draw, warp } = setup();
  camera.position.set(1, 2, 3);
  camera.rotation.set(.19, -.4, 0, 'YXZ');
  draw();
  camera.position.add(new Vector3(.06, .013, -.11));
  camera.rotation.set(.16, -.35, 0, 'YXZ');
  assert.equal(draw(), false);
  for (const [x, y] of [[0, 0], [.8, -.6], [-.7, .5]]) {
    const point = new Vector3(x, y, 0).unproject(camera).sub(camera.position)
      .multiplyScalar(44).add(camera.position);
    const source = point.project(renderer.source);
    const sample = lookup(renderer.screen, x, y, .5 + .5 * source.z);
    near(sample.x, source.x);
    near(sample.y, source.y);
  }
  assert.deepEqual(warp.report().viewPosition, { ...camera.position });
  const rotation = renderer.screen.toSource.value.clone();
  draw(false, false);
  assert.ok(renderer.screen.toSource.value.equals(rotation));
  assert.equal(renderer.screen.shift.value.length(), 0);
  assert.deepEqual(warp.report().viewPosition, warp.report().sourcePosition);
  assert.equal(renderer.captures, 1);
});

test('a fresh capture or resize anchors both colour and depth to the latest pose', () => {
  const { renderer, camera, size, draw, warp } = setup();
  draw();
  for (const refresh of [true, false]) {
    camera.position.z -= .1;
    draw();
    assert.ok(renderer.screen.shift.value.w > 0);
    if (!refresh) {
      size.set(390, 844);
      camera.aspect = size.x / size.y;
      camera.near = .1;
      camera.updateProjectionMatrix();
    }
    assert.equal(draw(refresh), true);
    assert.equal(renderer.screen.shift.value.length(), 0);
    assert.equal(renderer.screen.inverseRange.value.x, 1 / camera.near);
    assert.deepEqual(warp.report().sourcePosition, { ...camera.position });
  }
  assert.equal(renderer.captures, 3);
});
