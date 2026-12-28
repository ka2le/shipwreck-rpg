// Which gates stand open, and before which of them the walker is about to want to look out. No browser needed.
import { GATES } from './places.js';

const { hypot, max }=Math;

// The two nearest to the beginning are open to everybody. The others wait to be found from outside.
export function waymarks(open=[],store=browser) {
  const found=new Set(open);
  try { for (const id of JSON.parse(store.read()) ?? []) found.add(id); } catch { /* nothing has been kept */ }
  const has=id=>found.has(id) || !!GATES.find(g=>g.id===id)?.known;
  const keep=()=>{ try { store.save(JSON.stringify([...found])); } catch { /* for this visit only */ } };
  return {
    has,
    // True for somebody who comes through here for the first time.
    wake(id) { if (found.has(id)) return false; found.add(id); keep(); return true; },
    list:()=>GATES.filter(g=>has(g.id)).map(g=>g.id),
    forget() { found.clear(); keep(); },
  };
}
const KEY='shipwreck.valley-sword.gates';
const browser={ read:()=>localStorage.getItem(KEY),save:text=>localStorage.setItem(KEY,text) };

// The valley can only gather around one gate, and that takes a moment. So it follows the eye: the nearest gate counts,
// one that the walker looks at counts as nearer. It stays where it is until another is clearly the better guess.
export function choose(gates,now,eye,look) {
  const cost=g=>{ const dx=g.home.x-eye.x, dz=g.home.z-eye.z, d=hypot(dx,dz) || 1; return d-7*max(0,(dx*look.x+dz*look.z)/d-.3); };
  if (now && hypot(now.home.x-eye.x,now.home.z-eye.z)<4.2) return now;
  let best=now, least=now ? cost(now)-2.6 : Infinity;
  for (const g of gates) { const c=cost(g); if (g!==now && c<least) { best=g; least=c; } }
  return best;
}
