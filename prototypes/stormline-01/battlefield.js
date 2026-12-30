import { GATES } from '../valley-sword-01/portals/places.js';

const {sin, cos, abs, hypot, min, max}=Math;
export const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);

// Local plans in metres. Forward is the direction the assault team faces.
export function offset(site,side,forward) {
  const c=cos(site.yaw),s=sin(site.yaw);
  return {x:site.x+side*c-forward*s,z:site.z-side*s-forward*c};
}

export function approach(site) {
  return {...offset(site,0,-(site.distance ?? 18)),yaw:site.yaw};
}

export function clearingsFor(sites) {
  // The valley already keeps trails to dens open. Leave similar firing lanes to
  // the centre, with thickets and rocks on the flanks to break sight lines.
  return sites.flatMap(site=>{
    const start=approach(site);
    return [{...site,start,r:7.8,kind:'outpost'},{...start,r:3.2,kind:'outpost'}];
  });
}

function overlaps(b,x,z,pad) {
  return abs(x-b.x)<b.w*.5+pad && abs(z-b.z)<b.d*.5+pad;
}

// A circle against the horizontal footprint, with sliding on corners. Use
// exactly the same cover for the walk, the bots and ballistic queries.
export function separate(point,cover,r=.29) {
  let {x,z}=point;
  for(const b of cover) {
    if(!overlaps(b,x,z,r)) continue;
    const dx=x-b.x,dz=z-b.z, u=abs(dx)-b.w*.5,v=abs(dz)-b.d*.5;
    if(u>0 && v>0) {
      const t=r/hypot(u,v)-1;
      if(t>0) { x+=Math.sign(dx)*u*t; z+=Math.sign(dz)*v*t; }
    } else if(u>v) x=b.x+(dx>=0?1:-1)*(b.w*.5+r);
    else z=b.z+(dz>=0?1:-1)*(b.d*.5+r);
  }
  return {x,z};
}

// Prefer the authored spot. Look in widening rings for a nearby dry, level
// patch when a regional rock or one of the preserved trees already owns it.
function findSpot(at, world, fits, radius, score=()=>0) {
  let best, cost=Infinity;
  for(let i=0;i<140;i++) {
    const d=radius*Math.sqrt(i/139), theta=i*2.399963;
    if(d>=cost) break;
    const raw={x:at.x+d*cos(theta),z:at.z+d*sin(theta)};
    const {x,z}=world.constrain(raw.x,raw.z);
    const y=world.height(x,z);
    if(!Number.isFinite(y) || !fits(x,z,y) || GATES.some(g=>hypot(g.x-x,g.z-z)<3.7)) continue;
    const p={x,y,z};
    const grade=Math.max(abs(y-world.height(x+.6,z)),abs(y-world.height(x,z+.6)),
      abs(y-world.height(x-.6,z)),abs(y-world.height(x,z-.6)));
    const water=world.loose.level(x,z)-y;
    const weight=distance(p,at)+max(0,grade-.2)*13+max(0,water+.08)*16+score(p);
    if(weight<cost) { best=p; cost=weight; }
  }
  return best;
}

const flanks=[[-4,-3],[3.6,-1],[-1.6,3],[6.8,2],[-7,1],[.3,6],[4,6],[-4,6]];
const covered=(cover,x,z,r)=>cover.some(b=>overlaps(b,x,z,r));

export function arrange(site,world,cover,visible) {
  cover.length=0;
  const ideal=approach(site);
  const centre={...site,y:world.height(site.x,site.z)+1.4};
  const exposed=p=>visible({...p,y:p.y+1.62},centre) ? 0 : 6;
  const start=findSpot(ideal,world,()=>true,9,exposed) ?? ideal;
  start.y=world.height(start.x,start.z)+1.62;
  const standOff=site.distance ?? 18;
  // A low firing step and a solid shield on opposite flanks of the approach.
  const layout=site.cover ?? [
    [-2.7,-standOff+3,2.1,1.08,.82],[3.5,-standOff+4,1.42,1.88,1.25],
    [-4,-5.5,2.5,1.14,.86],[4,-3.3,2.24,1.14,.88],[-6.2,.4,1.5,1.96,1.4],
    [6,4.2,2,1.8,1.4],[.65,4.9,2,1.1,.9],
  ];
  for(const [side,forward,w,h,d] of layout) {
    const at=offset(site,side,forward);
    const box=findSpot(at,world,(x,z)=>{
      if(hypot(start.x-x,start.z-z)<2.35 || covered(cover,x,z,max(w,d)*.55+.45)) return false;
      // Preserve the central approach, even if a barricade moves.
      const u=(x-site.x)*cos(site.yaw)-(z-site.z)*sin(site.yaw);
      return forward>2 || abs(u)>1+w*.4;
    },3.8);
    if(!box) continue;
    const {x,y,z}=box;
    const bottom=min(y-.17,...[-1,1].flatMap(a=>[-1,1].map(b=>world.height(x+a*w*.49,z+b*d*.49))))-.08;
    cover.push({x,y:bottom,z,w,h:y+h-bottom,d});
  }
  const slots=[];
  const room=(x,z)=>!covered(cover,x,z,.59) && hypot(x-start.x,z-start.z)>5 &&
    slots.every(other=>hypot(x-other.x,z-other.z)>1.85);
  for(const [i,role] of site.squad.entries()) {
    const [side,forward]=site.positions?.[i] ?? (i ? flanks[(i-1)%flanks.length] : [0,-1]);
    const at=offset(site,side,forward);
    const los=p=>visible(start,{...p,y:p.y+1.4}) ? 0 : i<3 ? 9 : 1;
    const slot=findSpot(at,world,room,6.6,los) ?? findSpot(at,world,room,14,los);
    if(!slot) throw new Error('No room for guard '+(i+1)+' at '+site.name);
    slots.push({...slot,role});
  }
  const target=slots.find(p=>visible(start,{...p,y:p.y+1.36})) ?? slots[0];
  start.yaw=Math.atan2(start.x-target.x,start.z-target.z);
  start.pitch=Math.atan2(target.y+1.36-start.y,distance(start,target));
  return {start,slots};
}
