// The sword and the emeralds in their places. Each place shows from afar that something is there, and gives it up to
// whoever comes close enough. What has been found stays found until somebody starts over with bare hands.
import { heartwood } from './heartwood.js';
import { hearth } from './hearth.js';
import { thorn } from './thorn.js';
import { bow } from './bow.js';
import { whirl } from './whirl.js';
import { spring } from './spring.js';
import { fourthStone } from './fourth-stone.js';
import { wildStones } from './wild-stones.js';

const { hypot, abs }=Math;

export function createFinds(ctx) {
  const { player, gear, sword }=ctx;
  const places=[heartwood(ctx),hearth(ctx),thorn(ctx),bow(ctx),whirl(ctx),spring(ctx),...wildStones(ctx)];
  const sun=ctx.scene.getObjectByProperty('isDirectionalLight',true), clear=sun?.intensity;
  const practice=ctx.travel ? fourthStone(ctx) : [];
  const all=places.concat(practice);
  for(const p of all) if(p.group.parent!==ctx.scene) ctx.scene.add(p.group);
  let holding=null,active;
  function settle() {
    holding=null;
    active=gear.trial ? practice : places;
    for(const p of all) {
      p.set(gear.found(p.id));
      p.voice=2;
      if(!active.includes(p)) { p.group.visible=false; p.show?.(false); }
    }
  }
  gear.watch((id,event)=>{ if(event.type==='drop' || event.type==='restore') settle(); });
  settle();
  return {
    places,
    // Let each stone reach the guard before the next, even with W held.
    get pace() { return gear.trial && gear.sword && holding && sword.busy ? .105 : 1; },
    // What can be struck, see encounters.js.
    targets:places.flatMap(p=>p.target ?? []),
    update(dt) {
      const eye=player, day=clear ? sun.intensity/clear : 1; // under a storm it gets darker
      const scale=eye.scale ?? 1, feet=eye.y-1.62*scale;
      for(const p of active) {
        const d=hypot(p.x-eye.x,p.z-eye.z), on=d<p.reach;
        if(p.group.visible!==on) { p.group.visible=on; p.show?.(on); }
        if(!on) continue;
        const gone=gear.found(p.id);
        if(holding===p && !sword.busy) holding=null;
        if(holding===p) {
          const push=p.hold?.(player,dt);
          if(push) { player.x+=push.x; player.z+=push.z; }
        } else if(!gone && dt>0 && player.hp>0 && !player.debugFlight && !sword.busy && !ctx.bites?.captured &&
          abs((p.inverted ? player.y+1.62*scale : feet)-(p.y ?? feet))<2.2*scale && p.near(player)) {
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
    state:()=>Object.fromEntries(active.map(p=>[p.id,gear.found(p.id)]))
  };
}
