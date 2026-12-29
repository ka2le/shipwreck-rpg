// Effects already on an animal run for their own span even if the player
// changes swords. A streamed rig may later stand in for a different animal.
import { caveShelter } from '../environment/valley/gorge.js';

const airborne = new Set(['singlewing','alarmcaller','stormbell']);
const lunging = t => t.state === 'lunge' || t.state === 'leap';
const living = t => t.hp > 0 && !t.prop && !t.covered;
const gap = (a,b) => Math.hypot(b.x-a.x,b.z-a.z);

function shove(target, from, power) {
  const d = gap(target,from) || 1;
  const dx = (target.x-from.x)/d, dz = (target.z-from.z)/d;
  // The animal resolves recoil, terrain and release of its own attack.
  return target.hit({kind:'force', impulse:true, damage:0, knockback:power,
    dx,dz,side:Math.sign(dx) || 1,heavy:true,glancing:false});
}

export function impacts(ctx, effects) {
  const {player, targets, clearPath = () => true} = ctx;
  const chilled = new Set(), frost = new Map(), bonds = new Set();
  const present = (t,id) => t.id === id && living(t) && targets.includes(t);

  function wet(t) {
    if (t.wet) return true;
    const level = ctx.world?.loose?.level?.(t.x,t.z);
    if (level > ctx.height?.(t.x,t.z)) return true;
    return !caveShelter(t.x,t.z) && ctx.sky?.state?.().rain > .15;
  }

  function strike(swing, t) {
    if (!living(t)) return;
    if (swing.stones.has('frostrose') && !chilled.has(t.id)) {
      chilled.add(t.id);
      const frozen = wet(t);
      t.frost = {id:t.id, left:frozen ? 1.15 : 3.8, pace:frozen ? 0 : .42};
      frost.set(t,t.frost);
    }
    if (!swing.stones.has('hookthorn') || swing.tied) return;
    if (!swing.first) { swing.first = t; return; }
    const a = swing.first;
    if (!living(a)) return;
    swing.tied = true;
    // Each animal gets one tether at a time. A repeated clip cannot renew it.
    for (const pair of bonds) if ([pair.a,pair.b].some(other => other===t || other===a)) return;
    bonds.add({a,b:t, first:a.id, second:t.id, left:7});
  }

  function update(dt) {
    for (const [target,ice] of frost) {
      if ((ice.left-=dt)>0 && present(target,ice.id)) continue;
      if (target.frost===ice) delete target.frost;
      frost.delete(target);
    }
    for (const pair of bonds) {
      const {a,b} = pair;
      if ((pair.left-=dt)<=0 || !present(a,pair.first) || !present(b,pair.second) ||
          gap(a,b)>12*(player.scale ?? 1) || !clearPath(a.x,a.z,b.x,b.z)) {
        bonds.delete(pair);
        continue;
      }
      if (lunging(a) || lunging(b)) {
        const [leader,other] = lunging(a) ? [a,b] : [b,a];
        shove(other,leader,-Math.min(23*(player.scale ?? 1),gap(a,b)*6));
        effects.snap?.(leader,other);
        bonds.delete(pair);
      }
    }
  }

  function wave(swing) {
    if (!swing.stones.has('aftershock') || swing.shook || ctx.footing?.airborne || player.debugFlight) return;
    const {spec,t} = swing;
    // Hit the earth with the descending third cut or land in the middle of
    // any swing. A stroke just clipping a shoulder cannot interrupt a charge.
    const landed = ctx.footing?.landing>1.5;
    if (!(landed || spec.heavy && t>=spec.hit[1] && player.pitch<.42 && (!swing.struck.size || swing.clean))) return;
    swing.shook = true;
    const scale=player.scale ?? 1, radius=5.4*scale;
    for (const target of targets) {
      if (!living(target) || airborne.has(target.kind)) continue;
      const d = gap(player,target);
      if (d>radius || Math.abs(target.y-player.y)>scale*2.7+.55*d ||
          !clearPath(player.x,player.z,target.x,target.z)) continue;
      shove(target,player,(48-10*d/radius)*scale);
    }
    effects.wave?.(player,radius);
  }

  function clear() {
    for (const target of frost.keys()) delete target.frost;
    frost.clear();
    chilled.clear();
    bonds.clear();
  }
  return {strike,update,wave,clear,bonds,frost};
}
