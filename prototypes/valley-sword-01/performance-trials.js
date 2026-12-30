// Comparisons last for this visit. Teleport and detail changes keep the query.
const groups={
  trees:[2,3],
  frames:[9,10,16],
  all:[2,3,9,10,12,13,15,16],
};

export function selectedTrials(search) {
  // The supported Full world profiles now use the compressed horizon.
  // Keep the previous WebP path available for a direct visual comparison.
  const enabled=new Set([15]);
  for(const list of new URLSearchParams(search).getAll('trials')) {
    for(const entry of list.toLowerCase().split(',')) {
      const name=entry.trim();
      if(name==='off') return new Set();
      if(Object.hasOwn(groups,name)) for(const id of groups[name]) enabled.add(id);
      else if(/^\d+$/.test(name) && groups.all.includes(Number(name))) enabled.add(Number(name));
    }
  }
  return enabled;
}

const enabled=selectedTrials(globalThis.location?.search);
export const trial=id=>enabled.has(Number(id));
