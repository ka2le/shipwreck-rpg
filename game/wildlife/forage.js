// Check the round trip once, after trees and rock shelves have settled.
// In a repainted valley an animal may have to stay by its own pool.
export function feedingGround(ctx,site,home=site) {
  const to=site.forage, land=ctx.world?.land;
  if(!ctx.fullWorld || !to || !land || !ctx.blocked) return;
  const drink=site.kind==='cuphorn', radius=drink ? 1.32 : .93;
  const dx=to.x-home.x,dz=to.z-home.z,n=Math.ceil(Math.hypot(dx,dz)/.3);
  let x=home.x,z=home.z,y=ctx.height(x,z);
  for(let i=1;i<=n;i++) {
    const u=home.x+dx*i/n,v=home.z+dz*i/n;
    if(ctx.blocked(u,v,radius)) return;
    const ahead=ctx.constrain(u,v,x,z), back=ctx.constrain(x,z,u,v);
    if(Math.hypot(ahead.x-u,ahead.z-v)>.02 || Math.hypot(back.x-x,back.z-z)>.02) return;
    const floor=ctx.height(u,v), {level,snow}=land.probe(u,v);
    const depth=Math.max(land.LAKE,level)-floor;
    if(Math.abs(floor-y)>.2 || depth>.32) return;
    if(i===n && (drink ? depth<.04 || snow>.4 : depth>0 || snow<.5)) return;
    x=u; z=v; y=floor;
  }
  return to;
}
