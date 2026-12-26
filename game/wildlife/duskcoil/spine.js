import {lerp,smooth} from '../../../prototypes/valley-01/util.js';

// Each band slides down the track that the head took, a constant length
// behind it. The negative part of the track is the original resting coil.
export function spine(site,height,sections,samples) {
  const {sin,cos}=Math;
  const initial=[],track=[];
  for(let i=sections.length-1;i>=0;i--) {
    const {p,distance,radius}=sections[i];
    const point=site.point(p.x,p.z);
    initial.push({...point,stack:p.y-point.y-.91*radius,d:-distance});
  }
  const length=sections.at(-1).distance;
  const lead={};
  function reset() {
    track.length=0;
    track.push(...initial);
    Object.assign(lead,track.at(-1));
  }
  function record({x,z,travel}) {
    Object.assign(lead,{x,z,y:height(x,z),stack:0,d:travel});
    if(lead.d-track.at(-1).d<.11) return;
    track.push({...lead});
    while(track[1].d<lead.d-length) track.shift();
  }
  function bend(points,a,anchor) {
    const c=cos(anchor.yaw),s=sin(anchor.yaw);
    const stacked=smooth(5.2,.3,lead.d);
    points[0].set(a.x,a.y,a.z);
    let k=track.length-1;
    for(let i=1;i<points.length;i++) {
      const {distance,radius}=sections[i*samples];
      const d=lead.d-distance;
      while(k>0 && track[k].d>d) k--;
      const back=track[k],front=track[k+1]??lead;
      const t=(d-back.d)/(front.d-back.d || 1);
      const dx=lerp(back.x,front.x,t)-anchor.x,dz=lerp(back.z,front.z,t)-anchor.z;
      const ground=lerp(back.y,front.y,t)+radius*.91+stacked*lerp(back.stack,front.stack,t);
      const lift=smooth(2.16,0,distance);
      const reach=smooth(5.1,.08,distance);
      const joint=points[i];
      joint.set(c*dx-s*dz+a.x*reach,lerp(ground,a.y,lift),
        .69+s*dx+c*dz+(a.z-.69)*reach);
      // The skull can turn before the trunk catches up. Keep the nape in
      // line with the jaw even on a tight turn or during the strike.
      if(i===1) {
        joint.x=a.x-.44*sin(a.yaw);
        joint.z=a.z-.44*cos(a.yaw);
      }
    }
  }
  return {reset,record,bend};
}
