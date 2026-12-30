import { distance } from './battlefield.js';
import { CHECKPOINTS } from './campaign.js';

// Old saves named the next position in a fixed sequence. New saves distinguish
// the place to retry from the set of positions actually cleared.
export function progress(saved) {
  const legacy=CHECKPOINTS.findIndex(site=>site.id===saved);
  if(legacy>=0 || saved==='complete') {
    const count=legacy>=0 ? legacy:CHECKPOINTS.length;
    return {checkpoint:Math.min(count,CHECKPOINTS.length-1),
      secured:new Set(CHECKPOINTS.slice(0,count).map(site=>site.id))};
  }
  let data;
  try { data=JSON.parse(saved); } catch { /* Start at the ridge. */ }
  const secured=new Set(CHECKPOINTS.filter(site=>Array.isArray(data?.secured) &&
    data.secured.includes(site.id)).map(site=>site.id));
  const checkpoint=CHECKPOINTS.findIndex(site=>site.id===data?.checkpoint &&
    (!secured.has(site.id) || secured.size===CHECKPOINTS.length));
  const first=CHECKPOINTS.findIndex(site=>!secured.has(site.id));
  return {checkpoint:checkpoint>=0 ? checkpoint:Math.max(0,first),secured};
}

// A position owns its own cover, guards and tactics. The aggregate list is
// for things that cross squad boundaries, such as bullets and grenades.
export function encounters({saved,save,open,changed}) {
  const {checkpoint,secured}=progress(saved);
  const posts=new Map(),wounds=new Map();
  const state={checkpoint,secured,posts,index:checkpoint,enemies:[],
    get finished(){return secured.size===CHECKPOINTS.length;},
    get remaining(){return posts.get(this.index)?.remaining ?? CHECKPOINTS[this.index].squad.length;}
  };
  const last={x:Infinity,z:Infinity};
  function remember(index) {
    state.checkpoint=index;
    save('checkpoint',JSON.stringify({checkpoint:CHECKPOINTS[index].id,secured:[...secured]}));
  }
  function nearest(player) {
    let best=state.index;
    // Keep a stable bearing when walking along the boundary of two posts.
    let range=secured.has(CHECKPOINTS[best].id) ? Infinity:distance(player,CHECKPOINTS[best])-2;
    for(const [index,site] of CHECKPOINTS.entries()) {
      if(secured.has(site.id)) continue;
      const d=distance(player,site);
      if(d<range) { best=index; range=d; }
    }
    return best;
  }
  function sync(player,arrival=false) {
    if(!arrival && distance(player,last)<1.5) return;
    last.x=player.x;
    last.z=player.z;
    let dirty=arrival;
    // Hysteresis keeps a squad alive when strafing across a streaming edge.
    // Store wounds by original slot so fallen guards stay down on the return.
    for(const [index,post] of posts) {
      if(distance(player,CHECKPOINTS[index])<112) continue;
      if(post.remaining) {
        const hp=CHECKPOINTS[index].squad.map(()=>0);
        for(const e of post.enemies) hp[e.index]=e.hp;
        wounds.set(index,hp);
      }
      post.close();
      posts.delete(index);
      dirty=true;
    }
    for(const [index,site] of CHECKPOINTS.entries()) {
      if(posts.has(index) || distance(player,site)>92) continue;
      const post=open(index,secured.has(site.id),wounds.get(index));
      post.remaining=post.enemies.reduce((n,e)=>n+Number(e.hp>0),0);
      posts.set(index,post);
      dirty=true;
    }
    if(dirty) {
      state.enemies=[...posts.values()].flatMap(post=>post.enemies);
      changed(state);
    }
    if(state.finished) return;
    const next=nearest(player);
    state.index=next;
    if(!arrival && next!==state.checkpoint && distance(player,CHECKPOINTS[next])<32) remember(next);
  }
  function defeat(index,player) {
    const post=posts.get(index);
    if(--post.remaining) return false;
    secured.add(CHECKPOINTS[index].id);
    post.signal(true);
    state.index=state.finished ? index:nearest(player);
    remember(state.index);
    return true;
  }
  function reset(index=state.checkpoint,fresh=false) {
    for(const post of posts.values()) post.close();
    posts.clear();
    wounds.clear();
    if(fresh) { secured.clear(); remember(0); }
    state.index=state.checkpoint=fresh?0:index;
  }
  return {state,sync,reset,defeat};
}
