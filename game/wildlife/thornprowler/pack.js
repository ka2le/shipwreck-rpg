import {Group} from 'three';

const {hypot,min,max,sin,cos,atan2}=Math;
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const sight=10.4, leash=19;

// Hunt as one family. A clear view from any member alerts the others, but
// each needs a clear line for its own leap. Losing sight leaves them only
// the last place they saw the intruder. The den is always their way home.
export function createPack(ctx,site,createWolf) {
  const {player}=ctx,root=new Group(),quarry={};
  const pack={alert:false,move,stalk,canStrike};
  const wolves=site.pack.map(home=>createWolf(ctx,site,pack,home));
  const targets=wolves.map(w=>w.target);
  const ready=Promise.all(wolves.map(w=>w.ready));
  for(const w of wolves) root.add(w.root);
  let lost,cooldown,strikes;
  const open=(a,b)=>ctx.clearPath(a.x,a.z,b.x,b.z);

  function reset() {
    pack.alert=false;
    cooldown=lost=strikes=0;
    for(const w of wolves) w.reset();
  }
  function update(dt) {
    cooldown=max(0,cooldown-dt);
    const near=gap(player,site)<(pack.alert?leash:sight);
    if(!near || !ctx.hostile()) pack.alert=false;
    else if(wolves.some(w=>w.target.hp && open(w.body,player))) {
      pack.alert=true;
      lost=0;
      quarry.x=player.x;
      quarry.z=player.z;
    } else if((lost+=dt)>1.25) pack.alert=false;
    for(const w of wolves) w.update(dt);
  }

  // The body, not the extended paw, must fit between the other wolves.
  // Clip a leap to its path. A blocked wolf must never snap through a wall
  // to rejoin the animated trajectory on the far side.
  function move(a,x,z) {
    const step=hypot(x-a.x,z-a.z);
    if(!step) return;
    const scale=min(1,.86/step);
    x=a.x+(x-a.x)*scale;
    z=a.z+(z-a.z)*scale;
    const p=ctx.constrain(x,z,a.x,a.z);
    if(gap(p,site)>leash+1.5 || gap(a,p)>step+.06 || !open(a,p)) return;
    if(gap(p,player)<1.32 && gap(p,player)<gap(a,player)) return;
    for(const {body:b,target} of wolves) {
      if(a===b || !target.hp) continue;
      if(gap(p,b)<1.31 && gap(p,b)<gap(a,b)) return;
    }
    a.x=p.x;
    a.z=p.z;
  }

  // Whoever has an opening takes it. The next warning can start while
  // the first paw is in flight. No two slashes land in the same beat.
  function canStrike(a) {
    if(cooldown || lost || !open(a,player)) return false;
    const dx=player.x-a.x,dz=player.z-a.z,d2=dx*dx+dz*dz;
    for(const {body:b,target} of wolves) {
      if(a===b || !target.hp) continue;
      const t=((b.x-a.x)*dx+(b.z-a.z)*dz)/d2;
      if(t>0 && t<1 && hypot(a.x+dx*t-b.x,a.z+dz*t-b.z)<1.06) return false;
    }
    cooldown=.93+.19*(++strikes%3===0);
    return true;
  }

  function stalk(a,home,dt,turn) {
    // At the doorway the two outside hunters split along opposite walls.
    // At close quarters they arc past the victim instead of stacking up
    // behind the sentry. A lone survivor no longer guards a flank.
    const d=gap(a,quarry),angle=atan2(quarry.x-a.x,quarry.z-a.z);
    const side=targets.some(t=>t.hp && t!==a.target) ? home.side : 0;
    const circle=side && d<4.2;
    const curve=circle ? side*min(1.48,.9+cooldown*.6) : 0;
    const wing=side*min(2.12,max(0,d-1.8));
    const x=quarry.x+wing*cos(site.yaw), z=quarry.z-wing*sin(site.yaw);
    const face=atan2(x-a.x,z-a.z);
    const ready=!lost && !cooldown && d<3.88;
    const offset=turn(ready || circle || d<3 ? angle : face,dt);
    if(ready && offset<.18 && canStrike(a)) return true;
    const rate=side?6.35:5.72;
    const forward=circle ? max(-3,min(3,(d-3.22)*3)) : min(rate,(d-2.95)*4);
    const travel=circle ? angle : face;
    let vx=sin(travel)*forward+cos(travel)*curve*2.7;
    let vz=cos(travel)*forward-sin(travel)*curve*2.7;
    for(const {body:b,target} of wolves) {
      if(a===b || !target.hp) continue;
      const space=gap(a,b);
      if(space>2.32 || !space) continue;
      const push=5*(2.32-space)/space;
      vx+=(a.x-b.x)*push;
      vz+=(a.z-b.z)*push;
    }
    const scale=dt*min(1,rate/(hypot(vx,vz)||1));
    move(a,a.x+vx*scale,a.z+vz*scale);
    return false;
  }
  function state() {
    return {engaged:pack.alert && targets.some(t=>t.hp),members:wolves.map(w=>w.state())};
  }
  return {root,targets,ready,activeRadius:24,reset,update,state,
    dispose(){for(const w of wolves) w.dispose();}};
}
