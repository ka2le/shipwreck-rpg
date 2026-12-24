// The spring's course in plan and section. The rock is cut to it and the water is laid along it, so the
// two always agree. The fall leaves its lip level and drops under gravity, which puts the plunge where
// the first walk had it.
import { lerp, smooth, clamp } from '../../../prototypes/valley-01/util.js';
import { waterY } from './terrain.js';

export const G = 9.81;
export const spring = {
  x: 16.05, source: -53.3, lip: -49.35, y: waterY + 5.42, // the lip, 5.4 m above the pool
  speed: 2.12, // metres a second over the lip
};
export const plunge = { x: 16.02, z: -47.06 };

export const courseX = z => spring.x + .2 * Math.sin((z - spring.lip) * 1.15) * smooth(spring.lip, spring.lip - 1, z);
export const courseHalf = z => lerp(.9, .58, smooth(spring.lip, spring.source, z));
// Bed of the channel behind the lip, then the underside of the falling sheet in front of it.
export const courseFloor = z => {
  const back = spring.lip - z, t = Math.max(0, -back) / spring.speed;
  return spring.y + .075 * Math.max(0, back) - .5 * G * t * t;
};
// How far a point lies inside the space the water needs, negative within it.
export function courseSpace(x, y, z) {
  const w = courseHalf(z) + .17, u = (x - courseX(z)) / w, ahead = clamp((z - spring.lip) / .4, 0, 1);
  const floor = courseFloor(z) + .3 * u * u * (1 - ahead) - .2 * ahead;
  return Math.max((Math.abs(u) - 1) * w, floor - y, z + 46.7, spring.source - .55 - z);
}
// The sill that carries the channel as far as the lip, whatever the joints around it have done.
export function courseSill(x, y, z) {
  return Math.max(Math.abs(x - spring.x) - 1.2, z - spring.lip - .05, spring.source - z, y - courseFloor(z) - .34, waterY + 4.15 - y);
}
