// The fisherman's gloves. Model in millimetres, then change to the sword's metres.
// Leather, sailcloth wraps, stitching and the little brass studs follow the hand through each pose.
import * as THREE from 'three';
import {Sculpt, triplanar} from './sculpt.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const {clamp, lerp, smoothstep} = THREE.MathUtils;
const hide = '#77452c', lining = '#39221e', pad = '#995d3a', welt = '#ad7242';
const worn = new THREE.Color('#b98350'), canvas = new THREE.Color('#8f7350');
const brass = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .34, metalness: .76});

// A small repeating piece of grain for the whole pair. Use the same pebbles, creases
// and variations in wear for the colour, the relief and the shine. No seams at the knuckles.
function leather() {
  const size = 256, height = new Float32Array(size * size);
  let seed = 924;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  for (const [step, weight] of [[64, .9], [32, .8], [16, .6], [8, .7], [4, .35], [2, .3]]) {
    const n = size / step, grid = Float32Array.from({length: n * n}, random);
    const at = (u, v) => grid[u % n + v % n * n];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = Math.floor(x / step), v = Math.floor(y / step);
      const a = x / step - u, b = y / step - v;
      const value = lerp(lerp(at(u, v), at(u + 1, v), a), lerp(at(u, v + 1), at(u + 1, v + 1), a), b);
      height[x + y * size] += weight * (step === 8 ? Math.abs(value - .5) * 2 - .45 : value - .5);
    }
  }
  // Pebbles of two millimetres, with a crease wherever two of them are equally near.
  const cells = 30, seeds = Float32Array.from({length: cells * cells * 2}, random);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size * cells, v = y / size * cells, i = Math.floor(u), j = Math.floor(v);
    let first = 9, second = 9;
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
      const n = 2 * ((a + cells) % cells + (b + cells) % cells * cells);
      const du = a + seeds[n] - u, dv = b + seeds[n + 1] - v, d = Math.sqrt(du * du + dv * dv);
      if (d < first) { second = first; first = d; } else if (d < second) second = d;
    }
    height[x + y * size] += .9 * smoothstep(second - first, 0, .32) - .66;
  }
  const tone = new Uint8ClampedArray(height.length * 4), normal = new Uint8ClampedArray(tone.length);
  for (let i = 0; i < height.length; i++) {
    const v = 128 + height[i] * 46;
    tone.set([v, v, v, 255], i * 4);
    const dx = height[i] - height[(i & -size) + ((i + 1) % size)], dy = height[i] - height[(i + size) % height.length];
    normal.set([128 + dx * 200, 128 + dy * 200, 255, 255], i * 4);
  }
  function tile(bytes) {
    const t = new THREE.DataTexture(new Uint8Array(bytes.buffer), size, size);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }
  const material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .68});
  // Rubbed peaks shine and pits stay dull. tpBlend and tpMap are declared by triplanar().
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + (.5 - tpBlend(tpMap).r) * .9, .4, .95);`);
  };
  return triplanar(material, {map: tile(tone), normalMap: tile(normal), scale: 16, strength: .45});
}

// A low, faceted rivet, built up from the dark seat to the worn peak. Batch all
// the metal in a glove into one mesh. A round button on the thumb, diamonds elsewhere.
function rivets(parts) {
  const vertices = [], colors = [];
  for (const [center, normal, size, sides = 4] of parts) {
    const turn = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), normal);
    const ring = (radius, depth) => Array.from({length: sides}, (_, i) => {
      const a = 2 * Math.PI * i / sides;
      return V(Math.sin(a) * radius, Math.cos(a) * radius, depth).multiplyScalar(size).applyQuaternion(turn).add(center);
    });
    let edge = ring(1.25, -.45);
    for (const [radius, depth, tint] of [[1.14, 0, '#48251b'], [1, .14, '#855026'], [.9, .23, '#ffdc89'], [.48, .33, '#b17630'], [0, sides === 4 ? .71 : .37, '#f7be63']]) {
      const next = ring(radius, depth);
      const color = new THREE.Color(tint);
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        for (const p of [edge[i], next[i], edge[j], edge[j], next[i], next[j]]) {
          vertices.push(p.x, p.y, p.z);
          colors.push(color.r, color.g, color.b);
        }
      }
      edge = next;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g.scale(.001, .001, .001), brass);
}

// A bone in its glove. Squarer than a limb, so the faces catch the light and neighbours meet in a narrow
// crease. side points across it, and each end is [x, y, z, half the width, half the depth].
function phalanx(s, side, a, b, color, soft) {
  const [ax, ay, az, wa, da] = a, [bx, by, bz, wb, db] = b;
  const along = V(bx - ax, by - ay, bz - az), l = along.length();
  const {x: ux, y: uy, z: uz} = along.divideScalar(l);
  const {x: sx, y: sy, z: sz} = side.clone().addScaledVector(along, -side.dot(along)).normalize();
  const dx = uy * sz - uz * sy, dy = uz * sx - ux * sz, dz = ux * sy - uy * sx;
  const r = 1.2 * Math.max(wa, wb, da, db);
  s.add((x, y, z) => {
    x -= ax; y -= ay; z -= az;
    const h = x * ux + y * uy + z * uz, t = clamp(h / l, 0, 1);
    const w = wa + (wb - wa) * t, d = da + (db - da) * t, m = Math.min(w, d);
    const p = Math.abs(x * sx + y * sy + z * sz) / w, q = Math.abs(x * dx + y * dy + z * dz) / d, e = Math.abs(h - t * l) / m;
    return (Math.cbrt(p * p * p + q * q * q + e * e * e) - 1) * m;
  }, [Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.min(az, bz) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r, Math.max(az, bz) + r], color, soft);
}

// Straight bones from the knuckle to the tip, a little slimmer at every joint.
function finger(s, side, points, r) {
  const at = i => {
    const k = i / (points.length - 1);
    return [...points[i], r * lerp(1.03, .9, k), r * lerp(1.05, .82, k)];
  };
  for (let i = 1; i < points.length; i++) phalanx(s, side, at(i - 1), at(i), hide, 1.8);
}

// The two free bones of the thumb, which bend in a plane of their own. The button sits on the joint
// and leaves the broad tip clear. Returns the paint for the sewn cap on that tip.
function thumb(s, a, b, c, r, studs, rubs) {
  const base = V(...a), joint = V(...b), tip = V(...c);
  const first = joint.clone().sub(base).normalize(), last = tip.clone().sub(joint).normalize();
  const side = first.clone().cross(last).normalize(), back = first.clone().sub(last).normalize();
  phalanx(s, side, [...a, r * 1.14, r * 1.1], [...b, r * .99, r * .97], hide, 3);
  phalanx(s, side, [...b, r * 1.02, r * .96], [...c, r * .92, r * .78], pad, 1.8);
  studs.push([b, back.toArray(), r * .4, 12]);
  rubs.push([joint.clone().addScaledVector(back, r), 13]);
  const line = new THREE.Line3(joint, tip), spot = V(0, 0, 0), length = line.distance();
  return (color, p) => {
    if (line.closestPointToPoint(p, true, spot).distanceTo(p) > r * 1.16) return;
    seam(color, line.closestPointToPointParameter(p, true) * length - 12, p.z + p.y * .8);
  };
}

// Strips of oiled sailcloth wound around the hand. Every turn lies over the end of the last one, so its
// edge stands proud. They begin at start and go on in the direction of along. covers says where there is cloth.
const strip = new THREE.Color();
function wound(start, along, turns, width, covers = () => 1) {
  const {x: ax, y: ay, z: az} = along.normalize(), from = start.dot(along), end = turns * width;
  const at = (x, y, z) => x * ax + y * ay + z * az - from;
  const cloth = (t, x, y, z) => t < -1 || t > end + 1 ? 0 :
    smoothstep(t, -1, 1) * (1 - smoothstep(t, end - 1, end + 1)) * covers(x, y, z);
  return {
    lift(x, y, z) {
      const t = at(x, y, z), k = cloth(t, x, y, z);
      if (!k) return 0;
      const f = t / width - Math.floor(t / width);
      return k * (.7 + 1.1 * smoothstep(f, 0, .2) * (1 - .8 * f));
    },
    dye(color, {x, y, z}) {
      const t = at(x, y, z), k = cloth(t, x, y, z);
      if (!k) return;
      const turn = Math.floor(t / width), f = t / width - turn;
      const shade = .48 + .52 * smoothstep(Math.min(f, 1 - f) * width, .1, 2);
      const edge = 1 + .18 * (1 - smoothstep(Math.abs(f - .24) * width, 0, 2));
      color.lerp(strip.copy(canvas).multiplyScalar(shade * edge * (1 + .07 * Math.cos(turn * 2.4 + 1))), k);
    }
  };
}

// Place every stud on the actual curved surface and darken the leather underneath.
// rubs are the places that wear pale, as [point, reach].
function glove(s, material, {studs, rubs, wraps, paint}) {
  s.reliefDepth = 2;
  s.relief = (x, y, z, d) => {
    let lift = 0;
    if (Math.abs(d) < 9) for (const w of wraps) lift += w.lift(x, y, z);
    return -lift;
  };
  const pins = studs.map(([at, direction, radius, sides]) => {
    const normal = V(...direction).normalize(), p = V(...at).addScaledVector(normal, 26);
    for (let j = 0; j < 7; j++) p.addScaledVector(normal, -s.field(p.x, p.y, p.z));
    return [p, normal, radius, sides];
  });
  const g = s.mesh({cell: 2.1, margin: 5, occlusion: 18, paint(color, p, n, ao) {
    paint(color, p, n);
    for (const [at, reach] of rubs) color.lerp(worn, .45 * (1 - smoothstep(p.distanceTo(at), reach * .25, reach)));
    for (const w of wraps) w.dye(color, p);
    for (const [pin, , radius] of pins) color.multiplyScalar(.31 + .69 * smoothstep(p.distanceTo(pin), radius * .7, radius * 1.48));
    color.multiplyScalar((1.05 + .1 * Math.cos(p.z * .37 - p.x * .21) * Math.sin(p.y * .6 + p.z * .13)) * Math.sqrt(ao));
  }});
  const mesh = new THREE.Mesh(g.scale(.001, .001, .001), material);
  mesh.add(rivets(pins));
  return mesh;
}

// Around the thumb and across each cuff, a raised edge with pale waxed thread.
const cord = new THREE.Color(welt), thread = new THREE.Color('#ffcd84');
function seam(color, distance, along) {
  color.multiplyScalar(.42 + .58 * smoothstep(Math.abs(distance), .55, 2.2));
  color.lerp(cord, .75 * (1 - smoothstep(Math.abs(distance - 1.6), .25, 1.45)));
  if (Math.cos(along * .98) > -.3) color.lerp(thread, .72 * (1 - smoothstep(Math.abs(distance - 3.9), .3, 1.25)));
}

// Palm down. The index and middle knuckles lead, the fingertips press into the hollow
// of the palm and the thumb locks the first two, leaving the striking surface free.
// With the guard up the player looks straight at the curled fingers, from -Y.
export function makeFist(material) {
  const s = new Sculpt(), wrist = V(.001, .004, .064), across = V(1, 0, 0), studs = [], rubs = [];
  // The back of the hand narrows to an oval wrist, which widens again inside the cuff.
  s.ball([0, 0, 2], [42, 19, 44], hide, 12);
  phalanx(s, across, [0, 1, 24, 30, 20], [0, 2, 44, 26, 21.5], hide, 8);
  phalanx(s, across, [0, 2, 44, 26, 21.5], [1, 4, 62, 28.5, 24.5], hide, 4);
  const fingers = [[-33, 5.5, -46, 11.6, 37], [-10.5, 8, -49, 12, 40], [11.5, 5.5, -45, 11.4, 37.5], [32, 1, -38, 10.2, 32]];
  for (const [x, y, z, r] of fingers) s.chain([[x * .42, 3, 36, 14], [x * .86, 6, 0, r * 1.02], [x, y, z, r * 1.08]], hide, 6);
  // The dark inside of the curl, then the cushions on both sides of the palm.
  s.ball([0, -10, -27], [34, 17, 17], lining, 5);
  s.ball([6, -13, 4], [24, 13, 26], lining, 7);
  s.ball([25, -12, 20], [16, 16, 28], hide, 8);
  s.limb([-30, 0, -8], [-43, -15, 6], 12, 11, hide, 8);
  s.chain([[-19, -9, 36, 17], [-34, -17, 18, 17], [-48, -26, 3, 14]], hide, 8);
  s.ball([-24, -18, 21], [16, 14, 22], pad, 8);
  for (const [x, y, z, r, drop] of fingers) {
    s.ball([x, y, z], [r * 1.1, r * 1.14, r * 1.16], hide, 4);
    finger(s, across, [[x, y, z], [x * 1.02, -drop, z - 2], [x * .97, 2.5 - drop, z + 22], [x * .91, 14 - drop, z + 32]], r);
    s.ball([x, y + 7, z - 1], [r * .86, 9, 13], pad, 2, [-.5, 0, 0]);
    studs.push([[x * 1.02, -drop, z - 3], [0, -.99, -.14], r * .42]);
    rubs.push([V(x * 1.02, -drop - r * .75, z - 2 - r * .75), 13], [V(x, y + 14, z - 8), 12]);
  }
  const cap = thumb(s, [-48, -26, 3], [-43, -54, -20], [-14, -57.5, -30], 12.5, studs, rubs);
  const wraps = [
    wound(V(0, 0, 36), V(.1, .06, 1), 3, 9.6),
    // Over the back of the hand, and out of sight between the thumb and the index finger.
    wound(V(0, 0, -21), V(-.15, 0, 1), 3, 10, (x, y) => smoothstep(y, -7, -1))
  ];
  const mesh = glove(s, material, {studs, rubs, wraps, paint(c, p, n) {
    const {x, y, z} = p;
    cap(c, p);
    // The patch on the ball of the thumb follows the crease of the palm.
    if (x > -25 && y < -8 && z > 0) seam(c, (1 - Math.hypot((x + 23) / 19, (z - 19) / 25)) * 21, Math.atan2(z - 19, x + 23) * 21);
    if (z < -30) c.multiplyScalar(.82 + .36 * smoothstep(Math.abs(y + 16), 3, 17));
    c.multiplyScalar(1 + .2 * Math.abs(n.y));
  }});
  return {mesh, wrist};
}

// The fingers wrap a 32 mm shaft, with a clear corner at every joint. The lowest two curl more
// tightly than the index and middle fingers. The thumb closes firmly over the first two.
export function makeHand() {
  const s = new Sculpt(), wrist = V(.028, -.048, .079), up = V(0, 1, 0), studs = [], rubs = [];
  s.ball([33, -2, 1], [19, 45, 37], hide, 12);
  s.chain([[33, -23, 4, 18], [32, -25, 34, 22], [28, -48, 79, 27]], hide, 10);
  s.chain([[33, 23, -6, 17], [32, 12, 18, 18], [27, -7, 44, 22]], hide, 10);
  const fingers = [[35, 11.6, -11, 23, -17], [12, 12.1, -6, 24, -19], [-10, 11, -9, 23, -17], [-30, 10, -15, 18, -13]];
  for (const [y, r, , , knuckle] of fingers) s.chain([[31, y * .45 - 22, 36, 15], [36, y * .9 - 1, 8, r * 1.05], [35, y, knuckle, r * 1.08]], hide, 6);
  s.chain([[25, -12, 47, 20], [9, 12, 45, 17.5], [-7, 31, 44, 14]], hide, 9);
  for (const [y, r, x, z, knuckle] of fingers) {
    s.ball([35, y, knuckle], [r * 1.16, r * 1.04, r * 1.16], hide, 4);
    finger(s, up, [[35, y, knuckle], [3, y - .5, -32], [-28, y - 2.5, -10], [-25, y - 4, 8], [x, y - 3, z]], r);
    s.ball([40, y, knuckle - 5], [8.6, r * .84, 12.5], pad, 2, [0, .77, 0]);
    studs.push([[35, y, knuckle], [.72, 0, -.7], r * .42]);
    rubs.push([V(-28 - r * .85, y - 2.5, -10 - r * .5), 12], [V(46.5, y, knuckle - 11), 11]);
  }
  const cap = thumb(s, [-7, 31, 44], [-37, 26, 29], [-45, 9, 11], 12.4, studs, rubs);
  const along = V(-4, -23, 45).normalize();
  const wraps = [
    wound(V(28, -48, 79).addScaledVector(along, -33), along, 3, 10),
    wound(V(0, 0, -1), V(0, .06, 1), 2, 11, x => smoothstep(x, 28, 36))
  ];
  const hand = glove(s, leather(), {studs, rubs, wraps, paint(c, p, n) {
    const {x, y, z} = p;
    c.multiplyScalar(.44 + .56 * smoothstep(Math.hypot(x, z), 16, 29));
    cap(c, p);
    if (z > 46 && y < 24) seam(c, x * .8 + y * .6 - 10, x * .6 - y * .8);
    c.multiplyScalar(1 + .18 * Math.max(0, n.y));
  }});
  hand.rotation.y = Math.PI + 1.16;
  hand.position.y = .024;
  hand.updateMatrix();
  return {hand, wrist: wrist.applyMatrix4(hand.matrix)};
}

// A relaxed glove for skinning. The gaps between fingers in the bind pose
// keep the leather on adjacent fingers separate when the hand opens.
export function makeJointedGlove(material, wrist, digits, thumbBones) {
  const s = new Sculpt(), up = V(0, 1, 0), studs = [], rubs = [];
  s.ball([35, 0, 2], [18, 45, 37], hide, 12);
  s.chain([[34, -22, 4, 17], [32, -24, 35, 22], [...wrist, 27]], hide, 10);
  s.chain([[34, 24, -6, 16], [33, 12, 18, 18], [29, -7, 45, 22]], hide, 10);
  for (const {points, r} of digits) {
    const [x, y, z] = points[0];
    s.chain([[32, y * .45 - 18, 37, 14], [35, y * .91, 8, r * 1.04], [x, y, z, r * 1.08]], hide, 6);
    s.ball([x, y, z], [r * 1.16, r * 1.04, r * 1.16], hide, 4);
    finger(s, up, points, r);
    s.ball([x + 7, y, z + 1], [8, r * .88, 12.5], pad, 2);
    studs.push([[x, y, z], [1, 0, -.12], r * .4]);
    rubs.push([V(x + 13, y, z - 7), 12], [V(...points[1]).add(V(9, 0, -4)), 10]);
  }
  const [a, b, c, d] = thumbBones;
  s.chain([[...a, 20], [...b, 14]], hide, 8);
  const cap = thumb(s, b, c, d, 12.4, studs, rubs);
  const along = V(-4, -18, 45).normalize();
  const wraps = [
    wound(V(...wrist).addScaledVector(along, -35), along, 3, 10),
    wound(V(0, 0, -1), V(0, .06, 1), 2, 11, x => smoothstep(x, 28, 36))
  ];
  return glove(s, material, {studs, rubs, wraps, paint(c, p, n) {
    cap(c, p);
    if (p.z > 46 && p.y < 24) seam(c, p.x * .8 + p.y * .6 - 10, p.x * .6 - p.y * .8);
    c.multiplyScalar(.82 + .28 * Math.abs(n.x));
  }});
}

// The same glove, open on the edge of a ledge. Palm down, fingers along -Z and bent
// over the stone, thumb to the left, wrist towards +Z.
export function makeOpenHand(material) {
  const s = new Sculpt(), wrist = V(.002, .014, .083), across = V(1, 0, 0), studs = [], rubs = [];
  s.ball([0, 4, 4], [44, 18.5, 47], hide, 12);
  phalanx(s, across, [0, 6, 30, 29, 20], [0, 10, 56, 26, 21.5], hide, 8);
  phalanx(s, across, [0, 10, 56, 26, 21.5], [2, 14, 81, 28.5, 24.5], hide, 4);
  const fingers = [[-32, .94, 11.8], [-10.5, 1.04, 12.1], [11.5, 1, 11.6], [32, .8, 10.4]];
  for (const [x, , r] of fingers) s.chain([[x * .5, 6, 32, 15], [x * .9, 8, 2, r * 1.05], [x, 8, -27, r * 1.1]], hide, 6);
  s.ball([26, -3, 18], [16, 14, 28], hide, 8);
  s.chain([[-20, -3, 34, 18], [-36, -3, 19, 16.5], [-50, -2, 4, 14]], hide, 9);
  for (const [x, l, r] of fingers) {
    const joint = -27 - 36 * l;
    s.ball([x, 9, -28], [r * 1.08, r * 1.1, r * 1.16], hide, 4);
    finger(s, across, [[x, 8, -27], [x * 1.1, 15, joint], [x * 1.17, 4, -27 - 70 * l], [x * 1.18, -15, -27 - 87 * l]], r);
    s.ball([x, 16.5, -31], [r * .84, 7.5, 12.5], pad, 2);
    studs.push([[x * 1.1, 15, joint], [0, 1, -.12], r * .42]);
    rubs.push([V(x * 1.1, 15 + r, joint), 12], [V(x, 24, -31), 11]);
  }
  const cap = thumb(s, [-50, -2, 4], [-65, -5, -24], [-66, -14, -46], 12.4, studs, rubs);
  const along = V(1, 3, 25).normalize();
  const wraps = [
    wound(V(2, 14, 83).addScaledVector(along, -35), along, 3, 10),
    wound(V(0, 0, -13), V(-.12, 0, 1), 3, 10, (x, y) => smoothstep(y, -5, 1) * smoothstep(x, -40, -34))
  ];
  const mesh = glove(s, material, {studs, rubs, wraps, paint(c, p, n) {
    cap(c, p);
    c.multiplyScalar(1 + .22 * Math.max(0, n.y));
  }});
  return {mesh, wrist};
}

// A folded sea-green sleeve under a tapered vambrace. Keeping the leather and
// metal turns separate gives each a crisp lip where it catches the light.
function turned(profile, material, shape) {
  const segments = 96;
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  const position = g.attributes.position, colors = [];
  for (let i = 0; i <= segments; i++) {
    const a = i / segments * Math.PI * 2;
    profile.forEach(([radius, y, dye], j) => {
      const color = new THREE.Color(dye);
      const r = shape ? shape(radius, y, a, color) : radius;
      position.setXYZ(i * profile.length + j, Math.sin(a) * r, y, Math.cos(a) * r);
      colors.push(color.r, color.g, color.b);
    });
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (shape) g.computeVertexNormals();
  return new THREE.Mesh(g.scale(.001, .001, .001), material);
}

export function makeForearm(material, elbow = 850) {
  const rings = [], bracer = y => 33.5 - y * .12;
  for (let y = -elbow; y <= -150; y += y < -350 ? 20 : 8) {
    const inset = elbow < 500 ? 34 * smoothstep(-y, elbow - 33, elbow) : 0;
    rings.push([48 + 7 * smoothstep(-y, 150, 177) + 30 * smoothstep(-y, 150, 500) - inset, y, '#215758']);
  }
  rings.push([51, -147, '#102522'], [48, -146, lining]);
  rings.push([51, -145, hide], [51, -136, lining], [50, -134, pad], [50, -132, lining]);
  for (let y = -130; y <= -30; y += 2) rings.push([bracer(y), y, hide]);
  // Close around the wrist with a rolled lip. The dark floor inside hides the end of the glove.
  rings.push([37.5, -28, lining], [38.5, -26, hide], [38.5, -23, welt], [38.2, -21, lining], [38, -19, pad],
    [37.8, -17.5, hide], [37.6, -16, hide], [37.4, -14.5, hide], [37, -13, hide], [37, -11, lining], [37, -4, hide],
    [36.6, -2, hide], [35.4, 1, pad], [33.6, 2.6, welt], [31.4, 2.4, lining], [29, -1, lining], [27, -8, lining], [0, -9, lining]);
  const sleeve = turned(rings, material, (radius, y, a, color) => {
    if (y <= -150) {
      // Gather the cloth in the shadow of the bracer. Broader folds at the elbow.
      const k = smoothstep(-y, 147, 177);
      const fold = Math.sin(y * .084 + 1.5 * Math.sin(a * 3 + y * .016)) + .6 * Math.sin(a * 8 - y * .035);
      color.multiplyScalar((.57 + k * .43) * (1 + .21 * fold));
      return radius + (5 + fold * 5) * k;
    }
    // Four of the segments to a stitch, so that the thread is even all the way around.
    const panel = Math.cos(6 * a), stitch = a * 24 / .98;
    color.multiplyScalar(.87 + .12 * Math.cos(12 * a) + .1 * Math.sin(y * .19 + Math.cos(a * 9)));
    if (y > -130 && y < -30) {
      seam(color, Math.min(-y - 31, y + 129), stitch);
      if (panel < -.5) seam(color, 10 * (panel + 1), y);
      return radius + .88 * panel;
    }
    if (y > -22 && y < -11) seam(color, -y - 12, stitch);
    return radius;
  });
  const bronze = '#aa6d2d', rim = '#ffcb78', low = '#593013';
  const trim = turned([
    [46, -156, low], [54, -154, bronze], [55, -152, rim], [55, -149, low], [54, -148, low],
    [54, -147, bronze], [53, -142, rim], [52, -141, low], [52, -139, bronze], [48, -138, low],
    [35, -36, low], [38.6, -34, bronze], [39.6, -32.6, rim], [39.6, -29.4, bronze], [37.2, -28, low],
    [36, -11, low], [39, -10, bronze], [39.4, -7.4, rim], [38.6, -5.2, bronze], [35.5, -4, low]
  ], brass);
  const studs = [];
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, out = V(Math.sin(a), .11, Math.cos(a)).normalize();
    for (const [y, size, sides] of [[-47, 3, 10], [-79, 10, 4], [-111, 3.5, 10]]) {
      const r = bracer(y) + .9;
      studs.push([V(r * Math.sin(a), y, r * Math.cos(a)), out, size, sides]);
    }
  }
  sleeve.add(trim, rivets(studs));
  return sleeve;
}

export function makeUpperSleeve(material, length) {
  const rings = [[0, -length - 58, '#194647'], [43, -length - 44, '#215758']];
  for (let y = -length - 28; y <= 110; y += 12) {
    rings.push([66 + 22 * smoothstep(y, -length, 0), y, '#215758']);
  }
  rings.push([73, 132, '#215758'], [50, 152, '#215758'], [0, 164, '#153937']);
  return turned(rings, material, (radius, y, a, color) => {
    const fold = Math.sin(y * .09 + Math.sin(a * 3)) + .6 * Math.sin(a * 8 - y * .035);
    color.multiplyScalar(.93 + .22 * fold);
    return radius && radius + 4 * fold;
  });
}
