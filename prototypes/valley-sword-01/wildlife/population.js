import { Group } from 'three';
import { createRat } from '../rat/index.js';
import { createRivals } from '../rivals/index.js';
import { createVent } from '../vent/index.js';
import { createCarrion } from '../carrion/index.js';
import { ranges, settle } from './ranges.js';
import { residents } from './residents.js';
import { stoneGrazers } from './stone-grazers.js';

function cinders(ctx,site) {
  const camp={...site};
  const pack=createRivals(ctx,camp);
  return {...pack,place(next) {
    Object.assign(camp,next);
    pack.reset();
  }};
}

function scavengers(ctx,ratAt) {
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
      const home={...site.homes[i],camp,id:site.id+'-'+(i+1),hp:site.hp?.[i]};
      if(!rats[i]) {
        const spawn=ratAt(home.id,{...home,y:ctx.height(home.x,home.z)});
        root.add(spawn.root);
        Object.assign(spawn,home);
        rats.push({spawn,actor:createRat(ctx,spawn)});
      } else {
        const {spawn,actor}=rats[i];
        Object.assign(spawn,home);
        actor.reset();
      }
      targets.push(rats[i].actor.target);
    }
    for(const {spawn} of rats.slice(site.size)) spawn.root.visible=false;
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

async function guardian(ctx,site,nestAt) {
  const root=new Group();
  const den=await nestAt(site);
  root.add(den.root,den.clutch);
  den.regional=true;
  const guard=createVent(ctx,den);
  return {
    root,targets:[guard.target],state:guard.state,update:guard.update,dispose:guard.dispose,
    place(next) {
      den.x=next.x; den.z=next.z; den.id=next.id; den.hp=next.hp;
      guard.reset();
    }
  };
}

// Reuse the combat rigs and restore each site's own survivors. Small grazers
// share a separate pool so several stones can be inhabited at the same time.
export function population(ctx,{load,ratAt,nestAt}) {
  const {scene,targets,player,obstacles}=ctx;
  const sites=ranges(), memory=new Map(), slots=new Map();
  const snails=stoneGrazers(ctx,load);
  let ox=Infinity,oz=Infinity,disposed=false;
  const distance=site=>Math.hypot(site.x-player.x,site.z-player.z);
  async function prepare(site,slot) {
    const {kind}=site;
    // Do not save an unloaded pack's temporary zero HP as a cleared fight.
    if(kind==='cinder') await ctx.cinderModel;
    if(disposed) return;
    const rig=kind==='rats'?scavengers(ctx,ratAt):
      kind==='cinder'?cinders(ctx,site):
      kind==='vent'?await guardian(ctx,site,nestAt):
      kind==='snails'?await snails.ledge():await residents(ctx,kind,load);
    if(disposed) return rig.dispose();
    slot.rig=rig;
    rig.root.visible=false;
    scene.add(rig.root);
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
    rig.root.visible=false;
    slot.site=null;
  }
  function nearby() {
    ox=player.x; oz=player.z;
    for(const slot of slots.values()) slot.next=null;
    if(oz>-48) return;
    for(const point of sites) {
      if(Math.abs(point.x-ox)>70 || Math.abs(point.z-oz)>70) continue;
      if(distance(point)>70) continue;
      if(!('spot' in point)) point.spot=settle(ctx.terrain,point);
      const site=point.spot;
      if(!site) continue;
      let slot=slots.get(site.kind);
      if(!slot) {
        slots.set(site.kind,slot={});
        prepare(site,slot).catch(err=>ctx.fail(err,site.kind));
      }
      // Crossing the midpoint between two camps must not despawn a chase.
      // Keep that rig until the hunters have actually given up.
      if(slot.site && slot.rig?.targets?.some(t=>t.hp && t.engaged) && distance(slot.site)<28)
        slot.next=slot.site;
      else if(!slot.next || distance(site)<distance(slot.next)) slot.next=site;
    }
  }
  function update(dt) {
    snails.update(dt);
    if((ox-player.x)**2+(oz-player.z)**2>2.25) nearby();
    for(const slot of slots.values()) {
      const {rig,next}=slot;
      if(!rig) continue;
      if(slot.site!==next) {
        leave(slot);
        if(!next) continue;
        slot.site=next;
        rig.place({...next,hp:memory.get(next.id)});
        if(rig.targets) targets.push(...rig.targets);
        if(rig.obstacle) obstacles.push(rig.obstacle);
        rig.root.visible=true;
      }
      if(slot.site) rig.update(dt,distance(slot.site));
    }
  }
  return {
    update,
    snails:snails.state,
    reset(retry) {
      for(const slot of slots.values()) leave(slot,retry);
      if(!retry) memory.clear();
      ox=Infinity;
      update(0);
    },
    state() {
      const nearby=[];
      for(const {site,rig} of slots.values()) {
        if(!site) continue;
        const {kind,id,x,y,z}=site;
        nearby.push({id,kind,x,y,z,distance:distance(site),...rig.state()});
      }
      return nearby;
    },
    dispose() {
      disposed=true;
      snails.dispose();
      for(const slot of slots.values()) {
        leave(slot);
        slot.rig?.dispose();
        slot.rig?.root.removeFromParent();
      }
    }
  };
}
