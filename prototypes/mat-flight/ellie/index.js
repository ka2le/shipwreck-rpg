import {
  BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Group,
  Mesh, MeshStandardMaterial, SphereGeometry, Vector3
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Modelled after Ellie in The Missing Rainbow and The Starlight Treasure.
const hide = 0xa39ca9, tuft = 0x685968, cocoa = 0x392629, ivory = 0xffe6c6;
const { sin, cos, PI } = Math;
const blend = (from, to, t) => new Color(from).lerp(new Color(to), t);

function paint(geometry, tint) {
  const p = geometry.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const color = typeof tint === 'function' ? tint(p.getX(i), p.getY(i), p.getZ(i)) : tint;
    new Color(color).toArray(colors, 3 * i);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.deleteAttribute('uv');
  return geometry;
}

function oval(x, y, z, w, h, d, tint, steps = 18) {
  const o = new SphereGeometry(1, steps, Math.ceil(steps * .7));
  return paint(o, tint).scale(w, h, d).translate(x, y, z);
}

// Each ring shares its seam so the soft highlights wrap around each form.
function loft(rings, sides, sample) {
  const points = [], colors = [], indices = [];
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const [x, y, z, color] = sample(i, j / sides);
      points.push(x, y, z);
      new Color(color).toArray(colors, points.length - 3);
      if (i === 0) continue;
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      indices.push(a - sides, b - sides, a, b - sides, b, a);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function strand(knots, tint, steps = 12, sides = 8) {
  const path = new CatmullRomCurve3(knots.map(([x, y, z]) => new Vector3(x, y, z)));
  const { normals, binormals } = path.computeFrenetFrames(steps, false);
  return loft(steps + 1, sides, (i, u) => {
    const k = path.getUtoTmapping(i / steps) * (knots.length - 1);
    const j = Math.min(Math.floor(k), knots.length - 2);
    const r = knots[j][3] + (knots[j + 1][3] - knots[j][3]) * (k - j);
    const p = path.getPointAt(i / steps)
      .addScaledVector(normals[i], cos(2 * PI * u) * r)
      .addScaledVector(binormals[i], sin(2 * PI * u) * r);
    return [p.x, p.y, p.z, typeof tint === 'function' ? tint(i) : tint];
  });
}

function foot(side, end) {
  const x = side * .132, z = end * .188 + .04;
  const profile = [[0, 0], [0, .074], [.007, .086], [.027, .089],
    [.087, .083], [.158, .081], [.24, .095], [.3, .088], [.36, 0]];
  const leg = loft(profile.length, 20, (i, u) => {
    const [y, r] = profile[i];
    return [x + r * cos(2 * PI * u), y, z - r * sin(2 * PI * u) - end * y * .13,
      blend(hide, 0x645565, .12 + .45 * y)];
  });
  return [leg, ...[-1, 1].map(s => oval(x + .031 * s, .022, z - .078, .025, .022, .016, ivory, 12))];
}

function ear() {
  // Upper and lower lobes roll toward the face around a cupped pink centre.
  const outline = new CatmullRomCurve3([
    [.015, .02], [.019, -.154], [.095, -.245], [.197, -.23], [.32, -.083],
    [.306, .079], [.226, .211], [.117, .247], [.033, .178]
  ].map(([x, y]) => new Vector3(x, y, 0)), true);
  const profile = [
    [0, .002, 0xff8676], [.4, -.004, 0xff8774], [.72, -.023, 0xfb7064],
    [.83, -.032, 0xe95853], [.855, -.037, 0xc67876], [.88, -.041, hide],
    [.94, -.039, hide], [.984, -.025, hide], [1, 0, hide], [.975, .024, 0xb59caa],
    [.89, .042, 0xc79096], [.58, .058, 0xdd887f], [0, .065, 0xd78f8e]
  ];
  return loft(profile.length, 40, (i, u) => {
    const [scale, depth, tint] = profile[i];
    const edge = outline.getPointAt(u);
    const x = .14 + (edge.x - .14) * scale, y = edge.y * scale;
    return [x, y, depth + .25 * x - y * y, tint];
  });
}

function trunk() {
  // Taper into a little trumpet bell with a rolled lip and recessed opening.
  const path = [
    [0, .024, .053, .091], [0, -.006, -.013, .086], [0, -.032, -.078, .073],
    [.005, -.035, -.14, .062], [.012, -.006, -.192, .053], [.019, .064, -.233, .046],
    [.02, .108, -.263, .041], [.02, .125, -.289, .049]
  ];
  const folds = [5, 10, 15, 20, 25, 30];
  const nose = strand(path, i => folds.includes(i) ? 0x8c8390 : hide, 34, 20);
  const lip = [[-.012, .044, hide], [0, .05, hide], [.006, .05, hide], [.011, .046, 0xc8b1b8],
    [.011, .035, 0xc8b1b8], [.005, .031, 0xac746a], [-.01, .029, 0x7f524e], [-.015, 0, cocoa]];
  const bell = loft(lip.length, 20, (i, u) => {
    const [d, r, color] = lip[i];
    return [r * cos(2 * PI * u), -r * sin(2 * PI * u), -d, color];
  }).rotateX(.54).translate(.02, .125, -.289);
  return [nose, bell];
}

function face() {
  const head = oval(0, 0, 0, .269, .255, .247, (x, y, z) => {
    const blush = Math.exp(-((Math.abs(x) - .645) ** 2 + (y + .305) ** 2) * 28);
    return blend(hide, 0xfd7976, z < 0 ? blush : 0);
  }, 56);
  const pieces = [head];
  for (const s of [-1, 1]) {
    pieces.push(strand([
      [.077 * s, .122, -.207, 0], [.109 * s, .136, -.187, .009],
      [.14 * s, .116, -.181, .006], [.157 * s, .089, -.18, 0]
    ], 0x6a5050));
    pieces.push(strand([
      [.071 * s, -.108, -.188, .029], [.087 * s, -.127, -.233, .025],
      [.101 * s, -.121, -.258, .018], [.111 * s, -.105, -.269, 0]
    ], ivory));
  }
  pieces.push(
    strand([[.022, .235, -.03, .019], [.049, .266, -.031, .011], [.084, .266, -.042, 0]], tuft),
    strand([[.012, .245, -.022, .02], [-.005, .301, .003, .016], [-.043, .326, .036, 0]], tuft),
    strand([[0, .24, -.031, .023], [-.053, .288, -.017, .017], [-.115, .29, .004, 0]], tuft)
  );
  return pieces;
}

// The mouth opens from a smile to a laugh, so it is a part of its own.
function mouth() {
  return loft(14, 24, (i, u) => {
    const t = i / 13, w = .063 * Math.sqrt(1 - (2 * t - 1) ** 2) * (.58 + t);
    const x = w * cos(2 * PI * u), y = -.202 + .097 * t + 5 * x * x;
    const z = -.247 * Math.sqrt(1 - (x / .269) ** 2 - (y / .255) ** 2);
    return [x, y, z - .006 * sin(2 * PI * u), t < .38 ? 0xff6863 : 0x882e30];
  }).translate(0, .14, .2);
}

export function createEllie() {
  const root = new Group();
  root.name = 'Ellie';
  const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: .88 });
  function part(parent, shapes, x, y, z) {
    const mesh = new Mesh(mergeGeometries(shapes), cloth);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  // She sits up on her hind feet to wave, so everything in front turns around the hips.
  const hips = new Group();
  hips.position.set(0, .08, .2);
  root.add(hips);
  part(root, [...foot(1, 1), ...foot(-1, 1)], 0, 0, 0);
  const body = part(hips, [
    oval(0, .341, .039, .239, .218, .326, (x, y, z) => blend(hide, 0xfad5b9,
      Math.max(-y, 0) * Math.max(.32 - .5 * z, 0)), 32)
  ], 0, -.08, -.2);
  const arms = [-1, 1].map(side => part(body, foot(side, -1).map(g => g.translate(-side * .132, -.27, .14)), side * .132, .27, -.14));
  const tail = part(body, [
    strand([[0, 0, 0, .018], [0, -.048, .079, .013], [0, -.15, .137, .01], [0, -.181, .168, .009]], hide),
    strand([[0, -.164, .148, .004], [0, -.201, .183, .031], [0, -.222, .239, 0]], tuft, 14, 12)
  ], 0, .415, .307);
  const head = part(body, face(), 0, .675, -.161);
  const nose = part(head, trunk(), 0, -.036, -.213);
  const lips = part(head, [mouth()], 0, -.14, -.2);
  const ears = [], eyes = [], grins = [];
  for (const side of [-1, 1]) {
    const flap = part(head, [ear()], side * .176, 0, .018);
    flap.scale.x = side;
    ears.push(flap);
    const eye = part(head, [
      oval(0, .003, 0, .064, .074, .023, cocoa),
      oval(0, -.002, -.005, .061, .07, .024, 0xfff6e8),
      oval(-side * .01, -.004, -.013, .052, .061, .024, 0x301f21),
      oval(-.015 - side * .01, .021, -.034, .012, .013, .005, 0xffffff, 12),
      oval(.021 - side * .01, -.02, -.034, .006, .006, .004, 0xfff3ef, 10)
    ], side * .126, .012, -.213);
    eye.rotation.y = -side * .46;
    eyes.push(eye);
    const grin = part(head, [strand([[-.056, -.018, -.012, .005], [-.036, .022, -.024, .013], [0, .038, -.029, .0145],
      [.036, .022, -.024, .013], [.056, -.018, -.012, .005]], cocoa, 14)], side * .126, .012, -.213);
    grin.rotation.y = -side * .46;
    grins.push(grin);
  }
  // act: what she is up to, see choreography in ../mat.js
  function update(t, dt, bank = 0, { look = 0, up = 0, wind = 1, rear = 0, wave = 0, laugh = 0, joy = false, trunk = 0, shake = 0, droop = 0 } = {}) {
    const bounce = sin(t * 3.2), busy = Math.max(rear, Math.min(1, Math.abs(look) * 2), Math.abs(shake));
    const glance = Math.max(0, sin(t * .81 - 1.15)) ** 4 * (1 - busy);
    hips.rotation.x = rear * .62;
    head.position.y = .675 + .009 * bounce;
    head.rotation.set(.05 * bounce + .065 - rear * .5 + up * .34 - droop * .16,
      -.62 * glance + .1 * sin(t * 1.5) * (1 - busy) + bank * .46 - look * .62 + shake,
      .105 * glance + .042 * sin(t * 2.4) - bank * .44 - look * .1, 'YXZ');
    nose.rotation.set(.16 * sin(t * 3.2 - .8) + .05 + trunk * (1.02 + .16 * sin(t * 8)) - droop * .3, .13 * sin(t * 2.3) * (1 + trunk) - bank * .5 - look * .25, 0);
    tail.rotation.set(.15 * sin(t * 3) + .1, .49 * sin(t * (3.3 + 5 * laugh)) - bank, 0);
    lips.scale.set(1 + .42 * laugh, 1 + .75 * laugh, 1 + .16 * laugh);
    const blink = 1 - .94 * Math.max(0, cos(t * 1.65 + 1.34)) ** 175;
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1;
      // The wind folds her ears back and ripples them. In a cheer they flap.
      const flutter = sin(t * (5 + 3 * wind) + side * .22), flap = laugh * sin(t * 13 + side * .3);
      ears[i].rotation.y = -side * (.22 + .22 * wind + .13 * flutter + .3 * flap) - bank * .28 - look * .12;
      ears[i].rotation.z = side * (.09 * bounce + .06 * flutter * wind - droop * .3 + .12 * laugh);
      eyes[i].scale.y = blink;
      eyes[i].visible = !joy;
      grins[i].visible = joy;
      const own = Math.min(1, wave * (i ? 1 : .55 + .45 * rear));
      arms[i].rotation.set(rear * .5 + own * (1.62 + .16 * sin(t * 11 + i * 2)), 0, side * own * (.5 + .34 * sin(t * 11 + i * 2)));
    }
  }
  update(0, 0);
  return { root, update };
}
