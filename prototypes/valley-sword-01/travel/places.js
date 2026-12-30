import { encounterSite, overlooks, trailStart, worldSites } from '../routes.js';
import { GATES, gate, gateApproach } from '../portals/places.js';
import { PLACES, TARNS, VIEWS } from '../environment/valley/geography.js';
import { BOW } from '../environment/valley/hull.js';
import { CAVE, HOLLOW } from '../environment/valley/gorge.js';
import { WHIRL } from '../environment/valley/keeps.js';
import { habitats } from '../environment/terrain.js';
import { remains } from '../trail.js';
import { emerald } from '../sword/gear.js';
import { discoveries } from '../finds/places.js';
import { realmAt } from '../realms.js';
import { ranges, settle } from '../wildlife/ranges.js';
import { approach } from './approach.js';

const names={
  falls:'Reverse waterfall · log bridge', rim:'Reverse waterfall · upper pool',
  'white-rabbit':'White rabbit · the leap', 'white-stag':'White stag · the clearing',
  'earth-wave':'Looped hill · walk upside down',
  bridge:'Log bridge · fern gorge', hollow:'Hollow tree', cave:'Boulder cave',
  'snow-pass':'Snow pass', shelves:'Headwaters · rock shelves',
  'rime-shelves':'Rimefold · rock shelves', 'shore-shelves':'Lake shore · rock shelves',
  overlook:'Moonbell ridge · overlook', 'elder-door':'The Elder tree', hull:'Shipwreck',
  'lake-south':'South shore · snowy peaks', bones:'Whale bones', amber:'Autumn wood',
  lantern:'Lantern arch', nest:'Whiteback · standing stones', vents:'Hot springs',
  fall:'Headwaters · plunge pool', rimefold:'Rimefold · eastern ridge',
  basins:'Rimstone · mineral pools', willow:'Lake willows'
};
const regions={
  fern:'Fern gorge', meadow:'Beck meadows', winter:'Winter hollow', shore:'Lake shore',
  amber:'Autumn wood', river:'River road', rimstone:'Rimstone', whiteback:'Whiteback', rime:'Rimefold',
  moonbell:'Moonbell ridge', deepwood:'Deep wood'
};
// Make new Full world features searchable here, including changes visible
// from an existing approach. See README.md for registration and play checks.
const aliases={
  rats:'octo-rats octorat single fists punches bare hands combat rat slime drops briar',
  'thornprowler-cave':'thorn prowler spikes wolf spines drops briar',
  'tappinghunter-stair':'optional thaw stair drummers tapping hunter claw talon',
  vent:'plate shell socket',
  'rats-hill':'octorat single second left fork slope terrain footing tentacles',
  'rats-pond':'octorat single second right fork waterfall',
  'spur-rats-0':'octo-rats octorats two 2 bare hands before sword fireflies',
  sword:'fireflies blade pickup draw hilt grip glove hand fingers wrist arm sockets sword guard',
  'fourth-stone':'ghost hare 4 stones presets sword guard builds cave trial fire stealth wheel two three sockets',
  'fairy-ring':'fairy circle mushroom circle protected protective ward slow mo slow motion five seconds time sharpening sharpen hone fang edge briar socket upgrade materials drops',
  'singlewing-fern':'bats roost wake swoop dive flare sword combat singlewing wings talon',
  'spindler-jaw':'spider web beaded silk tripwire ambush leap',
  'veilspinner-glade':'spider web silk net hanging garden spring',
  'seedling-elder':'lone pull single briar digging',
  'scavenger-bend':'lone pull low rush jump cache',
  'barkjaw-beck':'lone pull willow lookout tooth teeth fang edge',
  'cuphorn-ridge':'charge horns sidestep animal trails wildlife bending grass',
  'rimeantler-lip':'stag sweep charge horns rime antler tine edge',
  'stormbell-hollow':'caster frozen pool volley',
  'singlewing-ledge':'optional roost gorge ledge log bridge',
  'glassbrood-rim':'rimstone eggs spit mineral pools caster',
  'lanternwyrm-steam':'basalt hot springs fireball caster',
  'silkslug-fern':'silk slug snap dodge',
  'mantleback-shore':'spores shove dodge',
  crawlers:'tiny insects beetles trees rocks punch scatter',
  'shore-shelves':'climbing high ledge two hands mantle pull up rocks shale stone outcrops',
  overlook:'far really distant trees forest canopy horizon shade shadows extra high graphics detail fade haze anticipate wildlife streaming compressed bc3',
  windthrow:'frame warp walking turning smooth motion graphics',
  hull:'shoreline sparse grass waterline mud path tread',
  'root-door':'tiny landscape shrinking garden root door', beetles:'tiny bugs combat',
  'spring-room':'tiny root door green', 'white-rabbit':'shapeshifter', 'white-stag':'shapeshifter', 'earth-wave':'gravity',
  'seasonal-oak':'season tree winter spring summer autumn', 'night-rock':'night cave moon',
  'sky-jellies':'sky jellyfish', 'sleeping-hill':'breathing hillside landscape face',
  'moving-mountain':'shifting snowy peaks distant mountain erosion high snow sharp clouds cloud banks painted sky layers drift',
  falls:'rising upstream', rim:'rising waterfall debris splash ripples fish planks', 'lake-south':'mountains',
  'rime-shelves':'rocks shale stone outcrops',
  cave:'wolf den prowlers tracks rock',
  bloom:'feeding falling fish swallow meal safe passage',
  flame:'red ember fire hearth wolf den paw prints', reach:'blue winter ice cuts cold fists', ward:'violet storm shield', haste:'gold autumn',
  tailwind:'run speed wind bridge', moss:'quiet meadow silent footsteps', hare:'rabbit stag leap running jump climb',
  milkweed:'waterfall fall damage float', aftershock:'earth wave upside down anemones knockback',
  hookthorn:'tripwire tether pack', frostrose:'frost rose moths gate portal freeze wet',
};
const title=id=>id.charAt(0).toUpperCase()+id.slice(1).replaceAll('-',' ');
const place=(id,label,start,tags='')=>({id,label,start,tags});
const view=id=>place(id,names[id] ?? title(id),trailStart(id));
const face=(target,dx,dz,pitch=0)=>({x:target.x+dx,z:target.z+dz,yaw:Math.atan2(dx,dz),pitch});

// Direct starts, the chooser and R all refer to the same point. Old short links
// to the first den of a species are useful even when there are several families.
export function destination(places,id) {
  const match=encounterSite(id)?.id ?? id;
  return places.find(p=>p.id===match);
}

export function destinations(sites,world,terrain) {
  const all=[];
  function group(label,choices) {
    for(const choice of choices) {
      choice.group=label;
      choice.tags=[choice.tags,aliases[choice.id]].join(' ');
      all.push(choice);
    }
  }
  const special=['falls','rim','white-rabbit','white-stag','earth-wave'];
  const wind=sites.filter(s=>s.id.startsWith('wind-'));
  const room=sites.find(s=>s.id==='spring-room');
  const features=sites.filter(s=>!s.hidden && s!==room && !wind.includes(s));
  group('Wonders',[
    ...features.map(({id,label,start,tags})=>place(id,label,start,tags)),
    ...special.map(view)
  ]);
  if(wind.length) group('Wind crossings',wind.map(({id,label,start})=>place(id,label,start,'wind bridge')));
  const ice=TARNS.find(t=>t.id==='ice');
  function gem(id,where,start,link=id) {
    return {...place(link,emerald(id).name+' · '+where,start,id),find:id};
  }
  group('Finds',[
    {...place('sword','Sword · hollow tree',face(HOLLOW,4.4,0,-.17)),find:'sword'},
    gem('flame','boulder cave',face(CAVE,0,15.2,-.18)),
    gem('reach','ice thorn',face(ice,15,1,-.12)),
    gem('ward','broken bow',face(BOW,-5,9.5,.15)),
    gem('haste','whirlwind',face(WHIRL[0],.5,-8,.02)),
    ...(room?[gem('life',room.label.split('·').at(-1).trim(),room.start,room.id)]:[]),
    ...discoveries.map(({id,where,start})=>gem(id,where,start))
  ]);
  group('Sword practice',[
    place('fourth-stone','Fourth stone · Prowlers’ cave',face(CAVE,0,18.7,-.43)),
    place('fairy-ring','Fairy ring · storm in the grove',{...world.spawn,pitch:-.19}),
  ]);
  group('Tree portals',GATES.map(g=>place('gate-'+g.id,g.label+' → '+gate(g.partner).label,gateApproach(g.id),'portal trees')));

  group('Trails and landmarks',[
    place('grove','Awakening Grove · start',world.spawn),
    place('storm','Storm · potions and wreck-mole',{...world.spawn,pitch:.35},'fish falling wreckage trinkets treasure showers weather rain'),
    ...overlooks.filter(s=>!special.includes(s.id)).map(s=>view(s.id)),
    ...VIEWS.map(s=>view(s.id)),view('willow'),
    place('crossroads','Crossroads',face(PLACES.cross,0,3,-.15)),
    place('meadows','Beck meadows',{x:107,z:-327,yaw:1.75,pitch:-.1}),
    place('beck-ledge','Beck ledge · hillside willows',{x:32.55,z:-174.4,yaw:-.843,pitch:.026},
      'middle distance trees flat crowns leaves slope canopy lake cliff'),
    place('willow-bank','Willows across the stream',{x:111,z:-438,yaw:-1.71,pitch:.16},
      'willow trees side step middle distance depth portraits parallax silhouette branches canopy tree trials'),
    place('rime-crest','Rimefold · forest beyond the crest',{x:430.5,z:-1038.5,yaw:2.35,pitch:-.08},
      'hidden trees occlusion ridge hillside terrain culling'),
    place('beck-grass','Beck meadows · tall grass',{x:43,z:-357,yaw:-.35,pitch:-.32},
      'bright tufts broad blades grass wind contact meadow wet bank gusts bending trail recovery'),
    place('winter','Winter hollow',{x:145,z:-318,yaw:-1.6,pitch:.02}),
    place('deepwood','Deep wood',{x:-108,z:-790,yaw:-.36,pitch:.04}),
    place('woodland-glade','Deep wood · sunlit glade',{x:-100.7,z:-763.3,yaw:3.1,pitch:-.116},
      'forest canopy glades sunlight tree families saplings meadow shade shadows'),
    place('windthrow','Fallen giant · fern thicket',{x:-127.54,z:-688.46,yaw:1.65,pitch:-.115},
      'fallen tree log giant windthrow canopy gap saplings branches ferns winding thicket brush undergrowth deep wood'),
    place('river-road','River road',{x:125,z:-869,yaw:-1.55,pitch:.05}),
    place('dry-riverbed','Old river bend · dry riverbed',{x:172,z:-797.8,yaw:-1.39,pitch:-.27},
      'dry riverbed old river meander oxbow abandoned channel stones reeds cattails winding alternate route'),
    place('gravel-bar','River · gravel bar',{x:141.8,z:-782.6,yaw:-.83,pitch:-.31},
      'asymmetric banks river bend gravel bar shallows cut bank water depth ripples wading footsteps shallow crossing'),
    place('whiteback-gullies','Whiteback · snow gullies',{x:-418,z:-1144,yaw:1.05,pitch:.48},
      'mountain erosion secondary gullies cliffs crags ledges snowy slopes stratified rock'),
  ]);
  group('Wildlife routines',[
    place('drinking-cuphorn',"Cuphorn at the water's edge",{x:24.7,z:-391,yaw:1.015,pitch:-.09},
      'animal routines waiting wildlife drinking cuphorn lake wading hoofprints ripples'),
    place('feeding-stag','Rime Antler leaves the trail',{x:208.15,z:-371.64,yaw:-.052,pitch:-.08},
      'animal routines waiting wildlife stag feeding Rime Antler grazing safe passage winter'),
  ]);
  function loneRat(id,label,[x,z],u,v) {
    const pitch=Math.atan2(terrain.height(x,z)-terrain.height(u,v)-1.3,Math.hypot(u-x,v-z));
    return place(id,'Octo-rat · '+label,face({x,z},u-x,v-z,pitch));
  }
  group('Grove wildlife',[
    loneRat('rats','first fish',remains[0],0,6.7),
    loneRat('rats-hill','hill trail',remains[1],-3.76,-31.45),
    loneRat('rats-pond','pond trail',remains[2],5.4,-34.9),
    place('bloom','Pelican plant · waterfall',{x:2.6,z:-29.4,yaw:-1.06,pitch:-.1},'bloom'),
    place('snails','Reef snails',face(habitats.snails,-3.6,2.7,-.24)),
    place('vent','Ventback · first nest',face(habitats.ventback,2,-6.5,-.05)),
  ]);
  const camps=ranges().filter(site=>site.region!=='wild' && !['snails','bloom'].includes(site.kind))
    .map(site=>settle(terrain,site)).filter(Boolean);
  const woods=[...worldSites,...camps];
  // Face the Elder from its lower trail. Keep clear of the cave sentry.
  const elder=destination(all,'elder-door');
  elder.start=face(PLACES.elder,elder.start.x-PLACES.elder.x,elder.start.z-PLACES.elder.z,.22);
  const cave=destination(all,'cave');
  cave.start=face(CAVE,3.8,16,-.23);
  const ridge=destination(all,'rimefold');
  ridge.start={...ridge.start,yaw:.78,pitch:.1};
  // The standing stones and the hot spring can both shelter a guardian.
  for(const id of ['nest','vents']) {
    const start=destination(all,id), focus=PLACES[id];
    start.start=approach(terrain,{...focus,yaw:start.start.yaw},woods);
  }
  const encounters=worldSites.map(site=>{
    const location=title(site.id.slice(site.kind.length+1));
    return {...site,label:site.name+' · '+location};
  });
  const wildlife={cinder:'Cinder Rootknives',rats:'Octo-rats',vent:'Ventback'};
  for(const site of camps) {
    const closest=VIEWS.reduce((a,b)=>Math.hypot(site.x-a.x,site.z-a.z)<Math.hypot(site.x-b.x,site.z-b.z)?a:b);
    const bearing=Math.atan2(closest.x-site.x,closest.z-site.z);
    const side=['north','north-west','west','south-west','south','south-east','east','north-east'][Math.round(4*bearing/Math.PI+8)%8];
    const metres=Math.round(Math.hypot(site.x-closest.x,site.z-closest.z));
    const label=site.id==='spur-rats-0' ? 'Octo-rat pair · Moonbell ridge' :
      wildlife[site.kind]+' · '+metres+' m '+side+' of '+names[closest.id].split(' · ')[0];
    encounters.push({...site,yaw:bearing,label});
  }
  for(const [key,region] of Object.entries(regions)) {
    const local=encounters.filter(site=>realmAt(site.x,site.z).id===key);
    local.sort((a,b)=>a.label.localeCompare(b.label));
    group('Encounters · '+region,local.map(site=>({
      id:site.id,label:site.label,kind:site.kind,
      get start(){return approach(terrain,site,woods);}
    })));
  }
  return all;
}
