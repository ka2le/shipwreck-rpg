import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Lumi from The Missing Rainbow and The Starlight Treasure.
// Shapes are in centimetres, with the nose pointing down -Z.
const coat = 0xffe6c6, hoof = 0xec5388, blush = 0xff777b, ink = 0x392629;
const pink = 0xff75b1, violet = 0xb47ddb, blue = 0x57b8ec;
const { sin, cos, PI } = Math;
const white = new THREE.Color(0xffffff);

function oval(color, x, y, z, width, height, depth, sides = 18) {
  const shape = new THREE.SphereGeometry(1, sides, Math.ceil(sides * .65));
  shape.deleteAttribute('uv');
  const colors = [], tint = new THREE.Color(color);
  for (let i = 0; i < shape.attributes.position.count; i++) colors.push(tint.r, tint.g, tint.b);
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return shape.scale(width, height, depth).translate(x, y, z);
}

// A closed cross-section with shared normals across the seam.
function rings(rows, sides, sample) {
  const positions = [], colors = [], faces = [];
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j < sides; j++) {
      const [x, y, z, tint] = sample(i, 2 * PI * j / sides);
      positions.push(x, y, z);
      colors.push(tint.r, tint.g, tint.b);
      if (i === rows) continue;
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      faces.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  return shape;
}

// A curl tapers along its centreline. A strand of lighter colour follows its twist.
function curl(color, points, radius, sides = 12) {
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const rows = (points.length - 1) * 5;
  const { normals, binormals } = path.computeFrenetFrames(rows, false);
  const centers = path.getSpacedPoints(rows);
  const tint = new THREE.Color(color), point = new THREE.Vector3();
  return rings(rows, sides, (i, angle) => {
    const t = i / rows;
    const r = radius * Math.min(1, Math.sqrt(9 * t), (1 - t) * 3.8) * (1 - .16 * t);
    point.copy(centers[i])
      .addScaledVector(normals[i], cos(angle) * r)
      .addScaledVector(binormals[i], -sin(angle) * r);
    const sheen = (1 + sin(3 * angle + 4 * t)) * .055;
    return [point.x, point.y, point.z, radius > 1 ? tint.clone().lerp(white, sheen) : tint];
  });
}

function torso() {
  // Cross-sections run from the throat to the rump, with the neck and
  // shoulders sharing one contour even as Lumi turns to look at Ellie.
  const profile = [
    [-32, 0, 51, 51], [-31, 5, 39, 61], [-29, 8, 32, 65], [-26, 11.6, 27, 67],
    [-22, 14, 23, 68], [-17, 15.8, 20, 67], [-12, 16.8, 18, 63],
    [-7, 17.2, 16.5, 56], [-2, 17.4, 15.8, 52], [4, 17.2, 15.5, 50.8],
    [10, 16.8, 16.6, 50.6], [16, 15.6, 18.5, 49.5], [21, 13.8, 21, 47.4],
    [25, 10.3, 24.5, 45], [28, 6, 28.5, 41], [29.5, 0, 35, 35]
  ];
  const tint = new THREE.Color(coat);
  return rings(profile.length - 1, 32, (i, angle) => {
    const [z, width, bottom, top] = profile[i];
    return [width * cos(angle), (bottom + top - (top - bottom) * sin(angle)) / 2, z, tint];
  });
}

function leg(side, rear) {
  // The hocks bend forward into the haunch while the front legs stay straight.
  const bend = rear ? 1 : -1;
  const profile = [
    [0, 0, 3], [0, 5.2, 3], [.8, 6.7, 3], [3, 6.9, 2.7], [5.4, 6.5, 2.3],
    [5.6, 6.3, 2.2], [9, 6, 1.7], [14, 6.15, rear ? 2 : 1], [19, 6.8, .4],
    [24, rear ? 8.6 : 7.3, -.7], [28, rear ? 9.2 : 7.6, -1.3], [33, rear ? 8.7 : 7.2, -1.6],
    [37, 6, -2.5], [41, 0, -3]
  ];
  return rings(profile.length - 1, 18, (i, angle) => {
    const [y, radius, offset] = profile[i];
    return [side * 9 + radius * cos(angle), y, (18 + offset) * bend + radius * sin(angle),
      new THREE.Color(i < 5 ? hoof : coat)];
  });
}

function face() {
  const head = oval(coat, 0, 0, 0, 25, 21, 21, 60);
  const { position, color } = head.attributes;
  const cheeks = new THREE.Color(blush);
  for (let i = 0; i < position.count; i++) {
    const dx = (Math.abs(position.getX(i)) - 15) / 5.7;
    const dy = (position.getY(i) + 7) / 4.5;
    if (position.getZ(i) > 0) continue;
    const tint = new THREE.Color(coat).lerp(cheeks, .95 * Math.exp(-dx * dx - dy * dy));
    color.setXYZ(i, tint.r, tint.g, tint.b);
  }
  const muzzle = oval(0xffabaa, 0, -9, -18.6, 12, 9.6, 7.5, 30);
  const parts = [head, muzzle];
  for (const s of [-1, 1]) {
    parts.push(oval(0xb95262, 3.8 * s, -6.2, -25.45, .74, 1.04, .35));
    parts.push(curl(0x734741, [[s*8.6, 9, -17.9], [s*10.4, 10.1, -16.7], [s*13, 9.2, -15.7], [s*14.1, 8, -15.75]], .53, 8));
  }
  return parts;
}

// A part of its own, so that the smile can open to a laugh.
function mouth() {
  const smile = oval(0x812438, 0, -11.2, -25.6, 5.2, 3.16, .86, 28);
  const pos = smile.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const edge = (pos.getX(i) / 5.2) ** 2;
    const y = pos.getY(i) + 3.45 * edge - .36;
    pos.setY(i, y);
    pos.setZ(i, pos.getZ(i) + .75 * edge + .043 * (y + 9) ** 2);
  }
  smile.computeVertexNormals();
  const tongue = oval(0xff6578, 0, 0, 0, 2.6, 1.27, .45).rotateX(-.38).translate(0, -13.1, -25.72);
  return [smile, tongue].map(g => g.translate(0, 9.6, 25));
}

const grin = () => [curl(ink, [[-5.2, -1.6, -.6], [-3.4, 2.2, -1.6], [0, 3.7, -2.1], [3.4, 2.2, -1.6], [5.2, -1.6, -.6]], 1.25, 9)];

function eye(side) {
  const parts = [
    oval(ink, 0, .34, 0, 5.91, 6.48, 1.51),
    oval(0xfff9f0, 0, 0, -.45, 5.53, 5.98, 1.4),
    oval(0x301f21, -.59 * side, -.12, -.89, 4.75, 5.68, 1.53),
    oval(0xffffff, -1.78, 2.69, -2.14, 1.45, 1.45, .45, 12),
    oval(0xffffff, 1.86, -2, -2.17, .63, .63, .31, 10)
  ];
  for (let j = 0; j < 3; j++) {
    const x = side * (3.4 + j * .9), y = 4.7 - 1.75 * j;
    parts.push(curl(ink, [[x, y, -.2], [x + 1.9 * side, y + .24, -.35],
      [x + 3.35 * side, y + 1.54 - j * .35, -.53]], .49, 7));
  }
  return parts;
}

function horn() {
  const gold = new THREE.Color(0xffac20), light = new THREE.Color(0xffef89);
  return rings(52, 18, (i, angle) => {
    const t = i / 52;
    const coil = .5 + .5 * cos(PI * 7 * t + angle);
    const r = 5.6 * (1 - t) ** .68 * (.87 + .17 * coil);
    return [r * cos(angle), 16 + 21.8 * t, -11 - 6 * t + r * sin(angle), gold.clone().lerp(light, coil * .79)];
  });
}

function mane() {
  const locks = [
    curl(violet, [[-7, 13, -6], [-2, 17, 6], [3, 12, 14], [-3, 5, 19], [-1, -3, 20], [4, -11, 23], [-1, -18, 24]], 9),
    curl(pink, [[-3, 16, -12], [-4, 22, 1], [-3, 17, 14], [1, 9, 23], [-1, 1, 27], [-6, -7, 27], [-3, -13, 25], [1, -11, 25]], 6.7),
    curl(blue, [[-13, 14, -8], [-9, 18, -14], [-1, 13, -17], [6, 13, -17], [10, 17, -12]], 4.8),
    curl(pink, [[-10, 14, -10], [-12, 14, -14], [-15, 11, -14], [-18, 11, -12], [-18, 13, -11]], 3.2),
    curl(pink, [[1, 17, -11], [7, 17, -15], [12, 13, -12], [18, 12, -9], [20, 15, -7], [18, 16, -7]], 4.1)
  ];
  for (const s of [-1, 1]) {
    locks.push(
      curl(violet, [[s*7, 13, 9], [s*15, 5, 15], [s*16, -5, 17], [s*12, -11, 19], [s*17, -19, 18], [s*14, -24, 15], [s*12, -22, 14]], 6.1),
      curl(pink, [[s*15, 11, 7], [s*20, 3, 10], [s*18, -5, 11], [s*21, -11, 12], [s*26, -11, 15], [s*28, -7, 15], [s*26, -5, 14]], 5.5),
      curl(blue, [[s*9, 18, 4], [s*13, 16, 13], [s*10, 8, 20], [s*12, 0, 22], [s*16, -6, 21], [s*13, -12, 23], [s*9, -12, 22]], 5.3)
    );
  }
  return locks;
}

function tail() {
  return [
    curl(violet, [[0, 0, 0], [-4, 5, 9], [-7, 0, 17], [-3, -8, 21], [-5, -15, 25], [-10, -17, 26], [-12, -13, 25]], 6.5),
    curl(blue, [[0, -1, 0], [4, 1, 8], [5, -5, 15], [1, -14, 19], [5, -20, 24], [10, -18, 25], [9, -15, 23]], 6),
    curl(pink, [[0, 1, 0], [1, 7, 10], [4, 3, 18], [3, -5, 22], [-2, -10, 26], [0, -15, 28], [5, -14, 27], [5, -12, 25]], 6)
  ];
}

export function createLumi() {
  const root = new THREE.Group();
  root.name = 'Lumi';
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
  const gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .33 });
  function part(parent, shapes, x = 0, y = 0, z = 0, material = skin) {
    const mesh = new THREE.Mesh(mergeGeometries(shapes), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  // She rears up on her hind legs to wave, so everything in front turns around the hips.
  const rig = new THREE.Group(), hips = new THREE.Group();
  rig.scale.setScalar(.01);
  hips.position.set(0, 8, 18);
  root.add(rig);
  rig.add(hips);
  part(rig, [leg(-1, true), leg(1, true)]);
  const body = part(hips, [torso()], 0, -8, -18);
  const arms = [-1, 1].map(side => part(body, [leg(side, false).translate(-side * 9, -34, 18)], side * 9, 34, -18));
  const hair = skin.clone(), gust = { value: 0 }, force = { value: 1 };
  // Mane and tail stream in the wind, more the farther they reach.
  hair.customProgramCacheKey = () => 'mane';
  hair.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uGust: gust, uForce: force });
    shader.vertexShader = 'uniform float uGust, uForce;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float free = clamp((position.z - 2.) / 24., 0., 1.3); free *= free * uForce;
      transformed.x += free * (3.4 * sin(uGust * 7. - position.y * .19 - position.z * .1) + 1.2 * sin(uGust * 12.1 + position.y * .3));
      transformed.y += free * (4.6 + 2.6 * sin(uGust * 5.7 - position.z * .13));
      transformed.z += free * 5.;`);
  };
  const head = part(body, face(), 0, 68, -21);
  const lips = part(head, mouth(), 0, -9.6, -25);
  const locks = part(head, mane(), 0, 0, 0, hair);
  const plume = part(body, tail(), 0, 40, 23, hair);
  part(head, [horn()], 0, 0, 0, gloss);
  const eyes = [], ears = [], grins = [];
  for (const side of [-1, 1]) {
    const pupil = part(head, eye(side), side * 11.6, .9, -18.57, gloss);
    pupil.rotation.y = -side * .46;
    eyes.push(pupil);
    const happy = part(head, grin(), side * 11.6, .9, -18.57);
    happy.rotation.y = -side * .46;
    grins.push(happy);
    const ear = part(head, [
      oval(coat, 0, 6.7, 0, 6, 11.2, 3.4),
      oval(blush, 0, 7.7, -1.3, 4.16, 7.53, 2.54)
    ], side * 15, 13, 0);
    ear.rotation.y = -side * .32;
    ears.push(ear);
  }

  // act: what she is up to, see choreography in ../mat.js
  function update(t, deltaSeconds, bank = 0, { look = 0, up = 0, wind = 1, rear = 0, wave = 0, laugh = 0, joy = false, shake = 0, droop = 0 } = {}) {
    const busy = Math.max(rear, Math.min(1, Math.abs(look) * 2), Math.abs(shake));
    const glance = Math.max(0, sin(t * .93 - 1.7)) ** 4 * (1 - busy);
    gust.value = t;
    force.value = .3 + .7 * wind + .4 * laugh;
    hips.rotation.x = rear * .62;
    head.position.y = 68 + .78 * sin(t * 3);
    head.rotation.set(.068 + .056 * sin(t * 2.5) - rear * .5 + up * .34 - droop * .16,
      .7 * glance + .09 * sin(t * 1.36) * (1 - busy) + .75 * bank - look * .66 + shake,
      -.14 * glance + .045 * sin(t * 2.18) - .45 * bank - look * .1, 'YXZ');
    locks.rotation.x = .035 * sin(t * 3.7);
    plume.rotation.y = .22 * sin(t * (2.67 + 4 * laugh)) - .85 * bank;
    plume.rotation.x = -.12 + .12 * sin(t * 3.7);
    lips.scale.set(1 + .45 * laugh, 1 + .95 * laugh, 1 + .1 * laugh);
    lips.position.y = -9.6 + .8 * laugh;
    const blink = Math.max(0, 1 - Math.abs(t % 4.4 - 2.25) * 10);
    for (let i = 0; i < ears.length; i++) {
      const side = i ? 1 : -1;
      ears[i].rotation.z = -side * (.66 + .061 * sin(t * 4 + i) + droop * .4 - laugh * .2);
      ears[i].rotation.x = .18 * sin(t * (3 + 2 * wind) + i) + .2 * wind;
      eyes[i].scale.y = 1 - .95 * blink;
      eyes[i].visible = !joy;
      grins[i].visible = joy;
      const own = Math.min(1, wave * (i ? .55 + .45 * rear : 1));
      arms[i].rotation.set(rear * .5 + own * (1.62 + .16 * sin(t * 11 + i * 2)), 0, side * own * (.46 + .32 * sin(t * 11 + i * 2)));
    }
  }
  update(0, 0, 0);
  return { root, update };
}
