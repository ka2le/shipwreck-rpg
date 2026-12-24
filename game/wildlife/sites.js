const visitors = {
  barkjaw: {name: 'Barkjaw', distance: 6.1, pitch: -.15, r: 4.3},
  claspwood: {name: 'Claspwood', distance: 4.75, pitch: -.47, r: 2.8},
  scavenger: {name: 'Boundary Scavenger', distance: 4.2, pitch: -.42, r: 3.2},
  snowkeel: {name: 'Snowkeel', distance: 6.9, side: -1.55, pitch: -.29, r: 6.2},
  stormbell: {name: 'Stormbell', distance: 5.35, pitch: -.09, r: 3.55},
  tappinghunter: {name: 'Tapping Hunter', distance: 3.85, pitch: -.24, r: 3.5},
  singlewing: {name: 'Singlewing', distance: 4.65, side: .6, pitch: .055, r: 4.4},
  seedling: {name: 'Briar Seedling', distance: 4.25, pitch: -.35, r: 3.2}
};

// Each family has a centre and a usual approach. Props, wake, body and
// walking directions all use the same local metres, +Z towards the visitor.
function habitat(kind, x, z, yaw, seed) {
  const {name, distance, pitch, r, side=0} = visitors[kind];
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const local = (u, v) => ({x: x + c*u + s*v, z: z - s*u + c*v});
  return {
    id: kind, kind, name, x, z, yaw, seed, r, shade: .08,
    start: {...local(side, distance), yaw, pitch},
    ground(height) {
      return {...this, point(u, v) {
        const p = local(u, v);
        return {...p, y: height(p.x, p.z)};
      }};
    }
  };
}

// The winter trail east of the crossroads, from meadow to permanent snow.
export const winterTrail = [
  habitat('barkjaw', 121, -341, .06, 924),
  habitat('claspwood', 123, -315, -2.91, 314),
  habitat('scavenger', 134, -335, 0, 533),
  habitat('snowkeel', 163, -328, -.31, 836),
  habitat('stormbell', 157, -299, -2.84, 1212),
  habitat('tappinghunter', 175, -331, .26, 1414),
  habitat('singlewing', 183, -323, -2.47, 1234),
  habitat('seedling', 110, -331, .15, 1616)
];

// One route skirts the Cinder pack. The other curls behind the mole.
export function meadowTrail(centre) {
  const place = (kind, x, z, yaw, seed) => habitat(kind, centre.x+x, centre.z+z, yaw, seed);
  return [
    place('barkjaw', -9, 13, -.15, 924),
    place('claspwood', -16, 6, .35, 314),
    place('scavenger', -17, -13, -.24, 533),
    place('snowkeel', -5, -15, -1.05, 836),
    place('stormbell', 14, 17, -.41, 1212),
    place('tappinghunter', 15, 4, -.26, 1414),
    place('singlewing', 24, 6, -1.28, 1234),
    place('seedling', 5, 18, -2.74, 1616)
  ];
}

export function approach(sites, kind) {
  return sites.find(site => site.kind === kind)?.start;
}
