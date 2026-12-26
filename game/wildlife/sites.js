const visitors = {
  barkjaw: {name: 'Barkjaw', distance: 6.1, pitch: -.15, r: 4.3},
  claspwood: {name: 'Claspwood', distance: 4.75, pitch: -.47, r: 2.8},
  scavenger: {name: 'Boundary Scavenger', distance: 4.2, pitch: -.42, r: 3.2},
  snowkeel: {name: 'Snowkeel', distance: 6.9, side: -1.55, pitch: -.29, r: 6.2},
  stormbell: {name: 'Stormbell', distance: 5.35, pitch: -.09, r: 3.55},
  tappinghunter: {name: 'Tapping Hunter', distance: 3.85, pitch: -.24, r: 3.5},
  singlewing: {name: 'Singlewing', distance: 4.65, side: .6, pitch: .055, r: 4.4},
  seedling: {name: 'Briar Seedling', distance: 4.25, pitch: -.35, r: 3.2},
  cuphorn: {name: 'Cuphorn', distance: 5.1, pitch: -.19, r: 3.6},
  rimeantler: {name: 'Rime Antler', distance: 4.85, side: .52, pitch: -.14, r: 3.6},
  mantleback: {name: 'Mantleback', distance: 5.25, pitch: -.15, r: 3.5},
  duskcoil: {name: 'Duskcoil', distance: 4.65, pitch: -.31, r: 3.55},
  glassbrood: {name: 'Glassbrood', distance: 4.4, pitch: -.29, r: 3.3},
  veilspinner: {name: 'Veilspinner', distance: 4.35, pitch: -.09, r: 3.5},
  lanternwyrm: {name: 'Lantern Wyrm', distance: 4.15, pitch: -.27, r: 3.3},
  spindler: {name: 'Spindler', distance: 4.76, pitch: -.31, r: 3.55},
  silkslug: {name: 'Silk Slug', distance: 3.8, side: .43, pitch: -.31, r: 3.3},
  thornprowler: {name: 'Thorn Prowler', distance: 4.65, pitch: -.32, r: 3.5},
  alarmcaller: {name: 'Alarm Caller', distance: 3.85, pitch: -.105, r: 3.3}
};

// Each family has a centre and a usual approach. Props, wake, body and
// walking directions all use the same local metres, +Z towards the visitor.
export function habitat(kind, x, z, yaw, seed, approach) {
  const {name, distance, pitch, r, side=0} = {...visitors[kind], ...approach};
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

export const valleyTrail = [
  ...winterTrail,
  // The fern branch of the descent, from the Elder to the lakeshore.
  habitat('silkslug', -31, -216, -.48, 1234),
  habitat('veilspinner', -89, -297, -1.7, 1818),
  habitat('duskcoil', -107, -347, -2.05, 1234),
  // Beside the broken hull, the whale jaw and the entrance to autumn.
  habitat('cuphorn', 23, -385, .47, 1010),
  habitat('alarmcaller', 32, -336, -3, 2424),
  habitat('spindler', -167, -483, -1.18, 2121),
  habitat('mantleback', -184, -473, 1.15, 1313),
  habitat('thornprowler', -203, -490, 1.96, 2323),
  // The far lip of the winter hollow and the geothermal springs upriver.
  habitat('glassbrood', 200, -342, -1.82, 1717),
  habitat('lanternwyrm', 108, -1094, -.82, 1919),
  habitat('rimeantler', 113, -1141, .98, 1111)
];

// The inner routes skirt the Cinder pack and the mole. A wider arc
// crosses the grass behind the entrance and bends around the whale jaw.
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
    place('seedling', 5, 18, -2.74, 1616),
    place('silkslug', -20, 17, 1.04, 1234),
    place('veilspinner', -15, 30, 2.77, 1818),
    place('duskcoil', -3, 31, 2.98, 1234),
    place('cuphorn', 12, 33, -2.81, 1010),
    place('rimeantler', 33, 22, -1.97, 1111),
    place('glassbrood', 40, -6, -1.29, 1717),
    place('lanternwyrm', 32, -20, -.65, 1919),
    place('spindler', 22, -30, 1.18, 2121),
    place('mantleback', -15, -29, .45, 1313),
    place('thornprowler', 22, 26, -1.79, 2323),
    place('alarmcaller', 38, 8, -1.39, 2424)
  ];
}

export function approach(sites, kind) {
  return sites.find(site => site.kind === kind)?.start;
}
