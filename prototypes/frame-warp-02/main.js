import { PerspectiveCamera, Scene } from 'three';
import { createGrove } from '../valley-01/grove.js';
import { advance, resolution, startPose } from '../../shared/walk.js';
import { walkingControls } from '../../site/input.js';
import { setupStudies } from '../../site/studies.js';
import { createWalkRenderer, showWalkError } from '../../site/walk-renderer.js';
import { createFrameWarp } from './warp.js';

const byId = id => document.getElementById(id);
const canvas = byId('world'), studies = byId('studies'), toggle = byId('warp');
const quality = byId('quality'), args = new URLSearchParams(location.search);
const touch = matchMedia('(pointer:coarse)').matches;
const bob = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const interval = 1000 / 20;
const scene = new Scene();
let renderer, world, camera, warp, input, pose;
let enabled = true, ready = false;
let last = 0, nextWorld = 0, elapsed = 0, worldDelta = 0;
let displayFrames = 0, worldFrames = 0;

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(resolution(innerWidth, innerHeight, devicePixelRatio, quality.value));
  renderer.setSize(innerWidth, innerHeight, false);
  nextWorld = 0;
}

function reset() {
  pose = startPose(world);
  input?.clear();
  last = nextWorld = elapsed = worldDelta = 0;
}

function showStudies() {
  if (location.hash === '#studies') {
    input?.clear();
    if (!studies.open) studies.showModal();
  } else if (studies.open) {
    studies.close();
    byId('open-studies').focus();
  }
}
setupStudies(studies, document.body.dataset.study, () => {
  history.replaceState(null, '', location.pathname + location.search);
  showStudies();
});
addEventListener('hashchange', showStudies);
showStudies();

function active() {
  return ready && !document.hidden && !studies.open;
}

toggle.onclick = () => {
  enabled = !enabled;
  toggle.setAttribute('aria-pressed', String(enabled));
  toggle.querySelector('strong').textContent = enabled ? 'On' : 'Off';
};
addEventListener('keydown', event => {
  if (active() && event.code === 'KeyF' && !event.repeat && !event.altKey &&
      !event.ctrlKey && !event.metaKey && !event.isComposing) {
    event.preventDefault();
    toggle.click();
  }
});
byId('reset').onclick = reset;
byId('retry').onclick = () => location.reload();
byId('simplify').onclick = () => {
  const url = new URL(location.href);
  url.searchParams.set('quality', 'phone');
  location.replace(url);
};

function fail(error) {
  ready = false;
  delete document.body.dataset.ready;
  input?.clear();
  byId('guide').hidden = true;
  showWalkError(error);
}
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  fail('WebGL context lost');
});

function draw(now) {
  const dt = last ? Math.min(.09, Math.max(0, now - last) / 1000) : 0;
  last = now;
  elapsed += dt;
  worldDelta += dt;
  const [side, forward] = input.move(dt);
  advance(pose, world, side, forward, dt, bob);
  // Keep the eye on the live walking pose between world frames, including
  // changes in ground height and the reduced-motion-aware walking bob.
  camera.position.set(pose.x, pose.y + pose.bob, pose.z);
  camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');

  // Both modes have the same deadlines. Allow for fractional browser timestamps
  // and skip missed deadlines instead of queueing a burst of expensive frames.
  const refresh = now + .25 >= nextWorld;
  if (refresh) {
    nextWorld = (nextWorld && now - nextWorld < interval ? nextWorld : now) + interval;
    world.update(elapsed, worldDelta, camera);
    worldDelta = 0;
  }
  camera.updateMatrixWorld();
  if (warp.present(scene, camera, refresh, enabled)) worldFrames++;
  displayFrames++;
}

function frame(now) {
  if (!ready) return;
  try {
    if (active()) draw(now);
    else last = 0;
    requestAnimationFrame(frame);
  } catch (error) {
    fail(error);
  }
}

async function boot() {
  quality.value = touch || args.get('quality') === 'phone' ? 'phone' : 'low';
  renderer = createWalkRenderer(canvas, quality, { touch, requested: quality.value, edgePass: true });
  world = await createGrove({ scene, renderer, quality: quality.value, seed: 17653 });
  if (!byId('error').hidden) return;
  const { fov, near, far } = world.camera;
  camera = new PerspectiveCamera(fov, 1, near, far);
  warp = createFrameWarp(renderer);
  resize();
  addEventListener('resize', resize);
  reset();
  // Direct drag keeps the comparison button in reach without unlocking a pointer.
  input = walkingControls({
    canvas, stick: byId('stick'), pose: () => pose, active, reset,
    begin() {}, pause: () => input.clear(), mute() {}, speed: () => 1
  });
  draw(performance.now());
  if (renderer.info.programs.some(p => p.diagnostics?.runnable === false)) {
    throw new Error('Forest or frame warp shader compilation failed.');
  }
  byId('actions').hidden = true;
  byId('guide').hidden = byId('compare').hidden = false;
  ready = true;
  document.body.dataset.ready = 'true';
  if (args.has('debug')) window.groveReport = () => ({
    ready, enabled, quality: quality.value, position: { ...pose },
    requestedPosition: camera.position.clone(),
    displayFrames, worldFrames, size: [canvas.width, canvas.height], ...warp.report()
  });
  requestAnimationFrame(frame);
}
boot().catch(fail);
