import { Group } from 'three';
import { createRat } from '../rat/index.js';
import { createRivals } from '../rivals/index.js';
import { createVent } from '../vent/index.js';
import { createCarrion } from '../carrion/index.js';
import { ranges, settle } from './ranges.js';
import { residents } from './residents.js';
import { stoneGrazers } from './stone-grazers.js';
import { CROWD, sightFor } from './sight.js';
import { arrive } from '../../../game/wildlife/arrive.js';

function cinders(ctx,site,eye) {
  const camp={...site,...eye};
  const pack=createRivals(ctx,camp);
  return {...pack,place(next) {
    Object.assign(camp,next);
    pack.reset();
  }};
}

function scavengers(ctx,ratAt,eye) {
  const root=new Group(), rats=[], targets=[];
  let meal,carcass;
  function place(site) {
    if(site.fish) {
      meal={x:site.x,y:site.y,z:site.z};
      ctx.carrion.push(meal);
      carcass=createCarrion({...ctx,scene:root},[meal]);
    }
    const camp={x:site.x,z:site.z,meal};
    for(let i=0;i<site.size;i++) {
      const home={...site.homes[i],...eye,camp,id:site.id+'-'+(i+1),level:site.level,hp:site.hp?.[i]};
      if(!rats[i]) {
        const spawn=ratAt(home.id,{...home,y:ctx.height(home.x,home.z)});
        root.add(spawn.root);
        Object.assign(spawn,home);
        rats.push({spawn,actor:createRat(ctx,spawn)});
      } else {
        const {spawn,actor}=rats[i];
        if(!spawn.root.parent) root.add(spawn.root);
        Object.assign(spawn,home);
        actor.reset();
      }
      targets.push(rats[i].actor.target);
    }
    for(const {spawn} of rats.slice(site.size)) spawn.root.removeFromParent();
  }
  function leave() {
    if(carcass) {
      carcass.dispose();
      const i=ctx.carrion.indexOf(meal);
      if(i>=0) ctx.carrion.splice(i,1);
      meal=carcass=null;
    }
    targets.length=0;
  }
  return {
    root,targets,place,leave,
    update(dt) {
      carcass?.update(dt);
      for(let i=0;i<targets.length;i++) rats[i].actor.update(dt);
    },
    state:()=>({members:targets.map((_,i)=>rats[i].actor.state()),meal:carcass?.state()[0]}),
    dispose(){ leave(); for(const {actor} of rats) actor.dispose(); }
  };
}

async function guardian(ctx,site,nestAt,eye) {
  const root=new Group();
  const den=Object.assign(await nestAt(site),eye,{regional:true});
  root.add(den.root,den.clutch);
  const guard=createVent(ctx,den);
  return {
    root,targets:[guard.target],state:guard.state,update:guard.update,dispose:guard.dispose,
    place(next) {
      den.x=next.x; den.z=next.z; den.id=next.id; den.hp=next.hp; den.level=next.level;
      guard.reset();
    }
  };
}

// Reuse the combat rigs and restore each site's own survivors. Small grazers
// share a separate pool so several stones can be inhabited at the same time.
export function population(ctx,{load,ratAt,nestAt}) {
  const {scene,targets,player,obstacles,quality}=ctx;
  const sites=ranges(), memory=new Map(), slots=[];
  const snails=stoneGrazers(ctx,load), sight=sightFor(ctx), crowd=CROWD[quality] ?? CROWD.low;
  // A camp takes its place well before it can be seen.
  const around=Math.max(70,...Object.keys(crowd).map(kind=>sight[kind]+16),sight.vent+16);
  let ox=Infinity,oz=Infinity,disposed=false;
  const distance=site=>Math.hypot(site.x-player.x,site.z-player.z);
  async function prepare(site,slot) {
    const {kind}=site, eye={sight:sight[kind],steps:kind==='rats'?sight.small:sight.large};
    const rig=kind==='rats'?scavengers(ctx,ratAt,eye):
      kind==='cinder'?cinders(ctx,site,eye):
      kind==='vent'?await guardian(ctx,site,nestAt,eye):
      kind==='snails'?await snails.ledge(eye.sight):await residents(ctx,kind,load,eye);
    // Do not save an unloaded pack's temporary zero HP as a cleared fight.
    if(kind==='cinder') await ctx.cinderModel;
    await arrive(rig.root,ctx);
    if(disposed) return rig.dispose();
    slot.rig=rig;
    // Three updates bones even under an invisible group. Keep idle rigs
    // in the pool, off the scene, until a camp needs them.
    rig.root.removeFromParent();
  }
  function remove(list,entry) {
    const index=list.indexOf(entry);
    if(index>=0) list.splice(index,1);
  }
  function leave(slot,retry=false) {
    const {site,rig}=slot;
    if(!site) return;
    if(rig.targets) {
      const hp=rig.targets.map(t=>retry && t.hp?t.maxHp:t.hp);
      memory.set(site.id,hp);
      for(const t of rig.targets) remove(targets,t);
    }
    if(rig.obstacle) remove(obstacles,rig.obstacle);
    rig.leave?.();
    rig.root.removeFromParent();
    slot.site=null;
  }
  // Crossing the midpoint between two camps must not despawn a chase.
  // Keep that rig until the hunters have actually given up.
  const chasing=({site,rig})=>site && rig?.targets?.some(t=>t.hp && t.engaged) && distance(site)<28;
  function nearby() {
    ox=player.x; oz=player.z;
    for(const slot of slots) slot.next=null;
    if(oz>-48) return;
    const wanted=new Map();
    for(const point of sites) {
      if(Math.abs(point.x-ox)>around || Math.abs(point.z-oz)>around) continue;
      if(distance(point)>around) continue;
      if(!('spot' in point)) point.spot=settle(ctx.terrain,point);
      const site=point.spot;
      if(!site) continue;
      if(!wanted.has(site.kind)) wanted.set(site.kind,[]);
      wanted.get(site.kind).push(site);
    }
    for(const [kind,list] of wanted) {
      const mine=slots.filter(s=>s.kind===kind), most=crowd[kind] ?? 1;
      const chosen=list.sort((a,b)=>distance(a)-distance(b)).slice(0,most);
      while(mine.length<chosen.length) {
        const slot={kind,site:null,next:null};
        const site=chosen[mine.length];
        mine.push(slot); slots.push(slot);
        prepare(site,slot).catch(err=>ctx.fail(err,kind));
      }
      for(const slot of mine) if(chasing(slot) && !chosen.includes(slot.site)) chosen.splice(-1,1,slot.site);
      // Whoever already lives at one of them stays there. The free rigs settle the others.
      for(const slot of mine) if(chosen.includes(slot.site)) slot.next=slot.site;
      const free=mine.filter(s=>!s.next);
      for(const site of chosen) if(!mine.some(s=>s.next===site) && free.length) free.shift().next=site;
    }
  }
  function update(dt) {
    snails.update(dt);
    if((ox-player.x)**2+(oz-player.z)**2>2.25) nearby();
    for(const slot of slots) {
      const {rig,next}=slot;
      if(!rig) continue;
      if(slot.site!==next) {
        leave(slot);
        if(!next) continue;
        slot.site=next;
        scene.add(rig.root);
        rig.place({...next,hp:memory.get(next.id)});
        if(rig.targets) targets.push(...rig.targets);
        if(rig.obstacle) obstacles.push(rig.obstacle);
      }
      if(!slot.site) continue;
      // Far off, nobody can tell fifteen poses in a second from sixty.
      const d=distance(slot.site);
      slot.wait=(slot.wait ?? 0)+dt;
      if(dt && d>40 && slot.wait<(d>64 ? .065 : .03) && !rig.targets?.some(t=>t.engaged)) continue;
      rig.update(slot.wait,d);
      slot.wait=0;
    }
  }
  return {
    update,
    snails:snails.state,
    reset(retry) {
      for(const slot of slots) leave(slot,retry);
      if(!retry) memory.clear();
      ox=Infinity;
      update(0);
    },
    state() {
      const nearby=[];
      for(const {site,rig} of slots) {
        if(!site) continue;
        const {kind,id,x,y,z}=site;
        nearby.push({id,kind,x,y,z,distance:distance(site),...rig.state()});
      }
      return nearby;
    },
    dispose() {
      disposed=true;
      snails.dispose();
      for(const slot of slots) {
        leave(slot);
        slot.rig?.dispose();
        slot.rig?.root.removeFromParent();
      }
    }
  };
}
