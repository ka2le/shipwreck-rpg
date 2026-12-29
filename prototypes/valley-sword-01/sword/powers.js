// What the emeralds do to the sword for everybody to see: fire that licks along the steel, ice that grows beyond its
// point, and golden shadows of a blade that is faster than the eye. Each of them wakes with its stone, see blade.js.
import * as THREE from 'three';
import {BLADE, bladeGeometry} from './blade.js';

const {clamp, lerp} = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TONGUES = 20, ECHOES = 8, additive = {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending};

// Tongues of fire, each with a foot on the blade. They rise, and they stay behind when the blade moves.
function fire() {
  const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(), seeds = [];
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  for (let i = 0; i < TONGUES; i++) seeds.push((i + .3 + .4 * Math.random()) / TONGUES, Math.random(), Math.random(), i % 2 ? 1 : -1);
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4));
  g.instanceCount = TONGUES;
  const uniforms = {root: {value: V(0, 0, 0)}, tip: {value: V(0, 1, 0)}, rootLag: {value: V(0, 0, 0)}, tipLag: {value: V(0, 0, 0)}, up: {value: V(0, 1, 0)}, time: {value: 0}, k: {value: 0}, high: {value: .1}};
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms, ...additive, side: THREE.DoubleSide,
    vertexShader: `
      attribute vec4 aSeed; // place on the blade, pace, height, side
      uniform vec3 root, tip, rootLag, tipLag, up;
      uniform float time, high;
      varying vec2 v;
      varying vec2 own; // age and a number of its own
      void main() {
        float beat = time * (1.5 + aSeed.y * 1.3) + aSeed.z * 9., age = fract(beat), turn = floor(beat);
        float t = clamp(aSeed.x + .035 * sin(turn * 2.4 + aSeed.y * 40.), .02, .97);
        vec3 steel = tip - root, at = mix(root, tip, t), lag = mix(rootLag, tipLag, t);
        vec3 way = up * .8 + normalize(steel) * .5 - lag * 5.;
        float size = high * (.6 + .8 * aSeed.z) * (.75 + .35 * sin(turn * 1.7 + aSeed.y * 9.)) * (.7 + .5 * age) * (1. - .45 * t * t);
        way = normalize(way) * size * (1. + min(1.6, length(lag) * 5.));
        vec3 side = normalize(cross(way, -at) + vec3(1e-5)) * size * .36;
        at += normalize(cross(steel, -at)) * aSeed.w * .021 + up * age * high * .35;
        v = vec2(position.x * 2., position.y + .5);
        own = vec2(age, aSeed.y + turn * .37);
        gl_Position = projectionMatrix * viewMatrix * vec4(at + side * v.x + way * (v.y - .16), 1.);
      }`,
    fragmentShader: `
      uniform float time, k;
      varying vec2 v, own;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
      void main() {
        float n = noise(vec2(v.x * 1.4 + own.y * 17., v.y * 2.6 - time * 4.2 + own.y * 5.)), m = noise(vec2(v.x * 3. - own.y * 11., v.y * 5. - time * 6.5));
        float x = v.x + (n - .5) * 1.5 * v.y + (m - .5) * .5 * v.y;
        float wide = mix(.62, .02, pow(v.y, .9)) * smoothstep(0., .16, v.y);
        float body = 1. - abs(x) / max(.02, wide);
        float a = smoothstep(0., .5, body) * (1. - smoothstep(.55 + .4 * m, 1., v.y)) * smoothstep(0., .16, own.x) * (1. - smoothstep(.6, 1., own.x));
        a *= smoothstep(.02, .42, v.y); // no foot can be seen on the steel
        float hot = clamp(body * 1.1 - v.y * .95, 0., 1.);
        vec3 c = mix(vec3(.85, .07, .008), vec3(1., .34, .035), smoothstep(0., .45, hot));
        c = mix(c, vec3(1., .66, .2), smoothstep(.4, .95, hot));
        gl_FragColor = vec4(c * a * k, 1.);
      }`
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.name = 'flames';
  return {mesh, uniforms};
}

// A blade of ice round the outer half of the steel. grown is how far it reaches beyond the point.
function ice() {
  const uniforms = {grown: {value: 0}, k: {value: 0}, time: {value: 0}, bright: {value: 0}};
  const mesh = new THREE.Mesh(bladeGeometry(true), new THREE.ShaderMaterial({uniforms, ...additive, side: THREE.DoubleSide,
    vertexShader: `
      uniform float grown;
      varying vec3 vN, vP, vEye;
      varying float out_;
      void main() {
        float t = (position.y - ${BLADE.from}) / ${(BLADE.to - BLADE.from).toFixed(4)};
        vec3 p = position;
        // The leaf of the blade once more, longer and a little wider, drawn out into a splinter.
        p.y += grown * smoothstep(.45, 1., t);
        p.xz *= vec2(1.28, 1.7);
        out_ = t;
        vP = p;
        vN = normalize(normalMatrix * normal);
        vec4 at = modelViewMatrix * vec4(p, 1.);
        vEye = -at.xyz;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform float k, time, bright;
      varying vec3 vN, vP, vEye;
      varying float out_;
      void main() {
        float rim = pow(1. - abs(dot(normalize(vN), normalize(vEye))), 1.6);
        float cut = abs(fract(vP.y * 9. + abs(vP.x) * 21.) - .5) * 2., vein = smoothstep(.9, 1., cut) + .5 * smoothstep(.93, 1., abs(sin(vP.y * 61. - abs(vP.x) * 90.)));
        float glint = pow(.5 + .5 * sin(vP.y * 23. - time * 5.), 24.);
        // Over the steel it is only a breath of frost, or both together would be plain white.
        float a = smoothstep(.42, .8, out_) * (1. - .55 * smoothstep(.88, 1., out_)) * mix(.34, 1., smoothstep(.98, 1.1, vP.y));
        vec3 c = mix(vec3(.03, .22, .85), vec3(.45, .86, 1.), clamp(rim + vein * .6, 0., 1.)) * (.34 + rim * .9 + vein * .55 + glint * .9);
        gl_FragColor = vec4(c * a * k * (.5 + bright), 1.);
      }`
  }));
  mesh.name = 'ice';
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  return {mesh, uniforms};
}

function echoes() {
  // Light runs along the edges only, so that eight of them read as one sweep of gold.
  const mesh = new THREE.InstancedMesh(bladeGeometry(true), new THREE.ShaderMaterial({...additive, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 v; varying vec3 c; void main() { v = uv; c = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 v; varying vec3 c; void main() { float edge = smoothstep(.12, .4, abs(v.x - .5)), up = smoothstep(.0, .75, v.y); gl_FragColor = vec4(c * (.12 + edge) * (.2 + .8 * up), 1.); }'
  }), ECHOES);
  for (let i = 0; i < ECHOES; i++) mesh.setColorAt(i, new THREE.Color(0, 0, 0));
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 2;
  mesh.name = 'echoes';
  return mesh;
}

export class Powers {
  constructor(arm) {
    Object.assign(this, {arm, fire: fire(), ice: ice(), gold: echoes(), tint: new THREE.Color(), poses: [V(0, 0, 0), V(0, 1, 0), V(1, 0, 0)]});
    arm.held.add(this.ice.mesh);
    arm.scene.add(this.fire.mesh, this.gold);
    this.reset();
  }
  reset() {
    this.last = null;
    this.roused = this.cut = this.grown = 0;
    for (const lag of [this.fire.uniforms.rootLag, this.fire.uniforms.tipLag]) lag.value.setScalar(0);
  }

  // up is the way fire rises in the picture of the arm. alert is 1 while somebody means harm.
  update(dt, {swing, up, alert, longer}) {
    const {arm, fire, ice, gold} = this;
    const woken = id => swing ? +swing.stones.has(id) : arm.armed ? arm.sword.stones.get(id).woken : 0;
    const flame = woken('flame'), frost = woken('reach'), haste = woken('haste'), {uniforms: f} = fire, {uniforms: i} = ice;
    // The hands may have been moved since the arm was posed.
    arm.arm.updateMatrixWorld(true);
    const cutting = swing && !swing.bare ? THREE.MathUtils.smoothstep(swing.t, 0, swing.spec.hit[0]) * (1 - THREE.MathUtils.smoothstep(swing.t, swing.spec.hit[1], swing.spec.hit[1] + .16)) : 0;
    this.cut += (cutting - this.cut) * (1 - Math.exp(-26 * dt));
    this.roused += (Math.max(alert, swing ? 1 : 0, arm.act ? 1 : 0) - this.roused) * (1 - Math.exp(-3 * dt));

    fire.mesh.visible = flame > .01;
    if (flame > .01) {
      const root = f.root.value.set(0, BLADE.from + .03, 0).applyMatrix4(arm.held.matrixWorld), tip = f.tip.value.set(0, BLADE.to * .97, 0).applyMatrix4(arm.held.matrixWorld);
      if (this.last && dt > 0) for (const [lag, now, was] of [[f.rootLag.value, root, this.last[0]], [f.tipLag.value, tip, this.last[1]]]) {
        was.subVectors(now, was).multiplyScalar(.045 / dt).clampLength(0, .22);
        lag.lerp(was, 1 - Math.exp(-22 * dt));
      }
      this.last = [root.clone(), tip.clone()];
      f.up.value.copy(up);
      f.time.value = arm.time;
      f.high.value = lerp(.1, .17, this.roused) * (1 + .3 * arm.heat);
      f.k.value = flame * lerp(.62, 1, this.roused) * (1 + .5 * arm.heat);
    }

    ice.mesh.visible = frost > .01;
    // At rest a splinter of ice. In a cut it shoots out to where the blade can really reach.
    this.grown += (lerp(.13, longer, this.cut) - this.grown) * (1 - Math.exp(-30 * dt));
    i.grown.value = frost * this.grown;
    i.k.value = frost;
    i.bright.value = this.cut * .9 + arm.heat * .4;
    i.time.value = arm.time;

    // Where the blade was a moment ago.
    gold.visible = haste > .01 && !!swing && !swing.bare && this.cut > .02;
    if (!gold.visible) return;
    gold.position.copy(arm.arm.position);
    gold.rotation.copy(arm.arm.rotation);
    const {pace} = swing.spec, t = swing.t * pace, opening = swing.spec.hit[0] * pace;
    for (let k = 0; k < ECHOES; k++) {
      const back = (k + 1) * .0095 * pace, then = Math.max(0, t - back);
      gold.setMatrixAt(k, arm.matrixFor(arm.sample(swing.n, then, this.poses)));
      gold.setColorAt(k, this.tint.setRGB(1, .58, .1).multiplyScalar(haste * this.cut * .42 * (1 - k / ECHOES) * THREE.MathUtils.smoothstep(t - back, opening * .6, opening)));
    }
    gold.instanceMatrix.needsUpdate = gold.instanceColor.needsUpdate = true;
  }
}
