import {clamp, smooth} from '../../../prototypes/valley-01/util.js';
import {growYew} from './yew.js';
import {growRoots} from './roots.js';
import {strength} from '../might.js';


export function createEncounter(ctx, site) {
  const wild = ctx.fullWorld, {damage} = strength(ctx,site,{damage:24});
  const loadTime = wild ? .07 : .2, warning = wild ? .56 : .93, snap = wild ? .19 : .255, restTime = wild ? 4.5 : 11;
  const tree = growYew(site, ctx.quality, ctx.graft);
  const {pad, arms, animate, litter} = growRoots(tree,ctx.quality==='phone');
  const player = ctx.player, c = Math.cos(site.yaw), s = Math.sin(site.yaw);
  const obstacles = [{x:site.x,z:site.z,bodyRadius:1.13}];
  const targets = arms.map((_,i)=>({
    id:site.id+(i ? '-right' : '-left'), kind:'claspwood', bodyRadius:0,
    radius:.205, hp:1, maxHp:1, x:site.x, y:0, z:site.z, hit
  }));
  let state, age, time, pressure, lift, curl, aim, latched, loading, contacts, result;
  let dropLift, dropCurl, disturbed;
  const exposed = ()=>state==='windup' || state==='lunge';

  function enter(next) {
    state = next;
    age = 0;
    for (const [i,t] of targets.entries()) {
      // Only one root voices the warning and the snap.
      t.state = i && exposed() ? 'raised' : next;
      t.engaged = exposed() || next==='clasp';
    }
    dropLift = lift;
    dropCurl = curl;
  }

  function hit() {
    if (!ctx.hostile() || !exposed()) return 'miss';
    result = 'cut';
    enter('release');
    return 'hit';
  }

  function pose(recoil) {
    animate(time,pressure,lift,curl,aim,recoil);
    litter.update(time-disturbed);
    for (let i=0; i<arms.length; i++) {
      const t = targets[i], p = arms[i].pts[Math.round(7+19*lift-6*curl)];
      t.x = site.x+c*p.x+s*p.z;
      t.y = tree.parent.position.y+p.y;
      t.z = site.z-s*p.x+c*p.z;
    }
  }

  function reset() {
    time = loading = pressure = lift = curl = contacts = 0;
    disturbed = -2;
    aim = 2;
    latched = false;
    result = null;
    targets.forEach(t=>{ t.hp = t.maxHp; });
    enter('rest');
    pose(0);
  }

  function update(dt) {
    age += dt;
    time += dt;
    const dx = player.x-site.x, dz = player.z-site.z;
    const x = c*dx-s*dz, z = s*dx+c*dz;
    const near = dx*dx+dz*dz < 13*13;
    tree.details.visible = dx*dx+dz*dz < (13*(ctx.sight ?? 1))**2;
    if (!near && state==='rest') {
      latched = false;
      loading = pressure = 0;
      return;
    }
    const pressed = !!pad.touches(x,z,true);
    const enabled = ctx.hostile() && targets.every(t=>t.hp>0);
    pressure += ((pressed ? 1 : 0)-pressure)*(1-Math.exp(-dt*17));
    if (!enabled && (exposed() || state==='clasp')) enter('release');

    let recoil = 0;
    if (state==='rest') {
      // Only a sustained step directly on this feeder counts. Sidesteps
      // and the broad old roots elsewhere under the crown are safe.
      if (!pressed && (z>3 || z<.89 || Math.abs(x)>.89)) latched = false;
      loading = enabled && pressed && !latched ? loading+dt : 0;
      if (loading>=loadTime && ctx.clearPath(player.x,player.z,site.x,site.z)) {
        disturbed = time;
        aim = clamp(z,1.43,2.57);
        loading = 0;
        latched = true;
        result = null;
        enter('windup');
      }
    } else if (state==='windup') {
      lift = smooth(0,Math.min(.64,warning*.9),age);
      if (age>=warning) enter('lunge');
    } else if (state==='lunge') {
      curl = smooth(0,snap,age);
    } else if (state==='clasp') {
      curl = Math.min(1,dropCurl+age*4);
      if (age>.45) enter('release');
    } else if (state==='release') {
      const cut = result==='cut', pace = cut ? .61 : 1.15;
      lift = dropLift*smooth(pace,0,age);
      curl = dropCurl*smooth(pace,0,age);
      if (cut) recoil = Math.sin(Math.PI*smooth(0,.3,age));
      if (age>=pace) enter('recover');
    } else if (state==='recover' && age>=restTime) {
      enter('rest');
    }
    pose(recoil);
    if (state!=='lunge') return;
    // A hit can only happen along the currently rendered moving roots.
    // Leaving the strip after the tell wastes the entire contraction.
    const left = arms[0].touches(x,z);
    const point = left || arms[1].touches(x,z);
    if (point) {
      result = ctx.hurt({source:targets[left ? 0 : 1], kind:'clasp',
        x:site.x+c*point.x+s*point.z, z:site.z-s*point.x+c*point.z,
        damage, knockback:1.25, snare:wild ? 1 : .65});
      if (result==='hit') contacts++;
      enter(result==='hit' ? 'clasp' : 'release');
    } else if (age>=snap) {
      result = 'miss';
      enter('release');
    }
  }

  reset();
  return {root:tree.root,ready:tree.ready,targets,obstacles,reset,update,dispose:litter.dispose,
    state:()=>({state,age,pressure,ready:state==='rest' && !latched,result,contacts})};
}
