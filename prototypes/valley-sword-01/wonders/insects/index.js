import { population } from './population.js';

const species=import.meta.glob('./species/*.js',{eager:true,import:'species'});

export function create(ctx) {
  return population(ctx,Object.values(species));
}
