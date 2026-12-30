// Short runs usually need only a line test. For a blocked run, use a small
// local A* graph. Edges are walked with the soldier collider, so paths account
// for trunks, steep terrain and raised rock as well as the supply cases.
const STEP=.6, LIMIT=28;
const {round,abs,hypot}=Math;
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);

export function routes(site,move) {
  const cells=new Map();
  function clear(a,b) {
    const n=Math.ceil(distance(a,b)/.28);
    let prev=a;
    for(let i=1;i<=n;i++) {
      const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;
      const p=move(x,z,prev.x,prev.z);
      if(hypot(p.x-x,p.z-z)>.018) return false;
      prev=p;
    }
    return true;
  }

  // The graph is shared across this squad for the life of one checkpoint.
  // Static geometry is cached on demand. Live movement still uses move().
  function cell(i,j) {
    if(abs(i)>LIMIT || abs(j)>LIMIT) return null;
    const key=i+64*j;
    if(!cells.has(key)) {
      const x=site.x+i*STEP,z=site.z+j*STEP,p=move(x,z);
      cells.set(key,hypot(x-p.x,z-p.z)<.018 ? {x,z,i,j,edges:new Map()} : null);
    }
    return cells.get(key);
  }

  function route(from,to) {
    if(clear(from,to)) return [to];
    const open=[],seen=new Map();
    const start={x:from.x,z:from.z,i:round((from.x-site.x)/STEP),j:round((from.z-site.z)/STEP)};
    let current={point:start,cost:0};
    for(let step=0;step<180;step++) {
      const p=current.point;
      current.closed=true;
      if(distance(p,to)<1.25 && clear(p,to)) {
        const path=[to];
        // Cut the grid zigzags without cutting through corners.
        for(let node=current;node.parent;node=node.parent) {
          if(!clear(node.parent.point,path.at(-1))) path.push(node.point);
        }
        return path.reverse();
      }
      for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) {
        const q=cell(p.i+i,p.j+j);
        if(!q || p===q) continue;
        const next=seen.get(q),cost=current.cost+distance(p,q);
        if(next && (next.closed || cost>=next.cost)) continue;
        if(!p.edges) {
          if(!clear(p,q)) continue;
        } else {
          if(!p.edges.has(q)) p.edges.set(q,clear(p,q));
          if(!p.edges.get(q)) continue;
        }
        const entry=next ?? {point:q};
        entry.parent=current;
        entry.cost=cost;
        entry.score=cost+1.15*distance(q,to);
        if(!next) { open.push(entry); seen.set(q,entry); }
      }
      if(!open.length) break;
      let best=0;
      for(let i=1;i<open.length;i++) if(open[i].score<open[best].score) best=i;
      current=open.splice(best,1)[0];
    }
    return null;
  }
  return {route,clear};
}
