import { Rand } from '../../valley-01/util.js';
import { clearPath } from '../trail.js';

// Camps sit near the bends, leaving the long views and the narrowest passages
// open. A pack of scavengers marked with a fish feeds there between showers.
// The others quarter their patch of ground and follow the scent of fresh falls.
const camps = {
  // Moonbell descent and the branch through the fern wood.
  spur: {
    cinder:[[10,-118], [34,-273], [-91,-280], [10,-355]],
    rats:[[-19,-184,3], [-112,-374,4], [-5,-255,4], [-19,-318,3], [-71,-221,3]],
    bloom:[[-11,-92], [-26,-241], [-14,-330]],
    snails:[[38,-143], [55,-211], [41,-293], [2,-146], [-23,-213], [-104,-337]]
  },
  // The overturned hull, the whale jaw and the beaches along the lake.
  lake: {
    rats:[[42,-394,4,true], [-155,-465,6,true], [234,-540,3], [134,-710,5], [-80,-638,4],
      [68,-702,4], [-30,-680,5], [131,-438,3]],
    cinder:[[-52,-381], [168,-451], [217,-638], [8,-693], [-113,-548],
      [91,-435], [-122,-425], [238,-575], [176,-689]],
    snails:[[104,-437], [221,-498], [233,-590], [160,-695], [48,-701], [-109,-595], [-123,-488]],
    bloom:[[5,-393], [-99,-411], [195,-475], [196,-677], [-44,-666]]
  },
  // Flowers reach the edge of the snow. The guardian has a clear apron.
  winter: {
    cinder:[[94,-327], [210,-388]],
    rats:[[215,-439,3]],
    snails:[[123,-331]],
    bloom:[[64,-339], [191,-344]],
    vent:[[166,-312]]
  },
  // The trail loops around the autumn wood before reaching the stone arch.
  amber: {
    cinder:[[-224,-507], [-324,-624], [-396,-555], [-328,-495], [-414,-773]],
    rats:[[-283,-551,4], [-318,-716,3], [-375,-634,5], [-438,-813,3], [-375,-745,4], [-372,-514,3]],
    snails:[[-248,-521], [-400,-570], [-314,-645]],
    bloom:[[-196,-495], [-308,-672], [-380,-529], [-393,-611]],
  },
  // Whiteback, the standing stones and the winding thaw stair.
  high: {
    vent:[[-54,-1295]],
    cinder:[[-442,-875], [-402,-1026], [-196,-1198], [-48,-1183], [-87,-1069],
      [-300,-1128], [-86,-1269], [58,-1106], [-23,-1081]],
    rats:[[-421,-954,3], [-264,-1163,4], [-130,-1123,4], [19,-1091,3],
      [-334,-1092,4], [-122,-1243,4], [-70,-1146,3]],
    snails:[[-436,-915], [-228,-1186]]
  },
  // Banks of the upper river, hot columns and the plunge pool.
  river: {
    snails:[[131,-778], [144,-913], [131,-1017], [175,-1290], [204,-1350]],
    bloom:[[123,-812], [129,-978], [95,-1082]],
    cinder:[[121,-854], [119,-1047], [187,-1231], [122,-746]],
    rats:[[139,-938,3], [153,-1166,4], [195,-1323,5,true], [128,-784,3], [130,-1002,4]],
    vent:[[100,-1105]]
  },
  // Rimstone pools and the exposed eastern ridge.
  rime: {
    snails:[[294,-640], [373,-643], [444,-672], [497,-936], [365,-1094], [304,-1207]],
    rats:[[280,-615,4], [399,-642,3], [465,-808,4], [467,-982,4], [317,-1164,3],
      [354,-1110,4], [484,-872,5]],
    bloom:[[321,-628]],
    cinder:[[351,-632], [441,-716], [492,-913], [390,-1082], [274,-1249], [241,-1305]],
    vent:[[423,-1051]]
  }
};

const {hypot,cos,sin,abs}=Math;
const anchored=kind=>kind==='snails'||kind==='bloom';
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
  for(let j=0;j<16;j++) for(let i=0;i<15;i++) {
    const x=Math.round((i-7)*82+roll.range(-28,28));
    const z=Math.round(-125-j*84+roll.range(-28,28));
    if(sites.some(s=>hypot(s.x-x,s.z-z)<66)) continue;
    const kind=roll.pick(['cinder','rats','cinder','bloom']);
    add('wild',kind,x,z,kind==='rats'?roll.pick([3,4,5]):undefined);
  }
  return sites;
}

// The ground that each of them may settle on, for whoever plants the woods around it.
const ROOM={vent:18.5,bloom:14,snails:9};
export const grounds=()=>ranges().map(({x,z,kind})=>({x,z,r:ROOM[kind] ?? 10,big:kind!=='rats' && kind!=='snails'}));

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
  // The broad nest needs level ground under the whole clutch. If snow or
  // a new bluff removes that apron, smaller scavengers patrol the pass.
  if(guard && !spot) return settle(terrain,{...site,kind:'rats',size:4,id:site.id+'-scouts'});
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
