import {Rand} from '../../../valley-01/util.js';
import {feedingGround} from '../../../../game/wildlife/forage.js';
import {ranges,settle} from '../../wildlife/ranges.js';

const {sin,cos,hypot}=Math;

// Tracks of an earlier return, from the water or snow back to rest. Use
// the same clearance test as the resident, even in a repainted valley.
export function prints(ctx,site) {
  const bull=site.kind==='cuphorn';
  const home=bull ? site : site.ground(ctx.height).point(-.52,-.23);
  const from=feedingGround(ctx,site,home);
  if(!from) return [];
  const random=Rand(site.seed), land=ctx.world.land;
  const dx=home.x-from.x,dz=home.z-from.z,length=hypot(dx,dz);
  const yaw=Math.atan2(dx,dz), marks=[];
  // The bull's stance is more than twice as wide as the stag's.
  let side=random.sign();
  for(let d=.42;d<length-1.6;d+=random.range(.72,.86)) {
    side=-side;
    const spread=side*((bull?.39:.18)+random.range(-.035,.035));
    const x=from.x+(dx*d+dz*spread)/length,z=from.z+(dz*d-dx*spread)/length;
    const {y,level,snow,dryBed}=land.probe(x,z);
    if(dryBed || y<Math.max(land.LAKE,level)+.018 || ctx.blocked(x,z,.24)) continue;
    marks.push({x,z,bull,snow:snow>.5,yaw:yaw+side*random.range(.06,.13)});
  }
  return marks;
}

// Bearings of the open approaches to the six regional nests. Use the
// settled ledge, which can be several metres from its survey point.
const ledges=[
  [240,-435,0],[-54,-1295,-.942],[-352,-1117,1.885],
  [100,-1105,-1.152],[450,-1100,.105],[220,-1255,.21]
];

export function* moults(ctx) {
  for(const camp of ranges()) {
    if(camp.kind!=='vent') continue;
    const approach=ledges.find(([x,z])=>x===camp.x && z===camp.z);
    if(!approach) continue;
    const nest=settle(ctx.terrain,camp);
    if(!nest) continue;
    const random=Rand(camp.seed), a=approach[2], plates=[];
    for(const d of [12,11.46,10.92,10.6,10.23,9.12,8.85,7.36,5.45]) {
      const u=random.range(-.61,.61);
      const x=nest.x+sin(a)*d+cos(a)*u,z=nest.z+cos(a)*d-sin(a)*u;
      const {y,level,dryBed}=ctx.world.land.probe(x,z);
      if(dryBed || y<Math.max(ctx.world.land.LAKE,level)+.1 ||
        ctx.blocked(x,z,.35) || ctx.terrain.normal(x,z).y<.88) continue;
      plates.push({x,z,yaw:a+random.range(-1.6,1.6),rust:d===10.6 || d===8.85});
    }
    yield {nest,plates};
  }
}
