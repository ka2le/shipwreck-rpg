// A small version of Sword Island's burst. Keep the flash, edge streaks,
// falling chips and rising embers together in one world-space draw call.
import * as THREE from 'three';

export function sparks(scene) {
  const capacity = 192, items = [];
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry();
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.attributes.position);
  const buffer = name => {
    const attribute = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    geometry.setAttribute(name, attribute.setUsage(THREE.DynamicDrawUsage));
    return attribute;
  };
  const at = buffer('aAt'), turn = buffer('aTurn'), tint = buffer('aTint');
  geometry.instanceCount = 0;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec4 aAt, aTurn, aTint;
      varying vec2 v;
      varying vec4 c;
      void main() {
        vec4 m = viewMatrix * vec4(aAt.xyz, 1.);
        vec2 q = position.xy * vec2(1., aTurn.y) * aAt.w;
        m.xy += mat2(cos(aTurn.x), sin(aTurn.x), -sin(aTurn.x), cos(aTurn.x)) * q;
        gl_Position = projectionMatrix * m;
        v = position.xy * 2.;
        c = aTint;
      }`,
    fragmentShader: `
      varying vec2 v;
      varying vec4 c;
      void main() {
        float glow = max(0., 1. - length(v));
        gl_FragColor = vec4(c.rgb, c.a * glow * glow);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  scene.add(mesh);

  const warm = new THREE.Color('#ffe3a2'), edge = new THREE.Color('#ff9c35');
  const embers = new THREE.Color('#f43b0c'), scales = new THREE.Color('#a4210d'), chaff = new THREE.Color('#7a5532');
  const dust = new THREE.Color('#cdb891'), rime = new THREE.Color('#8fd8ff'), gold = new THREE.Color('#ffd65c');
  const tongues = ['#fff0b0', '#ffb43a', '#ff7a14', '#f2400a'].map(c => new THREE.Color(c));
  // has(id) says which emeralds are in the blade.
  function burst(p, foe, hit, killed, has = () => false) {
    const R = Math.random, side = hit.side, scale = p.scale ?? 1;
    const rx = Math.cos(p.yaw) * side, rz = -Math.sin(p.yaw) * side;
    const inset = Math.min(foe.radius, Math.hypot(foe.x - p.x, foe.z - p.z) * .28);
    function add(color, width, ratio, speed, vy, gravity, life, spin = 0) {
      if (items.length >= capacity) items.shift();
      items.push({
        x: foe.x - hit.dx * inset, y: foe.y, z: foe.z - hit.dz * inset,
        vx: (rx * speed + (R() - .5) * 2) * scale, vy: vy * scale, vz: (rz * speed + (R() - .5) * 2) * scale,
        a: (R() - .5) * 1.5, spin, age: 0, color, width: width * scale, ratio, gravity: gravity * scale, life
      });
    }
    const n = killed ? 26 : hit.glancing ? 4 : hit.heavy ? 17 : hit.counter ? 14 : 10;
    // A fist strikes no sparks, only dust and a scale or two.
    if (hit.kind === 'fist') {
      for (let i = 0; i < n * .6; i++) {
        add(dust, .16 + R() * .2, .8, .6 + R() * 2.4, .4 + R() * 1.8, 2.5, .2 + R() * .26, 2);
        if (i % 2) add(foe.chips ?? (foe.prop ? chaff : scales), .07 + R() * .07, .48, .6 + R() * 3, .8 + R() * 2.6, 10, .25 + R() * .3, 12);
      }
      return;
    }
    if (has('reach')) for (let i = 0; i < n * .5; i++) add(rime, .16 + R() * .3, .1, 2 + R() * 7, R() * 3 - .5, 5, .2 + R() * .3);
    if (has('haste')) for (let i = 0; i < n * .4; i++) add(gold, .3 + R() * .4, .05, 7 + R() * 7, R() * 2 - 1, 1, .1 + R() * .14);
    if (has('flame')) for (let i = 0; i < n * .7; i++) add(tongues[i % 4], .16 + R() * .24, 1.5, .4 + R() * 3, 1 + R() * 2.4, -3, .24 + R() * .3);
    for (let i = 0; i < n; i++) {
      add(i % 2 ? edge : warm, .18 + R() * .24, .12, 3 + R() * 6, R() * 5 - .6, 9, .16 + R() * .26);
      add(foe.chips ?? (foe.prop ? chaff : foe.kind === 'rival' ? embers : scales), .08 + R() * .09, .48, .6 + R() * 4, .8 + R() * 3, 10, .25 + R() * .34, 12);
      if (killed) add(edge, .08 + R() * .12, 1, .2, .5 + R(), -.4, .7 + R());
    }
    add(warm, hit.heavy || killed ? .74 : hit.glancing ? .22 : .52, 1, 0, 0, 0, .09);
  }
  // Tongues of fire on somebody who goes on burning. all is for the last of it.
  function flames(foe, dt, all = false) {
    // A burning creature stays its own size even when the walker regrows.
    const R = Math.random, scale = foe.combatScale ?? 1, wide = Math.min(1.5 * scale, .35 * scale + foe.radius);
    let due = all ? 30 : dt * 30;
    for (; due > R(); due--) {
      if (items.length >= capacity) items.shift();
      const a = R() * 6.283, r = Math.sqrt(R()) * foe.radius * .8, tall = R();
      items.push({
        x: foe.x + Math.cos(a) * r, y: foe.y - foe.radius * .5 + tall * foe.radius, z: foe.z + Math.sin(a) * r,
        vx: (R() - .5) * (all ? 3 : .5) * scale, vy: (.7 + R() * (all ? 3 : 1.1)) * scale, vz: (R() - .5) * (all ? 3 : .5) * scale,
        a: (R() - .5) * .5, spin: 0, age: 0, color: tongues[Math.min(3, Math.floor(R() * 2 + tall * 2.4))], width: (.13 + R() * .2) * wide, ratio: 1.7, gravity: -2.2 * scale, life: .26 + R() * .34
      });
    }
  }
  function update(dt) {
    let count = 0;
    for (const p of items) {
      p.age += dt;
      if (p.age >= p.life) continue;
      items[count] = p;
      const drag = Math.exp(-2 * dt);
      p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag - p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.spin * dt;
      at.setXYZW(count, p.x, p.y, p.z, p.width);
      turn.setXYZW(count, p.a, p.ratio, 0, 0);
      tint.setXYZW(count, p.color.r, p.color.g, p.color.b, Math.min(1, (1 - p.age / p.life) * 3));
      count++;
    }
    items.length = geometry.instanceCount = count;
    if (count) at.needsUpdate = turn.needsUpdate = tint.needsUpdate = true;
  }
  return {burst, flames, update, reset() { items.length = geometry.instanceCount = 0; }};
}
