import {clamp,smooth} from '../../../prototypes/valley-01/util.js';
import {bearing} from '../../../prototypes/valley-sword-01/sword/combat.js';

const {abs,atan2,cos,hypot,min,sin}=Math;
const wrap=a=>atan2(sin(a),cos(a));
const listen=25, forget=1.2;

// Only footsteps and blows give the player away. The animal can feel nearby
// steps through cover, but needs a clear line for a more distant disturbance.
export function pursuit(ctx,site,record) {
  const {player,forest}=ctx;
  const anchor={}, last={};
  let heading, quiet, hunting, leaving, recoil, soundAt, steer;

  function reset() {
    Object.assign(anchor,site.point(0,.69),{yaw:site.yaw,travel:0});
    last.x=player.x;
    last.z=player.z;
    heading=site.yaw;
    quiet=recoil=soundAt=0;
    hunting=leaving=false;
    steer=1;
  }
  function hiss() {
    if(!forest?.ctx || forest.muted) return;
    const pan=sin(bearing(player,anchor));
    const gain=.38-.008*hypot(player.x-anchor.x,player.z-anchor.z);
    if(gain<=0) return;
    forest.sound(false,pan,0,.62,4400,7800,gain);
    forest.sound(false,pan,.13,.8,7300,1400,gain*.72);
  }
  function wake() {
    if(!hunting) hiss();
    hunting=true;
    leaving=false;
    quiet=0;
  }
  function sense(dt,hostile,range) {
    quiet+=dt;
    // Neither turning to look nor sliding back from our bite is a new step.
    const moved=hypot(player.x-last.x,player.z-last.z)>.055;
    if(moved || recoil>0) {
      last.x=player.x;
      last.z=player.z;
      if(hostile && recoil<=0) {
        const moss=ctx.gear?.has('moss');
        if(!ctx.footing?.airborne && !(moss && ctx.footing?.landing) && range<listen*(moss ? .5 : 1) && (hunting || range<7 ||
            ctx.clearPath(anchor.x,anchor.z,player.x,player.z))) wake();
        else if(!hunting) quiet=0;
      }
    }
    recoil-=dt;
    if(quiet>=forget && (hunting || range<listen)) leaving=true;
    if(!hostile || leaving || range>34) hunting=false;
    return hunting;
  }

  // Use the walker's actual trunk, rock, bank and cliff boundaries. Probe
  // either shoulder before turning into a tree, then slide along its edge.
  function open(yaw) {
    const x=anchor.x+1.25*sin(yaw),z=anchor.z+1.25*cos(yaw);
    const p=ctx.constrain(x,z,anchor.x,anchor.z);
    return hypot(x-p.x,z-p.z)<.06;
  }
  function advance(dt,goal,speed,sway) {
    if(!open(goal)) {
      for(const delta of [.57,1.12,1.67,2.23]) {
        if(open(goal+delta*steer)) { goal+=delta*steer; break; }
        if(open(goal-delta*steer)) { steer=-steer; goal+=delta*steer; break; }
      }
    }
    const error=wrap(goal-heading);
    heading+=clamp(error,-5.7*dt,5.7*dt);
    const wave=sin(anchor.travel*1.08);
    anchor.yaw=heading+sway*wave;
    const step=speed*dt*(1-.82*smooth(.65,2.6,abs(error)));
    const p=ctx.constrain(anchor.x+step*sin(anchor.yaw),anchor.z+step*cos(anchor.yaw),anchor.x,anchor.z);
    const d=hypot(p.x-anchor.x,p.z-anchor.z);
    if(d>.0001 && d<=step+.003) {
      anchor.x=p.x;
      anchor.z=p.z;
      anchor.travel+=d;
      record(anchor);
    }
    if(anchor.travel>soundAt && forest?.ctx && !forest.muted) {
      soundAt=anchor.travel+1.4;
      const gain=.13-.008*hypot(player.x-anchor.x,player.z-anchor.z);
      if(gain>0) forest.sound(false,sin(bearing(player,anchor)),0,.39,2300,510,gain);
    }
  }
  function crawl(dt,range) {
    const toward=atan2(player.x-anchor.x,player.z-anchor.z);
    const goal=hunting?toward:leaving?toward+Math.PI:
      site.yaw+.83*sin(site.seed+anchor.travel*.059);
    const speed=hunting?10.6:leaving?4.7:2.65;
    if(dt>0 && (hunting || leaving || range>listen)) {
      // Distant rigs get larger time slices from the wildlife streamer.
      const n=Math.ceil(dt*speed/.16);
      const pace=hunting?clamp((range-1.6)/dt,0,speed):speed;
      const sway=hunting ? .43*smooth(1.7,4.7,range) : .43;
      for(let i=0;i<n;i++) advance(dt/n,goal,pace,sway);
    }
    if(hunting) {
      if(range<2.45) {
        const diff=wrap(toward-anchor.yaw);
        anchor.yaw+=clamp(diff,-7*dt,7*dt);
        heading=anchor.yaw;
      }
      return 'hunt';
    }
    return leaving?'withdraw':range>listen?'roam':'still';
  }
  // Gather forward behind a fleeing player until the jaws lock on a line.
  function gather(dt,range) {
    const step=min(range-1.58,dt*7);
    if(step<=0) return;
    const x=anchor.x+step*sin(anchor.yaw),z=anchor.z+step*cos(anchor.yaw);
    const p=ctx.constrain(x,z,anchor.x,anchor.z);
    if(hypot(p.x-x,p.z-z)>.002) return;
    anchor.x=x;
    anchor.z=z;
    anchor.travel+=step;
    record(anchor);
  }
  return {anchor,reset,sense,crawl,gather,wake,hiss,bitten(){recoil=.22;}};
}
