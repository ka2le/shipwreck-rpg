import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene, Vector2, Vector3, Vector4 } from 'three';
import { createFrameWarp } from './warp.js';

// Inspect the actual projection sent to the screen pass without requiring GL.
function setup(width = 1280, height = 720) {
  const scene = new Scene(), camera = new PerspectiveCamera(68, width / height, .06, 1100);
  const size = new Vector2(width, height);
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
        this.buffer = this.target;
        eye.updateMatrixWorld();
      } else {
        assert.equal(this.target, null);
        this.map = object.material.uniforms.toSource.value.clone();
      }
    }
  };
  const warp = createFrameWarp(renderer);
  const draw = (refresh = false, enabled = true) => warp.present(scene, camera, refresh, enabled);
  return { renderer, camera, size, warp, draw };
}

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} vs ${b}`);

test('screen rays use the last world render, independent of movement and intervening views', () => {
  const { camera, renderer, draw } = setup();
  camera.position.set(1, 2, 3);
  camera.rotation.set(.21, -1.6, 0, 'YXZ');
  const projection = camera.projectionMatrix.clone();
  assert.equal(draw(), true);
  const crop = renderer.map;
  near(crop.elements[0], 1280 / renderer.buffer.width);
  near(crop.elements[5], 720 / renderer.buffer.height);
  camera.rotation.y += .02;
  draw();
  camera.position.z += 2;
  camera.rotation.set(.18, -1.54, 0, 'YXZ');
  assert.equal(draw(), false);
  for (const [x, y] of [[0, 0], [-.85, .72], [.91, -.69]]) {
    const ray = new Vector3(x, y, 0).unproject(camera).sub(camera.position);
    const expected = ray.add(renderer.source.position).project(renderer.source);
    const sample = new Vector3(x, y, 0).applyMatrix4(renderer.map);
    near(sample.x, expected.x);
    near(sample.y, expected.y);
  }
  draw(false, false);
  assert.ok(renderer.map.equals(crop));
  assert.equal(renderer.captures, 1);
  assert.ok(camera.projectionMatrix.equals(projection));
});

test('ordinary arrow turns fit, fast flicks stay inside the source until refresh', () => {
  for (const [w, h] of [[1280, 720], [390, 844]]) {
    const { camera, renderer, warp, draw } = setup(w, h);
    draw();
    camera.rotation.y = 1.9 / 20;
    draw();
    near(warp.report().viewYaw, camera.rotation.y);
    camera.rotation.set(-.6, 2.8, 0, 'YXZ');
    assert.equal(draw(), false);
    assert.equal(renderer.captures, 1);
    assert.ok(warp.report().viewYaw > 0 && warp.report().viewYaw < .2);
    for (const x of [-1, 1]) for (const y of [-1, 1]) {
      const p = new Vector4(x, y, 0, 1).applyMatrix4(renderer.map);
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y)) < p.w);
    }
    assert.equal(draw(true), true);
    near(warp.report().sourceYaw, 2.8);
    near(warp.report().viewPitch, -.6);
  }
});

test('resize and projection changes invalidate the capture even with warp off', () => {
  const { camera, renderer, size, draw } = setup();
  draw();
  size.set(640, 360);
  assert.equal(draw(false, false), true);
  assert.ok(renderer.buffer.width > 640 && renderer.buffer.width < 960);
  camera.aspect = 32;
  camera.updateProjectionMatrix();
  assert.equal(draw(false, false), true);
  assert.ok(renderer.source.projectionMatrix.elements.every(Number.isFinite));
  assert.ok(renderer.buffer.width <= 960);
  assert.equal(draw(false, false), false);
});
