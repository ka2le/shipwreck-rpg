import { fly } from './flight.js';

// The walker and the mushroom circle share the input clock. Only the
// elapsed time returned here goes to the animals, storm and landscape.
export function walkStep(ctx,seconds,input,bob,pace) {
  const {player,world,sword,ring,wonders}=ctx;
  const dt=sword.timeStep(seconds);
  if(ctx.bites?.captured) player.vx=player.vz=0;
  else {
    // Arrow keys turn here. Mouse and touch turn as their events arrive.
    const [side,forward]=input.move(seconds);
    if(!ring.locked) {
      if(player.debugFlight) {
        const rise=input.held('KeyE')-input.held('KeyQ');
        const boost=input.held('ShiftLeft') || input.held('ShiftRight');
        fly(world,player,side,forward,rise,boost,seconds);
      } else wonders.move(player,side*pace,forward*pace,dt,sword.attacking,bob);
    }
  }
  // Detect entry after the step and before any attack in this same tick.
  ring.update(seconds);
  return dt*ring.rate;
}
