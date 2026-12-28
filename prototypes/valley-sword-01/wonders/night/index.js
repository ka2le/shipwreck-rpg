import { smooth } from '../../../valley-01/util.js';
import { foot, sites } from './place.js';
import { block, passage } from './walk.js';
import { chamber } from './chamber.js';

export function create(ctx) {
  const [rock]=sites, {player,forest,portals}=ctx;
  block(ctx.terrain);
  let room, time=0, nextCall=0, shade=0, birds, audio;
  const build=()=>room ??= chamber(ctx);
  const walk=passage(ctx,build);
  const distance=()=>Math.hypot(player.x-rock.x,player.z-rock.z);
  function hush(k) {
    if(shade===k && (!k || audio===forest.ctx)) return;
    if(!shade) birds=forest.nextCall;
    if(!k) forest.nextCall=birds;
    audio=forest.ctx;
    shade=k;
    portals.chill.value=k;
    forest.hush(1-.94*k);
  }
  function reset() {
    walk.reset();
    hush(0);
    time=nextCall=0;
    if(distance()<13) {
      ctx.sky.defer(16);
      build();
    }
    room?.show(false,0,0);
  }
  function update(dt) {
    if(player.debugFlight) {
      // The valley flight floor doesn't know about overhangs.
      const d=distance();
      if(d<9) player.y=Math.max(player.y,foot+5.9-10*smooth(4.5,9,d));
      return;
    }
    const k=walk.inside ? smooth(4.2,-1.8,player.z-rock.z) : 0;
    hush(k);
    if(!k) return;
    time+=dt*k;
    if(k<.34 || !forest.ctx || forest.muted) return;
    forest.nextCall=forest.ctx.currentTime+3;
    if(player.walked>=forest.nextStep && player.y-1.62<foot-4.8) {
      forest.nextStep=player.walked+.88;
      forest.side=!forest.side;
      const side=forest.side ? .25 : -.25;
      forest.sound(false,side,0,.24,690,155,.29);
      forest.sound(false,side,.056,.34,2800,470,.091);
    }
    if(time>nextCall) {
      const pan=.69*Math.sin(time*2.7);
      for(const [delay,gain] of [[0,.027],[.81,.009]]) {
        forest.sound(true,pan,delay,.48,389,351,gain);
        forest.sound(true,-pan,delay+.52,.93,285,252,gain);
      }
      nextCall=time+9+2*Math.cos(time);
    }
  }
  function view() {
    if(distance()>110) {
      if(room) room.root.visible=false;
      return;
    }
    build().root.visible=true;
    room.show(walk.inside,shade,time);
  }
  return {
    reset, update, view, move:walk.move, jump:walk.jump, flight:reset, outside:walk.outside,
    get inside() { return walk.inside; },
    state:()=>({inside:walk.inside,shade,time,moon:room?.moon.value.toArray()}),
    dispose() { hush(0); room?.dispose(); }
  };
}
