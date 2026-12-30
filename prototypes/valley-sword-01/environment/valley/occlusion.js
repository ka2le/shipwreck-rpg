// Use one continuous patch of the ground that is actually being drawn.
// The shader interpolates position.y and aMorph. Their extremes bound the
// heights of every triangle, even while the terrain changes detail.
export function terrainScreen() {
  let tile, cell, results;
  const stats={tested:0,skipped:0,trees:0};
  function prepare(t,eye) {
    stats.tested=stats.skipped=stats.trees=0;
    if(!t?.mesh.visible || !eye) return null;
    // Cache one metre of trail and half a metre of climbing. Do not retain
    // results across tile replacement (including a recycled mesh).
    const x=Math.floor(eye.x), y=Math.floor(eye.y*2)/2, z=Math.floor(eye.z);
    const {position,aMorph}=t.mesh.geometry.attributes;
    if(tile===t && cell.x===x && cell.y===y && cell.z===z && cell.version===position.version)
      return results ? hidden : null;
    tile=t;
    cell={x,y,z,version:position.version,step:position.array[3]};
    const n=cell.n=Math.round(t.size/cell.step);
    results=null;
    // Every line of sight starts in air, above the same patch. Use a
    // margin around the eye for the near clip. Never bridge a tile seam.
    const startX=Math.floor((x-t.x-.25)/cell.step), endX=Math.ceil((x+1-t.x+.25)/cell.step);
    const startZ=Math.floor((z-t.z-.25)/cell.step), endZ=Math.ceil((z+1-t.z+.25)/cell.step);
    if(startX<0 || startZ<0 || endX>n || endZ>n) return null;
    for(let j=startZ;j<=endZ;j++) for(let i=startX;i<=endX;i++) {
      const k=j*(n+1)+i;
      if(Math.max(position.getY(k),aMorph.getX(k))>=y-.35) return null;
    }
    results=new Map();
    return hidden;
  }

  function blocked({min,max}) {
    const {x,y,z,step,n}=cell;
    const alongX=Math.abs(min.x+max.x-2*x-1)>Math.abs(min.z+max.z-2*z-1);
    const u=alongX?'x':'z', v=alongX?'z':'x';
    const sign=min[u]>cell[u]+1 ? 1 : -1;
    const end=sign>0 ? min[u] : -max[u], far=sign>0 ? max[u] : -min[u];
    const eye=sign>0 ? cell[u]+1 : -cell[u];
    if(end-eye<100) return false;
    const {position,aMorph}=tile.mesh.geometry.attributes;
    // A row of grid edges cuts across the entire cone from this cell to
    // the tree block, including its tallest possible crown. Every ray must
    // cross the opaque ground before that row if its lowest edge is higher.
    for(let row=4;row<n;row+=4) {
      const i=sign>0 ? row : n-row;
      const plane=sign*(tile[u]+i*step);
      if(plane<eye+2 || plane>=end) continue;
      const a=(plane-eye)/(far-eye), b=(plane-eye+1)/(end-eye+1);
      const top=y+.5;
      const high=top+(max.y-top)*(max.y>top ? b : a)+.25;
      const left=cell[v], right=left+1;
      const lo=left+(min[v]-left)*(min[v]<left ? b : a);
      const hi=right+(max[v]-right)*(max[v]>right ? b : a);
      const begin=Math.floor((lo-tile[v]-.1)/step), last=Math.ceil((hi-tile[v]+.1)/step);
      if(begin<0 || last>n) continue;
      let j=begin;
      for(;j<=last;j++) {
        const k=alongX ? j*(n+1)+i : i*(n+1)+j;
        if(Math.min(position.getY(k),aMorph.getX(k))<=high) break;
      }
      if(j>last) return true;
    }
    return false;
  }

  function hidden(block) {
    stats.tested++;
    const {bounds}=block;
    if(!results.has(bounds)) results.set(bounds,blocked(bounds));
    if(!results.get(bounds)) return false;
    stats.skipped++;
    stats.trees+=block.n;
    return true;
  }
  return {prepare,stats};
}
