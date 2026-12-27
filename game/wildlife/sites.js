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
