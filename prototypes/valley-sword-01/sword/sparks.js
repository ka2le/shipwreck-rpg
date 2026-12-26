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
  function burst(p, foe, hit, killed) {
    const R = Math.random, side = hit.side;
    const rx = Math.cos(p.yaw) * side, rz = -Math.sin(p.yaw) * side;
    const inset = Math.min(foe.radius, Math.hypot(foe.x - p.x, foe.z - p.z) * .28);
    function add(color, width, ratio, speed, vy, gravity, life, spin = 0) {
      if (items.length >= capacity) items.shift();
      items.push({
        x: foe.x - hit.dx * inset, y: foe.y, z: foe.z - hit.dz * inset,
        vx: rx * speed + (R() - .5) * 2, vy, vz: rz * speed + (R() - .5) * 2,
        a: (R() - .5) * 1.5, spin, age: 0, color, width, ratio, gravity, life
      });
    }
    const n = killed ? 26 : hit.heavy ? 17 : 10;
    for (let i = 0; i < n; i++) {
      add(i % 2 ? edge : warm, .18 + R() * .24, .12, 3 + R() * 6, R() * 5 - .6, 9, .16 + R() * .26);
      add(foe.prop ? chaff : foe.kind === 'rival' ? embers : scales, .08 + R() * .09, .48, .6 + R() * 4, .8 + R() * 3, 10, .25 + R() * .34, 12);
      if (killed) add(edge, .08 + R() * .12, 1, .2, .5 + R(), -.4, .7 + R());
    }
    add(warm, hit.heavy || killed ? .74 : .52, 1, 0, 0, 0, .09);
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
  return {burst, update, reset() { items.length = geometry.instanceCount = 0; }};
}
