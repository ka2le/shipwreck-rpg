import {habitat, valleyTrail} from '../../game/wildlife/sites.js';
import {duskcoilSites} from '../../game/wildlife/duskcoil/sites.js';
import {VIEWS} from './environment/valley/geography.js';

// Give the hunter room to cross the player's field of view. The compact
// hostility study keeps its original approaches and one family per species.
function approach(site) {
  const {kind,x,z,yaw,seed}=site;
  switch (kind) {
    case 'duskcoil': return habitat(kind,x,z,-.16,seed,{distance:12,pitch:-.32});
    case 'mantleback': return habitat(kind,x,z,yaw,seed,{distance:8.6,pitch:-.21});
    default: return site;
  }
}

function den(kind, place, x, z, yaw) {
  return {...habitat(kind,x,z,yaw,Math.abs(733*x+131*z)),id:kind+'-'+place};
}

// Additional families live on the connected trails. Each keeps its own
// injuries and death state even after the player doubles back.
export const worldSites=[
  ...valleyTrail.map(approach),
  ...duskcoilSites(habitat),
  den('snowkeel','pass',255,-390,-1.05),
  den('snowkeel','rime',417,-860,.25),
  den('snowkeel','whiteback',-236,-1178,-1.06),
  den('mantleback','amber',-313,-599,.43),
  den('mantleback','lake',-122,-512,-.27),
  den('mantleback','cedar',327,-501,1.01),
  // The sentry and its two flanks share one patch of brambles and a retreat.
  {...den('thornprowler','cave',-81,-199,0),pack:[
    {x:-81.45,z:-197,side:0},
    {x:-79.4,z:-200.2,side:1},
    {x:-82.65,z:-201.8,side:-1}
  ]},
  den('thornprowler','amber',-351,-635,.44),
  den('tappinghunter','pass',299,-398,-.96),
  den('tappinghunter','rime',422,-931,.58)
];

const overlooks=[
  {id:'bridge',x:-68,z:-137,yaw:0,pitch:-.17},
  {id:'falls',x:-68,z:-150,yaw:1.37,pitch:.04},
  {id:'cave',x:-81,z:-186,yaw:0,pitch:-.22},
  {id:'hollow',x:-30,z:-140,yaw:1.57,pitch:-.05},
  {id:'snow-pass',x:231,z:-374,yaw:-.89,pitch:-.12}
];

export const clearings=[
  ...worldSites,
  ...overlooks.map(view=>({...view,r:1.7,shade:0})),
];

export function trailStart(id) {
  return worldSites.find(site=>site.id===id)?.start ??
    overlooks.find(place=>place.id===id) ?? VIEWS.find(place=>place.id===id);
}

// A brush may be centred over water or an impassable slope. Resolve the
// preview on solid ground, facing the selected point if we had to move.
export function paintStart(world,args) {
  if(!args.get('x')?.trim()||!args.get('z')?.trim()) return;
  const x=Number(args.get('x')),z=Number(args.get('z'));
  if(!Number.isFinite(x)||!Number.isFinite(z)) return;
  const stand=(u,v)=>{
    const p=world.constrain(u,v);
    const q=world.constrain(p.x,p.z);
    if(Math.hypot(p.x-q.x,p.z-q.z)>.1 || world.land.LAKE-world.height(p.x,p.z)>1) return;
    const yaw=Math.hypot(p.x-x,p.z-z)>2 ? Math.atan2(p.x-x,p.z-z) : 0;
    return {...p,yaw,pitch:-.19};
  };
  const here=stand(x,z);
  if(here) return here;
  let closest,range=Infinity;
  for(const trail of world.land.trails) for(const point of trail.pts) {
    const d=Math.hypot(point.x-x,point.z-z);
    if(d>=range) continue;
    const next=stand(point.x,point.z);
    if(next) {closest=next;range=d;}
  }
  return closest;
}
