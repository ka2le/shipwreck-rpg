import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene } from 'three';
import { createFrameWarp, framePressure } from './frame-warp.js';
import { worldScale } from './world-scale.js';
import { createEdges } from './edges.js';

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

function setup(complete = true, options) {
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
  const warp = createFrameWarp(renderer, options);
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

test('lower only the world through one reused buffer, recover slowly and restore full view on exclusions', () => {
  const {draw, renderer, warp} = setup(true, {dynamic:true, sharpen:true});
  for (let i=0; i<9; i++) draw(33, false);
  const buffer = renderer.buffer;
  assert.equal(warp.report().scale, .9);
  assert.deepEqual(buffer.viewport.toArray(), [0,0,1152,648]);
  for (let i=0; i<8; i++) draw(33, false);
  assert.equal(warp.report().scale, .8);
  assert.equal(warp.report().sharpened, true);
  assert.deepEqual(buffer.viewport.toArray(), [0,0,1024,576]);
  assert.equal(renderer.target, null);
  assert.equal(draw(33, true, false), 'direct');
  assert.equal(warp.report().scale, 1);
  assert.equal(warp.report().sharpened, false);
  for (let i=0; i<90; i++) draw(16.67, false);
  assert.equal(warp.report().scale, .8);
  draw(16.67, false);
  assert.equal(warp.report().scale, .9);
  assert.equal(renderer.buffer, buffer);
  warp.invalidate();
  draw(33, false);
  assert.equal(warp.report().scale, 1);
});

test('cheap reused pictures never cancel slow real draws or change an existing capture', () => {
  const {draw, renderer, warp} = setup(true, {dynamic:true});
  let last;
  for (let i=0; i<40; i++) {
    const before = warp.report().scale;
    const extent = renderer.buffer?.viewport.clone();
    last = draw(last === 'warp' ? 8 : 33);
    if (last === 'warp') {
      assert.equal(warp.report().scale, before);
      assert.deepEqual(renderer.buffer.viewport, extent);
    }
  }
  assert.equal(warp.report().scale, .8);
  assert.ok(warp.report().warped >= 18);
});

test('GPU results are read only when ready, rejected on disjoint, and the query queue is bounded', () => {
  let ready=false, disjoint=false, made=0, deleted=0, reads=0;
  const gl={
    getExtension:()=>({}), getParameter:()=>disjoint, createQuery:()=>++made, deleteQuery:()=>deleted++,
    beginQuery(){}, endQuery(){}, QUERY_RESULT_AVAILABLE:1, QUERY_RESULT:2,
    getQueryParameter(q,k) { if (k===1) return ready; reads++; return 24e6; }
  };
  const scale=worldScale(gl);
  function draw() { scale.begin(); scale.end(); scale.advance(16.67,16.67,true); }
  for(let i=0;i<20;i++) draw();
  assert.equal(made,5);
  assert.equal(reads,0);
  ready=disjoint=true;
  draw();
  assert.equal(reads,0);
  disjoint=false;
  for(let i=0;i<8;i++) draw();
  assert.equal(scale.scale,.9);
  assert.equal(scale.gpuMs,24);
  scale.dispose();
  assert.equal(deleted,made);
});

test('a wider border ahead of a turn catches a missed corner, and a reversal safely redraws', () => {
  function turn(anticipate, reverse) {
    const {draw, camera, warp, renderer}=setup(true,{anticipate});
    draw();
    camera.rotation.y += .064;
    assert.equal(draw(),'capture');
    const width=renderer.buffer.width;
    assert.equal(width,1280+2*Math.ceil(1280*.08));
    if (anticipate) assert.ok(warp.report().bias[0]<0);
    camera.rotation.y += reverse ? -.082 : .064;
    return draw();
  }
  assert.equal(turn(false,false),'direct');
  assert.equal(turn(true,false),'warp');
  assert.equal(turn(true,true),'direct');
});

test('edge pass samples the full-size colour target, resizes and falls back when unsupported', () => {
  let width=960, complete=true, copies=0;
  const renderer={
    info:{autoReset:true,render:{}},autoClear:true,
    getDrawingBufferSize:v=>v.set(width,540),target:null,
    getRenderTarget(){ return this.target; }, setRenderTarget(t){ this.target=t; },
    getContext:()=>({FRAMEBUFFER_COMPLETE:true,checkFramebufferStatus:()=>complete}),
    copyFramebufferToTexture(){ copies++; },
    render(){ assert.equal(this.target,null); }
  };
  const edges=createEdges(renderer,true);
  for (width of [960,960,640]) {
    edges.begin();
    assert.equal(renderer.target.width,width);
    assert.ok(renderer.target.isXRRenderTarget && renderer.target.depthBuffer);
    edges.draw();
  }
  assert.equal(copies,0);
  width=800;
  complete=false;
  edges.begin();
  assert.equal(renderer.target,null);
  edges.draw();
  assert.equal(copies,1);
  edges.dispose();
});
