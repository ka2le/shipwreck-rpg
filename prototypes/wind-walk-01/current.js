import { advance, clamp } from '../../shared/walk.js';
import { smooth } from '../valley-01/util.js';

export const spawn={x:0,z:21.3,yaw:-.15,pitch:-.265};
export const lip=18; // metres to either landing
export const eye=1.62;
export const flow=t=>Math.sin(.36*t-.81);
export const windSpeed=t=>Math.cos(.36*t-.81);

// Each section has a centre, half width, height and bank. The leaves and
// the walker sample these same sections. No component drives the player.
export function section(z,t,amount=1) {
  const u=clamp(z/lip,-1,1);
  const a=u*Math.PI, w=.5+.5*Math.cos(a);
  const lift=amount*Math.sin(.61*t+.077*z-1.9);
  return {
    x:4.7*Math.sin(a)*Math.sqrt(w)+.55*w*amount*Math.sin(.53*t-.28*z),
    width:2.55+.87*Math.cos(a)**2+.21*Math.sin(.62*z),
    y:.045+w*(3.25+1.78*lift+.18*Math.cos(.4*z)),
    bank:w*(.065*Math.sin(a*2)+.04*lift)
  };
}

export function crossing(terrain,reduced) {
  const amount=reduced?.26:1;
  let time=0;
  function ground(x,z) {
    if(Math.abs(z)>=lip) return terrain.height(x,z);
    const s=section(z,time,amount);
    return s.y+(x-s.x)*s.bank;
  }
  function support(x,z) {
    const turf=terrain.room(x,z);
    if(Math.abs(z)>=lip) return turf;
    const s=section(z,time,amount);
    return Math.max(turf,s.width-Math.abs(x-s.x)+.16);
  }

  function tick(p,world,side,forward,dt,bob) {
    time=p.time=(p.time??0)+dt;
    p.safe??={x:spawn.x,z:spawn.z};
    if(p.waitForRelease) {
      const {x,z}=p.waitForRelease;
      if(Math.hypot(side-x,forward-z)>.3 || !side&&!forward) p.waitForRelease=null;
      else side=forward=0;
    }
    const before=p.y, was=p.walked;
    const step=advance(p,world,side,forward,dt,bob,3.8,p.fall?3:14);
    const room=support(p.x,p.z);
    const onWind=Math.abs(p.z)<lip;
    if(room<0 || p.fall>.19) {
      // A quick step back can catch the lip. Once below it the drop is
      // real, but only the last uncertain stretch needs to be repeated.
      p.fall=(p.fall||0)+dt;
      p.y=before-12*p.fall*dt;
      p.walked=was;
      if(p.fall>.94) {
        Object.assign(p,p.safe,{vx:0,vz:0,fall:0,bob:0,waitForRelease:{x:side,z:forward}});
        p.y=ground(p.x,p.z)+eye;
      }
      return 0;
    }
    p.fall=0;
    if(room>1.3) p.safe={x:p.x,z:p.z};
    p.wind=onWind?smooth(lip,lip-1.65,Math.abs(p.z)):0;
    return step;
  }
  return {advance:tick,height:ground,amount,at:t=>{time=t;}};
}
