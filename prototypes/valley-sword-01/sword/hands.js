// The fisherman's gloves. Model in millimetres, then change to the sword's metres.
// Leather, the punched stitching and the little brass studs follow the hand through each pose.
import * as THREE from 'three';
import {Sculpt, triplanar} from './sculpt.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const {lerp, smoothstep} = THREE.MathUtils;
const hide = '#77452c', lining = '#39221e', pad = '#995d3a', welt = '#ad7242';
const brass = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .34, metalness: .76});

// A small repeating piece of grain for the whole pair. Use the same pits, creases
// and variations in wear for the colour and the relief. No seams at the knuckles.
function leather() {
  const size = 128, height = new Float32Array(size * size);
  let seed = 924;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  for (const step of [32, 16, 8, 4, 2, 1]) {
    const n = size / step, grid = Float32Array.from({length: n * n}, random);
    const at = (u, v) => grid[u % n + v % n * n];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = Math.floor(x / step), v = Math.floor(y / step);
      const a = x / step - u, b = y / step - v;
      const value = lerp(lerp(at(u, v), at(u + 1, v), a), lerp(at(u, v + 1), at(u + 1, v + 1), a), b);
      height[x + y * size] += step === 4 ? Math.abs(value - .5) * 2 - .45 : value - .5;
    }
  }
  const tone = new Uint8ClampedArray(height.length * 4), normal = new Uint8ClampedArray(tone.length);
  for (let i = 0; i < height.length; i++) {
    const v = 128 + height[i] * 44;
    tone.set([v, v, v, 255], i * 4);
    const dx = height[i] - height[(i & -size) + ((i + 1) % size)], dy = height[i] - height[(i + size) % height.length];
    normal.set([128 + dx * 90, 128 + dy * 90, 255, 255], i * 4);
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
  return triplanar(new THREE.MeshStandardMaterial({vertexColors: true, roughness: .66}),
    {map: tile(tone), normalMap: tile(normal), scale: 16, strength: .36});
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

// Place every stud on the actual curved surface and darken the leather underneath.
function glove(s, material, mounts, paint) {
  const pins = mounts.map(([at, direction, radius, sides]) => {
    const normal = V(...direction).normalize(), p = V(...at).addScaledVector(normal, 26);
    for (let j = 0; j < 5; j++) p.addScaledVector(normal, -s.field(p.x, p.y, p.z));
    return [p, normal, radius, sides];
  });
  const g = s.mesh({cell: 2.45, margin: 5, occlusion: 18, paint(color, p, n, ao) {
    paint(color, p, n);
    for (const [pin, , radius] of pins) color.multiplyScalar(.31 + .69 * smoothstep(p.distanceTo(pin), radius * .7, radius * 1.48));
    color.multiplyScalar((1.05 + .1 * Math.cos(p.z * .37 - p.x * .21) * Math.sin(p.y * .6 + p.z * .13)) * ao);
  }});
  const mesh = new THREE.Mesh(g.scale(.001, .001, .001), material);
  mesh.add(rivets(pins));
  return mesh;
}

// Outside the thumb and across each cuff, a raised edge with pale waxed thread.
const cord = new THREE.Color(welt), thread = new THREE.Color('#ffcd84');
function seam(color, distance, along) {
  color.multiplyScalar(.42 + .58 * smoothstep(Math.abs(distance), .55, 2.2));
  color.lerp(cord, .75 * (1 - smoothstep(Math.abs(distance - 1.6), .25, 1.45)));
  if (Math.cos(along * .98) > -.3) color.lerp(thread, .72 * (1 - smoothstep(Math.abs(distance - 3.9), .3, 1.25)));
}

// Palm down. The index and middle knuckles lead, the last two curl inwards
// and the thumb crosses the fingertips, leaving the striking surface free.
export function makeFist(material) {
  const s = new Sculpt(), wrist = V(.001, .004, .064), studs = [];
  s.ball([0, 0, 0], [44, 21, 46], hide, 12);
  s.chain([[1, 0, 24, 24], [0, 3, 43, 26], [1, 4, 67, 28]], hide, 15);
  s.ball([13, -16, 8], [28, 16, 34], lining, 10);
  for (const [x, r, length, height] of [[-33, 12.1, 45, 37], [-10, 12.4, 48, 40], [12, 11.6, 44, 37], [32, 10.3, 37, 31]]) {
    const z = -length;
    s.chain([[x * .78, 4, 5, r * 1.13], [x, 7, z + 10, r * 1.31], [x, 5, z, r * 1.18]], hide, 7);
    s.chain([[x, 5, z, r * 1.18], [x * 1.03, -height + 8, z - 5, r * 1.05],
      [x, -height, z + 5, r], [x * .97, -height + 1, z + 23, r * .93],
      [x * .89, -height + 10, z + 33, r * .88]], hide, 1.8);
    s.ball([x, 13, z + 3], [r * .94, 10, 14], pad, 3, [-.42, 0, 0]);
    studs.push([[x, -height, z + 3], [0, -.97, -.27], r * .6]);
  }
  s.chain([[-18, -6, 30, 20], [-38, -16, 12, 18], [-46, -33, -10, 15]], hide, 9);
  s.chain([[-46, -33, -10, 15], [-35, -49, -19, 14.5], [-19, -56, -17, 13.6], [1, -56, -11, 12]], pad, 2.4);
  studs.push([[0, -56, -12], [0, -1, .06], 7, 12]);
  const mesh = glove(s, material, studs, (c, p, n) => {
    const {x, y, z} = p;
    if (y > 8) seam(c, z + 19 - .005 * x * x, x);
    if (y < -47 && z > -26) seam(c, -z + .27 * x - 5, x);
    if (z > 20) seam(c, 44 - z + .08 * x, x + y);
    if (z < -27) c.multiplyScalar(.79 + .45 * smoothstep(Math.abs(y + 17), 3, 17));
    c.multiplyScalar(1 + .26 * Math.abs(n.y));
  });
  return {mesh, wrist};
}

// The fingers wrap a 32 mm shaft. The lowest two curl more tightly than the
// index and middle fingers. The thumb closes firmly onto the far side of the wrap.
export function makeHand() {
  const s = new Sculpt(), wrist = V(.028, -.048, .079);
  s.ball([33, -2, 1], [19, 45, 37], hide, 12);
  s.chain([[33, -23, 4, 18], [32, -25, 34, 24], [28, -48, 79, 29]], hide, 16);
  s.chain([[33, 23, -6, 18], [32, 12, 18, 19], [27, -7, 44, 24]], hide, 12);
  const studs = [];
  for (const [y, r, x, z] of [[35, 11.6, -11, 23], [12, 12.1, -6, 24], [-10, 11, -9, 23], [-30, 10, -15, 18]]) {
    s.chain([[35, y, 0, r * 1.27], [28, y, -20, r * 1.16], [6, y, -29, r],
      [-14, y - 2, -24, r], [-26, y - 4, -4, r * .94], [-23, y - 4, 12, r * .95],
      [x, y - 2, z, r * .9]], hide, 2.2);
    s.ball([35, y, -18], [r * .96, r * .92, r * .99], pad, 4);
    studs.push([[34, y, -18], [.72, 0, -.7], r * .58]);
  }
  s.chain([[22, -8, 44, 22], [12, 16, 37, 19], [3, 30, 35, 15]], hide, 10);
  s.chain([[5, 29, 35, 15], [-17, 32, 37, 14], [-34, 26, 27, 13], [-39, 12, 11, 12]], pad, 3);
  studs.push([[-39, 15, 15], [-1, 0, .28], 6.8, 12]);
  const hand = glove(s, leather(), studs, (c, p, n) => {
    const {x, y, z} = p;
    c.multiplyScalar(.44 + .56 * smoothstep(Math.hypot(x, z), 16, 29));
    if (x > 34) seam(c, z + y * .21 + 4, y);
    if (x < -23) seam(c, 27 - z + .18 * y, y);
    if (z > 29) seam(c, z - y * .47 - 68, x + y);
    c.multiplyScalar(1 + .18 * Math.max(0, n.y));
  });
  hand.rotation.y = Math.PI + 1.16;
  hand.position.y = .024;
  hand.updateMatrix();
  return {hand, wrist: wrist.applyMatrix4(hand.matrix)};
}

// A folded sea-green sleeve under a tapered vambrace. Keeping the leather and
// metal turns separate gives each a crisp lip where it catches the light.
function turned(profile, material, shape) {
  const segments = 72;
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

export function makeForearm(material) {
  const rings = [];
  for (let y = -850; y <= -150; y += y < -350 ? 20 : 8) {
    rings.push([48 + 7 * smoothstep(-y, 150, 177) + 30 * smoothstep(-y, 150, 500), y, '#215758']);
  }
  rings.push([51, -147, '#102522'], [48, -146, lining]);
  rings.push([51, -145, hide], [51, -136, lining], [50, -134, pad], [50, -132, lining]);
  for (let y = -130; y <= -30; y += 2) rings.push([35 - y * .11, y, hide]);
  rings.push([39, -28, lining], [40, -26, hide], [40, -23, welt], [40, -21, lining], [40, -19, pad],
    [40, -17, hide], [40, -15, hide], [40, -13, hide], [40, -11, lining], [40, -3, hide],
    [38, 1, pad], [34, 3, lining], [24, 2, lining], [23, -12, lining]);
  const sleeve = turned(rings, material, (radius, y, a, color) => {
    if (y <= -150) {
      // Gather the cloth in the shadow of the bracer. Broader folds at the elbow.
      const k = smoothstep(-y, 147, 177);
      const fold = Math.sin(y * .084 + 1.5 * Math.sin(a * 3 + y * .016)) + .6 * Math.sin(a * 8 - y * .035);
      color.multiplyScalar((.57 + k * .43) * (1 + .21 * fold));
      return radius + (5 + fold * 5) * k;
    }
    const panel = Math.cos(6 * a);
    color.multiplyScalar(.87 + .12 * Math.cos(12 * a) + .1 * Math.sin(y * .19 + Math.cos(a * 9)));
    if (y > -130 && y < -30) {
      seam(color, Math.min(-y - 31, y + 129), a * radius);
      if (panel < -.5) seam(color, 10 * (panel + 1), y);
      return radius + .88 * panel;
    }
    if (y > -22 && y < -11) seam(color, -y - 12, a * 42);
    return radius;
  });
  const bronze = '#aa6d2d', rim = '#ffcb78', low = '#593013';
  const trim = turned([
    [46, -156, low], [54, -154, bronze], [55, -152, rim], [55, -149, low], [54, -148, low],
    [54, -147, bronze], [53, -142, rim], [52, -141, low], [52, -139, bronze], [48, -138, low],
    [36, -36, low], [39, -34, bronze], [40, -33, rim], [40, -29, bronze], [38, -28, low],
    [38, -11, low], [42, -10, bronze], [42, -7, rim], [41, -5, bronze], [37, -4, low]
  ], brass);
  const studs = [];
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, out = V(Math.sin(a), .11, Math.cos(a)).normalize();
    for (const [y, size, sides] of [[-47, 3, 10], [-79, 10, 4], [-111, 3.5, 10]]) {
      const r = 36 - y * .11;
      studs.push([V(r * Math.sin(a), y, r * Math.cos(a)), out, size, sides]);
    }
  }
  sleeve.add(trim, rivets(studs));
  return sleeve;
}
