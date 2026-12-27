import { clamp, lerp, smooth, wrapPi } from '../valley-01/util.js';
import { BRIDGE, FALLS } from '../valley-sword-01/environment/valley/gorge.js';
import { createFooting, EYE } from '../valley-sword-01/footing.js';

export const start = { x:BRIDGE.x, z:BRIDGE.z, yaw:Math.PI/2, pitch:.09 };
export const bank = { x:FALLS.x-7.5, z:FALLS.z+6.6 };
const {x:X, z:Z, top, pool} = FALLS;

// Times in the current, measured from the first pull at the swimmer's feet.
const lift=2.65, crest=7.15, land=9.05;
function catchSwimmer(p) {
  return {
    t:0, x:p.x, y:p.y, z:p.z, yaw:p.yaw, pitch:p.pitch,
    // If already looking somewhere else, keep looking there.
    guide:Math.abs(wrapPi(p.yaw-start.yaw))<.5 && Math.abs(p.pitch-start.pitch)<.5
  };
}

function carry(p,dt,shore,motion) {
  const ride=p.ride;
  const t=ride.t=Math.min(ride.t+dt,land);
  const draw=clamp(t/lift,0,1);
  const rise=clamp((t-lift)/(crest-lift),0,1);
  const toss=clamp((t-crest)/(land-crest),0,1);

  // The river speeds up, curls underneath the rider, then follows the
  // outside of the same parabola as the water over the broken lip.
  const up=rise*rise*(2-rise);
  const sheet=X+.8+15.7*Math.sqrt(1-.94*up);
  const curl=smooth(.56,1,draw);
  p.x=lerp(lerp(ride.x,sheet,draw*draw*(2-draw)),bank.x,1-(1-toss)**1.55);
  p.z=lerp(ride.z,Z,smooth(0,.67,draw))+2.7*curl+3.9*smooth(0,1,toss);
  p.y=lerp(ride.y,pool+.65,smooth(0,.5,draw))+.8*curl+(top-pool+.4)*up;
  // A short free arc breaks clear of the stream and lands on the dry side.
  p.y=lerp(p.y,shore,toss)+22*toss*(1-toss);
  const rock=motion ? smooth(0,.5,t)*(1-smooth(.5,.96,rise)) : 0;
  p.z+=rock*(.22*Math.sin(3*t)+.06*Math.sin(6.7*t));
  p.y+=rock*(.12*Math.sin(5.2*t)+.038*Math.sin(10.3*t));
  p.vx=p.vz=p.bob=0;

  // Frame the height of the lift, then look back towards the log. A mouse
  // movement, swipe or arrow key hands the view back for the rest of the ride.
  if(ride.guide) {
    if(ride.aim && (p.yaw!==ride.aim.yaw || p.pitch!==ride.aim.pitch)) ride.guide=false;
    else {
      const turn=smooth(lift+1.1,crest+.65,t);
      p.yaw=ride.yaw+wrapPi(start.yaw-ride.yaw)*smooth(0,lift,t)-3.08*turn;
      p.pitch=lerp(ride.pitch,.92,smooth(.1,lift+.3,t)) - 1.57*smooth(lift+.85,crest,t)
        +.43*smooth(crest,land,t);
      ride.aim={yaw:p.yaw,pitch:p.pitch};
    }
  }
  if(t===land) delete p.ride;
}

export function crossing(world,splash=()=>{}) {
  const feet=createFooting({world,targets:[],obstacles:[],bruise(){}},{plunge:splash});
  const shore=world.loose.floor(bank.x,bank.z,top+3)+EYE;
  return function advance(p,_,side,forward,dt,motion) {
    if(p.ride) {
      carry(p,dt,shore,motion);
      return 0;
    }
    const step=feet.move(p,side,forward,dt,false,motion);
    // Keep the banks and the trunk free to explore. Only the river above
    // the bridge pulls you in, even if you come back down from the cliff.
    if(p.x<BRIDGE.x-6 && p.x>X && Math.abs(p.z-Z)<8 && feet.state().mode==='swim') {
      p.ride=catchSwimmer(p);
    }
    return step;
  };
}
