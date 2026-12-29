// The old coarse survey bounds each whole tree with a cylinder. Test the
// actual wood and leaf batches separately within that list. A trunk can
// be visible just in front of us with its whole crown above the screen.
export function treeOutline(geometry,leaves) {
  const p=geometry.getAttribute('position');
  if(!geometry.boundingBox)geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox, step=(max.y-min.y)/4 || 1;
  const bands=Array.from({length:4},()=>({low:Infinity,high:-Infinity,r2:0,foot:0}));
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i), r2=x*x+z*z;
    const b=bands[Math.max(0,Math.min(3,Math.floor((y-min.y)/step)))];
    b.low=Math.min(y,b.low); b.high=Math.max(y,b.high); b.r2=Math.max(r2,b.r2);
    // The local slope moves the flared foot by at most its horizontal radius.
    if(!leaves && y<1.3)b.foot=Math.max(b.foot,r2);
  }
  const shape=bands.filter(b=>b.low<=b.high);
  for(const b of shape){ b.r=Math.sqrt(b.r2); b.foot=Math.sqrt(b.foot); }
  return (tree,planes,pad)=>{
    if(tree.turned)return true;
    const e=tree.matrix.elements;
    for(let i=0;i<4;i++){
      const {normal:n,constant}=planes[i];
      const across=Math.sqrt(n.x*n.x+n.z*n.z), up=Math.abs(n.y);
      const along=e[4]*n.x+e[5]*n.y+e[6]*n.z;
      // Include gusts, the spring field and sag under snow. During storms,
      // impacts and dodges the caller retains the full original draw list.
      const root=e[12]*n.x+e[13]*n.y+e[14]*n.z+constant+pad+(leaves?1.4*across+.8*up:0);
      let outside=true;
      for(const b of shape){
        const extent=tree.s*(b.r*across+b.foot*up)+along*(along>0?b.high:b.low);
        if(root+extent>=0){ outside=false; break; }
      }
      // All bands must be outside the same plane. This also covers triangles
      // that run between bands and straddle two edges of the screen.
      if(outside)return false;
    }
    return true;
  };
}
