import { Rand, TAU } from '../../valley-01/util.js';
import { sightFor } from '../wildlife/sight.js';
import { onSwordTrail, realmAt } from '../realms.js';
import { createRat } from './index.js';

const {sin,cos,hypot,max}=Math;
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z);

// Where the whirlpool throws down fish and nobody lives near enough to eat it, a few octo-rats come out of the
// undergrowth, take one each and slip away again once it is gone. They want the fish, not a fight.
export function createGleaners(ctx,ratAt,seed=83) {
  const {player,targets,carrion,terrain,constrain,clearPath,height,quality}=ctx;
  const {rats:sight,small:steps}=sightFor(ctx), most=quality==='phone' ? 2 : 3;
  const pack=[];
  let random, wait, age;

  function build() {
    const id='gleaner-'+(pack.length+1), spawn=ratAt(id,{x:0,y:-500,z:0}), member={spawn,out:false};
    Object.assign(spawn,{sight,steps,wary:true,errand:60});
    member.actor=createRat(ctx,spawn);
    spawn.root.removeFromParent();
    pack.push(member);
  }
  // Whether the walker has the place in view, or could have it by a turn of the head.
  function seen({x,z},least=0) {
    const dx=x-player.x, dz=z-player.z, d=max(.01,hypot(dx,dz));
    return d<least || d<sight && -(dx*sin(player.yaw)+dz*cos(player.yaw))/d>.42;
  }
  const taken=fish=>fish.eater?.hp && fish.eater.meal===fish;
  function call(fish) {
    for(let i=0;i<40;i++) {
      const a=random()*TAU, r=random.range(14,25), x=player.x+r*sin(a), z=player.z+r*cos(a), place={x,z};
      if(seen(place,12) || terrain.pond(x,z)<1.15 || terrain.pathDist(x,z)<1.6 || terrain.normal(x,z).y<.8 || gap(constrain(x,z),place)>.05) continue;
      if(ctx.fullWorld && onSwordTrail(place)) continue;
      const near=fish.filter(f=>gap(f,place)<34).sort((p,q)=>gap(p,place)-gap(q,place));
      if(!near.slice(0,3).some(f=>clearPath(x,z,f.x,f.z))) continue;
      const camp={x,z}, {level}=realmAt(x,z);
      pack.filter(m=>!m.out).slice(0,near.length).forEach((m,k)=>{
        const b=a+k*2.1, home=constrain(x+(k ? 1.3*sin(b) : 0),z+(k ? 1.3*cos(b) : 0));
        Object.assign(m.spawn,{x:home.x,z:home.z,y:height(home.x,home.z),camp,level});
        m.out=true;
        ctx.scene.add(m.spawn.root);
        m.actor.reset();
        targets.push(m.actor.target);
      });
      return true;
    }
  }
  function hide(m) {
    m.out=false;
    m.spawn.root.removeFromParent();
    const i=targets.indexOf(m.actor.target);
    if(i>=0) targets.splice(i,1);
  }
  function update(dt) {
    if(dt<=0) return;
    age+=dt;
    if(pack.length<most && age>1.5+1.2*pack.length) build();
    for(const m of pack) {
      if(!m.out) continue;
      m.actor.update(dt);
      const t=m.actor.target, full=!t.engaged && !t.meal?.fallen;
      if(t.hp ? full && gap(t,m.spawn)<4 && !seen(t,7) || gap(t,player)>sight+26 : m.actor.state().age>4 && !seen(t,9)) hide(m);
    }
    if((wait-=dt)>0) return;
    wait=.8;
    if(!pack.length || pack.some(m=>m.out) || targets.some(t=>t.engaged && t.hp)) return;
    if(ctx.fullWorld && onSwordTrail(player)) return;
    const fish=carrion.filter(f=>f.fallen && f.left>.5 && !taken(f) && gap(f,player)>6 && gap(f,player)<27 && !(ctx.fullWorld && onSwordTrail(f)));
    if(fish.length<2 || targets.some(t=>t.kind==='rat' && t.hp && fish.some(f=>gap(f,t)<20))) return;
    if(!call(fish)) wait=2;
  }
  function reset() {
    for(const m of pack) if(m.out) hide(m);
    random=Rand(seed);
    age=0;
    wait=1;
  }
  reset();
  return {update,reset,state:()=>pack.filter(m=>m.out).map(m=>m.actor.state()),dispose() { reset(); for(const {actor} of pack) actor.dispose(); }};
}
