import { clamp } from '../../shared/walk.js';

// A slide spends momentum earned on the ground. Keep its heading in world
// space so a turn to track a guard does not drag the player's feet around.
export function createSlide({player:p,world,footing,wonders,forest,reduced},felt) {
  let x,z,runUp,grace,pace,speed,age,amount,held;
  function reset() {
    x=z=runUp=grace=pace=speed=age=amount=0;
    held=false;
  }
  reset();

  function grounded({mode,feet}) {
    return mode==='walk' && p.scale===1 && wonders.outside(p)===p &&
      world.loose.level(p.x,p.z)-feet<.3;
  }

  function glide(side,dt) {
    const turn=clamp(side*2,-1,1)*dt*.86;
    const c=Math.cos(turn),s=Math.sin(turn);
    [x,z]=[x*c-z*s,z*c+x*s];
    const ox=p.x,oz=p.z,feet=footing.state().feet;
    // Let the same boots handle roots, cover, bodies, jumping and ledges.
    // Neutral input prevents auto-climbing while the knees are down.
    const steps=Math.ceil(dt*120), h=dt/steps;
    let state;
    for(let i=0;i<steps;i++) {
      if(speed) { p.vx=x*speed; p.vz=z*speed; }
      wonders.move(p,0,0,h,false,false);
      state=footing.state();
      if(state.mode!=='walk') speed=0;
    }
    if(!speed || !grounded(state)) { speed=0; return; }
    const distance=(p.x-ox)*x+(p.z-oz)*z;
    if(distance<speed*dt*.52) {
      speed=p.vx=p.vz=0;
      return;
    }
    forest.nextStep=p.walked+.5;
    felt.scrape(dt,distance/dt);
    const grade=clamp((state.feet-feet)/distance,-.65,.85);
    speed-=(9+10*grade)*dt;
    age+=dt;
    if(speed<3.25 || age>=1.2) speed=0;
  }

  function move(side,forward,sprint,dt,crouch) {
    if(dt<=0) return;
    // Clearing controls on pause also removes the player's velocity.
    if(!p.vx && !p.vz) speed=runUp=0;
    if(crouch && !held && runUp>.7 && grounded(footing.state())) {
      speed=Math.min(11,pace+2.25);
      age=runUp=grace=0;
    }
    held=crouch;
    if(forward<-.08) speed=0;
    if(speed) glide(side,dt);
    else {
      const ox=p.x,oz=p.z;
      const run=sprint && !footing.airborne && !footing.ride && p.scale===1;
      wonders.move(p,side,forward,run ? dt*1.72 : dt,false,!reduced);
      const distance=Math.hypot(p.x-ox,p.z-oz);
      // Measure real displacement. Sprinting into a wall cannot charge a slide.
      if(run && distance>dt*5.5 && distance<dt*10 && grounded(footing.state())) {
        x=(p.x-ox)/distance;
        z=(p.z-oz)/distance;
        pace=distance/dt;
        runUp+=distance;
        grace=.09;
      } else if((grace-=dt)<=0) runUp=0;
    }
    amount+=((speed ? 1:0)-amount)*(1-Math.exp(-(speed?24:14)*dt));
    if(amount<.001) amount=0;
  }
  return {move,reset,get active(){return speed>0;},get amount(){return amount;}};
}
