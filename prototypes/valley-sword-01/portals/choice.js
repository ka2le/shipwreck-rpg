// The first crossing has a sound of its own. Preserve existing discovery marks without locking a gate.
// A travel study passes null and keeps its marks for that visit alone.
import { GATES } from './places.js';

const KEY='shipwreck.valley-sword.gates';
const browser={ read:()=>localStorage.getItem(KEY),save:text=>localStorage.setItem(KEY,text) };

export function waymarks(open=[],store=browser) {
  const found=new Set(open);
  try {
    const saved=JSON.parse(store?.read());
    if (Array.isArray(saved)) for (const id of saved) found.add(id);
  } catch { /* nothing has been kept */ }
  const has=id=>found.has(id) || !!GATES.find(g=>g.id===id)?.known;
  const keep=()=>{ try { store?.save(JSON.stringify([...found])); } catch { /* for this visit only */ } };
  return {
    has,
    wake(id) { if (found.has(id)) return false; found.add(id); keep(); return true; },
    list:()=>GATES.filter(g=>has(g.id)).map(g=>g.id),
    forget() { found.clear(); keep(); },
  };
}
