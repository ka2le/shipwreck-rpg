// The first and last metres share the ground with the bank. Open just
// the two approaches and the narrow part of the current in the trees.
function crossing(id,label,x,z,endX,endZ,pitch,arch,bend,bow,extra=0) {
  const span=Math.hypot(endX-x,endZ-z), fx=(endX-x)/span, fz=(endZ-z)/span;
  const at=(d,lateral=0)=>({x:x+d*fx-lateral*fz,z:z+d*fz+lateral*fx});
  const curve=t=>Math.sin(t*Math.PI)*(bow+bend*Math.sin(2*t*Math.PI));
  const yaw=Math.atan2(-fx,-fz)-Math.atan2(curve(9/span),12.6);
  const start={...at(-3.6),yaw,pitch};
  const clearings=[];
  for(let d=-3;d<span+6;d+=4) {
    // There are no trees out over the open water.
    if(id==='wind-lake' && d>20 && d<span-20) continue;
    const t=Math.max(0,Math.min(1,d/span));
    clearings.push({...at(d,curve(t)),r:id==='wind-springs'?6.9:4.7+extra});
  }
  return {id,label,x,z,r:0,start,clearings,span,fx,fz,arch,extra,at,curve};
}

export const sites=[
  crossing('wind-gorge','Fern gorge · above the log',-90,-136,-94,-174,-.37,3.8,4.7,0),
  crossing('wind-lake','West lake · to the far shore',-62,-480,-50,-640,-.14,10.6,-5,18,.85),
  crossing('wind-springs','Hot springs · across the river',130,-1104,181,-1098,-.14,5.4,-5.7,-1.7,.35)
];
