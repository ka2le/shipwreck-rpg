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
// No kind is at home everywhere. The higher the region's level, the larger the packs and swarms.
const homes={
  fern:{
    silkslug:[['fern',-67,-226,-.72], ['moss',-111,-320,1.81]],
    singlewing:[['fern',-92,-235,1.79,4], ['gully',-108,-358,-1.32,4], ['ledge',-63,-171,-1.7,3]],
    thornprowler:[['glade',-92,-267,1.56,3], ['cave',-81,-199,0,3]],
    veilspinner:[['glade',-89,-297,-1.7], ['mist',-125,-389,1.43], ['fern',-96,-203,-.82]]
  },
  meadow:{
    seedling:[['elder',0,-245,-2.83,6], ['stair',1,-305,1.38,6], ['shoots',93,-323,3.06,6]],
    scavenger:[['bend',25,-256,-2.89,3], ['meadow',55,-336,-1.79,3]],
    barkjaw:[['beck',30,-297,3.02], ['spring',121,-341,.06]],
    cuphorn:[['ridge',-11,-329,-2.05]],
    alarmcaller:[['cross',32,-336,-3]],
    claspwood:[['spring',123,-315,-2.91]]
  },
  winter:{
    snowkeel:[['hollow',163,-328,-.31], ['pass',255,-390,-1.05]],
    stormbell:[['hollow',157,-299,-2.84,3], ['pass',325,-408,-2.09,3]],
    tappinghunter:[['hollow',191,-349,1.17,5], ['pass',299,-398,-.96,5]],
    rimeantler:[['lip',205,-385,1.37], ['pass',329,-444,-.16]],
    scavenger:[['thaw',208,-434,1.81,4], ['cedars',330,-497,-1.63,4]],
    thornprowler:[['cedars',298,-556,.56,4]]
  },
  shore:{
    cuphorn:[['hull',23,-385,.47], ['point',185,-468,.68], ['strand',71,-697,-3.11]],
    singlewing:[['wreck',86,-435,-1.01,4], ['jaw',-140,-428,-.9,5]],
    barkjaw:[['mouth',127,-445,.07], ['bay',226,-611,1.6], ['cove',44,-691,-2.99], ['shallows',-106,-595,2.79]],
    duskcoil:[['shore',215,-499,-.56], ['delta',153,-711,-.41], ['cove',-98,-630,.88], ['bank',-16,-375,-.47]],
    glassbrood:[['bay',220,-650,-1.09], ['bay-2',223.9,-646.2,-1.74], ['bay-3',221.8,-655.1,-.7],
      ['cove',-26,-673,-2.62], ['cove-2',-21,-671,-2.27], ['cove-3',-23,-665.8,-2.69], ['strand',-87,-399,-2],
      ['strand-2',-92.7,-392,3.02], ['strand-3',-84,-407.5,-.87]],
    scavenger:[['shore',-107,-553,-1.54,4]],
    mantleback:[['shore',-122,-512,-.27]]
  },
  amber:{
    spindler:[['jaw',-171,-486,-.54], ['oak',-315,-693,2.05], ['arch',-304,-504,.25]],
    thornprowler:[['gate',-203,-490,1.96,4], ['oak',-298,-671,.02,4], ['arch',-410,-756,2.4,4],
      ['amber',-351,-635,.44,4]],
    mantleback:[['amber',-313,-599,.43], ['round',-378,-506,2.48]],
    seedling:[['amber',-362,-738,1.14,8], ['thicket',-395,-598,-.25,8]],
    alarmcaller:[['amber',-357,-494,2.68]]
  },
  river:{
    lanternwyrm:[['steam',59,-1101,-2.97], ['steam-2',67.2,-1104.7,-1.7], ['steam-3',62.1,-1106.1,-1.52],
      ['springs',90,-1085,1.91], ['springs-2',85.9,-1088.5,1.36], ['springs-3',89.5,-1093.4,.66],
      ['headwaters',172,-1281,.05], ['headwaters-2',178.2,-1278.6,-1.16], ['headwaters-3',166.8,-1283.9,.6]],
    barkjaw:[['reeds',112,-740,1.3]],
    duskcoil:[['reeds',131,-764,-.16], ['river',130,-884,-.31], ['springs',80,-1117,-1.47]],
    thornprowler:[['bank',111,-849,1.59,4], ['column',110,-1039,1.85,4]],
    glassbrood:[['bank',132,-922,1.36], ['bank-2',134.1,-917,2.52], ['bank-3',126,-921.5,1.52]],
    cuphorn:[['ford',144,-960,-1.56]],
    rimeantler:[['springs',113,-1141,.98]]
  },
  rimstone:{
    singlewing:[['cedars',269,-585,2.27,5]],
    scavenger:[['rim',264,-612,.83,4]],
    glassbrood:[['rim',305,-624,2.98], ['rim-2',306.1,-618.7,-3.12], ['rim-3',310.3,-623.1,-2.48],
      ['basin',396,-631,3.1], ['basin-2',403.7,-629.7,-2.27], ['basin-3',399.4,-626,-2.83]],
    cuphorn:[['rim',334,-625,-3.14]],
    duskcoil:[['rimstone',364,-630,-3.04]],
    stormbell:[['pools',437,-666,-.49,3]]
  },
  whiteback:{
    thornprowler:[['lantern',-438,-882,-.45,4], ['thaw',-134,-1080,-2.29,4]],
    singlewing:[['cliff',-437,-909,1.26,5], ['ridge',-301,-1120,-2.29,5], ['crest',-99,-1266,.69,5],
      ['stair',-80,-1142,1.88,5]],
    mantleback:[['scree',-434,-937,1.27]],
    scavenger:[['scree',-423,-967,1.55,4]],
    stormbell:[['stones',-406,-1014,-.29,4], ['ridge',-258,-1159,-2.64,4], ['crest',-114,-1243,-2.29,4],
      ['stair',-56,-1162,2.49,4], ['shelf',-96,-1066,-1.63,3]],
    tappinghunter:[['west',-369,-1062,-.85,6], ['ridge',-280,-1141,-2.42,6], ['saddle',-149,-1220,-2.81,6],
      ['stair',-66,-1199,2.64,6], ['terrace',-107,-1137,1.76,6], ['shelf',-50,-1073,-.94,6]],
    rimeantler:[['stones',-338,-1083,-2.37], ['saddle',-214,-1196,.54], ['crown',-95,-1217,-1.89],
      ['terrace',-131,-1112,-1.94], ['shelf',-22,-1081,-1.27]],
    snowkeel:[['whiteback',-236,-1178,-1.06]],
    glassbrood:[['steam',21,-1095,-1.28], ['steam-2',14.7,-1093.1,1.85], ['steam-3',26.3,-1096.2,-1.31]]
  },
  rime:{
    stormbell:[['fall',165,-1166,-2.22,3], ['heath',461,-821,.98,4], ['col',466,-963,2.07,4],
      ['fold',348,-1104,2.33,4]],
    tappinghunter:[['fall',174,-1244,1.84,6], ['heath',459,-784,-1.96,6], ['edge',480,-933,1.83,6],
      ['fold',407,-1054,2.3,6], ['flank',333,-1153,-1.02,6], ['brink',240,-1291,2.27,6], ['cut',396,-809,.71,6],
      ['rime',422,-931,.58,6]],
    thornprowler:[['ridge',450,-705,-1.39,4]],
    rimeantler:[['heath',455,-757,-1.83], ['edge',480,-897,1.37], ['east',447,-989,.05], ['fold',372,-1084,2.47],
      ['flank',275,-1228,2.08]],
    singlewing:[['edge',471,-861,1.25,5], ['col',450,-1027,-1.01,5], ['flank',303,-1178,2.17,5],
      ['cedar',422,-781,.69,5]],
    glassbrood:[['ice',295,-1207,.43], ['ice-2',289.3,-1200,1.87], ['ice-3',299.6,-1214.7,-.21]],
    cuphorn:[['fall',222,-1318,2.23]],
    snowkeel:[['rime',417,-860,.25]]
  }
};

// The sentry of the cave and its two flanks share one patch of brambles and a retreat.
const packs={
  'thornprowler-cave':[{x:-81.45,z:-197,side:0}, {x:-79.4,z:-200.2,side:1}, {x:-82.65,z:-201.8,side:-1}]
};

export const worldSites=Object.values(homes).flatMap(kinds=>Object.entries(kinds).flatMap(([kind,places])=>
  places.map(([place,...at])=>{
    const id=kind+'-'+place, site=den(id,kind,...at);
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

export function trailStart(id) {
  // The reviewed lake view is already open. Reserving another clearing
  // here would move the very trees the walk starts under.
  if(id==='willow')return {x:22,z:-695,yaw:-2.88,pitch:.27};
  if(id===STAG_VIEW.id) return STAG_VIEW;
  // On the bank of the pool above the great fall, for the same reason.
  if(id==='rim')return {x:-141.8,z:-146.1,yaw:-1.10,pitch:.28};
  // Links to a den that has moved lead to another one of its kind.
  return (worldSites.find(site=>site.id===id) ?? worldSites.find(site=>site.kind===id?.split('-')[0]))?.start ??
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
