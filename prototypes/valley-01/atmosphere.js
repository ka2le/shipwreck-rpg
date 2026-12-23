// Moist morning air: beams standing in the canopy's openings, drifting motes, low mist.
import * as THREE from 'three';
import { TAU, Rand } from './util.js';
import { POOLS, SUN, MOONBELLS } from './layout.js';
import { AIR } from './materials.js';

const attr = (g, name, arr, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(arr, n));
// Screen blending: light adds up without ever clipping to white.
const screen = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor };

function quads(list, fill) {
  const g = new THREE.BufferGeometry(), idx = []; const A = { position: [], aS: [], aL: [] };
  list.forEach((o, i) => { for (const [s, t] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) fill(A, o, s, t); const b = i * 4; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); });
  attr(g, 'position', A.position, 3); attr(g, 'aS', A.aS, 4); attr(g, 'aL', A.aL, 2); g.setIndex(idx);
  return g;
}

export function buildAtmosphere({ root, terrain, shared, Q, seed }) {
  const R = Rand(seed * 71 + 13), pick = (...k) => Object.fromEntries(k.map((n) => [n, shared[n]]));

  // ---- beams ----
  const beams = [];
  for (const p of POOLS) {
    const y = terrain.height(p.x, p.z);
    beams.push({ x: p.x, y, z: p.z, w: p.r * 1.05, len: 21, k: p.s * 0.3, seed: R() });
    if (Q.beams > 1) { const a = R() * TAU; beams.push({ x: p.x + Math.cos(a) * p.r * 0.6, y, z: p.z + Math.sin(a) * p.r * 0.6, w: p.r * R.range(0.25, 0.45), len: 18, k: p.s * 0.26, seed: R() }); }
  }
  for (const [x, z, w] of [[-3, -34, 5], [9, -44, 7], [-14, -52, 8]]) beams.push({ x, y: terrain.height(x, z), z, w, len: 62, k: 0.2, seed: R() });
  const beamMat = new THREE.ShaderMaterial({
    ...screen, side: THREE.DoubleSide, toneMapped: false, uniforms: pick('uTime', 'uSunDir', 'uNoise'),
    vertexShader: /* glsl */`
      attribute vec4 aS; attribute vec2 aL; uniform vec3 uSunDir;
      varying vec4 vS; varying vec3 vP; varying float vK;
      void main(){
        vec3 c = position + uSunDir*aL.x*.4, toC = cameraPosition - c, side = cross(uSunDir, toC);
        float l = length(side); side /= max(l, .001);
        vec3 p = position + uSunDir*(aS.y*aL.x - .4) + side*aS.x*aS.z;
        vS = aS; vP = p; vK = aL.y*smoothstep(.12, .45, l/max(length(toC), .001));
        gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uSunDir; uniform sampler2D uNoise;
      varying vec4 vS; varying vec3 vP; varying float vK;
      void main(){
        float env = pow(max(0., 1. - vS.x*vS.x), 1.7);
        float n = texture2D(uNoise, vec2(vS.x*vS.z*.11 + vS.w*7., vS.y*.06 + uTime*.0035 + vS.w)).r;
        float m = texture2D(uNoise, vec2(vS.x*vS.z*.27 - vS.w*3., uTime*.0052 + vS.w*5.)).b;
        float st = smoothstep(.34, .78, n*.6 + m*.5);
        float along = smoothstep(0., .09, vS.y)*(1. - smoothstep(.42, 1., vS.y));
        vec3 v = vP - cameraPosition; float d = length(v); v /= max(d, .001);
        float phase = .38 + .75*pow(max(dot(v, uSunDir), 0.), 2.);
        float a = env*(.25 + .75*st)*along*phase*vK*smoothstep(.7, 4.5, d);
        gl_FragColor = vec4(vec3(1., .88, .67)*a, 1.);
      }`,
  });
  const beamMesh = new THREE.Mesh(quads(beams, (A, o, s, t) => { A.position.push(o.x, o.y, o.z); A.aS.push(s, t, o.w, o.seed); A.aL.push(o.len, o.k); }), beamMat);
  beamMesh.name = 'sunbeams'; beamMesh.frustumCulled = false; beamMesh.renderOrder = 22; root.add(beamMesh);

  // ---- mist lying in the hollows ----
  const banks = [[-4, -9, 9, 1.7, 0.3], [5, -12, 10, 1.9, 0.28], [-11, -5, 9, 2, 0.32], [11, -5, 9, 2, 0.3], [2, -24, 20, 4, 0.5], [-13, -30, 24, 6, 0.55], [17, -32, 24, 6, 0.55], [4, -52, 46, 9, 0.62], [-28, -74, 60, 13, 0.62], [34, -82, 64, 14, 0.62], [4, -118, 110, 15, 0.7]]
    .slice(Q.mist).map(([x, z, w, h, k]) => ({ x, z, y: terrain.height(x, z) - h * 0.16, w, h, k, seed: R() }));
  const mistMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: pick('uTime', 'uSunDir', 'uNoise', 'uFogCool', 'uFogWarm', 'uFogP'),
    vertexShader: /* glsl */`
      attribute vec4 aS; attribute vec2 aL; varying vec4 vS; varying vec3 vP; varying float vK;
      void main(){
        vec3 f = cameraPosition - position; f.y = 0.; f = normalize(f + vec3(1e-4, 0., 1e-4));
        vec3 p = position + vec3(f.z, 0., -f.x)*aS.x*aS.z*.5 + vec3(0., aS.y*aL.x, 0.);
        vS = aS; vP = p; vK = aL.y; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform sampler2D uNoise; ${AIR}
      varying vec4 vS; varying vec3 vP; varying float vK;
      void main(){
        float x = vS.x, y = vS.y;
        float n = texture2D(uNoise, vec2(x*.32 + vS.w + uTime*.0042, y*.16 + vS.w*3.)).r;
        float m = texture2D(uNoise, vec2(x*.8 - uTime*.006, y*.38 + vS.w)).g;
        float shape = smoothstep(1., .25, abs(x))*smoothstep(0., .22, y)*smoothstep(1., .25, y + (n - .5)*.7);
        vec3 v = vP - cameraPosition; float d = length(v);
        float a = shape*smoothstep(.25, .72, n*.65 + m*.4)*vK*smoothstep(2.5, 11., d);
        float s = clamp(dot(v/max(d, .001), uSunDir), 0., 1.); s *= s;
        gl_FragColor = vec4(mix(uFogCool*1.18, uFogWarm, s*s*.7 + s*.1), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mist = new THREE.Mesh(quads(banks, (A, o, s, t) => { A.position.push(o.x, o.y, o.z); A.aS.push(s, t, o.w, o.seed); A.aL.push(o.h, o.k); }), mistMat);
  mist.name = 'mist'; mist.frustumCulled = false; mist.renderOrder = 20; root.add(mist);

  // ---- motes: pollen in the beams, and a few that rise where moonbells grow ----
  const pos = [], dat = [];
  for (let i = 0; i < Q.motes; i++) {
    const near = R() < 0.12;
    if (near) { const b = R.pick(MOONBELLS), x = b[0] + R.gauss() * 0.8, z = b[1] + R.gauss() * 0.8; pos.push(x, terrain.height(x, z) + 0.2, z); dat.push(R(), R.range(0.6, 1), 1, R.range(0.8, 1.6)); continue; }
    const p = R.pick(POOLS), t = R.range(0.4, 7), q = Math.sqrt(R()) * p.r * 1.1, a = R() * TAU;
    pos.push(p.x + Math.cos(a) * q + (SUN.x / SUN.y) * t, terrain.height(p.x, p.z) + t, p.z + Math.sin(a) * q + (SUN.z / SUN.y) * t); dat.push(R(), R.range(0.35, 1), 0, R.range(0.5, 1.3));
  }
  const mg = new THREE.BufferGeometry(); attr(mg, 'position', pos, 3); attr(mg, 'aM', dat, 4);
  const moteMat = new THREE.ShaderMaterial({
    ...screen, toneMapped: false, uniforms: { ...pick('uTime', 'uSunDir'), uPx: { value: 700 } },
    vertexShader: /* glsl */`
      attribute vec4 aM; uniform float uTime, uPx; uniform vec3 uSunDir; varying vec3 vC;
      void main(){
        float t = uTime*.11*aM.w, s = aM.x*40.; vec3 p = position;
        p += vec3(sin(t*1.7 + s)*.5, sin(t*1.1 + s*1.7)*.32, cos(t*1.3 + s*.7)*.5);
        float life = fract(uTime*.045*aM.w + aM.x), rise = aM.z*life; p.y += rise*1.5;
        vec4 mv = viewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*mv;
        float d = max(-mv.z, .05); gl_PointSize = clamp(uPx*(.0052 + .004*aM.y)/d, 1., 11.);
        float look = .4 + .8*pow(max(dot(normalize(p - cameraPosition), uSunDir), 0.), 3.);
        float tw = .55 + .45*sin(uTime*(.7 + aM.x) + s);
        float a = mix(look*tw*.62, sin(life*3.1416)*.55, aM.z)*aM.y*smoothstep(.35, 1.4, d)*(1. - smoothstep(16., 30., d));
        vC = mix(vec3(1., .9, .68), vec3(.62, .84, 1.), aM.z)*a;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC;
      void main(){ float r = length(gl_PointCoord - .5)*2.; float a = max(0., 1. - r); gl_FragColor = vec4(vC*a*a*(1.6 - .6*a), 1.); }`,
  });
  const motes = new THREE.Points(mg, moteMat); motes.name = 'motes'; motes.frustumCulled = false; motes.renderOrder = 23; root.add(motes);
  return { moteMat };
}
