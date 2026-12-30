// Comparisons last for this visit. Teleport and detail changes keep the query.
const groups={
  trees:[2,3],
  frames:[9,10,16],
  all:[2,3,9,10,12,13,14,15,16,22],
};

export function selectedTrials(search) {
  const enabled=new Set();
  for(const list of new URLSearchParams(search).getAll('trials')) {
    for(const entry of list.toLowerCase().split(',')) {
      const name=entry.trim();
      if(Object.hasOwn(groups,name)) for(const id of groups[name]) enabled.add(id);
      else if(/^\d+$/.test(name) && groups.all.includes(Number(name))) enabled.add(Number(name));
    }
  }
  return enabled;
}

const enabled=selectedTrials(globalThis.location?.search);
export const trial=id=>enabled.has(Number(id));
