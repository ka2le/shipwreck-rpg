import { clamp, advance } from '../../../../shared/walk.js';
import { smooth } from '../../../valley-01/util.js';
import { door, gem, distance, scaleAt, inRoom } from './place.js';

const {abs,hypot,sin,max}=Math;
const eye=1.62, jamb=.044;

// Coordinates relative to the hinge wall, in valley metres. The inside of
// the tree has its own floor plan. Once across the threshold the trunk,
// plants and live bodies outside can no longer push a visitor back out.
function library(x,z,ox,oz) {
  z=max(z,-.48);
  x=clamp(x,-.145,.145);
  if(x < -jamb && z>-.169) {
    if(oz<=-.169) z=-.169; // tip of the door swung inwards
    else x=-jamb;
  }
  if(x>jamb && z>-.04) {
    if(ox>jamb) z=-.04;
    else x=jamb;
  }
  const centre=gem.z-door.z;
  const d=hypot(x,z-centre);
  if(d<.106) {
    if(!d) return {x:0,z:centre+.106};
    x*=.106/d;
    z=centre+(z-centre)*.106/d;
  }
  return {x,z};
}

export function constrain(x,z,ox,oz,pad,solids) {
  if(inRoom(door.x+ox,door.z+oz)) return library(x,z,ox,oz);
  for(const {cx,cz,r} of solids) {
    const dx=x-cx,dz=z-cz,range=r+pad;
    if(abs(dx)>range || abs(dz)>range) continue;
    const d=hypot(dx,dz);
    if(d>=range) continue;
    x=cx+(d ? dx*range/d : range);
    z=cz+(d ? dz*range/d : 0);
  }
  if(abs(x)<.26 && z>-.56 && z<.046 && abs(x)>jamb) {
    if(abs(ox)<=jamb && oz<.046) x=Math.sign(x)*jamb;
    else if(abs(ox)>=.26 && oz<.046) x=Math.sign(x)*.26;
    else z=.046;
  }
  return {x,z};
}

export function gardenWalk({player,world,targets,obstacles,footing},solids) {
  const groups=[targets,obstacles];
  let hop=0,vy=0,walking=false;
  const floor=(x,z)=>world.height(x,z)+.004*smooth(4,3,distance(x,z));
  const bounds={
    height:floor,
    constrain(x,z,ox,oz) {
      const pad=.207*scaleAt(x,z);
      if(!inRoom(ox,oz)) {
        for(const actors of groups) for(const actor of actors) {
          if(actor.hp<=0 || actor.bodyRadius===0) continue;
          const dx=x-actor.x,dz=z-actor.z,r=(actor.bodyRadius??.28)+pad;
          if(dx*dx+dz*dz>=r*r || abs((actor.y??player.y)-player.y)>4) continue;
          const d=hypot(dx,dz);
          x=actor.x+(d ? dx*r/d : r);
          z=actor.z+(d ? dz*r/d : 0);
        }
      }
      if(distance(x,z)>5) return {x,z};
      const next=constrain(x-door.x,z-door.z,ox-door.x,oz-door.z,pad,solids);
      return {x:door.x+next.x,z:door.z+next.z};
    }
  };
  function reset() {
    walking=false;
    vy=hop=0;
    player.scale=player.debugFlight ? 1 : scaleAt(player.x,player.z);
    if(player.scale<1) {
      player.steady=false;
      player.y=floor(player.x,player.z)+eye*player.scale;
    }
  }
  function flight() {
    if(!player.debugFlight && hypot(player.x-door.x,player.z-door.z+1.91)<2.33) {
      // Landing on top of the oak puts the player on the doorstep.
      player.x=door.x;
      player.z=door.z+.16;
    }
    reset();
  }
  function move(p,side,forward,dt,attacking,bob) {
    const size=scaleAt(p.x,p.z);
    if(size===1 && (!walking || hop<=0)) {
      walking=false;
      p.scale=1;
      return false;
    }
    if(!walking) {
      // Jumping into the clearing keeps the existing arc.
      const prior=footing.state();
      if(prior.mode==='air') {
        hop=max(0,p.y-floor(p.x,p.z)-eye);
        vy=prior.vy;
      }
      walking=true;
    }
    const pace=5.1*size*(attacking ? .84 : 1)*(forward<0 ? .82 : 1);
    const before=p.walked, oldBob=p.bob;
    const step=advance(p,bounds,side,forward,dt,false,pace,side||forward ? 13 : 16);
    // Strides, gravity, sword reach and eye level are all in the walker's
    // current units. Look direction never participates in the change.
    p.scale=scaleAt(p.x,p.z);
    p.walked=before+step/size;
    if(vy || hop) {
      vy-=13*dt;
      hop=max(0,hop+vy*dt);
      if(!hop) vy=0;
    }
    const ceiling=smooth(.03,.13,abs(p.z-door.z));
    const lift=abs(p.x-door.x)<.11 ? Math.min(hop,.45+.48*ceiling) : hop;
    p.y=floor(p.x,p.z)+(eye+lift)*p.scale;
    const sway=bob ? .022*p.scale*sin(p.walked*Math.PI*2/.88)*clamp(step/size/(dt||1)/2.5,0,1) : 0;
    p.bob=oldBob+(sway-oldBob)*(1-Math.exp(-14*dt));
    p.steady=false;
    return true;
  }
  function jump() {
    if(!hop) vy=4.85;
    return true;
  }
  return {move,jump,reset,flight};
}
