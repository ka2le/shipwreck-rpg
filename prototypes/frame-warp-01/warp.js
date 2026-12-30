import {
  Euler, HalfFloatType, Matrix4, PerspectiveCamera, Quaternion, ShaderMaterial,
  UnsignedByteType, Vector2, Vector4, WebGLRenderTarget
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Extend each half-angle by 0.1 radian. Keep the centre crop pixel-aligned
// and cap the extra pixels on unusually narrow or wide displays.
function padded(pixels, focal, limit) {
  const half = Math.min(Math.PI / 2, Math.atan(1 / focal) + .1);
  const scale = Math.min(1.5, focal * Math.tan(half));
  return Math.min(limit, pixels + 2 * Math.ceil(pixels * (scale - 1) / 2));
}

export function createFrameWarp(renderer) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float');
  const target = new WebGLRenderTarget(1, 1, { type: hdr ? HalfFloatType : UnsignedByteType });
  const source = new PerspectiveCamera();
  const size = new Vector2(), lastSize = new Vector2();
  const projection = new Matrix4(), crop = new Matrix4(), toSource = new Matrix4();
  const requested = new Quaternion(), view = new Quaternion(), delta = new Quaternion();
  const corner = new Vector4();

  // Interpolate homogeneous coordinates. Dividing at the vertices would
  // turn the perspective warp into an affine stretch.
  const screen = new FullScreenQuad(new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { frame: { value: target.texture }, toSource: { value: toSource } },
    vertexShader: `
      uniform mat4 toSource;
      varying vec3 samplePoint;
      void main() {
        gl_Position = vec4(position.xy, 0., 1.);
        samplePoint = (toSource * gl_Position).xyw;
      }`,
    fragmentShader: `
      uniform sampler2D frame;
      varying vec3 samplePoint;
      void main() {
        vec2 uv = .5 + .5 * samplePoint.xy / samplePoint.z;
        gl_FragColor = texture2D(frame, uv);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));

  function project(camera, fraction) {
    view.slerpQuaternions(source.quaternion, requested, fraction);
    delta.copy(source.quaternion).invert().multiply(view);
    // Trace a ray from the displayed pose back into the last world render.
    toSource.makeRotationFromQuaternion(delta)
      .multiply(camera.projectionMatrixInverse).premultiply(source.projectionMatrix);
    // The four clip planes are linear before division. Checking the corners
    // covers the entire image, including a half texel for linear filtering.
    for (let x = -1; x <= 1; x += 2) {
      for (let y = -1; y <= 1; y += 2) {
        corner.set(x, y, 0, 1).applyMatrix4(toSource);
        if (corner.w <= 0 ||
            Math.abs(corner.x) > corner.w * (1 - 1 / target.width) ||
            Math.abs(corner.y) > corner.w * (1 - 1 / target.height)) return false;
      }
    }
    return true;
  }

  function present(scene, camera, refresh, enabled) {
    renderer.getDrawingBufferSize(size);
    if (!size.x || !size.y) return false;
    if (!lastSize.equals(size) || !projection.equals(camera.projectionMatrix)) {
      lastSize.copy(size);
      projection.copy(camera.projectionMatrix);
      const limit = renderer.capabilities.maxTextureSize;
      target.setSize(padded(size.x, projection.elements[0], limit),
        padded(size.y, projection.elements[5], limit));
      crop.makeScale(size.x / target.width, size.y / target.height, 1);
      refresh = true;
    }
    if (refresh) {
      source.copy(camera, false);
      camera.getWorldPosition(source.position);
      camera.getWorldQuaternion(source.quaternion);
      source.projectionMatrix.premultiply(crop);
      source.projectionMatrixInverse.copy(source.projectionMatrix).invert();
      const previous = renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(target);
        renderer.render(scene, source);
      } finally {
        renderer.setRenderTarget(previous);
      }
    }

    if (!enabled || refresh) {
      view.copy(source.quaternion);
      toSource.copy(crop);
    } else {
      camera.getWorldQuaternion(requested);
      if (!project(camera, 1)) {
        // Stop a flick at the last covered angle without advancing the world.
        let low = 0, high = 1;
        for (let i = 0; i < 10; i++) {
          const middle = (low + high) / 2;
          if (project(camera, middle)) low = middle;
          else high = middle;
        }
        project(camera, low);
      }
    }
    screen.render(renderer);
    return refresh;
  }

  function report() {
    const a = new Euler().setFromQuaternion(source.quaternion, 'YXZ');
    const b = new Euler().setFromQuaternion(view, 'YXZ');
    return { sourceYaw: a.y, sourcePitch: a.x, viewYaw: b.y, viewPitch: b.x };
  }

  function dispose() {
    target.dispose();
    screen.material.dispose();
    screen.dispose();
  }

  return { present, report, dispose };
}
