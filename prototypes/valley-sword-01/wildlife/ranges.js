import { Rand } from '../../valley-01/util.js';
import { clearPath } from '../trail.js';
import { realmAt } from '../realms.js';
import { den, worldSites } from '../routes.js';

// Camps sit near the bends, leaving the long views and the narrowest passages
// open. A pack of scavengers marked with a fish feeds there between showers.
// The others quarter their patch of ground and follow the scent of fresh falls.
const camps = {
  // Both grove trails pass the same pair on the bend. The trios live
  // farther down the ridge, beyond the turn for the hollow tree.
  spur: {
    rats:[[10,-118,2,true], [-17,-166,3], [-18,-222,3]],
    bloom:[[-11,-92], [-26,-241], [-26,-327]],
    snails:[[38,-143], [55,-211], [41,-293], [2,-146], [-23,-213], [-104,-337]]
  },
  // The overturned hull, the whale jaw and the beaches along the lake, where most of the fish comes down.
  lake: {
    rats:[[42,-394,5,true], [-155,-465,6,true], [165,-450,5], [234,-540,6], [178,-688,6],
      [8,-693,6], [-62,-655,6], [-52,-381,5]],
    snails:[[104,-437], [221,-498], [233,-590], [160,-695], [48,-701], [-109,-595], [-123,-488]],
    bloom:[[5,-393], [-105,-414], [201,-481], [196,-677], [-44,-666]]
  },
  // Flowers reach the edge of the snow. The guardian has a clear apron.
  winter: {
    snails:[[123,-331]],
    bloom:[[73,-324], [194,-332]],
    vent:[[240,-435]]
  },
  // The trail loops around the autumn wood before reaching the stone arch. The red ones hunt here and nowhere else.
  amber: {
    cinder:[[-228,-509], [-286,-555], [-324,-624], [-328,-495], [-394,-560], [-336,-727], [-430,-798]],
    snails:[[-248,-521], [-400,-570], [-314,-641]],
    bloom:[[-184,-498]]
  },
  // Whiteback, the standing stones and the winding thaw stair.
  high: {
    vent:[[-54,-1295], [-352,-1117]],
    snails:[[-436,-915], [-228,-1186]]
  },
  // Banks of the upper river, hot columns and the plunge pool.
  river: {
    snails:[[131,-778], [144,-913], [131,-1017], [175,-1290], [204,-1350]],
    bloom:[[114,-824], [135,-942], [95,-1082]],
    rats:[[124,-806,6], [131,-992,6], [195,-1323,6,true]],
    vent:[[100,-1105]]
  },
  // Rimstone pools and the exposed eastern ridge.
  rime: {
    snails:[[294,-640], [373,-643], [444,-672], [497,-936], [365,-1094], [304,-1203]],
    bloom:[[291,-583]],
    vent:[[450,-1100], [220,-1255]]
  }
};

// Who roams the woods away from the trails, and how many together. Each region draws from its own list. Those that
// are named twice are met there more often.
const roaming = {
  moonbell:[['rats',3]],
  fern:[['singlewing',4],['thornprowler',3],['veilspinner',1],['bloom',1]],
  meadow:[['seedling',6],['scavenger',3],['barkjaw',2],['cuphorn',1],['bloom',1]],
  winter:[['tappinghunter',5],['rimeantler',1],['stormbell',3],['scavenger',4]],
  shore:[['rats',6],['duskcoil',1],['bloom',1]],
  amber:[['cinder',3],['cinder',3],['cinder',3],['thornprowler',4],['spindler',1],['mantleback',1]],
  river:[['duskcoil',1],['thornprowler',4],['cuphorn',1],['rats',6]],
  rimstone:[['glassbrood',1],['cuphorn',1],['scavenger',4]],
  deepwood:[['thornprowler',4],['mantleback',1],['singlewing',5],['spindler',1],['veilspinner',1]],
  whiteback:[['tappinghunter',6],['rimeantler',1],['stormbell',4],['singlewing',5]],
  rime:[['tappinghunter',6],['rimeantler',1],['stormbell',4],['singlewing',5]]
};

const {hypot,cos,sin,abs}=Math;
const anchored=kind=>kind==='snails'||kind==='bloom';
// Camps of these move from place to place with the walker. All others are dens and stay where they are.
const camping=new Set(['cinder','rats','bloom','snails','vent']);
const survey=(()=>{
  const sites=[];
  function add(region,kind,x,z,size,fish=false) {
    const id=region+'-'+kind+'-'+sites.length;
    sites.push({region,id,kind,x,z,size,fish,level:realmAt(x,z).level,seed:(x*733+z*131)|0});
  }
  for(const [region,groups] of Object.entries(camps)) {
    for(const [kind,places] of Object.entries(groups)) {
      for(const p of places) add(region,kind,...p);
    }
  }
  // The forest between paths has residents too. Their actual ground is
  // checked on approach, so deep lake and cliff cells remain uninhabited.
  const roll=Rand(1975), taken=[...sites,...worldSites];
  for(let j=0;j<17;j++) for(let i=0;i<16;i++) {
    const x=Math.round((i-7.5)*78+roll.range(-24,24));
    const z=Math.round(-125-j*78+roll.range(-24,24));
    const [kind,size]=roll.pick(roaming[realmAt(x,z).id]);
    // Two camps of a kind share the same few models, so they stand too far apart to be seen at once.
    if(taken.some(s=>hypot(s.x-x,s.z-z)<(s.kind===kind && camping.has(kind) ? 66 : 46))) continue;
    add('wild',kind,x,z,size);
    taken.push(sites.at(-1));
  }
  return sites;
})();
export const ranges=()=>survey.filter(s=>camping.has(s.kind)).map(s=>({...s}));
export const roamers=()=>survey.filter(s=>!camping.has(s.kind));

// The ground that each of them may settle on, for whoever plants the woods around it.
const ROOM={vent:18.5,bloom:14,snails:9};
export const grounds=()=>[
  ...survey.map(({x,z,kind})=>({x,z,r:ROOM[kind] ?? 10,big:kind!=='rats' && kind!=='snails'})),
  ...worldSites.filter(s=>s.many>2).map(({x,z,r})=>({x,z,r:r+2.6,big:false}))
];

// Dry and fairly level ground for a den in the woods, near where the survey put it.
export function burrow(terrain,{id,kind,x,z,size,seed}) {
  let best=Infinity, spot=null;
  for(let i=0;i<40;i++) {
    const a=seed+i*2.4, r=9*Math.sqrt(i/40), u=x+r*cos(a), v=z+r*sin(a), y=terrain.height(u,v);
    if(y>111 || terrain.pathDist(u,v)<12 || terrain.pond(u,v)<1.1 || terrain.normal(u,v).y<.88 || terrain.blocked(u,v,2.1)) continue;
    const p=terrain.constrain(u,v);
    if(hypot(p.x-u,p.z-v)>.025) continue;
    let rise=0;
    for(let k=0;k<12;k++) {
      const s=u+3*cos(k*Math.PI/6), t=v+3*sin(k*Math.PI/6);
      rise=Math.max(rise,terrain.pond(s,t)<1.05 ? 9 : abs(terrain.height(s,t)-y));
    }
    if(rise<1.7 && rise+.05*r<best) { best=rise+.05*r; spot=den(id,kind,u,v,seed%6.28,size>1 ? size : undefined); }
  }
  return spot;
}

// Resolve camps after the world has registered its trunks and boulders.
// Sample the whole patrol footprint for a guardian, not just its centre.
export function settle(terrain,site) {
  const {kind}=site, guard=kind==='vent', still=anchored(kind), bloom=kind==='bloom';
  const reach=guard?4.7:bloom?3.52:1.55;
  const attempts=guard?76:bloom?52:still?28:12;
  let best=Infinity, spot=null;
  for(let i=0;i<attempts;i++) {
    const a=site.seed+i*2.4, r=i?(guard?13:bloom?10:still?7:4)*Math.sqrt(i/attempts):0;
    const x=site.x+r*cos(a), z=site.z+r*sin(a);
    const y=terrain.height(x,z), path=terrain.pathDist(x,z);
    if(y>111 || terrain.pond(x,z)<1.02 || (still && path<reach+.88)) continue;
    if(site.region==='wild' && (path<10 || kind==='bloom' && y>8)) continue;
    const p=terrain.constrain(x,z);
    if(hypot(p.x-x,p.z-z)>.025 || terrain.blocked(x,z,reach)) continue;
    const n=terrain.normal(x,z);
    if(n.y<(guard?.981:still?.94:.87)) continue;
    let rise=0;
    if(guard || still) for(let k=0;k<8;k++) {
      const px=x+reach*cos(k*Math.PI/4), pz=z+reach*sin(k*Math.PI/4);
      rise=Math.max(rise,abs(terrain.height(px,pz)-y));
    }
    if(guard && rise>.77 || still && rise>.72) continue;
    const score=rise*4+r*.14+(guard && path<4?1:0);
    if(score<best) { best=score; spot={...site,x,y,z}; }
    if(!guard && !still) break;
  }
  if(!spot || guard || still) return spot;
  const count=kind==='rats'?site.size:3;
  const random=Rand(site.seed), bearing=random.range(0,6.28);
  spot.homes=[];
  for(let i=0;i<count*8 && spot.homes.length<count;i++) {
    const a=bearing+i*2.4, radius=random.range(1.35,3.8);
    const p=terrain.constrain(spot.x+cos(a)*radius,spot.z+sin(a)*radius);
    if(hypot(p.x-spot.x,p.z-spot.z)>4.4 || terrain.pond(p.x,p.z)<1 ||
       spot.homes.some(o=>hypot(o.x-p.x,o.z-p.z)<1.4) ||
       abs(terrain.height(p.x,p.z)-spot.y)>1.65 ||
       site.fish && !clearPath(terrain,p.x,p.z,spot.x,spot.z)) continue;
    spot.homes.push(p);
  }
  return spot.homes.length===count ? spot : null;
}
