import {habitat, valleyTrail} from '../../game/wildlife/sites.js';
import {duskcoilSites} from '../../game/wildlife/duskcoil/sites.js';
import {VIEWS} from './environment/valley/geography.js';

// Give hunters room to close and casters a flight path. The compact
// hostility study keeps its original approaches and one family per species.
function approach(site) {
  const {kind,x,z,yaw,seed}=site;
  switch (kind) {
    case 'duskcoil': return habitat(kind,x,z,-.16,seed,{distance:12,pitch:-.32});
    case 'mantleback': return habitat(kind,x,z,yaw,seed,{distance:8.6,pitch:-.21});
    case 'glassbrood':
    case 'lanternwyrm':
    case 'stormbell':
    case 'veilspinner': return habitat(kind,x,z,yaw,seed,{distance:8.2,pitch:-.14});
    case 'seedling': return habitat(kind,x,z,yaw,seed,{distance:7.3,pitch:-.25});
    default: return site;
  }
}

function den(kind, place, x, z, yaw) {
  return {...approach(habitat(kind,x,z,yaw,Math.abs(733*x+131*z))),id:kind+'-'+place};
}

// Woodland pairs split across the trail. The third adult at the den is
// guarding its cave and the two outside hunters have room to overtake it.
function pair(place,x,z,yaw) {
  const site=den('thornprowler',place,x,z,yaw);
  const pack=[-1,1].map(side=>{
    const flank=side*(1.71+.38*Math.sin(site.seed+side));
    const depth=side*.94*Math.cos(site.seed*.37)-.28;
    return {side,x:x+flank*Math.cos(yaw)+depth*Math.sin(yaw),
      z:z-flank*Math.sin(yaw)+depth*Math.cos(yaw)};
  });
  return {...site,pack,r:4.25};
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
  pair('amber',-351,-635,.44),
  den('tappinghunter','pass',299,-398,-.96),
  den('tappinghunter','rime',422,-931,.58),

  // The grove exit stays clear. The beds lie off the narrow crossing
  // and either side of the main forest path, leaving room to go around.
  den('seedling','fork',-14,-152,.66),
  den('singlewing','ledge',-54,-134,-2.26),
  den('veilspinner','fern',-96,-203,-.82),
  den('scavenger','winter',55,-336,-1.79),
  den('barkjaw','shallows',-106,-595,2.79),
  den('glassbrood','strand',-87,-399,-2),
  den('singlewing','jaw',-142,-461,-1),
  pair('oak',-298,-671,.02),
  den('seedling','thicket',-395,-598,-.25),
  den('veilspinner','arch',-289,-503,2.15),

  // Winter herds follow the ridge. Hunters and silk casters cover the
  // approach to the pools, where the brush opens into long sight lines.
  den('rimeantler','pass',329,-444,-.16),
  pair('cedars',298,-556,.56),
  den('stormbell','pools',437,-666,-.49),
  den('tappinghunter','cut',396,-809,.71),
  den('rimeantler','east',447,-989,.05),
  den('glassbrood','ice',295,-1207,.43),
  den('tappinghunter','west',-369,-1062,-.85),
  den('rimeantler','crown',-95,-1217,-1.89),
  pair('thaw',-134,-1080,-2.29),
  den('lanternwyrm','headwaters',172,-1281,.05)
];

const overlooks=[
  {id:'bridge',x:-68,z:-137,yaw:0,pitch:-.17},
  {id:'falls',x:-68,z:-150,yaw:1.37,pitch:.04},
  {id:'cave',x:-81,z:-186,yaw:0,pitch:-.22},
  {id:'hollow',x:-30,z:-140,yaw:1.57,pitch:-.05},
  {id:'snow-pass',x:231,z:-374,yaw:-.89,pitch:-.12},
  {id:'shelves',x:174.69,z:-1196.54,yaw:Math.PI/6,pitch:-.14},
  {id:'rime-shelves',x:442.4,z:-744.91,yaw:4.084,pitch:.008},
  {id:'shore-shelves',x:229.14,z:-526.61,yaw:4.084,pitch:-.214}
];

export const clearings=[
  ...worldSites,
  ...overlooks.map(view=>({...view,r:1.7,shade:0})),
];

export function trailStart(id) {
  // The reviewed lake view is already open. Reserving another clearing
  // here would move the very trees the walk starts under.
  if(id==='willow')return {x:22,z:-695,yaw:-2.88,pitch:.27};
  return worldSites.find(site=>site.id===id)?.start ??
    overlooks.find(place=>place.id===id) ?? VIEWS.find(place=>place.id===id);
}

// A brush may be centred over water or an impassable slope. Resolve the
// preview on solid ground, facing the selected point if we had to move.
export function paintStart(world,args) {
  if(!args.get('x')?.trim()||!args.get('z')?.trim()) return;
  const x=Number(args.get('x')),z=Number(args.get('z'));
  if(!Number.isFinite(x)||!Number.isFinite(z)) return;
  return findGround(world,x,z);
}

export function findGround(world,x,z,canStand) {
  const stand=(u,v)=>{
    const p=world.constrain(u,v);
    const q=world.constrain(p.x,p.z);
    if(Math.hypot(p.x-q.x,p.z-q.z)>.1 || world.land.LAKE-world.height(p.x,p.z)>1 ||
        canStand && !canStand(p)) return;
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
