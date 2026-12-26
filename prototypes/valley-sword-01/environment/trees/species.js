// The first eight slots match the planting and collision families in forest.js.
// Additional forms grow in the same footprint and never change navigation.
export const species = ['ash','broadleaf','fir','spire','snag','willow','oak','cedar','alder','birch','beech'];
export const conifers = new Set(['fir','spire','snag','cedar']);
export const groveTrees = [0,10,9]; // 16, 18 and 14 metre background stems
export const vista = [2,3,7,0,1,11,3,10]; // the eighth walk's eight skyline slots, including the Elder

export function variety(list,i,land) {
  const {kind,x,z,y,h,s}=list, k=kind[i];
  if(k>=2 && k!==6)return k;
  // Preserve all 25 placements in the reviewed lake-trail stand.
  if((x[i]-16)**2+(z[i]+695)**2<21*21)return k===1 ? 0 : 6;
  // Old beeches favour the deeper loam. Regrowth carries pale stems and
  // riparian alders follow low ground and streams, even outside the marsh.
  const roll=h[i], spread=land.noise.n2(x[i]*.032,z[i]*.032);
  if(k===6)return s[i]>.76 && spread+.38*roll>.36 ? 10 : k;
  if((y[i]<land.LAKE+7 || land.probe(x[i],z[i]).wet<7) && roll<.57)return 8;
  if(spread<-.1 && (s[i]<.85 || roll<.3))return 9;
  return k;
}
