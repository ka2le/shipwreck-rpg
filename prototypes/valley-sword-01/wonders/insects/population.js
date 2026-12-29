import { MathUtils, Matrix4, Vector3 } from 'three';
import { GARDEN } from '../../environment/valley/keeps.js';
import { wings } from './wings.js';

const distance=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;

// Neither the slot in a streamed batch nor the order of visiting its cell
// is part of an animal's identity.
function fraction(key,seed) {
  let h=seed;
  for(let i=0;i<key.length;i++) h=Math.imul(h^key.charCodeAt(i),16777619);
  h=Math.imul(h^(h>>>16),0x45d9f3b);
  return ((h^(h>>>16))>>>0)/4294967296;
}

const tips=new WeakMap();
function tip(geometry) {
  if(!tips.has(geometry)) {
    const p=geometry.attributes.position;
    let top=0;
    for(let i=1;i<p.count;i++) if(p.getY(i)>p.getY(top)) top=i;
    tips.set(geometry,{point:new Vector3().fromBufferAttribute(p,top),flex:geometry.attributes.aFx?.getX(top) ?? 0});
  }
  return tips.get(geometry);
}

function colony(ctx,kind) {
  const {player}=ctx, {id,limit=8,range=16,spacing=1,plants=[]}=kind;
  const bodies=wings(ctx,kind,limit);
  let active=[];
  return {
    range, plants,
    find(roots) {
      const candidates=[];
      kind.find(home=>{
        const d=distance(home,player);
        if(d>range**2 || distance(home,GARDEN)<24**2 || Math.abs(home.y-player.y)>range) return;
        candidates.push({home,d,seed:fraction(id+home.key,ctx.seed)});
      },roots.filter(p=>plants.includes(p.name) && distance(p,player)<range**2));
      // Resolve occupied perches before choosing by distance. Two flowers
      // side by side must not exchange a butterfly as the walker passes.
      const spaced=[];
      candidates.sort((a,b)=>a.seed-b.seed);
      for(const c of candidates) {
        if(!spacing || !spaced.some(b=>distance(b.home,c.home)<spacing**2)) spaced.push(c);
      }
      spaced.sort((a,b)=>a.d-b.d);
      active=spaced.slice(0,limit).map(({home,seed})=>
        active.find(b=>b.home.key===home.key) ?? {
          home,seed,
          x:home.x,y:home.y,z:home.z,yaw:0,pitch:0,roll:0,wing:0,scale:1
        });
    },
    draw(t,dt) {
      bodies.begin();
      for(const b of active) {
        kind.pose(b,t,dt);
        const fade=1-MathUtils.smoothstep(distance(player,b.home),(range*.73)**2,range**2);
        if(fade>0 && b.scale>0) bodies.draw(b,fade);
      }
      bodies.end();
    },
    reset() { active=[]; bodies.begin(); bodies.end(); kind.reset?.(); },
    state:()=>active.map(({x,y,z,wing,mode,home:h})=>({
      id,x,y,z,wing,mode,home:{x:h.x,y:h.y,z:h.z,key:h.key}
    })),
    dispose(){bodies.dispose();kind.dispose?.();}
  };
}

export function population(ctx,species) {
  const {player,world}=ctx, groups=species.map(make=>colony(ctx,make(ctx)));
  const names=new Set(groups.flatMap(g=>g.plants)), reach=Math.max(...groups.map(g=>g.range));
  let t=0,next=0,epoch,away=true;
  function reset() {
    epoch=world.contacts?.epoch;
    t=next=0;
    for(const g of groups) g.reset();
  }
  function gather() {
    const roots=[];
    world.eachPlant(player.x,player.z,reach,names,({name,geometry},a,i)=>{
      const matrix=new Matrix4().fromArray(a,i), x=a[i+12], y=a[i+13], z=a[i+14];
      const key=name+':'+x+','+z, {point,flex}=tip(geometry);
      roots.push({name,x,y,z,key,matrix,geometry,flex,roll:fraction(key,ctx.seed),
        scale:Math.hypot(a[i],a[i+1],a[i+2]),tip:point.clone().applyMatrix4(matrix)});
    });
    for(const g of groups) g.find(roots);
  }
  return {
    reset,
    // View runs once after all movement steps. Portal renders never advance
    // the animals or exchange one meadow's insects with another's.
    view(time,dt) {
      if(player.z>-65 || ctx.wonders.inside || player.scale<1) {
        if(!away) reset();
        away=true;
        return;
      }
      if(epoch!==world.contacts?.epoch) reset();
      away=false;
      t+=dt;
      if(t>=next) { gather(); next=t+.35; }
      for(const g of groups) g.draw(t,dt);
    },
    state:()=>groups.flatMap(g=>g.state()),
    dispose(){for(const g of groups) g.dispose();}
  };
}
