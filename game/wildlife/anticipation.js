// One speculative family. Its actor stays outside the scene, collision and
// target lists until the ordinary distance test requests this very den.
export function anticipate(player,range,build,release) {
  let pending, busy=false, cooldown=0;
  const stats={started:0,ready:0,reused:0,cancelled:0};
  function cancel() {
    if(!pending) return;
    pending.cancelled=true;
    if(pending.family) release(pending.family.actor);
    pending=null;
    stats.cancelled++;
  }
  function update(dt) {
    cooldown-=dt;
    if(!pending) return;
    const {x,z,vx,vz}=player;
    const {site}=pending;
    if(player.debugFlight || (vx*pending.vx+vz*pending.vz)<=0 ||
      Math.hypot(x-site.x,z-site.z)>range+12 || (x-pending.x)**2+(z-pending.z)**2>16**2) cancel();
  }
  function look(waiting) {
    if(busy || pending || cooldown>0 || player.debugFlight) return;
    const {x,z,vx,vz}=player, speed=Math.hypot(vx,vz);
    if(!(speed>1)) return;
    cooldown=.25;
    const lead=Math.min(2,10/speed);
    const px=x+lead*vx,pz=z+lead*vz;
    let best=range*range, site;
    for(const place of waiting) {
      // Only fixed dens. Roaming groups still find their ground on approach.
      if(place.settle) continue;
      const d=(place.x-px)**2+(place.z-pz)**2;
      if(d<best) { best=d; site=place; }
    }
    if(!site) return;
    const job=pending={site,x,z,vx,vz,cancelled:false};
    stats.started++;
    busy=true;
    job.work=build(site,()=>job.cancelled).then(family=>{
      if(job.cancelled) {
        if(family) release(family.actor);
        return;
      }
      if(!job.claimed && family) { job.family=family; stats.ready++; }
      return family;
    }).catch(()=>{
      // An optional request can fail. Retry through the usual loading and
      // error path if the player eventually reaches this den.
      if(pending===job) pending=null;
    }).finally(()=>{ busy=false; });
  }
  function take(site) {
    if(pending?.site!==site) return;
    const job=pending;
    pending=null;
    job.claimed=true;
    if(job.family) stats.reused++;
    return job.work;
  }
  return {update,look,take,cancel,stats};
}
