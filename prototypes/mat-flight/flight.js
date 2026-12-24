import { CatmullRomCurve3, Vector3 } from 'three';
import { PLACES, LAKE, TRAILS } from '../valley-sword-01/environment/valley/geography.js';
import { clamp } from '../../shared/walk.js';

// Skim the winter trail past the spring and through the Elder. Keep the
// ship's original approach, so the mat still fits under its broken beams.
const winter = TRAILS.find(t => t.id === 'winter-way').pts;
const hull = PLACES.hull;
const leg = (i,y) => new Vector3(winter[i][0],y,winter[i][1]);
const beam = (s,y) => new Vector3(hull.x + hull.dx*s,LAKE+y,hull.z + hull.dz*s);
const path = new CatmullRomCurve3([
  new Vector3(178,-87.95,-321), leg(5,-88.2), leg(4,-87.75), leg(3,-86.25),
  leg(2,-87.3), leg(1,-87.75), new Vector3(19,-86.65,-350), new Vector3(17,-87.45,-365),
  new Vector3(30,-89.1,-383), beam(-26,3.8), beam(-18,3.8), beam(-8,1.55),
  beam(16,1.55), beam(24,1.85), new Vector3(87,-89,-442),
  new Vector3(89,-88.25,-463), new Vector3(77,-88.8,-486),
  new Vector3(59,-88.6,-508), new Vector3(53,-87,-530)
]);
path.arcLengthDivisions = 1400;
export const length = path.getLength();
export const at = distance => path.getPointAt(clamp(distance/length,0,1));
export const ease = x => { x = clamp(x,0,1); return x*x*(3-2*x); };
export function heading(distance) {
  distance=clamp(distance,0,length);
  const d = at(distance + 3).sub(at(distance - 3));
  return Math.atan2(-d.x,-d.z);
}

// Offsets are measured across and above the route in the pilot's frame.
export const turns = [
  { s:34, dir:'Right', x:2.9, y:0, kind:'tree' },
  { s:72, dir:'Up', x:0, y:2.35, kind:'tree' },
  { s:110, dir:'Left', x:-2.9, y:0, kind:'tree' },
  { s:148, dir:'Down', x:0, y:-1.55, kind:'tree' },
  { s:225, dir:'Down', x:0, y:-2.25, kind:'deck' },
  { s:257, dir:'Left', x:-2.05, y:0, kind:'mast' },
  { s:304, dir:'Up', x:0, y:2.35, kind:'kites' },
  { s:349, dir:'Right', x:2.9, y:0, kind:'kites' },
];

export const presets = {
  gentle:{ speed:7, duration:4, grace:4 },
  breezy:{ speed:10, duration:2.5, grace:1 },
  speedy:{ speed:14, duration:1.5, grace:0.25 }
};
export const wait = 4;
const approach = 22;
const hold = 9;
export function newFlight() {
  return { distance:0, index:0, time:0, retry:0, firstTries:0, retried:false, turnAt:null, prompt:false };
}
export function steer(flight, dir) {
  if (!flight.prompt || turns[flight.index].dir !== dir) return false;
  flight.turnAt = flight.distance;
  flight.prompt = false;
  return true;
}

// Reaction time is independent of flight speed. The mat eases to a safe
// hover before the obstacle, even on the fastest setting.
export function advance(f, settings, dt) {
  const gate = turns[f.index];
  if (!gate || f.turnAt !== null) {
    f.distance = Math.min(length, f.distance + dt*settings.speed);
    if (gate && f.distance >= gate.s) {
      if (!f.retried) f.firstTries++;
      f.retried = false;
      f.index++;
      f.turnAt = null;
      f.time = 0;
    }
    return;
  }
  const gap = gate.s - f.distance;
  const brake = clamp((gap-hold)/6,0,1);
  f.distance = Math.min(gate.s-hold, f.distance + dt*settings.speed*brake);
  if (gate.s-f.distance > approach) return;
  if (f.retry > 0) {
    f.retry = Math.max(0, f.retry - dt);
    return;
  }
  if (f.prompt) f.time += dt;
  f.prompt = true;
  if (settings.grace < wait && f.time >= settings.duration + settings.grace) {
    f.time = 0;
    f.prompt = false;
    f.retried = true;
    f.retry = .8;
  }
}

// The riders bank into the chosen opening, pass through its centre and
// settle back onto the trail. Under the deck they stay low until it clears.
export function offset(f) {
  const entering = f.turnAt !== null;
  const gate = turns[f.index - (entering ? 0 : 1)];
  if (!gate) return { x:0, y:0, lean:0, pitch:0 };
  const run = entering ? Math.min(10, gate.s-f.turnAt) : 14;
  const progress = entering ? (f.distance-f.turnAt)/run : (f.distance-gate.s-1)/run;
  const slide = entering ? ease(progress) : 1-ease(progress);
  const roll = Math.sin(Math.PI*clamp(progress,0,1)) * (entering ? 1 : -.6);
  let y = gate.y * slide;
  if (gate.kind === 'deck' && !entering) y = Math.min(0, LAKE+1.55-at(f.distance).y) * (1-ease((f.distance-gate.s)/15));
  return { x:gate.x*slide, y, lean:-gate.x*.115*roll, pitch:gate.y*.08*roll };
}
