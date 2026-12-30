import {
  DepthTexture, Euler, HalfFloatType, Matrix4, PerspectiveCamera, Quaternion, ShaderMaterial,
  UnsignedByteType, Vector2, Vector3, Vector4, WebGLRenderTarget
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
  const target = new WebGLRenderTarget(1, 1, {
    type: hdr ? HalfFloatType : UnsignedByteType, depthTexture: new DepthTexture(1, 1)
  });
  const source = new PerspectiveCamera();
  const size = new Vector2(), lastSize = new Vector2();
  const projection = new Matrix4(), crop = new Matrix4(), toSource = new Matrix4();
  const requested = new Quaternion(), view = new Quaternion(), delta = new Quaternion();
  const corner = new Vector4();
  const viewPosition = new Vector3(), shift = new Vector4(), inverseRange = new Vector2();

  // Interpolate homogeneous coordinates. Dividing at the vertices would
  // turn the perspective warp into an affine stretch.
  const screen = new FullScreenQuad(new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      frame: { value: target.texture }, toSource: { value: toSource },
      sceneDepth: { value: target.depthTexture }, inverseRange: { value: inverseRange },
      shift: { value: shift }
    },
    vertexShader: `
      uniform mat4 toSource;
      varying vec3 samplePoint;
      void main() {
        gl_Position = vec4(position.xy, 0., 1.);
        samplePoint = (toSource * gl_Position).xyw;
      }`,
    fragmentShader: `
      uniform sampler2D frame;
      uniform sampler2D sceneDepth;
      uniform vec2 inverseRange;
      uniform vec4 shift;
      varying vec3 samplePoint;

      float inverseDepth(vec2 uv) {
        float z = textureLod(sceneDepth, uv, 0.).r;
        return mix(inverseRange.x, inverseRange.y, z);
      }

      vec2 walk(vec2 uv, vec2 slope) {
        vec2 pixels = vec2(textureSize(sceneDepth, 0));
        // Keep the search inside the captured border. Limit parallax within
        // one metre so a nearby leaf cannot displace the entire view.
        vec2 room = mix(uv, 1. - uv, step(vec2(0.), slope)) - .5 / pixels;
        vec2 reach = .5 * room / max(abs(slope), vec2(1e-7));
        float limit = clamp(min(reach.x, reach.y), 0., 1.);

        // A ray in the new view projects to a line in the old one. Its
        // coordinate on that line is inverse depth. Search nearest first
        // so a foreground trunk can move in front of distant scenery.
        float hit = 0.;
        float stride = limit / 6.;
        for (int i = 6; i > 0; --i) {
          float probe = stride * float(i);
          hit = min(limit, inverseDepth(uv + slope * probe));
          // A surface within this interval can cover its leading edge.
          if (hit >= probe - stride) break;
        }
        float refined = min(limit, inverseDepth(uv + slope * hit));
        float check = min(limit, inverseDepth(uv + slope * refined));
        // At newly exposed edges the estimates can alternate between
        // surfaces. Use the farther of those samples to fill the gap.
        float error = (check - refined) * length(slope * pixels);
        return uv + slope * (error > 1. ? hit : refined);
      }

      void main() {
        vec2 ndc = samplePoint.xy / samplePoint.z;
        vec2 uv = .5 + .5 * ndc;
        if (any(notEqual(shift.xyw, vec3(0.)))) {
          uv = walk(uv, .5 * (shift.xy - ndc * shift.w));
        }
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
      inverseRange.set(1 / camera.near, 1 / camera.far);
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

    // Both sides of the comparison keep Test 1's rotational correction.
    if (refresh) {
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
    if (enabled && !refresh) camera.getWorldPosition(viewPosition);
    else viewPosition.copy(source.position);
    // Project the head displacement as a direction (w=0). This keeps
    // translation separate from the ray transform and includes head bob.
    shift.set(viewPosition.x - source.position.x, viewPosition.y - source.position.y,
      viewPosition.z - source.position.z, 0)
      .applyMatrix4(source.matrixWorldInverse).applyMatrix4(source.projectionMatrix);
    screen.render(renderer);
    return refresh;
  }

  function report() {
    const a = new Euler().setFromQuaternion(source.quaternion, 'YXZ');
    const b = new Euler().setFromQuaternion(view, 'YXZ');
    return {
      sourceYaw: a.y, sourcePitch: a.x, viewYaw: b.y, viewPitch: b.x,
      sourcePosition: { ...source.position }, viewPosition: { ...viewPosition }
    };
  }

  function dispose() {
    target.dispose();
    screen.material.dispose();
    screen.dispose();
  }

  return { present, report, dispose };
}
