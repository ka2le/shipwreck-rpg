// The combat links put the player within striking distance. For a quiet
// landing keep their bearing where possible, but stand back beyond the
// whole family's notice. Check neighbouring dens and the actual planted
// terrain too. This is only done when choosing an encounter.
const {abs,atan2,cos,hypot,sin}=Math;
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
// Leave space to watch the Singlewings hanging from the ledge before they hear a footstep.
const room={snowkeel:17,stormbell:15.5,singlewing:8.6,tappinghunter:15,thornprowler:15,
  cinder:15,scavenger:16,claspwood:5,silkslug:6,alarmcaller:7,vent:11,seedling:12};
const limit=s=>room[s.kind] ?? 13;

export function approach(terrain,site,sites) {
  const close=sites.filter(s=>site!==s && distance(site,s)<43);
  const target=terrain.height(site.x,site.z)+1;
  let best,score=Infinity;
  for(const extra of [0,2,5,8]) {
    const radius=limit(site)+extra;
    for(let i=0;i<32;i++) {
      const turn=Math.ceil(i/2)*(i%2?-1:1)*Math.PI/16;
      const yaw=site.yaw+turn;
      const x=site.x+radius*sin(yaw),z=site.z+radius*cos(yaw);
      const p=terrain.constrain(x,z);
      if(hypot(p.x-x,p.z-z)>.05 || terrain.normal(x,z).y<.8 || terrain.pond(x,z)<.97) continue;
      const eye=terrain.height(x,z)+1.62, rise=target-eye;
      let cost=abs(turn)+.19*extra+.3*abs(rise);
      for(const other of close) cost+=20*Math.max(0,limit(other)-distance(p,other));
      // Prefer an open, nearly level sight line into the clearing.
      for(let d=1;d<radius-1 && cost<score;d+=.65) {
        const u=x-d*sin(yaw), v=z-d*cos(yaw);
        if(terrain.blocked(u,v,.16) || terrain.height(u,v)>eye+rise*d/radius-.25) cost+=3;
      }
      if(cost>=score) continue;
      score=cost;
      best={x,z,yaw,pitch:atan2(rise,radius)};
      if(score<.65) return best;
    }
  }
  return best ?? site.start;
}
