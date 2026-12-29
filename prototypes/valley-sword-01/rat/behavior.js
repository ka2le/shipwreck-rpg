import { MathUtils } from 'three';
import { strength } from '../../../game/wildlife/might.js';
import { noticesWalker } from '../../../game/wildlife/pursuit.js';
import { onSwordTrail } from '../realms.js';

const { clamp, damp } = MathUtils;
const { sin, cos, atan2, hypot, min, max } = Math;
const notice = 10.2, chase = 7.85, windup = .46;
// Farther out they commit later, aim ahead of whoever runs and give the next one its turn sooner.
const young = { still:.16, ahead:.21, reach:5.25, wide:.57 }, seasoned = { still:.11, ahead:.36, reach:5.9, wide:.7 };
// Whoever has fresh fish minds little else. How near one may come, how far a rat runs for it and the seconds it
// needs to pick it clean.
const wary = 4.6, errand = 26, feast = 8;
const distance = (a,b) => hypot(a.x-b.x,a.z-b.z);
const bearing = (a,b) => atan2(b.x-a.x,b.z-a.z);
const angle = a => atan2(sin(a),cos(a));

// All directions here follow the sculpt. Its nose is local +Z, yaw turns to +X.
export function createHunt(ctx, home) {
  const { player, height, constrain, targets, carrion } = ctx;
  let relay, power, skill;
  let seed;
  const target = {id:home.id, kind:'rat', radius:.48, maxHp:48, hit,
    get lockIn() { return windup-skill.still-motion.age; }};
  const motion = { target, update, reset, listen };
  let firstMeal, meal, flank, flights, locked, reach, spent, flightTime, vx, vz, slide, scout, post, nearest, delay, via, detour, listening, spurned;

  function enter(state) {
    target.state = state;
    target.bodyRadius = state==='leap' || state==='dead' ? 0 : .28;
    motion.age = 0;
  }
  // What the sky dropped goes before old bones, one fish to each of them.
  function freshFish(from) {
    if (ctx.fullWorld && onSwordTrail(home)) return null;
    let best = Infinity, choice = null;
    for (const fish of carrion) {
      if (!fish.fallen || distance(fish,home)>(home.errand ?? errand) || distance(fish,player)<wary+1 || spurned.has(fish) ||
          fish.eater?.hp && fish.eater!==target && fish.eater.meal===fish) continue;
      if (ctx.fullWorld && onSwordTrail(fish)) continue;
      const score = distance(fish,from);
      if (score<best) {
        choice = fish;
        best = score;
      }
    }
    return choice;
  }
  // A trunk or a rock is in the way. Look for a gap beside it, first on the side it last went round.
  function around(face) {
    for (const turn of [.55,.95,1.4,1.9]) for (const side of [flank,-flank]) {
      const a = face+turn*side, x = target.x+2.4*sin(a), z = target.z+2.4*cos(a), p = constrain(x,z);
      if (hypot(p.x-x,p.z-z)>.1 || !ctx.clearPath?.(target.x,target.z,x,z)) continue;
      flank = side;
      detour = .7;
      return {x,z};
    }
    return null;
  }
  // Rats stay out of a bigger fight. In the first region they also leave the next pack to fight on its own.
  const elsewhere = o => o.engaged && (o.kind==='rival' || o.kind==='vent' ||
    ctx.fullWorld && skill===young && o.kind==='rat' && o.denMeal!==target.denMeal);
  // They have learned to listen for the next meal.
  function listen(dt) {
    if (target.engaged || !target.hp || meal?.fallen || (listening-=dt)>0) return;
    listening = .35+.55*Math.abs(sin(seed+motion.time));
    const fish = freshFish(target);
    if (fish) forage(fish);
  }
  function chooseMeal(from) {
    if (meal?.fallen && !spurned.has(meal) && carrion.includes(meal)) return meal;
    return freshFish(from) ?? oldMeal(from);
  }
  function oldMeal(from) {
    // Littermates follow the same scent to the food nearest their den.
    let best = Infinity, choice = null;
    for (const pile of carrion) {
      if (pile.fallen || distance(pile,home)>9) continue;
      const score = distance(pile,from);
      if (score<best) {
        choice = pile;
        best = score;
      }
    }
    return choice;
  }
  function forage(to=chooseMeal(target)) {
    target.engaged = false;
    target.meal = meal = to;
    // What it guards, and what it returns to after a chase.
    post = home.camp || firstMeal || home;
    if (to?.fallen) (post = to).eater = target;
    nearest = Infinity;
    delay = 0;
    via = null;
    enter('forage');
  }
  function reset() {
    // A camp's rigs move on to other packs, so their strength comes with the place.
    const level = home.level ?? 1;
    power = strength(ctx,{kind:'rat',level},{hp:48,damage:22});
    skill = level>1 ? seasoned : young;
    relay = ctx.fullWorld ? (level>1 ? .58 : home.camp ? .77 : .94) : 1.07;
    target.maxHp = power.hp;
    seed = home.x * 17.31 + home.z * 11.07;
    meal = null;
    listening = 0;
    spurned = new WeakSet();
    firstMeal = home.camp ? home.camp.meal : oldMeal(home);
    target.id = home.id;
    target.denMeal = home.camp ?? firstMeal;
    flights = vx = vz = slide = 0;
    flank = sin(seed) < 0 ? -1 : 1;
    Object.assign(target,{x:home.x,z:home.z,y:height(home.x,home.z)+.24,hp:home.hp ?? target.maxHp,rest:0});
    forage(firstMeal);
    if (!target.hp) enter('dead');
    Object.assign(motion,{yaw:meal ? bearing(home,meal) : 0, speed:0, turn:0, lift:0,
      time:Math.abs(seed%5), flinch:0, side:1, phase:0, ground:target.y-.24});
  }

  const committed = () => target.state==='windup' && motion.age>=windup-skill.still;

  function hit({kind,damage,knockback,dx,dz,side,heavy,glancing}) {
    if (!target.hp) return 'miss';
    const alert=target.engaged;
    target.hp = max(0,target.hp-damage);
    target.engaged = target.hp > 0;
    motion.side = Math.sign(side) || 1;
    motion.flinch = 1;
    // A light punch into an incoming rat checks its momentum. It drops
    // near the hand, while an uppercut still throws it clear.
    const jab = ctx.fullWorld && kind==='fist' && !heavy && !glancing;
    const carry = jab && target.state==='leap' && !spent ? .25 : 0;
    vx = dx*knockback + carry*vx;
    vz = dz*knockback + carry*vz;
    // Once it plants for takeoff, a jab can break the spring. Earlier
    // punches make it flinch while it can still adjust its aim.
    if (!target.hp) enter('dead');
    else if (!glancing && (heavy || target.state==='leap' || target.state==='charge' || jab && committed())) enter('reel');
    else if (!alert) enter('alert');
    return 'hit';
  }

  function update(dt) {
    const t = target;
    if(ctx.ring?.safe && t.hp && t.engaged) {
      spent=true;
      vx=vz=0;
      forage();
    }
    if(!dt) return;
    const d = distance(t,player);
    const ox=t.x, oz=t.z, yaw=motion.yaw;
    let face=yaw, tx=0, tz=0;
    motion.age += dt;
    motion.time += dt;
    t.rest = max(0,t.rest-dt);
    motion.flinch = max(0,motion.flinch-dt*3.8);

    if (t.hp && t.state!=='leap') {
      // Protect the fish. Break pursuit before the next fight and require
      // a fresh approach to the meal to wake the pack again.
      if (!t.engaged && meal && !carrion.includes(meal)) forage();
      else listen(dt);
      const range = distance(player,post), busy = home.wary || meal?.fallen, close = meal?.fallen && t.state==='forage' ? 2.2 : wary;
      const outside=ctx.fullWorld && home.camp;
      const hear=outside ? (ctx.tracks?.noise??0) : 0;
      const called=outside && !t.engaged && targets.some(o=>o.denMeal===t.denMeal && o.engaged && o.hp);
      // A pack hears its first scout. Others can join from the far side of
      // the meal, but need their own clear approach before taking off.
      const limit=outside ? 19 : home.camp ? 13 : 11.5;
      if (t.engaged && (!player.hp || d>(outside?24:17) || range>limit)) forage();
      else if (!ctx.ring?.safe && !t.engaged && player.hp && d<(called?limit:busy?close:notice+hear) && range<(called||busy?limit:(meal?8.9:notice)+hear) &&
          (called || noticesWalker(ctx,t,yaw) && (!home.camp || ctx.clearPath(t.x,t.z,player.x,player.z))) &&
          !targets.some(elsewhere)) {
        t.engaged = true;
        enter('alert');
      }
    }
    if (t.engaged) face = bearing(t,player);

    const age=motion.age;
    switch (t.state) {
      case 'forage': {
        const to = meal || home, gap = distance(t,to) - (meal ? .63 : 0);
        if (via && ((detour-=dt)<0 || distance(t,via)<.5)) via = null;
        face = bearing(t,via ?? to);
        const speed = min(6.1,max(0,via ? 1 : gap)*9);
        tx = sin(face)*speed; tz = cos(face)*speed;
        if (meal?.fallen && d<6.4 && gap>.4) {
          // It gives the walker a wide berth.
          const shy = 6.4-d, a = bearing(player,t);
          tx += shy*(1.6*sin(a)+1.1*flank*cos(face));
          tz += shy*(1.6*cos(a)-1.1*flank*sin(face));
        }
        if (gap < .125) enter(meal ? 'feed' : 'sniff');
        else if (gap<nearest-.2) {
          nearest = gap;
          delay = 0;
        } else if (meal?.fallen && (delay+=dt)>.3) {
          if (delay<4) via ??= around(face);
          else {
            // It lies where no way leads.
            spurned.add(meal);
            forage();
          }
        }
        break;
      }
      case 'feed':
        // Pull at the same old carcass from a new angle between mouthfuls.
        face = bearing(t,meal);
        if (meal.fallen) meal.left = max(0,meal.left-dt/feast);
        if (age > 2.2 + .55*sin(seed)) {
          flank *= -1;
          enter('circle');
        }
        break;
      case 'sniff':
        // Between falls a pack searches the banks, peeling away to inspect
        // fresh remains whenever a fish comes down near the den.
        if (home.camp && age>1.3+.64*sin(seed+flights)) {
          const to=chooseMeal(t);
          if (to) forage(to);
          else {
            const a=seed+2.4*++flights;
            scout=constrain(home.x+1.85*sin(a),home.z+1.85*cos(a));
            enter('scout');
          }
        }
        break;
      case 'scout':
        face=bearing(t,scout);
        tx=sin(face)*2.6; tz=cos(face)*2.6;
        if(distance(t,scout)<.29 || age>1.6) enter('sniff');
        break;
      case 'circle':
        face = bearing(t,meal);
        tx = cos(face)*flank*3.2;
        tz = -sin(face)*flank*3.2;
        if (age>.36) forage();
        break;
      case 'alert':
        if (age>.17) enter('charge');
        break;
      case 'charge': {
        if(ctx.fullWorld && ctx.clearPath && !ctx.clearPath(t.x,t.z,player.x,player.z)) {
          const point=ctx.tracks?.visibleFrom(t);
          if(point) face=bearing(t,point);
          else if(age>2.4) {forage(); break;}
          tx=sin(face)*chase*.76;
          tz=cos(face)*chase*.76;
          break;
        }
        // A single spring and a beat for the countercut. The others stalk
        // just outside the sword arc instead of crowding the landing.
        if (t.rest>0 && d<4.6) {
          // Spread along both flanks, closing back in as the first rat lands.
          const pace = clamp((d-3.12-min(.77,t.rest))*5,-4,5);
          tx = sin(face)*pace + cos(face)*flank*2.7;
          tz = cos(face)*pace - sin(face)*flank*2.7;
          break;
        }
        const stride = .155*sin(seed+motion.time*5);
        tx = sin(face+stride)*chase;
        tz = cos(face+stride)*chase;
        const fleeing = max(0,player.vx*sin(face)+player.vz*cos(face));
        if (!t.rest && d<=max(1.54,4.05-.58*fleeing) && Math.abs(angle(face-yaw))<.32) {
          // Keep the gap even if the player cuts this attacker down mid-leap.
          for (const other of targets) {
            if(other.kind==='rat' && other.denMeal===t.denMeal && other.hp) other.rest=relay;
          }
          enter('windup');
          tx=tz=0;
        }
        break;
      }
      case 'windup':
        // Lead a running target, then commit before takeoff.
        // There is no tracking after that. A sidestep leaves the strike line.
        if (!committed()) {
          const away = player.vx*sin(face)+player.vz*cos(face);
          const lead = away>0 ? .27 : min(skill.ahead,d/10);
          locked = atan2(player.x-t.x+player.vx*lead,player.z-t.z+player.vz*lead);
          reach = clamp(d-.63+away*(away>0 ? .58 : .17),.45,skill.reach);
          if (away>2) {
            tx=sin(face)*away*.58;
            tz=cos(face)*away*.58;
          }
        }
        face = locked;
        if (age >= windup) {
          enter('leap');
          flightTime = .32 + .035*reach;
          spent = false;
          motion.phase = 0;
          vx=sin(face)*reach/flightTime;
          vz=cos(face)*reach/flightTime;
        }
        break;
      case 'leap':
        face = locked;
        motion.phase = min(1,age/flightTime);
        motion.lift = 4*motion.phase*(1-motion.phase)*(reach<1 ? .84 : 1.09);
        break;
      case 'reel':
      case 'recover':
        if (age > (t.state==='recover' ? .56 : .41)) {
          flank *= -1;
          ++flights;
          enter('flank');
        }
        break;
      case 'flank': {
        const away = clamp((3.45-d)*3.1,-3,5);
        tx = -sin(face)*away + cos(face)*flank*4.2;
        tz = -cos(face)*away - sin(face)*flank*4.2;
        if (age > .38 + .07*sin(flights+seed) || d>4.6) enter('charge');
        break;
      }
    }

    if (t.state!=='leap') {
      motion.lift = max(0,motion.lift-dt*4.9);
      if (t.hp && t.state!=='windup') {
        for (const o of targets) {
          if (o===t || !o.hp || !o.bodyRadius) continue;
          const gap = distance(o,t);
          const room = t.engaged && o.engaged && o.kind==='rat' ? 1.85 : 1.1;
          if (gap<room) {
            const force = (room-gap)*8/max(gap,.001);
            tx+=(t.x-o.x)*force;
            tz+=(t.z-o.z)*force;
          }
        }
      }
      if (slide>0) {
        slide-=dt;
        const x=tx;
        tx=tx*.25 + tz*flank;
        tz=tz*.25 - x*flank;
      }
      const rate = t.state==='windup' ? 23 : motion.flinch ? 8 : 15;
      vx=damp(vx,tx,rate,dt);
      vz=damp(vz,tz,rate,dt);
    }
    // A body already in the player's path gives way. Keep even a close
    // pounce in front of the camera instead of crossing through the eye.
    let x = ox + vx*dt, z = oz + vz*dt;
    const gap = hypot(x-player.x,z-player.z), room = t.state==='leap' ? .79 : 1.08;
    if (t.hp && gap<room) {
      x=player.x + room*(x-player.x)/(gap||1);
      z=player.z + room*(z-player.z)/(gap||1);
    }
    const p = constrain(x,z,ox,oz);
    t.x=p.x; t.z=p.z;
    motion.ground=height(p.x,p.z);
    const blocked = hypot(x-p.x,z-p.z) > .65*dt*hypot(vx,vz)+.001;
    if (blocked && t.state!=='leap') slide=.18;
    motion.turn = clamp(angle(face-yaw),-10*dt,10*dt);
    motion.yaw += motion.turn;
    motion.speed = hypot(t.x-ox,t.z-oz)/dt;
    t.y=motion.ground+motion.lift+.24;

    if (t.state==='leap') {
      const fx=sin(locked), fz=cos(locked);
      const dx=player.x-t.x, dz=player.z-t.z;
      // Judge contact at the snout, not the landing point. Only the
      // forward half of a leap can bite. Rebound on actual impact.
      if (blocked && !spent) {
        vx=vz=0;
        spent=true;
      }
      if (!spent && motion.phase>.12 && motion.phase<.95 && dx*fx+dz*fz>0 &&
          hypot(dx-.56*fx,dz-.56*fz)<skill.wide && Math.abs(player.y-t.y-.63)<.91) {
        spent=true;
        ctx.hurt({source:t.id, x:t.x, y:t.y, z:t.z, kind:'bite', damage:power.damage, knockback:4.5});
        vx=-fx*1.95; vz=-fz*1.95;
      }
      if (motion.phase===1) {
        vx*=.3; vz*=.3;
        enter('recover');
      }
    }
  }

  reset();
  return motion;
}
