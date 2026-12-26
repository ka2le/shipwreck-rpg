import { CARRIED, POTION, thing } from './treasures.js';

// What the walker carries. Treasures are kept between visits. Potions belong to one walk.
export function createBag({read=()=>null,save=()=>{}}={}) {
  const found=new Map(), fresh=new Set(), listeners=new Set();
  let potions=CARRIED;
  try {
    for(const [id,count] of Object.entries(JSON.parse(read()) ?? {})) {
      if(thing(id) && id!==POTION.id && count>=1) found.set(id,Math.floor(count));
    }
  } catch {/* Nothing readable was kept, so the bag starts empty. */}
  const tell=(...event)=>{ for(const listen of listeners) listen(...event); };
  return {
    found,
    fresh, // found for the first time and not looked at yet
    get potions() { return potions; },
    set potions(n) { potions=Math.max(0,Math.floor(n) || 0); tell(); },
    watch(listen) { listeners.add(listen); },
    // Says whether it is the first of its kind.
    add(id) {
      if(id===POTION.id) { potions++; tell(id); return false; }
      if(!thing(id)) return false;
      const first=!found.has(id);
      if(first) fresh.add(id);
      found.set(id,(found.get(id) ?? 0)+1);
      save(JSON.stringify(Object.fromEntries(found)));
      tell(id);
      return first;
    },
    // heal(amount) says how much was mended. A potion that would do nothing keeps its cork.
    drink(heal) {
      const mended=potions && heal(POTION.heals);
      if(!mended) return 0;
      potions--;
      tell(POTION.id);
      return mended;
    }
  };
}

// The sky is kinder to those who carry little.
export const potionOdds=({potions})=>potions<1 ? .7 : potions<3 ? .42 : potions<5 ? .24 : .08;
