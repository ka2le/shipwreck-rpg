import { CatmullRomCurve3, Vector3 } from 'three';
import { PLACES, LAKE, TRAILS } from '../valley-sword-01/environment/valley/geography.js';
import { clamp } from '../../shared/walk.js';
import { lane, levels } from './levels.js';

export { levels };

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

export const turns=levels[0].turns;

export const presets = {
  gentle:{ mode:'gentle', speed:10, duration:4, grace:4, hidden:false, crashes:false, lives:3 },
  breezy:{ mode:'breezy', speed:14, duration:.85, grace:0, hidden:true, crashes:false, lives:3 },
  speedy:{ mode:'speedy', speed:19, duration:.45, grace:0, hidden:true, crashes:true, lives:3 },
  turbo:{ mode:'turbo', speed:22, duration:.6, grace:0, hidden:false, crashes:false, lives:3 }
};
export const wait = 4;
export const waitsForPilot=settings=>settings.grace===wait && !settings.hidden && !settings.crashes;
// Sliders use hundredths of a second. Round once so the displayed deadline
// and the last accepted input agree even for sums like 0.1 + 0.35.
export const turnTime=({duration,grace})=>Math.round((duration+grace)*100)/100;
const expired=(settings,elapsed)=>!waitsForPilot(settings) && elapsed>=turnTime(settings);
export const impactTime=1.1;
const approach = 22;
const hold = 9;
const nose=1.5;
const reach=24;

// A manual adjustment changes the controls immediately. The route and its
// tally are fixed at takeoff, even if a different animal is picked in pause.
export const courseTurns=(level,mode='gentle')=>mode==='gentle' ? level.turns : level.longTurns;
export function newFlight(settings={}) {
  const level=levels.find(l=>l.id===settings.level) ?? levels[0];
  const {mode='gentle'}=settings;
  return {
    level:level.id, turns:courseTurns(level,mode), length:mode==='gentle' ? length : length*2,
    distance:0, index:0,
    time:0, retry:0, firstTries:0, retried:false, prompt:false,
    caught:[], // one entry per star so far, true when it took a single try
    turnAt:null, bank:null, landing:null, hidden:!!settings.hidden,
    missed:false, crash:0, fails:0, fatal:false, over:false,
  };
}

export function steer(f, dir, settings=f, elapsed) {
  const gate=f.turns[f.index];
  if (!gate || f.crash || f.over || f.retry || f.missed || f.turnAt!==null) return false;
  const to=lane(dir,gate.kind);
  if (!to || (!settings.hidden && (!f.prompt || gate.dir!==dir))) return false;
  if (!settings.hidden && elapsed!==undefined && (elapsed<0 || expired(settings,elapsed))) return false;
  const from=offset(f);
  if (settings.hidden) {
    // Measure the actual travel from here, including a half-finished bank.
    // A reversal across the whole trail takes twice as long as a first turn.
    const span=Math.max(.32,Math.hypot(to.x-from.x,to.y-from.y)/4.8);
    f.bank={from,to,span,age:0,start:f.distance};
  } else {
    f.turnAt=f.distance;
    f.bank={from,to,span:Math.min(10,gate.s-f.distance)};
  }
  f.prompt=false;
  return true;
}

function pass(f,landing) {
  f.landing=landing;
  f.bank=null;
  f.turnAt=null;
  f.caught.push(!f.retried);
  if (!f.retried) f.firstTries++;
  f.retried=false;
  f.index++;
  f.time=0;
}

function miss(f,settings) {
  f.retried=true;
  f.time=0;
  if (settings.crashes) {
    f.fails++;
    f.fatal=f.fails>=(settings.lives??1);
    f.crash=impactTime;
  } else {
    f.retry=.8;
  }
}

function recover(f,gate,dt) {
  f.retry=Math.max(0,f.retry-dt);
  f.crash=Math.max(0,f.crash-dt);
  if (f.retry || f.crash) return;
  if (f.fatal) {
    f.over=true;
    return;
  }
  // A missed arrow can retry where it hovered. After an impact, give
  // the riders the full approach again without taking back their stars.
  if (f.distance>=gate.s-nose) f.distance=gate.s-approach;
  f.bank=null;
  f.missed=false;
}

function flyThrough(f,gate,settings,dt) {
  // No hovering in free flight. Slow the approach only enough to allow
  // the selected reaction time plus a bank from the middle of the trail.
  const {speed}=settings;
  const gap=gate.s-f.distance;
  const cruise=Math.min(dt,Math.max(0,gap-approach)/speed);
  const budget=turnTime(settings)+.6;
  const rate=f.missed ? speed : Math.min(speed,(approach-nose)/budget);
  const toContact=(gap-nose-cruise*speed)/rate;
  const fly=Math.min(dt-cruise,toContact);
  if (f.bank) f.bank.age+=cruise+fly;
  if (fly<toContact) {
    f.distance+=cruise*speed+fly*rate;
    return;
  }
  f.distance=gate.s-nose;
  const p=offset(f);
  if (!f.missed && Math.hypot(p.x-gate.x,p.y-gate.y)<=.9) pass(f,p);
  else miss(f,settings);
}

export function advance(f,settings,dt,elapsed=f.time+dt) {
  if (f.over) return;
  const gate=f.turns[f.index];
  if (f.retry || f.crash) return recover(f,gate,dt);
  if (!gate || f.turnAt!==null) {
    f.distance=Math.min(f.length,f.distance+dt*settings.speed);
    if (gate && f.distance>=gate.s) pass(f,gate);
    return;
  }
  f.hidden=!!settings.hidden;
  if (f.hidden || f.missed) {
    f.prompt=false;
    return flyThrough(f,gate,settings,dt);
  }

  // With the arrow visible, reaction time is independent of speed.
  // A player can also switch the arrow back on during a bank.
  if (f.bank) f.bank.age+=dt;
  const gap=gate.s-f.distance;
  const brake=clamp((gap-hold)/6,0,1);
  f.distance+=Math.min(Math.max(0,gap-hold),dt*settings.speed*brake);
  if (gate.s-f.distance>approach) return;
  f.time=f.prompt ? elapsed : 0;
  f.prompt=true;
  if (waitsForPilot(settings)) f.time=Math.min(f.time,settings.duration);
  else if (expired(settings,f.time)) {
    f.prompt=false;
    if (settings.crashes) f.missed=true;
    else miss(f,settings);
  }
}

// The same position drives the riders, camera and free-flight collisions.
export function offset(f) {
  if (f.bank) {
    const {from,to,span,age,start}=f.bank;
    const manual=f.turnAt===null;
    const t=clamp((manual?age:f.distance-f.turnAt)/span,0,1);
    const slide=ease(t), drift=manual?ease((f.distance-start-reach)/8):0;
    const dx=to.x-from.x, dy=to.y-from.y;
    const roll=Math.sin(Math.PI*t);
    const x=(from.x+dx*slide)*(1-drift);
    let y=(from.y+dy*slide)*(1-drift);
    if (manual && f.level==='forest') {
      // Avoid diving into the ground or rising through the hull.
      if (f.distance<142) y=Math.max(y,-1-.55*ease((f.distance-130)/12));
      if (f.distance>=225 && f.distance<280) {
        const water=LAKE-at(f.distance).y;
        const clearance=clamp(y,water+.6,water+2.35);
        y+=ease((280-f.distance)/11)*(clearance-y);
      }
    }
    return {x,y,lean:clamp(-dx*.115,-.38,.38)*roll,pitch:dy*.08*roll};
  }
  if (!f.landing) return {x:0,y:0,lean:0,pitch:0};
  const gate=f.turns[f.index-1];
  const progress=clamp((f.distance-gate.s-1)/14,0,1);
  const slide=1-ease(progress), roll=-.6*Math.sin(Math.PI*progress);
  const {x,y}=f.landing;
  // Stay below the beams until the path itself has dipped.
  const height=gate.kind==='deck' ? Math.min(0,LAKE+1.55-at(f.distance).y)*(1-ease((f.distance-gate.s)/15)) : y*slide;
  return {x:x*slide,y:height,lean:-x*.115*roll,pitch:y*.08*roll};
}
