import {habitat} from '../../game/wildlife/sites.js';
import {realmAt} from './realms.js';
import {VIEWS} from './environment/valley/geography.js';
import {STAG_VIEW,VIEW} from './apparition/place.js';

// Give hunters room to close and casters a flight path. The compact
// hostility study keeps its original approaches and one family per species.
const approaches={
  duskcoil:{distance:12,pitch:-.32}, mantleback:{distance:8.6,pitch:-.21}, seedling:{distance:7.3,pitch:-.25},
  glassbrood:{distance:8.2,pitch:-.14}, lanternwyrm:{distance:8.2,pitch:-.14}, stormbell:{distance:8.2,pitch:-.14},
  veilspinner:{distance:8.2,pitch:-.14}
};

// One den with its own injuries and death state. A larger group gets more open ground to circle on.
export function den(id,kind,x,z,yaw,many) {
  const site={...habitat(kind,x,z,yaw,Math.abs(Math.round(733*x+131*z)),approaches[kind]),id,level:realmAt(x,z).level};
  return many ? {...site,many,r:Math.max(site.r,4.4+.25*many)} : site;
}

// Who lives beside the trails, region by region: a name for the place, x, z, the way they look and how many they are.
// Let the bridge lead to the cave on its own. Roosts on the gorge lip and hunters
// on the outside of the switchbacks face the path, beyond earshot of a passing walker.
const homes={
  fern:{
    silkslug:[['fern',-67,-226,-.72], ['moss',-111,-320,1.81]],
    singlewing:[['fern',-92,-235,1.79,4], ['gully',-88,-363,-1.32,3], ['ledge',-94,-133,1.72,2]],
    thornprowler:[['glade',-92,-267,1.56,2], ['cave',-81,-199,0,3]],
    veilspinner:[['glade',-77,-303,-1.19], ['mist',-125,-389,1.43], ['fern',-117,-201,1.56]]
  },
  meadow:{
    seedling:[['elder',0,-245,-2.83,6], ['stair',-40,-311,1.92,4], ['shoots',93,-323,3.06,3]],
    scavenger:[['bend',25,-256,-2.89,3], ['meadow',56,-316,2.88,2]],
    barkjaw:[['beck',30,-297,3.02], ['spring',121,-341,.06]],
    cuphorn:[['ridge',-11,-329,-2.05]],
    alarmcaller:[['cross',32,-336,-3]],
    claspwood:[['spring',123,-315,-2.91]]
  },
  winter:{
    snowkeel:[['hollow',163,-328,-.31], ['pass',255,-390,-1.05]],
    stormbell:[['hollow',157,-299,-2.84,3], ['pass',325,-408,-2.09,2]],
    tappinghunter:[['hollow',191,-349,1.17,5], ['pass',287,-413,.44,3]],
    rimeantler:[['lip',205,-385,1.37], ['pass',329,-444,-.16]],
    scavenger:[['thaw',194,-429,1.75,2], ['cedars',307,-492,1.84,3]],
    thornprowler:[['cedars',298,-556,.56,3]]
  },
  shore:{
    cuphorn:[['hull',11,-393,.91], ['point',181,-479,.81], ['strand',71,-697,-3.11]],
    singlewing:[['wreck',86,-435,-1.01,3], ['jaw',-140,-428,-.9,3]],
    barkjaw:[['mouth',127,-445,.07], ['bay',226,-611,1.6], ['cove',44,-691,-2.99], ['shallows',-89,-585,-1.83]],
    duskcoil:[['shore',215,-499,-.56], ['delta',161,-721,-.44], ['cove',-98,-630,.88], ['bank',-16,-375,-.47]],
    glassbrood:[['bay',220,-650,-1.09], ['cove',-19,-663,-2.71], ['strand',-87,-399,-2]],
    scavenger:[['shore',-107,-553,-1.54,2]],
    mantleback:[['shore',-122,-512,-.27]]
  },
  amber:{
    spindler:[['jaw',-171,-486,-.54], ['oak',-325,-692,2.03], ['arch',-304,-504,.25]],
    thornprowler:[['gate',-208,-478,2.7,3], ['oak',-298,-671,.02,4], ['arch',-410,-756,2.4,2], ['amber',-351,-635,.44,3]],
    mantleback:[['amber',-313,-599,.43], ['round',-388,-498,2.49]],
    seedling:[['amber',-366,-718,2.77,4], ['thicket',-395,-598,-.25,8]],
    alarmcaller:[['amber',-357,-494,2.68]]
  },
  river:{
    lanternwyrm:[['steam',59,-1101,-2.97], ['springs',90,-1085,1.91], ['headwaters',152,-1280,1.64]],
    barkjaw:[['reeds',112,-740,1.3]],
    duskcoil:[['reeds',108,-771,1.36], ['river',110,-897,1.19], ['springs',81,-1131,.16]],
    thornprowler:[['bank',111,-849,1.59,3], ['column',110,-1039,1.85,2]],
    glassbrood:[['bank',132,-922,1.36]],
    cuphorn:[['ford',144,-960,-1.56]],
    rimeantler:[['springs',113,-1141,.98]]
  },
  rimstone:{
    singlewing:[['cedars',269,-585,2.27,3]],
    scavenger:[['rim',257,-621,.9,2]],
    glassbrood:[['rim',305,-624,2.98], ['basin',396,-631,3.1]],
    cuphorn:[['rim',334,-612,-3.14]],
    duskcoil:[['rimstone',364,-630,-3.04]],
    stormbell:[['pools',437,-666,-.49,2]]
  },
  whiteback:{
    thornprowler:[['lantern',-438,-882,-.45,2], ['thaw',-134,-1080,-2.29,3]],
    singlewing:[['cliff',-409,-901,-1.84,3], ['ridge',-301,-1120,-2.29,3], ['crest',-99,-1266,.69,2], ['stair',-90,-1166,.24,3]],
    mantleback:[['scree',-434,-937,1.27]],
    scavenger:[['scree',-386,-969,-1.8,3]],
    stormbell:[['stones',-406,-1014,-.29,2], ['ridge',-258,-1159,-2.64,3], ['crest',-124,-1202,2.99,2], ['stair',-56,-1162,2.49,2],
      ['shelf',-96,-1066,-1.63,2]],
    tappinghunter:[['west',-369,-1062,-.85,4], ['ridge',-266,-1130,-2.41,2], ['saddle',-149,-1220,-2.81,3], ['stair',-29,-1205,-.9,3],
      ['terrace',-107,-1137,1.76,2], ['shelf',-54,-1095,.33,3]],
    rimeantler:[['stones',-338,-1083,-2.37], ['saddle',-215,-1211,.49], ['crown',-95,-1217,-1.89], ['terrace',-118,-1105,-2.03],
      ['shelf',-22,-1081,-1.27]],
    snowkeel:[['whiteback',-236,-1178,-1.06]],
    glassbrood:[['steam',35,-1071,-2.84]]
  },
  rime:{
    stormbell:[['fall',165,-1166,-2.22,3], ['heath',461,-821,.98,2], ['col',460,-953,2.06,3], ['fold',368,-1124,-.77,2]],
    tappinghunter:[['fall',174,-1244,1.84,3], ['heath',475,-777,-1.98,3], ['edge',480,-933,1.83,2], ['fold',407,-1054,2.3,4],
      ['flank',333,-1153,-1.02,3], ['brink',240,-1291,2.27,2], ['cut',396,-809,.71,6], ['rime',422,-931,.58,2]],
    thornprowler:[['ridge',450,-705,-1.39,3]],
    rimeantler:[['heath',455,-757,-1.83], ['edge',480,-897,1.37], ['east',447,-989,.05], ['fold',372,-1084,2.47],
      ['flank',275,-1228,2.08]],
    singlewing:[['edge',509,-864,-1.88,2], ['col',466,-1041,-1,3], ['flank',281,-1177,2.06,2], ['cedar',422,-781,.69,3]],
    glassbrood:[['ice',295,-1207,.43]],
    cuphorn:[['fall',222,-1318,2.23]],
    snowkeel:[['rime',417,-860,.25]]
  }
};

// The sentry of the cave and its two flanks share one patch of brambles and a retreat.
const packs={
  'thornprowler-cave':[{x:-81.45,z:-197,side:0}, {x:-79.4,z:-200.2,side:1}, {x:-82.65,z:-201.8,side:-1}]
};

// From the little mineral bowls to the shallows, or from the steaming
// spring to snow where a stag can strip the wet growth from its antlers.
const forage={
  'cuphorn-hull':{x:16.37,z:-405.06},
  'cuphorn-point':{x:168.75,z:-480.94},
  'cuphorn-fall':{x:211.61,z:-1312},
  'rimeantler-lip':{x:194.21,z:-387.94},
  'rimeantler-stones':{x:-326.53,z:-1082.05},
  'rimeantler-springs':{x:115.37,z:-1151.32}
};

export const worldSites=Object.values(homes).flatMap(kinds=>Object.entries(kinds).flatMap(([kind,places])=>
  places.map(([place,...at])=>{
    const id=kind+'-'+place, site=den(id,kind,...at);
    if(forage[id]) site.forage=forage[id];
    return packs[id] ? {...site,pack:packs[id]} : site;
  })));

export const overlooks=[
  {id:'bridge',x:-68,z:-137,yaw:0,pitch:-.17},
  {id:'falls',x:-68,z:-155,yaw:Math.PI/2,pitch:.10},
  {id:'cave',x:-81,z:-186,yaw:0,pitch:-.22},
  {id:'hollow',x:-30,z:-140,yaw:1.57,pitch:-.05},
  {id:'snow-pass',x:231,z:-374,yaw:-.89,pitch:-.12},
  {id:'shelves',x:174.69,z:-1196.54,yaw:Math.PI/6,pitch:-.14},
  {id:'rime-shelves',x:442.4,z:-744.91,yaw:4.084,pitch:.008},
  {id:'shore-shelves',x:229.14,z:-526.61,yaw:4.084,pitch:-.214},
  VIEW,
  {id:'earth-wave',x:-168.64,z:-437.02,yaw:-1.234,pitch:-.035}
];

export const clearings=[
  ...worldSites,
  ...overlooks.map(view=>({...view,r:1.7,shade:0})),
  // Keep the rock shelves off the seam where the shore path meets the curl.
  {x:-117,z:-455,r:3,shade:0},
];

// A single guard now tends each clutch. Bookmarks to the second and third
// shooters still lead to that very nest, including in the Teleport menu.
export function encounterSite(id) {
  const nest=id?.replace(/^(glassbrood|lanternwyrm)-(\w+)-[23]$/,'$1-$2');
  return worldSites.find(site=>site.id===nest) ?? worldSites.find(site=>site.kind===id);
}

export function trailStart(id) {
  // The reviewed lake view is already open. Reserving another clearing
  // here would move the very trees the walk starts under.
  if(id==='willow')return {x:22,z:-695,yaw:-2.88,pitch:.27};
  if(id===STAG_VIEW.id) return STAG_VIEW;
  // On the bank of the pool above the great fall, for the same reason.
  if(id==='rim')return {x:-141.8,z:-146.1,yaw:-1.10,pitch:.28};
  // Links to a den that has moved lead to another one of its kind.
  return (encounterSite(id) ?? worldSites.find(site=>site.kind===id?.split('-')[0]))?.start ??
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
