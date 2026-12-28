import { advance, clamp } from '../../../../shared/walk.js';
import { smooth } from '../../../valley-01/util.js';
import { foot, sites } from './place.js';

const [rock]=sites;
const {abs,hypot,max}=Math;

// From the meadow this is a closed boulder. The only way onto the ramp
// is through the notch between its two shoulders, coming from the south.
export function block(terrain) {
  const stone=(x,z,r)=>terrain.solid(rock.x+x,rock.z+z,r,true);
  stone(0,.35,4.55);
  for(const side of [-1,1]) {
    stone(2.44*side,2.52,2.32);
    stone(2.02*side,1,2.54);
  }
}

export function passage(ctx,cave) {
  const {player,world}=ctx;
  let inside=false, walking=false, up=0, hop=0;
  const floor=(x,z)=>{
    const u=x-rock.x,v=z-rock.z;
    if(v>=5.4) return world.height(x,z);
    const y=foot+cave().height(u,v);
    return v<=4.2 ? y : y+(world.height(x,z)-y)*smooth(4.2,5.4,v);
  };
  const way={
    height:floor,
    constrain(x,z) {
      const p=cave().constrain(x-rock.x,z-rock.z);
      return {x:p.x+rock.x,z:p.z+rock.z};
    }
  };
  function move(p,side,forward,dt,attacking,bob) {
    const x=p.x-rock.x,z=p.z-rock.z;
    if(!inside && (z<4.2 || z>6.1 || abs(x)>2.13)) {
      walking=false;
      hop=up=0;
      return false;
    }
    if(!walking) {
      const state=ctx.footing.state();
      if(state.mode==='air') {
        hop=max(0,p.y-floor(p.x,p.z)-1.62);
        up=state.vy;
      }
      walking=true;
    }
    // Keep the valley stride, including the shorter step while attacking.
    // Water is shallow enough to wade. Looking never steers the walker.
    const wet=inside ? smooth(-4.76,-5.24,cave().height(x,z)) : 0;
    const pace=5.1*(attacking ? .84 : 1)*(forward<0 ? .82 : 1)*(1-.27*wet);
    p.y-=hop;
    advance(p,way,side,forward,dt,bob,pace,side||forward ? 13 : 16);
    const v=p.z-rock.z;
    if(!inside && v<4.2) {
      inside=true;
      ctx.sky.leave();
    } else if(inside && v>=4.2) inside=false;
    if(hop || up) {
      up-=13*dt;
      // The low throat leaves less room above the head than the vault.
      const clearance=.23+.72*max(smooth(3.1,4.7,v),smooth(-.6,-3.3,v));
      hop=clamp(hop+up*dt,0,clearance);
      if(hop===0 || hop===clearance) up=0;
      p.y+=hop;
    }
    p.steady=false;
    return true;
  }
  function reset() {
    inside=walking=false;
    hop=up=0;
    if(!player.debugFlight && hypot(player.x-rock.x,player.z-rock.z)<4.87) {
      Object.assign(player,rock.start,{y:world.height(rock.start.x,rock.start.z)+1.62});
    }
  }
  return {
    move, reset, get inside() { return inside; },
    jump() { if(!hop) up=4.85; return true; },
    outside() { if(inside) return rock.start; }
  };
}
