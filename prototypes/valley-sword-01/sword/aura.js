// The shield of the Storm emerald. Two wisps circle the hero over a ring of light on the ground. They are faint on a
// quiet walk and rise when somebody means harm. A blow meets a patch of violet light on the side it comes from.
import * as THREE from 'three';

const {lerp} = THREE.MathUtils;
const WISPS = 2, PARTS = 30, SPOKES = 40, WAVES = 3;
// Light that also takes a little of what is behind it. Against a bright sky pure light would only turn white.
const veil = {transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor};

// Ribbons on a circle. The vertex shader places them, u runs from the head to the end of the tail.
function wisps() {
  const at = [], index = [];
  for (let w = 0; w < WISPS; w++) for (let i = 0; i <= PARTS; i++) for (const side of [-1, 1]) at.push(i / PARTS, side, w / WISPS);
  for (let w = 0; w < WISPS; w++) for (let i = 0; i < PARTS; i++) { const o = (w * (PARTS + 1) + i) * 2; index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  const uniforms = {turn: {value: 0}, time: {value: 0}, k: {value: 0}, high: {value: .5}, wide: {value: 1.2}};
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms, ...veil,
    vertexShader: `
      uniform float turn, time, high, wide;
      varying vec2 v;
      varying float near;
      vec3 way(float a, float own) {
        float r = wide * (1. + .07 * sin(a * 2. + time * .9 + own * 9.));
        return vec3(cos(a) * r, high + .16 * sin(a * 1. + own * 3.1 + time * .7) + .05 * sin(a * 3. - time * 1.6), sin(a) * r);
      }
      void main() {
        float a = (turn + position.z) * 6.2832 - position.x * 1.5;
        vec3 p = way(a, position.z), along = normalize(way(a + .03, position.z) - p);
        vec4 at = modelMatrix * vec4(p, 1.);
        vec3 eye = cameraPosition - at.xyz, side = normalize(cross(along, eye) + vec3(1e-5));
        float size = length(modelMatrix[0].xyz);
        at.xyz += side * size * position.y * .045 * (1. - position.x) * smoothstep(0., .04, position.x + .012);
        v = position.xy;
        near = smoothstep(.45, .95, length(eye) / size);
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `
      uniform float k, time;
      varying vec2 v;
      varying float near;
      void main() {
        float across = 1. - abs(v.y), core = smoothstep(.45, 1., across) * (1. - v.x);
        float a = across * pow(1. - v.x, 1.6) * (.75 + .25 * sin(v.x * 40. - time * 9.));
        float light = k * near;
        gl_FragColor = vec4((mix(vec3(.2, .04, .8), vec3(.5, .2, 1.), 1. - v.x) * a + vec3(.75, .62, 1.) * core * core * .7) * light, min(.75, a * .7 * light));
        #include <colorspace_fragment>
      }`
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 24;
  mesh.name = 'aura-wisps';
  return {mesh, uniforms};
}

// A ring that lies on the ground, whatever its shape.
function circle() {
  const at = [], index = [];
  for (let i = 0; i <= SPOKES; i++) for (const out of [0, .5, 1]) at.push(i / SPOKES, 0, out);
  for (let i = 0; i < SPOKES; i++) for (const j of [0, 1]) { const o = i * 3 + j; index.push(o, o + 1, o + 3, o + 1, o + 4, o + 3); }
  const g = new THREE.BufferGeometry(), seat = new Float32Array(at.length);
  g.setAttribute('position', new THREE.BufferAttribute(seat, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aRing', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  const uniforms = {k: {value: 0}, time: {value: 0}};
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms, ...veil, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: 'attribute vec3 aRing; varying vec2 v; void main() { v = aRing.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform float k, time;
      varying vec2 v;
      void main() {
        // Two thin hoops and between them the vine of the sword with its leaves, slowly turning.
        float a = v.x * 6.2832 + time * .09, stem = .5 + .13 * sin(a * 7.), way = cos(a * 7.);
        float line = smoothstep(.055, .01, abs(v.y - .84)) + smoothstep(.045, .01, abs(v.y - .16)) + .9 * smoothstep(.05, .012, abs(v.y - stem));
        vec2 leaf = vec2(fract(a * 14. / 6.2832) - .5, v.y - stem - .115 * sign(way));
        line += .9 * smoothstep(1., .55, length(vec2(leaf.x * 2.6 - leaf.y * 1.6, leaf.y * 9.)));
        float soft = v.y * (1. - v.y) * .8, wave = .62 + .38 * sin(a * 2. - time * 1.7), light = (line * .75 + soft * .5) * wave * k;
        gl_FragColor = vec4(mix(vec3(.2, .05, .8), vec3(.55, .3, 1.), min(1., line)) * light, min(.6, light * .6));
        #include <colorspace_fragment>
      }`
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 19;
  mesh.name = 'aura-ring';
  const lift = (x, z, height, size) => {
    const y = height(x, z);
    for (let i = 0; i <= SPOKES; i++) {
      const a = i % SPOKES / SPOKES * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
      const low = height(x + c * .78 * size, z + s * .78 * size), far = height(x + c * 1.42 * size, z + s * 1.42 * size);
      for (let j = 0; j < 3; j++) { const r = .78 + .32 * j; seat.set([c * r, (lerp(low, far, j / 2) - y) / size + .045, s * r], (i * 3 + j) * 3); }
    }
    g.attributes.position.needsUpdate = true;
    return y;
  };
  return {mesh, uniforms, lift};
}

// Where a blow is caught: part of a sphere round the head, with rings that run out from the middle.
function patch() {
  const g = new THREE.SphereGeometry(.95, 22, 14, -.95, 1.9, Math.PI / 2 - .72, 1.44), uniforms = {age: {value: 1}, time: {value: 0}, k: {value: 1}};
  g.rotateY(-Math.PI / 2); // its middle looks along -z like a camera does
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms, ...veil,
    vertexShader: 'varying vec3 at; void main() { at = position / .95; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform float age, time, k;
      varying vec3 at;
      void main() {
        float d = acos(clamp(-at.z, -1., 1.)), front = age * 1.15, fade = (1. - age) * (1. - age);
        float ring = exp(-pow((d - front) * 19., 2.)) + .4 * exp(-pow((d - front * .62) * 24., 2.));
        // Scales like those of a shell show where the light has passed.
        vec2 q = vec2(atan(at.x, -at.z), at.y) * 9.; q.x += .5 * step(1., mod(floor(q.y), 2.) + .5);
        float scale = smoothstep(.5, .42, abs(length(fract(q) - vec2(.5, 0.)) - .55) * 5.) * smoothstep(front + .1, front - .25, d);
        float edge = smoothstep(.82, .4, d) * smoothstep(0., .22, d) * fade * k, a = (ring * .8 + scale * .34 + .1 * smoothstep(front, 0., d)) * edge;
        gl_FragColor = vec4(vec3(.26, .07, .85) * a + vec3(.5, .36, .9) * ring * ring * .3 * edge, min(.5, a * .5));
        #include <colorspace_fragment>
      }`
  }));
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 25;
  mesh.rotation.order = 'YXZ';
  mesh.name = 'aura-shield';
  return {mesh, uniforms};
}

export function createAura({scene, player, height, reduced}) {
  const ribbon = wisps(), ring = circle(), shields = Array.from({length: WAVES}, patch), group = new THREE.Group();
  group.name = 'aura';
  group.add(ribbon.mesh, ring.mesh, ...shields.map(s => s.mesh));
  scene.add(group);
  let k = 0, alert = 0, turn = 0, clock = 0, next = 0, flash = 0, seatX = Infinity, seatZ = Infinity, floor = 0;
  const hide = () => { for (const s of shields) { s.mesh.visible = false; s.uniforms.age.value = 1; } };
  return {
    reset() { k = alert = flash = 0; seatX = Infinity; hide(); },
    // angle is where the blow comes from, as in bearing().
    struck(angle, damage) {
      flash = 1;
      if (angle === null) return;
      const s = shields[next++ % WAVES];
      s.mesh.visible = true;
      s.uniforms.age.value = 0;
      s.uniforms.k.value = Math.min(1.5, .8 + damage / 40);
      s.yaw = player.yaw - angle;
    },
    // on is how much of the emerald's light is awake, danger is 1 while somebody hunts the hero.
    update(dt, {on, danger, eye}) {
      clock += dt;
      k += (on * (player.hp > 0 ? 1 : 0) - k) * (1 - Math.exp(-3 * dt));
      alert += (danger - alert) * (1 - Math.exp(-(danger > alert ? 3.5 : .9) * dt));
      flash *= Math.exp(-4 * dt);
      group.visible = k > .01;
      if (!group.visible) return;
      turn += dt * lerp(.16, .42, alert) * (reduced ? .4 : 1);
      const size = player.scale ?? 1, feet = player.y - 1.62 * size;
      ribbon.mesh.scale.setScalar(size);
      ribbon.mesh.position.set(player.x, feet, player.z);
      ribbon.uniforms.turn.value = turn;
      ribbon.uniforms.time.value = ring.uniforms.time.value = clock;
      ribbon.uniforms.high.value = lerp(.3, .98, alert);
      ribbon.uniforms.wide.value = lerp(1.15, 1.32, alert);
      ribbon.uniforms.k.value = k * (lerp(.36, 1.1, alert) + flash);
      // The ring keeps to the ground. In the air there is none to lie on.
      if (ring.mesh.scale.x !== size || Math.hypot(player.x - seatX, player.z - seatZ) > .04 * size) {
        ring.mesh.scale.setScalar(size);
        floor = ring.lift(player.x, player.z, height, size);
        seatX = player.x; seatZ = player.z;
      }
      const above = (feet - floor) / size;
      ring.mesh.position.set(player.x, above > .3 && above < 9 ? feet : floor, player.z);
      ring.mesh.visible = above < 9;
      ring.uniforms.k.value = k * (lerp(.34, .8, alert) + flash * 1.2) * (above > .3 ? .5 : 1);
      for (const s of shields) if (s.mesh.visible) {
        const {age} = s.uniforms;
        age.value += dt / .5;
        if (age.value >= 1) { s.mesh.visible = false; continue; }
        s.mesh.position.copy(eye);
        s.mesh.scale.setScalar(size);
        s.mesh.rotation.set(-.3, s.yaw, 0); // before the chest, so that the eyes stay free
      }
    }
  };
}
