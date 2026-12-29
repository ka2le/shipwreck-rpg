// The guard owns the stones. A preset only remembers which one goes in each
// seat, so a change of preset never gives the player another copy of a find.
export const MATERIALS = {
  rat:           {name: 'Octo-rat slime',     colour: 0x94d59f, need: 5},
  thornprowler:  {name: 'Thorn Prowler spine',colour: 0xf0b173, need: 5},
  singlewing:    {name: 'Singlewing wing',    colour: 0xd890cc, need: 5},
  tappinghunter: {name: 'Tapping Hunter claw',colour: 0xa0e3fa, need: 5},
  vent:          {name: 'Ventback plate',     colour: 0xff7a37, need: 4},
  barkjaw:       {name: 'Barkjaw tooth',      colour: 0xffe6aa, need: 5},
  rimeantler:    {name: 'Rime Antler tine',   colour: 0xb9c6ff, need: 4}
};

// Slot zero is the centre of the hilt. Each of the last three has its own seal.
export const RECIPES = [
  {id: 'briar', name: 'Briar socket', slot: 2, parts: ['rat','thornprowler']},
  {id: 'talon', name: 'Talon socket', slot: 3, parts: ['singlewing','tappinghunter']},
  {id: 'shell', name: 'Shell socket', slot: 4, parts: ['vent']},
  {id: 'fang', name: 'Fang edge', damage: 4, parts: ['barkjaw']},
  {id: 'rime', name: 'Rime edge', damage: 4, parts: ['rimeantler']}
];
export const seals = RECIPES.filter(r => r.slot != null);
export const recipeFor = part => RECIPES.find(r => r.parts.includes(part));
export function reveal(gear, recipe) {
  if (gear.opened.has(recipe.id)) return 1;
  return recipe.parts.reduce((n,id) => n + gear.stock[id] / MATERIALS[id].need, 0) / recipe.parts.length;
}

const five = fn => Array.from({length: 5}, (_,i) => fn(i));
const valid = n => Number.isInteger(n) && n >= 0 && n < 5;
const list = value => Array.isArray(value) ? value : [];
const empty = () => five(() => null);
const ghost = ['tailwind','hare','moss'];
export const ghostHare = row => ghost.every(id => row.includes(id));

export function createProgression({read = () => null, save = () => {}, emerald, apply}) {
  const set = new Set(), loose = new Set(), found = new Set(), listeners = new Set();
  const opened = new Set(), stock = {};
  let sword, trial, presets, active, last, changes;
  const gear = {
    set, loose, opened, stock,
    get sword() { return sword; },
    get trial() { return trial; },
    get presets() { return presets; },
    get active() { return active; },
    get last() { return last; },
    get row() { return presets[active]; },
    get slots() { return [true, true, ...seals.map(r => opened.has(r.id))]; },
    get edge() { return RECIPES.reduce((sum,r) => sum + (opened.has(r.id) && r.damage || 0), 0); },
    has: id => id === 'sword' ? sword : set.has(id),
    found: id => id === 'sword' ? sword : found.has(id),
    watch(listen) { listeners.add(listen); },
    snapshot() {
      return JSON.stringify({sword, emeralds: [...found], opened: [...opened], stock, presets, active, last, trial});
    },
    restore(text) {
      let kept;
      try { kept = JSON.parse(text); } catch { /* Start empty if nothing can be read. */ }
      load(kept ?? {});
      update('restore');
    },
    drop() { load({}); update('drop'); },
    take(id) {
      if (gear.found(id)) return false;
      if (id === 'sword') {
        sword = true;
        for (const gem of found) place(gem);
      } else {
        if (!emerald(id)) return false;
        found.add(id);
        if (sword) place(id);
      }
      // Only the cave comparison gives a second preset. A wandering player
      // can reach the four finds in any order. Never overwrite manual edits.
      const pair = trial && sword && found.size === 4 && ghostHare([...found]) && found.has('flame')
        && !changes.some(row => row.some(Boolean)) && !presets.slice(1).some(row => row.some(Boolean));
      if (pair) {
        presets[0] = [...ghost, null, null];
        presets[1] = ['tailwind','hare','flame',null,null];
        last = 1;
        active = 0;
      }
      update('take', {id, pair});
      return true;
    },
    choose(index) {
      if (!sword || !valid(index) || index === active) return false;
      last = active;
      active = index;
      update('choose');
      return true;
    },
    duplicate(index) {
      if (!sword || !valid(index) || presets[index].some(Boolean) || !gear.row.some(Boolean)) return false;
      presets[index] = [...gear.row];
      changes[index] = empty();
      return gear.choose(index);
    },
    edit(slot, id) {
      const row = gear.row;
      if (!sword || !valid(slot) || !gear.slots[slot] || id === row[slot] || id !== null && !found.has(id)) return false;
      const before = [[slot,row[slot]]], other = id === null ? -1 : row.indexOf(id);
      if (other !== -1) {
        before.push([other,id]);
        row[other] = row[slot];
      }
      row[slot] = id;
      // A swap touches two seats. Invalidate only undos that overlap this edit.
      for (const [at] of before) forget(at,id);
      changes[active][slot] = before;
      update('edit', {slot});
      return true;
    },
    previous: slot => changes[active][slot]?.[0][1],
    undo(slot) {
      if (!sword || !valid(slot)) return false;
      const previous = changes[active][slot];
      if (!previous) return false;
      for (const [at,id] of previous) gear.row[at] = id;
      changes[active][slot] = null;
      update('edit', {slot});
      return true;
    },
    needed(id) {
      const recipe = recipeFor(id);
      return !!recipe && !opened.has(recipe.id) && stock[id] < MATERIALS[id].need;
    },
    gather(id) {
      if (!gear.needed(id)) return false;
      stock[id]++;
      update('gather', {id});
      return true;
    },
    ready() {
      return sword ? RECIPES.filter(r => !opened.has(r.id) && reveal(gear,r) === 1).map(r => r.id) : [];
    },
    forge(ids = gear.ready()) {
      // The circle remembers what was ready when the storm came. Intersect
      // it with what can still be spent now, even after a retry or reload.
      const awarded = gear.ready().filter(id => list(ids).includes(id));
      if (awarded.length) {
        for (const {id,parts} of RECIPES) if (awarded.includes(id)) {
          opened.add(id);
          for (const part of parts) stock[part] -= MATERIALS[part].need;
        }
        update('forge', {ids: awarded});
      }
      return awarded;
    }
  };

  function place(id) {
    const row = gear.row, slot = gear.slots.findIndex((open,i) => open && !row[i]);
    if (slot < 0) return;
    forget(slot);
    row[slot] = id;
  }
  function forget(slot, inserted = null) {
    const edits = changes[active];
    for (let i = 0; i < edits.length; i++) {
      if (edits[i]?.some(([at,id]) => at === slot || inserted && id === inserted)) edits[i] = null;
    }
  }
  function load(data) {
    sword = data.sword === true;
    trial = data.trial === true;
    active = valid(data.active) ? data.active : 0;
    last = valid(data.last) && data.last !== active ? data.last : null;
    found.clear();
    for (const id of list(data.emeralds)) if (emerald(id)) found.add(id);
    opened.clear();
    for (const {id} of RECIPES) if (list(data.opened).includes(id)) opened.add(id);
    // Old saves had every stone equipped. Keep those seats, including
    // Autumn, without granting upgrades for loose pre-sword finds.
    if (sword && !data.presets && !data.opened) {
      for (const r of seals) if (found.size > r.slot) opened.add(r.id);
    }
    if (trial) opened.add('briar');
    for (const [id,{need}] of Object.entries(MATERIALS)) {
      const n = data.stock?.[id];
      stock[id] = Number.isInteger(n) && !opened.has(recipeFor(id).id) ? Math.min(need,Math.max(0,n)) : 0;
    }
    const slots = gear.slots;
    changes = five(empty);
    presets = five(index => {
      const row = empty();
      if (sword) for (const [i,id] of list(data.presets?.[index]).slice(0,5).entries()) {
        if (slots[i] && found.has(id) && !row.includes(id)) row[i] = id;
      }
      return row;
    });
    if (sword && !Array.isArray(data.presets)) for (const id of found) place(id);
  }
  function update(type, detail = {}) {
    set.clear();
    loose.clear();
    for (const id of gear.row) if (id) set.add(id);
    for (const id of found) if (!set.has(id)) loose.add(id);
    apply(gear);
    if (type !== 'restore') save(gear.snapshot());
    for (const listen of listeners) listen(type === 'take' ? detail.id : null, {type, ...detail});
  }

  let kept;
  try { kept = read(); } catch { /* Storage is optional. */ }
  gear.restore(kept);
  return gear;
}
