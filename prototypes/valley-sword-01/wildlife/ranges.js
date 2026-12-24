import { Rand } from '../../valley-01/util.js';
import { clearPath } from '../trail.js';

// Camps sit near the bends, leaving the long views and the narrowest passages
// open. A pack of scavengers marked with a fish feeds there between showers.
// The others quarter their patch of ground and follow the scent of fresh falls.
const camps = {
  // Moonbell descent and the branch through the fern wood.
  spur: {
    cinder:[[10,-118], [34,-273], [-91,-280]],
    rats:[[-19,-184,3], [-112,-374,4]],
    bloom:[[-13,-96], [-26,-241], [-19,-330], [-94,-239]],
    snails:[[38,-143], [55,-211], [71,-293]]
  },
  // The overturned hull, the whale jaw and the beaches along the lake.
  lake: {
    rats:[[42,-394,4,true], [-155,-465,6,true], [228,-527,3], [134,-710,5], [-80,-638,4]],
    cinder:[[-52,-381], [168,-451], [217,-638], [8,-693], [-113,-548]],
    snails:[[104,-437], [221,-498], [233,-590], [150,-695], [48,-691], [-109,-595], [-123,-488]],
    bloom:[[5,-393], [-96,-415], [195,-475], [198,-673], [-44,-666]]
  },
  // Flowers reach the edge of the snow. The guardian has a clear apron.
  winter: {
    cinder:[[94,-327], [210,-388]],
    bloom:[[60,-342], [191,-344]],
    vent:[[166,-312]]
  },
  // The trail loops around the autumn wood before reaching the stone arch.
  amber: {
    cinder:[[-224,-507], [-324,-624], [-396,-555], [-328,-495], [-414,-773]],
    rats:[[-283,-551,4], [-318,-716,3], [-375,-634,5]],
    bloom:[[-196,-495], [-299,-590], [-305,-676], [-354,-729], [-279,-509], [-380,-529], [-393,-591]],
  },
  // Whiteback, the standing stones and the winding thaw stair.
  high: {
    vent:[[-54,-1295], [-327,-1094]],
    cinder:[[-442,-875], [-402,-1026], [-196,-1198], [-48,-1183], [-87,-1069]],
    rats:[[-421,-954,3], [-264,-1163,4], [-130,-1123,4], [19,-1091,3]]
  },
  // Banks of the upper river, hot columns and the plunge pool.
  river: {
    snails:[[131,-778], [144,-913], [141,-1017], [168,-1163], [188,-1282], [204,-1350]],
    bloom:[[123,-812], [126,-974], [95,-1082]],
    cinder:[[121,-854], [119,-1047], [187,-1231]],
    rats:[[139,-938,3], [153,-1166,4], [195,-1323,5,true]],
    vent:[[100,-1105]]
  },
  // Rimstone pools and the exposed eastern ridge.
  rime: {
    snails:[[294,-640], [373,-643], [444,-672]],
    rats:[[280,-615,4], [399,-642,3], [465,-808,4], [467,-982,4], [317,-1164,3]],
    bloom:[[321,-628], [442,-726], [474,-862], [257,-1288]],
    cinder:[[351,-632], [441,-716], [492,-913], [390,-1082], [274,-1249]],
    vent:[[434,-1035], [343,-1114]]
  }
};

const {hypot,cos,sin,abs}=Math;
const passive=kind=>kind==='snails'||kind==='bloom';
export function ranges() {
  const sites=[];
  function add(region,kind,x,z,size,fish=false) {
    const id=region+'-'+kind+'-'+sites.length;
    sites.push({region,id,kind,x,z,size,fish,seed:(x*733+z*131)|0});
  }
  for(const [region,groups] of Object.entries(camps)) {
    for(const [kind,places] of Object.entries(groups)) {
      for(const p of places) add(region,kind,...p);
    }
  }
  // The forest between paths has residents too. Their actual ground is
  // checked on approach, so deep lake and cliff cells remain uninhabited.
  const roll=Rand(1975);
  for(let j=0;j<13;j++) for(let i=0;i<11;i++) {
    const x=Math.round((i-5)*111+roll.range(-36,36));
    const z=Math.round(-145-j*104+roll.range(-32,32));
    if(sites.some(s=>hypot(s.x-x,s.z-z)<80)) continue;
    const kind=roll.pick(['cinder','rats','cinder','bloom']);
    add('wild',kind,x,z,kind==='rats'?roll.pick([3,4,5]):undefined);
  }
  return sites;
}

// Resolve camps after the world has registered its trunks and boulders.
// Sample the whole patrol footprint for a guardian, not just its centre.
export function settle(terrain,site) {
  const {kind}=site, guard=kind==='vent', still=passive(kind);
  const reach=guard?4.7:kind==='bloom'?2.32:1.55;
  const attempts=guard?76:still?28:12;
  let best=Infinity, spot=null;
  for(let i=0;i<attempts;i++) {
    const a=site.seed+i*2.4, r=i?(guard?13:still?7:4)*Math.sqrt(i/attempts):0;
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
