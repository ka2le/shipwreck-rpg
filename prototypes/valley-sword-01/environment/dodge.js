// Something is about to fall, and what grows there leans out of its way. The sky says where and when each
// piece will land. Every landing owns one spring: it draws the leaves aside in the last moments, takes a
// small knock as the piece arrives, and lets them swing back with some weight, whether the sky says that
// the piece is down, forgets it or lists the others in a new order.
export const SLOTS = 10;       // eight can be falling while the last ones still swing back
const SAME = 1.25;             // metres within which a prediction is the one we already know
const SOON = 1.35, NOW = .2;   // seconds before the landing at which leaves begin to move and stand aside
const STEP = 1/60;

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a)/(b - a))); return t*t*(3 - 2*t); };

// uDodge holds x, z, how far aside (0..1 or the force of a heavy one, a little below 0 on the rebound) and reach. uDodgeN is how many
// of them the leaves have to look at, which is none at all while nothing falls.
export function createDodge({ uDodge, uDodgeN }) {
  const slots = Array.from({ length:SLOTS }, () => ({ live:false, held:false, seen:false, x:0, z:0, px:0, pz:0, eta:0, reach:1.5, force:1, s:0, v:0 }));
  const taken = [];

  const release = (slot) => {
    if (slot.eta < .3) slot.v += 1.1; // it came down here: one last gust before the leaves return
    slot.held = false;
  };
  const hold = (slot, p) => {
    if (!slot.live) { slot.live = true; slot.s = slot.v = 0; slot.x = p.x; slot.z = p.z; }
    slot.held = slot.seen = true; slot.px = p.x; slot.pz = p.z; slot.eta = Math.max(0, p.eta);
    slot.reach = Math.min(4.2, Math.max(1.5, 1.45 + 1.2*(Number.isFinite(p.radius) ? p.radius : .4)));
    slot.force = p.force ?? 1;
  };

  return {
    slots,
    // Any number of calls per drawn frame. The points belong to the caller and are only read here.
    predict(points) {
      const n = Math.min(points?.length || 0, 32);
      for (const slot of slots) slot.seen = false;
      for (let i = 0; i < n; i++) { const p = points[i]; taken[i] = !(p && Number.isFinite(p.x) && Number.isFinite(p.z) && Number.isFinite(p.eta)); }
      // The closest pair of all is matched first, so the order of the list never matters.
      for (;;) {
        let best = SAME*SAME, who = null, which = -1;
        for (let i = 0; i < n; i++) if (!taken[i]) for (const slot of slots) {
          if (!slot.live || slot.seen) continue;
          const d = (slot.px - points[i].x)**2 + (slot.pz - points[i].z)**2;
          if (d < best) { best = d; who = slot; which = i; }
        }
        if (!who) break;
        hold(who, points[which]); taken[which] = true;
      }
      for (const slot of slots) if (slot.held && !slot.seen) release(slot);
      for (let i = 0; i < n; i++) if (!taken[i]) {
        let free = null;
        for (const slot of slots) {
          if (slot.held) continue;
          if (!slot.live) { free = slot; break; }
          if (!free || Math.abs(slot.s) < Math.abs(free.s)) free = slot;
        }
        if (!free) break;
        free.live = false; hold(free, points[i]);
      }
    },
    // Once per drawn frame. Returns how many springs the leaves can feel.
    update(delta) {
      let left = Math.min(Math.max(delta || 0, 0), .1), n = 0;
      const ease = 1 - Math.exp(-left*9);
      for (const slot of slots) if (slot.live) {
        slot.eta -= left;
        if (slot.held && slot.eta < -.5) release(slot); // the sky fell silent
        slot.x += (slot.px - slot.x)*ease; slot.z += (slot.pz - slot.z)*ease;
      }
      while (left > 1e-6) {
        const h = Math.min(left, STEP); left -= h;
        for (const slot of slots) if (slot.live) {
          const aim = slot.held ? 1 - smooth(NOW, SOON, slot.eta) : 0;
          slot.v += ((slot.held ? 70 : 27)*(aim - slot.s) - (slot.held ? 13 : 4)*slot.v)*h;
          slot.s += slot.v*h;
        }
      }
      for (const slot of slots) if (slot.live) {
        if (!slot.held && Math.abs(slot.s) < .004 && Math.abs(slot.v) < .02) { slot.live = false; slot.s = slot.v = 0; continue; }
        if (Math.abs(slot.s) > .0005) uDodge.value[n++].set(slot.x, slot.z, slot.s*slot.force, slot.reach);
      }
      uDodgeN.value = n;
      return n;
    },
    // The same push for plants that are simulated outside the shaders: hanging shoots swing from their
    // attachment, and springy boughs turn on their joint.
    shove(shoots, delta) {
      const dt = Math.min(Math.max(delta || 0, 0), .1);
      for (let i = 0; i < uDodgeN.value; i++) {
        const D = uDodge.value[i], reach = D.w*1.5;
        for (const st of shoots) {
          const dx = st.p.x + st.x*st.len - D.x, dz = st.p.z + st.z*st.len - D.y, d = Math.hypot(dx, dz);
          if (d > reach) continue;
          const f = D.z*(1 - smooth(.1, 1, d/reach))*13*dt/Math.max(d, .1);
          st.vx += dx*f; st.vz += dz*f;
        }
      }
    },
    turn(boughs, delta) {
      const dt = Math.min(Math.max(delta || 0, 0), .1);
      for (let i = 0; i < uDodgeN.value; i++) {
        const D = uDodge.value[i], reach = D.w*1.6;
        boughs.state.forEach((s, k) => {
          const P = boughs.pivots[k], tip = s.pts[s.pts.length - 1], a = s.yaw*tip.g, c = Math.cos(a), n = Math.sin(a);
          const x = c*tip.x + n*tip.z, z = c*tip.z - n*tip.x, ex = P.x + x*.7 - D.x, ez = P.z + z*.7 - D.y, d = Math.hypot(ex, ez);
          if (d > reach) return;
          s.vel += (ex*z - ez*x)/(Math.max(d, .1)*Math.max(Math.hypot(x, z), .1))*D.z*(1 - smooth(.1, 1, d/reach))*15*dt;
        });
      }
    },
  };
}
