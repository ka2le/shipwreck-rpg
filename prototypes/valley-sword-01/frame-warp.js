// Full world's walking pass uses the ray search from frame-warp-02. The
// simulation, weapon and HUD still advance every animation frame.
import {
  DepthTexture, Matrix4, PerspectiveCamera, Quaternion, ShaderMaterial,
  SRGBColorSpace, Vector2, Vector3, Vector4, WebGLRenderTarget
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { worldScale } from './world-scale.js';

// Learn faster displays from consecutive animation callbacks, even when
// paused. Sustained missed frames mustn't become the new refresh target.
export function framePressure() {
  let budget = 1000 / 60, last = 0, prior = Infinity, pressure = 0, needed = false;
  return {
    get budget() { return budget; },
    tick(now) {
      const gap = now - last;
      last = now;
      if (gap >= 4 && prior >= 4) budget = Math.min(budget, Math.max(gap, prior));
      prior = gap;
    },
    update(ms) {
      if (ms <= 0 || ms > 100) pressure = 0;
      else pressure = Math.max(0, Math.min(20, pressure + (ms > budget * 1.4 ? 4 : -1)));
      if (pressure >= 8) needed = true;
      if (!pressure) needed = false;
      return needed;
    }
  };
}

function screenPass(target, toSource, shift, inverseRange, dynamic, sharpen) {
  return new FullScreenQuad(new ShaderMaterial({
    name: 'walking-warp', depthTest: false, depthWrite: false, toneMapped: false,
    defines: { SCALED_WORLD: dynamic, SHARPEN: dynamic && sharpen },
    uniforms: {
      frame: { value: target.texture }, sceneDepth: { value: target.depthTexture },
      extent: { value: new Vector2(1, 1) }, strength: { value: 0 },
      toSource: { value: toSource }, shift: { value: shift }, inverseRange: { value: inverseRange }
    },
    vertexShader: `
      uniform mat4 toSource;
      varying vec3 samplePoint;
      void main() {
        gl_Position = vec4(position.xy, 0., 1.);
        samplePoint = (toSource * gl_Position).xyw;
      }`,
    fragmentShader: `
      uniform sampler2D frame, sceneDepth;
      uniform vec2 inverseRange;
      uniform vec4 shift;
      varying vec3 samplePoint;

      #ifdef SCALED_WORLD
        uniform vec2 extent;
        uniform float strength;
        vec3 colour(vec2 uv, vec2 h) {
          return texture2D(frame, clamp(uv, .5*h, extent-.5*h)).rgb;
        }
        vec4 resolve(vec2 uv) {
          vec2 h = 1. / vec2(textureSize(frame, 0));
          uv *= extent;
          vec3 here = colour(uv, h);
          #ifdef SHARPEN
            // Only sharpen reduced images. Bound the correction by the
            // surrounding colours and back off at high-contrast edges.
            if (strength > 0.) {
              vec3 a = colour(uv - vec2(h.x,0.), h), b = colour(uv + vec2(h.x,0.), h);
              vec3 c = colour(uv - vec2(0.,h.y), h), d = colour(uv + vec2(0.,h.y), h);
              vec3 lo = min(here, min(min(a,b), min(c,d)));
              vec3 hi = max(here, max(max(a,b), max(c,d)));
              float contrast = dot(hi-lo, vec3(.299,.587,.114));
              float gain = strength * (1.-smoothstep(.15,.55,contrast));
              here = clamp(here + gain*(here-.25*(a+b+c+d)), lo, hi);
            }
          #endif
          return vec4(here, 1.);
        }
      #endif

      float inverseDepth(vec2 uv) {
        #ifdef SCALED_WORLD
          uv *= extent;
        #endif
        float z = textureLod(sceneDepth, uv, 0.).r;
        return mix(inverseRange.x, inverseRange.y, z);
      }

      vec2 walk(vec2 uv, vec2 slope) {
        vec2 pixels = vec2(textureSize(sceneDepth, 0));
        #ifdef SCALED_WORLD
          pixels *= extent;
        #endif
        // Bound parallax for the closest metre and near picture edges.
        vec2 room = mix(uv, 1. - uv, step(vec2(0.), slope)) - .5 / pixels;
        vec2 reach = .5 * room / max(abs(slope), vec2(1e-7));
        float limit = clamp(min(reach.x, reach.y), 0., 1.);
        // Search the projected ray from near to far, then refine at depth.
        float hit = 0.;
        float stride = limit / 6.;
        for (int i = 6; i > 0; --i) {
          float probe = stride * float(i);
          hit = min(limit, inverseDepth(uv + slope * probe));
          if (hit >= probe - stride) break;
        }
        float refined = min(limit, inverseDepth(uv + slope * hit));
        float check = min(limit, inverseDepth(uv + slope * refined));
        // Prefer the farther sample at a newly exposed edge.
        float error = (check - refined) * length(slope * pixels);
        return uv + slope * (error > 1. ? hit : refined);
      }

      void main() {
        vec2 ndc = samplePoint.xy / samplePoint.z;
        vec2 uv = .5 + .5 * ndc;
        if (any(notEqual(shift.xyw, vec3(0.)))) {
          uv = walk(uv, .5 * (shift.xy - ndc * shift.w));
        }
        #ifdef SCALED_WORLD
          gl_FragColor = resolve(uv);
        #else
          gl_FragColor = texture2D(frame, uv);
        #endif
      }`
  }));
}

export function createFrameWarp(renderer, {dynamic = false, sharpen = false, anticipate = false} = {}) {
  const pace = framePressure();
  const resolution = dynamic ? worldScale(renderer.getContext()) : null;
  const source = new PerspectiveCamera(), previous = new Vector3(), turn = new Quaternion();
  const size = new Vector2(), projection = new Matrix4(), crop = new Matrix4();
  const toSource = new Matrix4(), shift = new Vector4(), inverseRange = new Vector2();
  const corner = new Vector4(), delta = new Quaternion();
  const ahead = new Vector3(), bias = new Vector2();
  let scale = 1, misses = 0;
  let target, screen, available = false, fallback = null;
  let captures = 0, warped = 0, direct = 0, mode = 'direct', viewYaw = 0;

  function dispose() {
    available = false;
    resolution?.dispose();
    target?.dispose();
    screen?.material.dispose();
    screen?.dispose();
    target = screen = null;
  }

  function allocate() {
    const gl = renderer.getContext();
    // Keep an integer margin around the original, pixel-aligned view.
    const width = size.x + 2 * Math.ceil(size.x * .08);
    const height = size.y + 2 * Math.ceil(size.y * .08);
    const samples = renderer.getContextAttributes().antialias ? 4 : 0;
    const limit = Math.min(renderer.capabilities.maxTextureSize, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
    if (Math.max(width, height) > limit || samples > renderer.capabilities.maxSamples) {
      throw new Error('Unsupported world buffer size or sample count');
    }
    // As in portals/view.js, draw with the same shader variants, colour
    // conversion and multisampling as the canvas. The screen pass just samples.
    target = new WebGLRenderTarget(width, height, {
      internalFormat: 'RGBA8', colorSpace: SRGBColorSpace, samples,
      depthTexture: new DepthTexture(width, height)
    });
    target.isXRRenderTarget = true;
    renderer.setRenderTarget(target);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Incomplete world framebuffer');
    }
    screen = screenPass(target, toSource, shift, inverseRange, dynamic, sharpen);
  }

  function covered(camera) {
    delta.copy(source.quaternion).invert().multiply(camera.quaternion);
    toSource.makeRotationFromQuaternion(delta)
      .multiply(camera.projectionMatrixInverse).premultiply(source.projectionMatrix);
    // Clip planes are linear before division. Redraw if even one corner
    // would leave the source, e.g. on a flick or a portal crossing.
    for (let x = -1; x <= 1; x += 2) for (let y = -1; y <= 1; y += 2) {
      corner.set(x, y, 0, 1).applyMatrix4(toSource);
      if (corner.w <= 0 || Math.abs(corner.x) > corner.w * (1 - 1 / target.viewport.z) ||
          Math.abs(corner.y) > corner.w * (1 - 1 / target.viewport.w)) return false;
    }
    shift.set(camera.position.x - source.position.x, camera.position.y - source.position.y,
      camera.position.z - source.position.z, 0)
      .applyMatrix4(source.matrixWorldInverse).applyMatrix4(source.projectionMatrix);
    return true;
  }

  function drawWorld(scene, camera, measure) {
    if (!measure) return renderer.render(scene, camera);
    resolution.begin();
    try { renderer.render(scene, camera); }
    finally { resolution.end(); }
  }

  function capture(scene, camera, reuse) {
    const prior = renderer.getRenderTarget();
    try {
      renderer.getDrawingBufferSize(size);
      if (!target) allocate();
      // Reuse a single allocation through scale changes. Draw into just the
      // active rectangle and address that same rectangle until the next capture.
      scale = resolution ? resolution.scale : 1;
      const w = Math.max(1, Math.round(size.x * scale)), h = Math.max(1, Math.round(size.y * scale));
      const mx = reuse ? Math.ceil(w * .08) : 0, my = reuse ? Math.ceil(h * .08) : 0;
      const width = w + 2 * mx, height = h + 2 * my;
      target.viewport.set(0, 0, width, height);
      target.scissor.copy(target.viewport);
      target.scissorTest = width < target.width || height < target.height;
      screen.material.uniforms.extent.value.set(width / target.width, height / target.height);
      screen.material.uniforms.strength.value = (1 - scale) * 2;
      renderer.setRenderTarget(target);
      crop.makeScale(w / width, h / height, 1);
      bias.set(0, 0);
      if (anticipate && reuse) {
        // Redistribute integer pixels, never grow the buffer. Keep at least
        // half the normal border behind a turn in case the next input reverses.
        const lead = (motion, margin) => Math.trunc(Math.max(-margin / 2, Math.min(margin / 2, motion)));
        bias.set(lead(ahead.x * w * .5 * camera.projectionMatrix.elements[0], mx),
          lead(ahead.y * h * .5 * camera.projectionMatrix.elements[5], my));
        crop.elements[12] = -2 * bias.x / width;
        crop.elements[13] = -2 * bias.y / height;
      }
      source.copy(camera, false);
      source.projectionMatrix.premultiply(crop);
      source.projectionMatrixInverse.copy(source.projectionMatrix).invert();
      drawWorld(scene, source, resolution);
    } finally {
      renderer.setRenderTarget(prior);
    }
    if (reuse) captures++;
    inverseRange.set(1 / camera.near, 1 / camera.far);
    shift.set(0, 0, 0, 0);
    toSource.copy(crop);
  }

  function draw(scene, camera, ms, enabled, allow) {
    const needed = pace.update(enabled && allow ? ms : 0);
    const measure = dynamic && allow && !fallback;
    resolution?.advance(ms, pace.budget, measure);
    const distance = previous.distanceToSquared(camera.position);
    const angle = Math.abs(turn.dot(camera.quaternion));
    const moving = distance > 1e-8 || angle < 1 - 1e-9;
    const continuous = distance < .22 ** 2 && angle > .998 && ms <= 65 &&
      projection.equals(camera.projectionMatrix);
    if (anticipate && needed && !available && continuous) {
      delta.copy(turn).invert().multiply(camera.quaternion);
      ahead.set(0, 0, -1).applyQuaternion(delta);
    }
    previous.copy(camera.position);
    turn.copy(camera.quaternion);
    viewYaw = camera.rotation.y;
    projection.copy(camera.projectionMatrix);
    if (!enabled && target && !resolution) dispose();
    const reuse = needed && moving && continuous && !fallback;
    const reduced = measure && resolution.scale < 1;
    if (reuse || reduced) {
      try {
        // Never warp a warp. One intermediate frame at most, then refresh.
        if (reuse && available && covered(camera)) {
          screen.render(renderer);
          warped++;
          mode = 'warp';
          available = false;
          return;
        }
        if (reuse && available) misses++;
        const refresh = reuse && !available;
        if (refresh || reduced) {
          capture(scene, camera, refresh);
          // Keep the freshly drawn world in the counters when resolving
          // a reduced image. Otherwise only the screen triangle remains.
          const info = renderer.info;
          if (dynamic && info?.autoReset) {
            info.autoReset = false;
            try { screen.render(renderer); } finally { info.autoReset = true; }
          } else screen.render(renderer);
          mode = refresh ? 'capture' : 'direct';
          if (!refresh) direct++;
          available = refresh;
          return;
        }
      } catch (error) {
        fallback = String(error);
        dispose();
        console.warn('Frame warp unavailable. Drawing directly.', error);
      }
    }
    available = false;
    mode = 'direct';
    scale = 1;
    bias.set(0, 0);
    drawWorld(scene, camera, measure && !fallback);
    direct++;
  }

  function report() {
    return { captures, warped, direct, mode, fallback,
      scale, misses, bias: bias.toArray(), sharpened: sharpen && scale < 1,
      timing: resolution?.timing, gpuMs: resolution?.gpuMs,
      sourcePosition: { ...(mode === 'direct' ? previous : source.position) },
      viewPosition: { ...previous }, sourceYaw: mode === 'direct' ? viewYaw : source.rotation.y, viewYaw };
  }

  return { tick: pace.tick, draw, dispose, report, invalidate() { available = false; resolution?.restart(); } };
}
