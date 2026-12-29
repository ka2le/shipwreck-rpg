// Beyond the grove: sky after a storm, snow-bound peaks in the gap, hazy forested flanks,
// a thread of falling water and one tree far too large to be a tree.
import * as THREE from 'three';
import { lerp, smooth, Rand, Geo } from './util.js';
import { SPAWN, GAP } from './layout.js';
import { AIR } from './materials.js';
import { paintBanks, cloudBanks } from './cloud-banks.js';

const PEAKS = [ // azimuth, distance, height, width
  [0.078, 640, 182, 172], [-0.085, 725, 150, 150], [0.215, 690, 152, 160], [0.37, 600, 122, 190], [-0.25, 650, 142, 185],
  [-0.46, 600, 118, 205], [0.6, 640, 118, 215], [-0.76, 580, 104, 230], [0.92, 600, 104, 230], [-1.05, 600, 96, 230],
].map(([a, r, h, w]) => ({ x: Math.sin(a) * r, z: -Math.cos(a) * r, h, w, a }));

export function buildVista({ root, terrain, noise, tex, shared, Q, seed }) {
  const R = Rand(seed * 53 + 29), pick = (...k) => Object.fromEntries(k.map((n) => [n, shared[n]]));

  // ---- sky ----
  const skyUniforms = pick('uTime', 'uSunDir', 'uNoise');
  if (Q.fullWorld) {
    tex.clouds = paintBanks(seed);
    skyUniforms.uBanks = { value: tex.clouds };
  }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, dithering: true, uniforms: skyUniforms,
    vertexShader: 'varying vec3 vD; varying float vBearing; void main(){ vD = position; vBearing = .75-uv.x; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: /* glsl */`
      #include <common>
      #include <dithering_pars_fragment>
      uniform float uTime; uniform vec3 uSunDir; uniform sampler2D uNoise; varying vec3 vD;
      ${Q.fullWorld ? cloudBanks : ''}
      void main(){
        vec3 d = normalize(vD); float h = max(d.y, 0.), s = max(dot(d, uSunDir), 0.);
        vec3 c = mix(vec3(.80,.835,.81), vec3(.35,.53,.76), smoothstep(0., .34, h));
        c = mix(c, vec3(.12,.27,.53), smoothstep(.28, .95, h));
        ${Q.fullWorld ? 'c = bankSky(c, d, h, s);' : /* glsl */`
        vec2 q = d.xz/(max(d.y, 0.) + .17);
        float n = texture2D(uNoise, q*vec2(.05,.085) + uTime*.0006).r*.62 + texture2D(uNoise, q*.16 - uTime*.0009).g*.4;
        float cl = smoothstep(.47, .74, n)*smoothstep(.01, .12, d.y);
        vec3 cc = mix(vec3(.60,.655,.71), vec3(1.12,1.03,.90), clamp(smoothstep(.75, .48, n)*.7 + s*s*.6, 0., 1.));
        c = mix(c, cc, cl*.74);`}
        c += vec3(1., .75, .43)*(pow(s, 6.)*.34 + pow(s, 48.)*1.1) + vec3(8., 6.6, 4.6)*smoothstep(.9995, .9998, s);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  }));
  sky.name = 'sky'; sky.renderOrder = 12; sky.frustumCulled = false; root.add(sky);

  // ---- mountains ----
  const alt = (phi, r) => {
    const x = Math.sin(phi) * r, z = -Math.cos(phi) * r; let m = 0;
    for (const p of PEAKS) { const d = (Math.hypot(x - p.x, (z - p.z) * 0.85) / p.w) * (1 + 0.24 * noise.n2(x * 0.009 + p.a * 9, z * 0.009)); if (d < 1) m = Math.max(m, p.h * 0.92 * Math.pow(1 - d, 1.12)); }
    const crag = noise.ridge(x * 0.0085 + 3, z * 0.0085, 5);
    const foot = 38 * smooth(205, 430, r) * (0.5 + 0.9 * noise.ridge(x * 0.006 - 5, z * 0.006, 3)) * (0.28 + 0.72 * smooth(0.05, 0.42, Math.abs(phi - GAP.az)));
    return -30 + foot + m * (0.66 + 0.56 * crag) + 30 * noise.ridge(x * 0.021, z * 0.021, 4) * smooth(8, 95, m);
  };
  const far = new THREE.Group(); far.name = 'far-range'; root.add(far);
  const cols = Q.mtCols, rows = Q.mtRows, P = new Float32Array(cols * rows * 3);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const u = (j / (cols - 1)) * 2 - 1, phi = GAP.az + 0.3 * u + 0.95 * u * u * u, r = lerp(200, 850, i / (rows - 1)), o = (i * cols + j) * 3;
    P[o] = Math.sin(phi) * r; P[o + 1] = alt(phi, r); P[o + 2] = -Math.cos(phi) * r;
  }
  const mg = new Geo(); mg.surface(rows, cols, P, false, () => [0, 0], () => []);
  const haze = /* glsl */`
    vec3 rangeHaze(vec3 c, vec3 p, vec3 wp){
      float d = length(p.xz), f = mix(.86, .30, smoothstep(-20., 150., p.y)); f = mix(f*.72, f, smoothstep(230., 620., d));
      float s = clamp(dot(normalize(wp - cameraPosition), uSunDir), 0., 1.); s *= s;
      return mix(c, mix(vec3(.50,.615,.70), vec3(1.02,.88,.66), s*s*.7 + s*.14), f);
    }`;
  const mt = new THREE.Mesh(mg.build(), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...pick('uSunDir'), uRock: { value: tex.rock }, uLit: { value: new THREE.Vector3(-0.74, 0.44, 0.5).normalize() } },
    vertexShader: 'varying vec3 vP, vN, vW; void main(){ vP = position; vN = normal; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */`
      uniform vec3 uSunDir, uLit; uniform sampler2D uRock; varying vec3 vP, vN, vW; ${haze}
      void main(){
        vec3 N = normalize(vN); if (N.y < 0.) N = -N;
        vec2 uv = vP.xz*.0105 + vP.y*vec2(.017,.012);
        vec4 a = texture2D(uRock, uv), b = texture2D(uRock, uv*3.7 + .3);
        float slope = N.y; vec2 k = (a.gb - .5)*1.7 + (b.gb - .5)*.9; N = normalize(N + vec3(k.x, 0., k.y));
        float snow = smoothstep(.02, .30, (vP.y - 58.)/120. + (slope - .56)*1.25 + (a.r - .5)*.6 + (b.r - .5)*.25);
        float wood = (1. - smoothstep(16., 60., vP.y + (a.r - .5)*56.))*(1. - snow);
        vec3 rock = mix(vec3(.062,.070,.088), vec3(.215,.212,.222), a.r*.45 + b.r*.55);
        vec3 c = mix(mix(rock, vec3(.80,.855,.93), snow), mix(vec3(.014,.034,.029), vec3(.045,.08,.05), b.a), wood);
        float nl = max(dot(N, uLit), 0.);
        c *= vec3(.32,.44,.64)*(.55 + .45*N.y) + vec3(1.62,1.36,1.06)*nl;
        gl_FragColor = vec4(rangeHaze(c, vP, vW), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mt.name = 'mountains'; mt.renderOrder = 10; mt.frustumCulled = false; far.add(mt);

  // ---- a white thread of water dropping from the right-hand shoulder ----
  { const g = new Geo(), n = 26;
    for (let i = 0; i <= n; i++) { const t = i / n, r = lerp(585, 470, t), phi = 0.158 + 0.006 * Math.sin(t * 7) + 0.004 * t, y = alt(phi, r) + 2.2, w = lerp(1.1, 2.6, t); for (const s of [-1, 1]) g.v(Math.sin(phi) * r + Math.cos(phi) * w * s, y, -Math.cos(phi) * r + Math.sin(phi) * w * s, 0, 1, 0, s, t); }
    for (let i = 0; i < n; i++) { const b = i * 2; g.tri(b, b + 1, b + 2); g.tri(b + 1, b + 3, b + 2); }
    const m = new THREE.Mesh(g.build(), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: pick('uTime', 'uNoise', 'uSunDir'),
      vertexShader: 'varying vec2 vU; varying vec3 vP, vW; void main(){ vU = uv; vP = position; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform float uTime; uniform sampler2D uNoise; uniform vec3 uSunDir; varying vec2 vU; varying vec3 vP, vW; ${haze}
        void main(){ float n = texture2D(uNoise, vec2(vU.x*.12, vU.y*2.2 - uTime*.035)).r; float a = (1. - vU.x*vU.x)*smoothstep(0., .08, vU.y)*(1. - smoothstep(.82, 1., vU.y))*(.55 + .6*n);
          gl_FragColor = vec4(rangeHaze(vec3(.92,.97,1.02), vP, vW), clamp(a, 0., .9));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` }));
    m.name = 'thread-of-water'; m.renderOrder = 11; m.frustumCulled = false; far.add(m); }

  // ---- forest on the valley flanks: camera-facing cards, one draw call ----
  const list = [];
  for (let k = 0; k < 40000 && list.length < Q.farTrees; k++) {
    const ang = R() * Math.PI * 2, r = lerp(29, 168, Math.pow(R(), 1.35)), x = Math.sin(ang) * r * 0.8, z = -Math.cos(ang) * r;
    if (z > 49 || Math.abs(x) > 128 || (Math.abs(x) < 27 && z > -27 && z < 29)) continue;
    const y = terrain.height(x, z), floor = Math.abs(x - terrain.valleyX(z)) < 9 + Math.max(0, -z) * 0.09, wild = noise.n2(x * 0.04 + 9, z * 0.04);
    if (R() > 0.72 + wild * 0.6) continue;
    const conifer = R() < 0.5 + wild * 0.7 + smooth(-6, 30, y) * 0.35, cell = conifer ? R.pick([0, 1, 2, 6]) : R.pick([3, 4, 7]);
    const h = (conifer ? R.range(12, 21) : R.range(10, 16)) * (floor ? 0.55 : 1);
    const dx = x - SPAWN.x, dz = SPAWN.z - z, d = Math.hypot(dx, dz), off = Math.abs(Math.atan2(dx, dz) - GAP.az), el = Math.atan2(y + h - 1.6, d);
    if (z < -18 && off < 0.2 && el > 0.02 + Math.max(0, off - 0.04) * 1.1) continue; // slopes cradle, never plug, the gap
    list.push([x, y - 0.4, z, h, cell, d]);
  }
  list.push([SPAWN.x + Math.sin(-0.075) * 150, terrain.height(-11, -134) - 1.5, SPAWN.z - Math.cos(0.075) * 150, 46, 5, 150]);
  list.sort((a, b) => a[5] - b[5]);
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3)); q.setIndex([0, 1, 2, 1, 3, 2]);
  const cards = new THREE.InstancedMesh(q, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...pick('uSunDir', 'uFogCool', 'uFogWarm', 'uFogP'), uMap: { value: tex.far }, uSize: { value: new THREE.Vector2(tex.far.image.width, tex.far.image.height) } },
    vertexShader: /* glsl */`
      varying vec2 vU; varying vec3 vP; varying vec2 vR;
      void main(){
        vec3 o = instanceMatrix[3].xyz; float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz), cell = floor(length(instanceMatrix[2].xyz) - .5);
        float rnd = fract(sin(dot(o.xz, vec2(12.9898,78.233)))*43758.5453);
        vec3 f = cameraPosition - o; f.y = 0.; f = normalize(f + vec3(1e-4, 0., 1e-4));
        vec3 p = o + vec3(f.z, 0., -f.x)*position.x*sx + vec3(0., position.y*sy, 0.);
        float flip = cell > 4.5 && cell < 5.5 ? 1. : (rnd > .5 ? 1. : -1.);
        vU = vec2((mod(cell, 4.) + .5 + position.x*flip*.992)/4., (floor(cell/4.) + 1. - (.004 + .992*position.y))/2.);
        vP = p; vR = vec2(rnd, position.y); gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform vec2 uSize; varying vec2 vU; varying vec3 vP; varying vec2 vR; ${AIR}
      void main(){
        vec4 t = texture2D(uMap, vU); vec2 a = dFdx(vU*uSize), b = dFdy(vU*uSize);
        t.a *= 1. + max(0., .5*log2(max(dot(a,a), dot(b,b)) + 1e-6))*.22; if (t.a < .45) discard;
        vec3 c = t.rgb*mix(vec3(.72,.86,.88), vec3(1.25,1.12,.84), vR.x)*mix(.5, 1.35, vR.y);
        gl_FragColor = vec4(groveAir(c, vP), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), list.length);
  const M = new THREE.Matrix4();
  list.forEach((t, i) => { const w = t[3] * (t[4] === 5 ? 1.05 : 0.86 + 0.24 * R()); M.makeScale(w, t[3], t[4] + 1); M.setPosition(t[0], t[1], t[2]); cards.setMatrixAt(i, M); });
  cards.name = 'valley-forest'; cards.frustumCulled = false; cards.renderOrder = 5; cards.matrixAutoUpdate = false; root.add(cards);

  return {
    update(eye, farPlane) {
      sky.position.copy(eye); sky.scale.setScalar(farPlane * 0.9);
      far.position.set(lerp(SPAWN.x, eye.x, 0.86), 0, lerp(SPAWN.z, eye.z, 0.86)); // slow parallax reads as kilometres
    },
  };
}
