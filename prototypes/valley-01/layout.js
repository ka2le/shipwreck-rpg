// Awakening Grove - authored composition.
// Everything that decides *where the eye goes* lives here: spawn, path, sun, the
// clearings the sun is allowed to reach, the framed gap to the mountains, and trees.
// Metres. -Z is "into the valley". Angles for buttresses: x = cos(a), z = -sin(a).

export const SPAWN = { x: 0.15, z: 15.6, yaw: -0.03, pitch: 0.045 };
export const EYE = 1.62;

// Sun sits ahead and to the left so leaves are back-lit and shafts fall toward us.
const SUN_AZ = (-42 * Math.PI) / 180;
const SUN_EL = (40 * Math.PI) / 180;
export const SUN = {
  x: Math.sin(SUN_AZ) * Math.cos(SUN_EL),
  y: Math.sin(SUN_EL),
  z: -Math.cos(SUN_AZ) * Math.cos(SUN_EL),
};

// The window kept clear for the snowy peaks, measured from the spawn eye (radians).
export const GAP = { az: 0.07, w: 0.165, top: 0.3 };

// z -> x of the worn route: straight for ten metres, then a lazy S to the overlook.
export const PATH = [
  [28, -0.8], [20, -0.3], [16, 0.1], [12, 0.24], [8, 0.36], [5, 0.15], [2, -0.55],
  [-2, -1.35], [-6, -1.0], [-10, 0.5], [-14, 2.0], [-18, 2.7], [-26, 3.0],
];

// z -> base elevation: a shallow damp hollow, a rise to the lip, then the valley.
export const BASE = [
  [60, 3.2], [26, 1.2], [20, 0.3], [16, 0], [12, -0.12], [8, -0.34], [4, -0.5], [0, -0.4],
  [-4, -0.1], [-9, 0.35], [-14, 0.72], [-18, 0.66], [-21, 0], [-26, -3.4],
  [-36, -9], [-60, -17], [-110, -24], [-200, -28],
];

// Ground ellipses the canopy is thinned for, so light lands where it was composed.
export const POOLS = [
  { x: 0.2, z: 11.2, r: 1.45, s: 1.0 }, // flexible branch and first ferns
  { x: -2.2, z: 7.3, r: 1.05, s: 0.8 }, // the Elder's reaching roots
  { x: 3.7, z: 8.2, r: 1.1, s: 0.7 }, // fallen log
  { x: -0.9, z: 4.4, r: 1.5, s: 0.95 }, // first bend
  { x: 5.0, z: 4.6, r: 1.2, s: 0.6 }, // Gatekeeper buttress
  { x: -4.4, z: -1.6, r: 1.3, s: 0.7 },
  { x: 1.3, z: -5.4, r: 2.1, s: 0.9 },
  { x: -1.8, z: -9.6, r: 1.4, s: 0.7 },
  { x: 2.5, z: -15.6, r: 4.6, s: 0.75 }, // the overlook, open sky
  { x: -8.4, z: 10.8, r: 1.1, s: 0.5 },
  { x: 9.6, z: 0.4, r: 1.3, s: 0.5 },
];

export const PUDDLES = [
  { x: -0.5, z: 12.7, a: 0.62, b: 0.34 }, { x: 0.95, z: 9.0, a: 0.5, b: 0.36 },
  { x: -0.85, z: 3.1, a: 0.85, b: 0.52 }, { x: -1.85, z: -3.9, a: 0.7, b: 0.45 },
  { x: 1.1, z: -11.7, a: 0.7, b: 0.45 }, { x: -4.9, z: 1.4, a: 0.9, b: 0.7 },
];

export const HEROES = [
  { // The Elder: dark, near, enormous; roots gesture at the path, one limb arches over it.
    id: 'elder', x: -5.2, z: 8.4, R: 1.25, H: 18, lean: [0.9, -0.6], nf: 11, seed: 11, h0: 0.46, limbs: 7, spread: 1.05,
    butt: [
      { a: -0.42, L: 2.5, h: 3.5, c: 0.3 }, { a: -1.25, L: 2.2, h: 2.9, c: -0.34 }, { a: -2.2, L: 1.8, h: 2.4, c: 0.2 },
      { a: 2.95, L: 2.1, h: 3.0, c: -0.2 }, { a: 1.95, L: 1.9, h: 2.6, c: 0.3 }, { a: 1.0, L: 2.6, h: 3.4, c: -0.26 },
      { a: 0.3, L: 1.6, h: 2.3, c: 0.22 },
    ],
    arches: [{ a: -0.84, h: 1.6, reach: 3.0, lift: 0.5, r: 0.17 }, { a: 0.64, h: 1.25, reach: 2.7, lift: 0.38, r: 0.14 }, { a: -1.75, h: 1.1, reach: 2.4, lift: 0.4, r: 0.13 }],
    authored: [
      { pts: [[-4.9, 5.7, 8.2], [-3.4, 6.9, 7.1], [-1.4, 7.3, 5.6], [0.8, 6.7, 4.3], [2.4, 6.9, 2.8], [3.7, 8.3, 1.8]], r0: 0.4, r1: 0.09, strands: 16 },
    ],
  },
  { // The Gatekeeper: answers the Elder from the right, closing the arch.
    id: 'gatekeeper', x: 5.5, z: 2.4, R: 1.05, H: 16.5, lean: [-0.7, 0.3], nf: 9, seed: 23, h0: 0.5, limbs: 7, spread: 1,
    butt: [
      { a: 3.0, L: 2.2, h: 3.1, c: 0.32 }, { a: -2.35, L: 1.9, h: 2.7, c: -0.28 }, { a: -1.4, L: 1.7, h: 2.3, c: 0.25 },
      { a: -0.3, L: 1.6, h: 2.4, c: -0.2 }, { a: 0.9, L: 1.8, h: 2.5, c: 0.2 }, { a: 2.0, L: 1.9, h: 2.8, c: -0.25 },
    ],
    arches: [{ a: -2.75, h: 1.4, reach: 2.6, lift: 0.45, r: 0.15 }, { a: -1.9, h: 1.0, reach: 2.2, lift: 0.4, r: 0.12 }],
    authored: [
      { pts: [[5.2, 5.2, 2.5], [4.1, 6.3, 3.1], [3.2, 8.1, 2.7], [2.0, 8.8, 1.6], [0.7, 8.6, 0.4], [-0.8, 9.6, -0.7]], r0: 0.34, r1: 0.07, strands: 10 },
    ],
  },
  {
    id: 'right-frame', x: 7.8, z: 8.5, R: 0.85, H: 15.5, lean: [-0.8, 0.7], nf: 8, seed: 37, h0: 0.5, limbs: 6, spread: 0.95,
    butt: [{ a: -2.5, L: 1.6, h: 2.3, c: 0.3 }, { a: -1.2, L: 1.4, h: 2.0, c: -0.2 }, { a: 0.4, L: 1.3, h: 1.9, c: 0.2 }, { a: 2.0, L: 1.5, h: 2.2, c: -0.3 }, { a: 3.0, L: 1.2, h: 1.8, c: 0.2 }],
    arches: [{ a: -2.9, h: 0.9, reach: 1.9, lift: 0.35, r: 0.11 }],
    authored: [
      { pts: [[7.5, 4.7, 8.7], [6.2, 5.6, 9.7], [4.7, 5.6, 10.9], [3.5, 5.0, 11.8]], r0: 0.2, r1: 0.04, strands: 7 },
    ],
  },
  {
    id: 'left-mid', x: -6.6, z: -5.4, R: 0.95, H: 16.5, lean: [0.5, 0.6], nf: 9, seed: 41, h0: 0.56, limbs: 7, spread: 0.95,
    butt: [{ a: -0.5, L: 1.9, h: 2.8, c: 0.3 }, { a: -1.7, L: 1.6, h: 2.3, c: -0.3 }, { a: -2.8, L: 1.5, h: 2.2, c: 0.2 }, { a: 2.1, L: 1.6, h: 2.4, c: -0.2 }, { a: 0.8, L: 1.8, h: 2.6, c: 0.25 }],
    arches: [{ a: -0.05, h: 1.1, reach: 2.2, lift: 0.4, r: 0.13 }], authored: [],
  },
  {
    id: 'right-far', x: 7.6, z: -9, R: 1.0, H: 17, lean: [-0.4, 0.8], nf: 10, seed: 53, h0: 0.56, limbs: 7, spread: 0.95,
    butt: [{ a: 2.9, L: 1.9, h: 2.8, c: -0.3 }, { a: -2.2, L: 2.0, h: 2.8, c: 0.3 }, { a: -1.0, L: 1.6, h: 2.3, c: -0.2 }, { a: 0.4, L: 1.5, h: 2.2, c: 0.2 }, { a: 1.6, L: 1.7, h: 2.4, c: -0.2 }],
    arches: [{ a: -2.6, h: 1.0, reach: 2.2, lift: 0.4, r: 0.13 }], authored: [],
  },
  {
    id: 'left-slope', x: -11.9, z: 1.0, R: 0.9, H: 16, lean: [0.9, 0.2], nf: 8, seed: 61, h0: 0.45, limbs: 6, spread: 1,
    butt: [{ a: -0.2, L: 1.7, h: 2.5, c: 0.3 }, { a: -1.4, L: 1.6, h: 2.2, c: -0.2 }, { a: 1.1, L: 1.5, h: 2.2, c: 0.2 }, { a: 2.6, L: 1.2, h: 1.9, c: 0.2 }],
    arches: [], authored: [],
  },
  {
    id: 'behind-left', x: -4.1, z: 21.4, R: 1.0, H: 16, lean: [0.4, -0.6], nf: 9, seed: 71, h0: 0.45, limbs: 6, spread: 0.95,
    butt: [{ a: 1.5, L: 1.8, h: 2.6, c: 0.3 }, { a: 0.4, L: 1.8, h: 2.5, c: -0.3 }, { a: -0.9, L: 1.5, h: 2.2, c: 0.2 }, { a: 2.6, L: 1.7, h: 2.4, c: -0.2 }],
    arches: [{ a: 1.0, h: 1.0, reach: 2.0, lift: 0.4, r: 0.12 }], authored: [],
  },
  {
    id: 'behind-right', x: 5.4, z: 20.9, R: 0.9, H: 15.5, lean: [-0.4, -0.4], nf: 8, seed: 83, h0: 0.46, limbs: 6, spread: 0.95,
    butt: [{ a: 1.7, L: 1.6, h: 2.3, c: -0.3 }, { a: 2.8, L: 1.7, h: 2.4, c: 0.3 }, { a: 0.5, L: 1.5, h: 2.1, c: 0.2 }, { a: -1.6, L: 1.3, h: 1.9, c: -0.2 }],
    arches: [], authored: [],
  },
];

// Low limbs run over the walk. The last point on each is a pendant tip.
// Positions are in world space, starting inside the named trunk.
export const LOW_LIMBS = [
  ['elder', [[-5.2,3.8,8.4],[-4.0,4.35,9.3],[-3.1,4.05,10.6],[-1.85,3.86,11.3],[-.99,3.75,11.8],[-.062,3.51,12.25]], 2.14],
  ['right-frame', [[7.8,3.8,8.5],[6.3,4.3,8.1],[4.5,4.06,8.7],[3.32,3.6,9.6],[2.25,4.33,9.35],[.7,4.01,9.48]], 2.62],
  ['gatekeeper', [[5.5,3.3,2.4],[4.4,4.3,3.0],[3.1,4.1,3.4],[2.85,3.96,4.4],[2.12,3.73,4.6]], 1.64],
  ['left-mid', [[-6.6,4.2,-5.4],[-5.3,4.8,-4.2],[-3.8,4.4,-3.6],[-2.2,3.7,-2.6],[-1,3.42,-2]], 2.26],
  ['right-far', [[7.6,4.9,-9],[5.3,5.1,-9.6],[3.7,4.8,-8.7],[2.8,3.8,-8.9],[1.6,3.33,-8.2]], 2.04],
  ['left-slope', [[-11.9,5,1],[-10,5.3,.3],[-9,4.9,-.6],[-7.6,4.05,-1.7]], 1.85],
  ['behind-left', [[-4.1,4.1,21.4],[-3.9,4.55,19.5],[-3.2,4.27,17.1],[-2.15,3.36,16.9]], 1.92],
];

// Woody climbers slung beneath the limbs: [from, to, sag, radius]. A height of 0 means rooted in the
// soil. They hang clear of the framed peaks and of the visitor's head.
export const LIANAS = [
  [[-3.95, 4.4, 9.33], [-1.0, 3.75, 11.78], 0.72, 0.026],
  [[6.3, 4.3, 8.1], [2.25, 4.33, 9.35], 1.2, 0.03],
  [[-1.4, 7.3, 5.6], [3.2, 8.1, 2.7], 1.3, 0.036],
  [[-3.1, 4.05, 10.6], [-3.5, 0, 11.5], 0, 0.028],
  [[4.4, 4.3, 3.0], [3.55, 0, 4.5], 0, 0.034],
  [[7.1, 5.0, 9.0], [5.5, 0, 10.0], 0.35, 0.03],
];

// Where ivy starts up a trunk. Angles as for the buttresses, on the flanks a visitor walks past.
export const IVY = [['elder', [-0.3, -1.5, -1.8, 0.18]], ['right-frame', [-2.05, -2.62, -1.62]], ['gatekeeper', [-2.15, -1.62, -2.95]], ['left-mid', [-0.75, -0.2]]];

// Damp corners where small brown caps come up: [x, z]
export const MUSHROOMS = [[2.7, 9.55], [3.6, 10.9], [-1.65, 9.2], [-2.6, 11.2], [1.75, 6.6], [-1.5, 5.2], [4.2, 12.6], [-1.7, 13.6]];

// Younger trees inside the grove: [x, z, radius, height, leanX, leanZ]
export const SLENDERS = [
  [-3.9, 1.0, 0.24, 12.5, 0.7, -0.3], [-8.7, 3.6, 0.34, 14, 0.3, 0.6], [-9.6, -2.4, 0.3, 13.5, 0.8, 0.2],
  [-5.0, -11.6, 0.33, 13.5, -0.6, 0.2], [-10.4, -12.2, 0.4, 14.5, 0.4, 0.4], [4.9, -3.4, 0.22, 12, 0.6, 0.5],
  [10.4, -2.6, 0.36, 14, -0.5, 0.3], [6.9, -14.4, 0.27, 12.5, 0.6, 0.1], [11.2, -14.2, 0.38, 14.5, -0.3, 0.4],
  [11.3, 4.4, 0.33, 13.5, -0.6, -0.2], [4.8, 13.9, 0.2, 11, -0.5, 0.3], [-7.9, 14.6, 0.32, 13.5, 0.4, -0.3],
  [-11.2, 9.0, 0.36, 14, 0.6, 0.3], [10.9, 12.8, 0.34, 13.5, -0.4, 0.2],
];

// [x, z, size, squash, yaw]
export const BOULDERS = [
  [-1.95, 6.0, 0.5, 0.72, 0.4], [1.85, 5.2, 0.66, 0.78, 2.1], [2.5, 6.2, 0.36, 0.7, 4.0], [-3.2, 2.7, 0.85, 0.7, 1.2],
  [1.2, -1.7, 0.78, 0.75, 3.3], [-3.6, -6.8, 0.8, 0.7, 0.9], [3.7, -8.0, 1.05, 0.72, 5.1], [-1.2, -12.5, 0.66, 0.7, 2.7],
  [6.2, -17.6, 1.5, 0.75, 0.2], [-1.6, -18.2, 1.3, 0.8, 1.9], [-0.2, -19.9, 0.85, 0.7, 4.4], [2.7, 13.2, 0.3, 0.7, 1.0],
  [-2.35, 14.0, 0.36, 0.66, 5.6], [-9.6, 6.6, 1.1, 0.7, 2.2], [9.2, -6.0, 1.2, 0.7, 3.9], [-7.3, -15.4, 1.2, 0.75, 0.7],
];

export const LOG = { from: [3.05, 9.9], to: [7.0, 12.2], r: 0.4 };

// Springy boughs. base = sapling foot, dir = heading of the bough (x,z), h = height above ground.
export const BOUGHS = [
  { x: 1.9, z: 11.2, dir: [-1, 0.1], len: 1.82, h: 1.36, droop: 0.26 },
  { x: -1.62, z: 7.9, dir: [1, -0.16], len: 2.0, h: 1.28, droop: 0.24 },
  { x: -3.15, z: -3.8, dir: [1, 0.12], len: 1.95, h: 1.4, droop: 0.28 },
];

// Hand-set ferns that spill over the straight run: [x, z, scale]
export const PATH_FERNS = [
  [-1.0, 13.3, 0.72], [1.2, 12.7, 0.78], [-0.92, 11.7, 0.8], [-1.05, 10.2, 0.86], [1.18, 10.2, 0.8],
  [-0.72, 9.0, 0.74], [1.22, 8.2, 0.84], [-0.82, 6.7, 0.8], [1.12, 6.6, 0.72],
  [-1.95, 13.0, 1.12], [2.25, 12.2, 1.1], [-2.5, 11.9, 1.0], [2.9, 13.9, 0.95], [-2.1, 9.6, 0.95],
];

// Drifts of the one plant that does not belong to our world.
export const MOONBELLS = [[-2.45, 10.7, 7], [-1.95, 3.7, 9], [2.35, -2.7, 8], [0.4, -14.6, 9], [5.0, 6.6, 6]];

export function sunPool(x, y, z, pad = 0) {
  const t = Math.max(0, y);
  const gx = x - (SUN.x / SUN.y) * t, gz = z - (SUN.z / SUN.y) * t;
  let best = 0;
  for (const p of POOLS) {
    const d = Math.hypot(gx - p.x, gz - p.z), o = p.r + pad, i = p.r * 0.55;
    if (d < o) { const k = d <= i ? 1 : 1 - (d - i) / (o - i); if (k > best) best = k; }
  }
  return best;
}

// True when a blob of foliage would cover the framed view of the mountains.
export function coversGap(x, y, z, size) {
  const dx = x - SPAWN.x, dz = z - SPAWN.z;
  if (dz > -1.2) return false;
  const d = Math.hypot(dx, dz), p = size / d;
  const q = Math.max(0, Math.abs(Math.atan2(dx, -dz) - GAP.az) - p);
  if (q > GAP.w) return false;
  const el = Math.atan2(y - EYE, d);
  const top = GAP.top * Math.sqrt(1 - (q / GAP.w) * (q / GAP.w));
  return el - p * 0.8 < top && el + p > -0.05;
}
