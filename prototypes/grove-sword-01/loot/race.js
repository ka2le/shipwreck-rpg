import { Vector3, Quaternion } from 'three';
import { Rand } from '../../valley-01/util.js';

const scale = 3.35;
export const coin = new Vector3(.197, .022, .159); // Ship coin centre at the authored pinch.
export const fallTime = 1.12;
const types = ['Ship coin', 'Pearl brooch', 'Ship coin', 'Sea-glass brooch'];
const up = new Vector3(0, 1, 0);
const distance = (a,b) => Math.hypot(a.x-b.x, a.z-b.z);

// Find a piece of trail in sight that fits both the prize and the burrow.
// Align the rig to the soil and work back from the fingers to its origin.
function landing(ctx, random, first, previous, peek) {
  const { player:p, terrain, height, constrain, clearPath, targets, carrion } = ctx;
  const speed = Math.hypot(p.vx,p.vz);
  const range = (first ? 3.32 : random.range(3.55,5.75)) + Math.min(3.5,speed*.73);
  // Keep the first fall clear of the blade in narrow portrait views.
  const bias = first ? -.022 : random.range(ctx.touch ? -.035 : -.17,.17);
  function free(x,z) {
    const q = constrain(x,z);
    return Math.hypot(q.x-x,q.z-z)<.03 && terrain.pond(x,z)>1.09 &&
      Math.hypot(x+12,z+60)>4.1 &&
      !carrion.some(a=>Math.hypot(x-a.x,z-a.z)<1.17) &&
      !targets.some(a=>a.hp && Math.hypot(x-a.x,z-a.z)<1.25);
  }
  for(let i=0;i<30;i++) {
    const a = p.yaw + bias + (i ? random.range(-1,1)*(.13+.029*i) : 0);
    const d = i ? Math.max(2.6,range+random.range(-1.3,1.3)) : range;
    const x = p.x-d*Math.sin(a), z = p.z-d*Math.cos(a);
    if(terrain.pathDist(x,z)>(i<14 ? .63 : 1.16) || !free(x,z) ||
       previous && Math.hypot(previous.x-x,previous.z-z)<.85 ||
       !clearPath(p.x,p.z,x,z)) continue;
    const normal = terrain.normal(x,z);
    if(normal.y<.89) continue;
    const yaw = new Quaternion().setFromAxisAngle(up,a+random.range(-.16,.19)-(first ? .18 : 0));
    const rotation = new Quaternion().setFromUnitVectors(up,normal).multiply(yaw);
    const y = height(x,z)+.014;
    const foot = new Vector3(x,y,z);
    if(!peek) {
      // Fit the contact plane through the rim of the coin, the planted
      // hand and the chest. The trail is uneven even over a single reach.
      const offset = (u,v)=>new Vector3(u-coin.x,0,v-coin.z).multiplyScalar(scale).applyQuaternion(rotation);
      const belly = offset(0,0), brace = offset(-.08,.145);
      for(const v of [belly,brace]) v.y = height(x+v.x,z+v.z)+.014-y;
      normal.crossVectors(belly,brace).normalize();
      if(normal.y<.89) continue;
      rotation.setFromUnitVectors(up,normal).multiply(yaw);
      foot.add(offset(0,0));
      if(!free(foot.x,foot.z) || Math.abs(foot.y-height(foot.x,foot.z))>.06) continue;
    }
    return { x,y,z, site:{...foot,rotation,scale} };
  }
}

// One physical item, one irreversible claim. A race is resolved at the
// closing of the fingers. Reaching it before then can provoke a swipe.
export function createRace(ctx, cue=()=>{}) {
  const p = ctx.player;
  let random, stats, item, mole, nextDrop, nextPeek, previous;
  function reset() {
    random = Rand(701);
    stats = {elapsed:0,drops:0,collected:0,stolen:0,peeks:0,slashes:0,hits:0};
    item = mole = previous = null;
    nextDrop = .95;
    nextPeek = Infinity;
  }
  function enter(phase) {
    mole.phase = phase;
    mole.age = 0;
  }
  function appear(site, peek) {
    mole = {...site,life:0,peek};
    enter('emerge');
    cue('dig',mole);
  }
  function claim(owner) {
    if(item.owner) return;
    item.owner = owner;
    item.phase = owner==='player' ? 'collected' : 'carried';
    item.sinceClaim = 0;
    if(owner==='player') {
      stats.collected++;
      if(mole) {
        mole.start = mole.life;
        if(mole.life>.16) {
          enter('slash');
          stats.slashes++;
        } else enter('burrow');
      }
    } else {
      stats.stolen++;
      enter('carry');
    }
    cue(owner,item,stats.collected);
    nextPeek = stats.elapsed+random.range(1.95,2.85);
  }
  function update(dt) {
    if(dt<=0 || p.hp<=0) return;
    const now = stats.elapsed += dt;
    if(!item && !mole) {
      if(now>=nextDrop) {
        const spot = landing(ctx,random,!stats.drops,previous,false);
        if(!spot) { nextDrop = now+.55; return; }
        const id = ++stats.drops, quick = id%3===2;
        item = {...spot,id,age:0,name:types[(id-1)%types.length],phase:'falling',owner:null,
          quick,wait:id===1 ? 3.35 : quick ? random.range(1.9,2.7) : random.range(3.05,4.6)};
        previous = spot;
        nextDrop = now+random.range(9.4,12.3);
        nextPeek = Infinity;
        cue('fall',item);
      } else if(now>=nextPeek && now<nextDrop-1.6) {
        const spot = landing(ctx,random,false,previous,true);
        if(!spot) { nextPeek = now+.5; return; }
        stats.peeks++;
        appear(spot.site,true);
        nextPeek = Infinity;
      }
    }
    if(item) {
      item.age += dt;
      if(item.owner) {
        item.sinceClaim += dt;
        if(item.owner==='player' && item.sinceClaim>.3) item = null;
      } else {
        const d = distance(p,item);
        if(item.phase==='falling' && item.age>=fallTime) {
          item.phase = 'landed';
          cue('land',item);
        }
        // On some falls a mole hears the descending object and races
        // footsteps to the spot. Hanging back still lets it get there.
        if(!mole && (item.age>=fallTime+item.wait || (item.quick && item.age>.53 && d<3.75))) {
          appear(item.site,false);
        }
        if(item.age>=fallTime+.08 && d<1.05 && ctx.clearPath(p.x,p.z,item.x,item.z)) claim('player');
      }
    }
    if(!mole) return;
    mole.life += dt;
    const t = mole.age += dt;
    switch(mole.phase) {
      case 'emerge':
      case 'peek':
        if(mole.peek && (distance(p,mole)<2.05 || mole.life>1.42)) {
          mole.start = mole.life;
          enter('burrow');
        } else if(mole.phase==='emerge' && t>=.57) enter(mole.peek ? 'peek' : 'reach');
        break;
      case 'reach':
        if(t>=.52) claim('mole');
        break;
      case 'slash':
        if(t>=.53) enter('burrow');
        break;
      case 'carry':
        if(t>=.49) enter('burrow');
        break;
      case 'burrow':
        if(t>=.79) {
          if(item?.owner==='mole') item = null;
          mole = null;
        }
    }
  }
  function contact() {
    if(mole?.phase!=='slash' || mole.spent) return;
    mole.spent = true;
    const {x,y,z} = mole;
    if(ctx.hurt({source:'mole',kind:'slash',x,y:y+.42,z,damage:12,knockback:3.7})==='hit') stats.hits++;
  }
  function state() {
    return {...stats,item:item && {...item,site:undefined},mole:mole && {...mole,rotation:undefined}};
  }
  reset();
  return {reset,update,contact,state,get mole(){return mole;},get item(){return item;}};
}
