// The tops of the same slab can be under soil, above the water or in the lee of
// the next slab. Sample the finished stack in metres. A seed belongs to just one
// cover cell even when two or three formations overlap.
import { Rand, TAU } from '../../../valley-01/util.js';
import { LAKE } from './geography.js';

const { abs, cos, sin, max, min }=Math;

// Keep the trunk foot or a loose boulder's centre out of the cliff. Crowns can
// still frame the lip from below, and roots and scree can run up to the face.
export function inStone(land,x,y,z,r) {
  const {beds}=land;
  if (!beds) return false;
  const touches=(u,v)=>beds.height(u,v)>y-.03;
  return touches(x,z) || touches(x-r,z) || touches(x+r,z) || touches(x,z-r) || touches(x,z+r);
}

// Low companions, then the woodier plants. A pocket of sheltered soil can
// carry a larger spray. A windswept crest usually has nothing but fine grass.
const TARN=[['sedge','tongue','kingcup'],['shuttlecock','swordfern','butterbur']];
const FERN=[['tongue','bilberry','sorrel'],['swordfern','berrybush','bramble']];
const GOLD=[['oat','bilberry','heather'],['berrybush','bramble','heather']];
const PINE=[['heather','bilberry','oat'],['snowjuniper','spruce','heather']];
const FROST=[['frostrose','snowjuniper'],['snowjuniper','snowjuniper','frostrose']];
const DRY=[['oat','heather','oat'],['heather','berrybush','fireweed']];

// Fit the root to a real ledge. Steep seams and hanging corners fail the test,
// even if the slopes on opposite sides would cancel to give a vertical normal.
function seat(beds,x,z,y,r) {
  const l=beds.height(x-r,z), h=beds.height(x+r,z), n=beds.height(x,z-r), s=beds.height(x,z+r);
  if (max(abs(y-l),abs(y-h),abs(y-n),abs(y-s))>r*.82) return;
  const gx=(l-h)/(2*r), gz=(n-s)/(2*r);
  if (gx*gx+gz*gz<.49) return {gx,gz};
}

// rock() adds a plant to the usual instanced batch. soil() puts a companion
// at the foot of the step, using the normal cover checks for water and routes.
export function rockGarden(land,seed,x0,z0,size,phone,high,rock,soil) {
  const {beds}=land;
  const cellSeed=(x0*3432918353)^(z0*461845907)^seed, point=Rand(seed^(x0*73856093)^(z0*19349663));
  for (let k=0;k<14;k++) {
    let x=x0+point()*size, z=z0+point()*size, y=beds.height(x,z);
    if (!Number.isFinite(y)) continue;
    const p=land.probe(x,z), wet=y-max(LAKE,p.level), snow=p.snow;
    if (y<p.y+.025 || wet<.12 || p.trail-p.half<1 || y>117) continue;
    const {hot,mineral,autumn}=land.season(x,z,snow);
    if (hot>.48 || mineral>.6) continue;
    const R=Rand(cellSeed+k);
    const brush=land.paint(x,z).brush, cold=snow>.45 || brush==='glacier', damp=wet<2 || brush==='willow';
    const family=cold ? FROST : damp ? TARN : autumn>.34 ? GOLD : brush==='cedar' || brush==='heath' ? PINE
      : brush==='greenwood' || brush==='fern' || brush==='ravine' ? FERN : DRY;

    // Find a sheltering wall or an open drop. On a drop trace back to the
    // actual rim, leaving enough rock under the root to support hanging canes.
    let rise=0, drop=0, angle=0;
    const start=R()*TAU, reach=R.range(.85,1.24);
    const height=(u,v)=>max(beds.height(u,v),land.height(u,v));
    for (let d=0;d<6;d++) {
      const a=start+TAU*d/6, dy=y-height(x+cos(a)*reach,z+sin(a)*reach);
      if (dy>drop) { drop=dy; angle=a; }
      rise=max(rise,-dy);
    }
    const lip=drop>.85, sheltered=rise>.48, wind=cold ? .52 : 1;
    if (R()>wind*(sheltered ? .63 : lip ? .53 : .077)) continue;
    const dx=cos(angle), dz=sin(angle);
    if (lip) {
      let a=0, b=reach;
      for (let j=0;j<4;j++) {
        const m=(a+b)*.5;
        if (height(x+m*dx,z+m*dz)<y-.48) b=m; else a=m;
      }
      x+=(a-.19)*dx; z+=(a-.19)*dz;
      y=beds.height(x,z);
    }
    const here=seat(beds,x,z,y,.13);
    if (!here) continue;
    const vine=lip && !cold && drop>1.17 && R()<(damp ? .54 : .45);
    const species=vine ? 'cragvine' : R.pick(family[sheltered || lip ? 1 : 0]);
    const scale=vine ? min(drop*.77,R.range(.62,1.37)) : (sheltered ? 1.15 : lip ? .92 : .66)*R.range(.81,1.25);
    if (!rock(species,x,y,z,scale,here,vine ? -angle : R()*TAU,R)) continue;

    // Tufts follow the seam sideways. Seat each independently, so none bridge
    // a split. The trailing shoots are the only parts that hang over the rim.
    const n=phone || cold ? 2 : high ? 5 : 3;
    for (let j=0;j<n;j++) {
      const along=R.gauss()*.61, back=R.range(.09,.48), u=x-dz*along-dx*back, v=z+dx*along-dz*back;
      const h=beds.height(u,v);
      if (abs(h-y)>.4) continue;
      const moss=!cold && !j, f=R.range(.43,.88), slope=seat(beds,u,v,h,moss ? .4*f : .1);
      if (slope) rock(moss ? 'hummock' : !cold && j===1 ? 'sedge' : R.pick(family[0]),u,h,v,f,slope,R()*TAU,R);
    }
    if (lip && drop<5 && !cold) {
      const d=R.range(.54,.91), u=x+dx*d, v=z+dz*d;
      if (beds.height(u,v)<land.height(u,v)-.04) soil(R.pick(family[0]),u,v,R.range(.81,1.21));
    }
  }
}
