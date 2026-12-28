import { walkWind } from './current.js';
import { fallingLeaves } from './leaves.js';

export function create(ctx) {
  const wind=walkWind(ctx);
  const {move,update,jump,reset,outside,flight}=wind;
  return {move,update,jump,reset,outside,flight,...fallingLeaves(ctx,wind),state:()=>wind.report(ctx.player)};
}
