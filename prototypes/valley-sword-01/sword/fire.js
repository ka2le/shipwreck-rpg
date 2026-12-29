// Whoever a burning blade has cut goes on burning. The fire takes health quietly, because an animal that flinched at
// every lick of it would never get to bite. Only the last of it lands as a blow, so that it can kill.
const BURNS = 2.4;

export function createFire() {
  const lit = new Map();
  return {
    lit,
    // A second cut feeds the flames instead of starting others beside them.
    light(target, damage) {
      const current = lit.get(target);
      const fire = current && current.id === target.id ? current : {id:target.id, left: 0, due: 0};
      fire.left += damage;
      fire.rate = fire.left / BURNS;
      lit.set(target, fire);
    },
    // Calls burnt(target) for everybody who has died of it.
    update(dt, burnt) {
      for (const [target, fire] of lit) {
        if (target.id !== fire.id || !(target.hp > 0) || fire.left <= 0) { lit.delete(target); continue; }
        const part = Math.min(fire.left, fire.rate * dt);
        fire.left -= part;
        fire.due += part;
        const damage = Math.floor(fire.due + 1e-6);
        if (!damage) continue;
        fire.due -= damage;
        if (damage < target.hp) { target.hp -= damage; continue; }
        const last = {kind: 'fire', damage, heavy: false, glancing: true, dx: 0, dz: 0, side: 1, knockback: 0};
        // Whoever cannot be hurt right now, under the snow for example, is left with a spark of life.
        if (target.hit(last) === 'miss') { target.hp = Math.max(1, target.hp); fire.due += damage; continue; }
        if (target.hp > 0) continue;
        lit.delete(target);
        burnt(target);
      }
    },
    clear() { lit.clear(); }
  };
}
