import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene } from 'three';
import { createFrameWarp, framePressure } from './frame-warp.js';

test('use missed refreshes, recover on time and recognise a fast display', () => {
  const pace = framePressure();
  for (let i = 0; i < 10; i++) assert.equal(pace.update(16.67), false);
  assert.equal(pace.update(33), false);
  assert.equal(pace.update(33), true);
  for (let i = 0; i < 30; i++) pace.update(16.67);
  assert.equal(pace.update(16.67), false);
  for (let i = 1; i < 10; i++) {
    pace.tick(i * 8.33);
    assert.equal(pace.update(8.33), false);
  }
  pace.update(16.67);
  assert.equal(pace.update(16.67), true);
  assert.equal(pace.update(0), false);
});

function setup(complete = true) {
  const scene = new Scene(), camera = new PerspectiveCamera(68, 16 / 9, .045, 4200);
  const renderer = {
    capabilities: { maxTextureSize: 4096, maxSamples: 4 },
    getContext: () => ({ getParameter: () => 4096, checkFramebufferStatus: () => complete, FRAMEBUFFER_COMPLETE: true }),
    getContextAttributes: () => ({ antialias: true }),
    getDrawingBufferSize: v => v.set(1280, 720),
    target: null, worlds: 0,
    getRenderTarget() { return this.target; },
    setRenderTarget(target) { this.target = target; },
    render(object, eye) {
      if (object === scene) {
        this.worlds++;
        if (this.target) this.buffer = this.target;
        eye.updateMatrixWorld();
      } else {
        assert.equal(this.target, null);
        this.shift = object.material.uniforms.shift.value.clone();
      }
    }
  };
  const warp = createFrameWarp(renderer);
  function draw(ms = 33, enabled = true, allow = true) {
    camera.position.x += .07;
    camera.rotation.y += .02;
    warp.draw(scene, camera, ms, enabled, allow);
    return warp.report().mode;
  }
  return { renderer, warp, camera, draw };
}

test('slow walking reuses a depth capture once and off restores direct drawing', () => {
  const { draw, renderer, warp } = setup();
  for (let i = 0; i < 8; i++) assert.equal(draw(16.67), 'direct');
  assert.equal(draw(), 'direct');
  assert.equal(draw(), 'capture');
  assert.equal(renderer.buffer.samples, 4);
  assert.ok(renderer.buffer.depthTexture.isDepthTexture);
  assert.equal(renderer.shift.length(), 0);
  const count = renderer.worlds;
  assert.equal(draw(), 'warp');
  assert.ok(renderer.shift.x > 0);
  assert.equal(renderer.worlds, count);
  assert.equal(draw(), 'capture');
  assert.equal(draw(33, false), 'direct');
  assert.equal(renderer.target, null);
  assert.equal(warp.report().warped, 1);
});

test('discard stale frames across moves, projection changes and protected views', () => {
  const { camera, draw } = setup();
  draw();
  assert.equal(draw(), 'capture');
  camera.position.z -= 20;
  assert.equal(draw(), 'direct');
  assert.equal(draw(), 'capture');
  camera.fov += 5;
  camera.updateProjectionMatrix();
  assert.equal(draw(), 'direct');
  assert.equal(draw(), 'capture');
  assert.equal(draw(33, true, false), 'direct');
  assert.equal(draw(0), 'direct');
});

test('incomplete target falls back to the canvas for the rest of the session', () => {
  const { draw, renderer, warp } = setup(false);
  for (let i = 0; i < 5; i++) assert.equal(draw(), 'direct');
  assert.equal(renderer.target, null);
  assert.equal(renderer.worlds, 5);
  assert.match(warp.report().fallback, /framebuffer/);
});
