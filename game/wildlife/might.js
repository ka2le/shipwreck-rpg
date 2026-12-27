// What the animals of the Full world take and deal, in one table so that one fight can be weighed against another.
// These are the values where the walk begins. Every region has a level that multiplies them, and the hero should
// one day grow by the same steps: see docs/vision/progression.md.
export const LEVELS=[
  {hp:1,damage:1}, {hp:1.25,damage:1.2}, {hp:1.6,damage:1.45}, {hp:2.05,damage:1.75}, {hp:2.6,damage:2.1}
];
export const MIGHT={
  // Swarms: many, quick and thin-skinned.
  tappinghunter:{hp:58,damage:17}, seedling:{hp:40,damage:17}, singlewing:{hp:46,damage:18},
  // Packs and pairs.
  rat:{hp:48,damage:26}, cinder:{hp:166,damage:21}, thornprowler:{hp:104,damage:31}, scavenger:{hp:92,damage:24},
  barkjaw:{hp:190,damage:32}, stormbell:{hp:92,damage:26}, lanternwyrm:{hp:76,damage:27}, glassbrood:{hp:104,damage:25},
  // Those that wait for somebody to come close.
  claspwood:{hp:1,damage:28}, silkslug:{hp:124,damage:24}, veilspinner:{hp:230,damage:27}, alarmcaller:{hp:48,damage:23},
  // Alone. Each of them is a fight for a whole flask.
  cuphorn:{hp:310,damage:36}, snowkeel:{hp:420,damage:36}, rimeantler:{hp:400,damage:37}, spindler:{hp:290,damage:32},
  mantleback:{hp:470,damage:38}, duskcoil:{hp:420,damage:46},
  // The guardian of a nest: well over a minute of clean cuts, and the second blow kills.
  vent:{hp:3900,damage:90}
};

export function strength(ctx,site,study) {
  if(!ctx.fullWorld) return study;
  const by=LEVELS[(site.level ?? 1)-1], own=MIGHT[site.kind];
  return {hp:Math.round(own.hp*by.hp),damage:Math.round(own.damage*by.damage)};
}
