// The sword and the emeralds in their places. Each place shows from afar that something is there, and gives it up to
// whoever comes close enough. What has been found stays found until somebody starts over with bare hands.
import { heartwood } from './heartwood.js';
import { hearth } from './hearth.js';
import { thorn } from './thorn.js';
import { bow } from './bow.js';
import { whirl } from './whirl.js';
import { spring } from './spring.js';

const { hypot, abs }=Math;

export function createFinds(ctx) {
  const { player, gear, sword }=ctx;
  const places=[heartwood(ctx),hearth(ctx),thorn(ctx),bow(ctx),whirl(ctx),spring(ctx)], sun=ctx.scene.getObjectByProperty('isDirectionalLight',true), clear=sun?.intensity;
  for(const p of places) if(p.group.parent!==ctx.scene) ctx.scene.add(p.group);
  let holding=null;
  const settle=()=>{ holding=null; for(const p of places) { p.set(gear.found(p.id)); p.voice=2; } };
  gear.watch(id=>{ if(id===null) settle(); });
  settle();
  return {
    places,
    // What can be struck, see encounters.js.
    targets:places.flatMap(p=>p.target ?? []),
    update(dt) {
      const eye=player, day=clear ? sun.intensity/clear : 1; // under a storm it gets darker
      const scale=eye.scale ?? 1, feet=eye.y-1.62*scale;
      for(const p of places) {
        const d=hypot(p.x-eye.x,p.z-eye.z), on=d<p.reach;
        if(p.group.visible!==on) { p.group.visible=on; p.show?.(on); }
        if(!on) continue;
        const gone=gear.found(p.id);
        if(holding===p && !sword.busy) holding=null;
        if(holding===p) {
          const push=p.hold?.(player,dt);
          if(push) { player.x+=push.x; player.z+=push.z; }
        } else if(!gone && dt>0 && player.hp>0 && !player.debugFlight && !sword.busy && !ctx.bites?.captured && abs(feet-(p.y ?? feet))<2.2*scale && p.near(player)) {
          holding=p;
          p.take();
        }
        // A soft sound for somebody who has come close without seeing it.
        if(!gone && p.call && d<16) {
          p.voice-=dt;
          if(p.voice<0) { p.voice=5.5+Math.random()*3; sword.call(p.id,p,p.call*(1-d/20)); }
        }
        p.update(dt,{ eye,gone,d,day });
      }
    },
    reset() { settle(); },
    state:()=>Object.fromEntries(places.map(p=>[p.id,gear.found(p.id)]))
  };
}
