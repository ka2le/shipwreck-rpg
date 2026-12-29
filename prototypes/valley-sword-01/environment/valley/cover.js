// Everything knee-high. The grove's own plants and its new species grow in cells around the walker. A cell
// always grows the same way, because water, shade, height and season decide its community. The walking
// circle, the next bend and the flight's launch patch can share a cell without planting it twice.
import * as THREE from 'three';
import { TAU, Rand, clamp, lerp, smooth } from '../../../valley-01/util.js';
import { FlexField } from '../../../valley-01/interaction.js';
import { kin } from '../leaf.js';
import { broadGrass, plantView, shortGrass, STEP } from '../vegetation.js';
import { LAKE } from './geography.js';
import { seasonAt, seasonal } from './habitat.js';
import { rockGarden } from './rock-garden.js';
import { surface } from './outcrop.js';
import { AFAR, createUnderwood } from './underwood.js';
import { thawed } from './keeps.js';

const { abs, cos, sin, floor, hypot, max, round, sqrt }=Math, C=8, GRAZED=32;

// Footprint, how far it follows the slope, fewest and most in a family, metres a trail keeps clear of it.
const KINDS={
  grass:[.2,.7,1,1,.1], sedge:[.3,.4,3,7,.2], oat:[.3,.4,3,6,.25], sorrel:[.22,1,6,12,.05], anemone:[.2,.7,7,14,.05], violet:[.17,.8,5,9,.02],
  tongue:[.24,.5,3,5,.15], bracken:[.6,.2,3,6,.55], butterbur:[.46,.35,4,8,.4], shuttlecock:[.55,.2,2,5,.6], fern:[.5,.35,3,6,.5], horsetail:[.26,.2,5,10,.3],
  kingcup:[.3,.5,3,6,.2], silverwort:[.34,.5,2,5,.2], bilberry:[.3,.6,6,13,.25], hummock:[.36,1,2,5,.3], 'raked-leaves':[.4,1,4,8,-.4], 'fallen-leaves':[.3,1,5,9,-.9],
  shrub:[.7,.2,1,4,.9], hazel:[.9,.06,1,2,1.1], beech:[.9,.06,1,2,1.1], spruce:[.8,.04,1,3,1], moonbell:[.16,.4,5,11,.1], windfall:[.5,1,1,1,.7], bramble:[.8,.35,1,3,.8], mushrooms:[.16,.6,2,5,0],
  foxglove:[.33,.16,3,7,.46], fireweed:[.3,.16,5,11,.4], cattail:[.34,.08,4,8,.35],
  heather:[.45,.42,4,8,.23], frostrose:[.3,.55,3,7,.14], swordfern:[.85,.22,2,5,.88],
  berrybush:[.75,.12,2,4,.86], snowjuniper:[.63,.24,2,4,.64], cragvine:[.5,.04,1,1,.75],
  dogwood:[1,.11,1,2,1.3], whortleberry:[.74,.22,1,2,1.05],
};
// Species, share, smallest and largest size.
const LIFE={
  reeds:[['sedge',5,.8,1.4],['horsetail',2.6,.8,1.25],['kingcup',2,.9,1.3],['butterbur',1.4,.8,1.2],['silverwort',1.2,.8,1.2]],
  shallows:[['horsetail',3,.9,1.35],['sedge',2.4,.9,1.4]],
  meadow:[['oat',3,.8,1.35],['anemone',2.6,.9,1.4],['sedge',1.2,.7,1.1],['violet',1.3,.9,1.4],['sorrel',1.4,.8,1.3],['bracken',.6,.7,1.1],['shrub',.3,.8,1.4],['hazel',.16,.7,1.1],['moonbell',.12,.8,1.2]],
  wood:[['fern',4,.75,1.35],['shuttlecock',2,.75,1.2],['sorrel',2.2,.8,1.3],['bilberry',1.4,.8,1.3],['raked-leaves',1.4,.8,1.4],['hummock',.9,.8,1.7],['tongue',.8,.8,1.3],['shrub',1.1,.9,1.7],['beech',.45,.6,1.2],['hazel',.35,.7,1.2],['spruce',.45,.5,1.4],['bracken',1,.7,1.2],['violet',.5,.9,1.2],['windfall',.3,.8,1.5],['moonbell',.16,.8,1.2],['mushrooms',.3,.9,1.6]],
  amber:[['raked-leaves',6,.9,1.7],['fallen-leaves',5,.9,1.6],['bracken',2.2,.7,1.2],['bilberry',1.5,.8,1.2],['windfall',.6,.8,1.7],['fern',.8,.6,1],['hazel',.6,.7,1.3],['beech',.7,.6,1.3],['mushrooms',.9,.9,1.9],['hummock',.5,.7,1.2]],
  heath:[['bilberry',4.4,.8,1.35],['oat',2,.7,1.1],['hummock',1.6,.8,1.7],['spruce',.55,.4,1],['sorrel',.8,.7,1],['violet',.5,.8,1.1]],
  winter:[['bilberry',1,.7,1],['spruce',.9,.4,1.1],['oat',1.4,.7,1.1],['hummock',.5,.7,1.1]],
  thaw:[['shuttlecock',3,.8,1.3],['fern',3,.8,1.3],['hummock',2.6,.8,1.9],['tongue',1.6,.9,1.4],['sorrel',2,.9,1.3],['moonbell',.6,.9,1.3],['anemone',1,.9,1.2]],
  stone:[['oat',1.5,.6,1],['hummock',.8,.6,1.1],['tongue',.7,.7,1]],
  garden:[['anemone',4,1,1.5],['kingcup',2.6,.9,1.4],['violet',2.2,1,1.5],['moonbell',2.4,.9,1.4],['foxglove',1.3,.7,1],['shuttlecock',1.6,.6,1],['sorrel',2,.9,1.4],['fern',1.2,.6,.95]],
};
// In addition to the local plants, drifts recur in a particular wood. Each
// entry shares its size range, spacing, bend and seasonal colours across tiers.
const DRIFTS={
  meadow:[['fireweed',5,.7,1.45],['foxglove',2,.8,1.26],['oat',3,1.2,1.8],['berrybush',.6,.6,1]],
  willow:[['cattail',4,.78,1.27],['butterbur',2,.91,1.6],['kingcup',2,1,1.55],['sedge',2,1,1.65]],
  fern:[['swordfern',5,.8,1.55],['foxglove',2,1,1.3],['shuttlecock',3,.8,1.55],['moonbell',2,.9,1.28]],
  greenwood:[['berrybush',3,.92,1.5],['swordfern',4,.72,1.32],['hazel',1,.84,1.3],['foxglove',2,.8,1.46]],
  amber:[['berrybush',3,.95,1.35],['heather',2,.81,1.4],['mushrooms',3,1.1,2],['bracken',3,.95,1.4]],
  heath:[['heather',6,.8,1.64],['fireweed',2,.64,1],['berrybush',2,.66,1.2],['bilberry',3,1.1,1.8]],
  cedar:[['spruce',2,.85,1.46],['heather',4,.71,1.52],['swordfern',2,.76,1.44],['berrybush',3,.82,1.24]],
  snow:[['snowjuniper',4,.69,1.45],['frostrose',3.5,.64,1.41],['spruce',1,.63,1.32],['hummock',1,.67,1.5]],
  glacier:[['frostrose',4,.5,1.14],['snowjuniper',1,.46,1.06]],
};
const TINY=new Set(['grass','sorrel','anemone','violet','sedge','oat','raked-leaves','fallen-leaves','bilberry','kingcup','tongue','mushrooms','horsetail','moonbell']);
const SAPLINGS=new Set(['hazel','beech','spruce']);

// The distance to the tread, height above the water and shelter at this
// root matter even when the grass on the other side of a cell is lush.
function grassSize(p,wood,roll) {
  const bank=p.y-max(LAKE,p.level), verge=p.trail-p.half;
  if (bank<.03 || verge<.1) return 0;
  const growth=Math.min(smooth(.04,.44,bank),smooth(.14,1.42,verge));
  const damp=max(smooth(2.4,.52,bank),smooth(4.5,1.25,p.wet));
  const ridge=smooth(62,115,p.y-LAKE)*(1-wood)*(1-damp);
  if (roll>(.22+.78*growth)*(1-.68*ridge)) return 0;
  return (.42+.58*growth)*(1+.29*damp+.14*wood-.36*ridge);
}

// The spring field that lets plants part around a walker, carried along through open country.
class Meadow extends FlexField {
  constructor(rustles) { super(); this.rustles=rustles; }
  coverAt(x,z) { return this.rustles ? this.rustles(x,z) : 0; }
  follow(x,z) {
    const di=round((x-this.x0)/this.c-this.w/2), dj=round((z-this.z0)/this.c-this.h/2), { w, h }=this;
    if (abs(di)<14 && abs(dj)<18) return;
    for (const [a,n] of [[this.dx,1],[this.dz,1],[this.vx,1],[this.vz,1],[this.data,4]]) {
      const old=a.slice();
      for (let j=0,k=0; j<h; j++) for (let i=0; i<w; i++,k++) {
        const u=i+di, v=j+dj, from=u>=0 && v>=0 && u<w && v<h ? (v*w+u)*n : -1;
        for (let e=0; e<n; e++) a[k*n+e]=from<0 ? 0 : old[from+e];
      }
    }
    this.x0+=di*this.c; this.z0+=dj*this.c;
    this.rect.set(this.x0,this.z0,1/(w*this.c),1/(h*this.c)); this.texture.needsUpdate=true;
  }
}

export function* createCover({ parent, land, woodland, patch, solids, bare, grazed=[], Q, seed, root, seasons, flora, eachTrunk, shared, dense=false, art, tracks, reserved },flightStart) {
  const high=Q.name==='high', phone=Q.name==='phone', thick=high ? 1.3 : phone ? .5 : .92, far=high ? 1 : phone ? .72 : .86, n2=land.noise.n2;
  const group=new THREE.Group(); group.name='valley-cover'; parent.add(group);
  // Models come from the first walk, whichever of its two gardens grew them.
  const own=name=>{
    const list=[]; for (const m of root.children) if (m.isInstancedMesh && m.name===name && !list.some(v=>v.geometry===m.geometry)) list.push({ geometry:m.geometry, material:m.material });
    return list;
  };
  const stock={}, slots=[], reachOf={ grass:Q.fadeGrass[1], sorrel:Q.fadeSmall[1], 'fallen-leaves':Q.fadeSmall[1],
    fern:42*far, shrub:43*far, silverwort:32*far, moonbell:32*far, mushrooms:17 };
  const caps={ grass:high ? 6000 : phone ? 2500 : 3200, sorrel:900, 'raked-leaves':900, 'fallen-leaves':800, bilberry:900, anemone:900, oat:700, sedge:800, fern:620, violet:600 };
  const crown=Q.fullWorld && broadGrass(Q.grassBlades), skirt=Q.fullWorld ? broadGrass(10,true) : shortGrass();
  const carries=dense, models=[]; // carries on past its models, see underwood.js
  function slot(name,geometry,material,reach,cap,cast=false,evergreen=false) {
    const autumn=!land.paint ? 1 : name==='mushrooms' ? 0 : evergreen || name==='spruce' || name==='snowjuniper' ? .16 : 1;
    // A longer fade needs enough instances for the larger patch, even on a full meadow.
    if(Q.extraHigh) cap*=2;
    const mesh=new THREE.InstancedMesh(geometry,seasonal(material,seasons,{snow:.8,autumn}),cap);
    mesh.name='valley-'+name; mesh.castShadow=cast; mesh.receiveShadow=true; mesh.renderOrder=1; mesh.frustumCulled=false; mesh.matrixAutoUpdate=false; mesh.count=0; mesh.visible=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh);
    const s={ mesh, reach, limit:(reach+STEP)**2, cap, n:0, hidden:0, radius:TINY.has(name) || name==='short-grass' ? 2 : 5 };
    slots.push(s);
    return s;
  }
  for (const name of Object.keys(KINDS)) {
    if (name==='cragvine' && !land.beds) continue;
    const source=flora[name] ? flora[name].variants : own(name==='fern' ? (phone ? 'fern-far' : 'fern') : name).slice(0,2);
    if (!source.length) continue;
    const cast=!phone && ((land.paint && flora[name]?.cast) || ['fern','shrub','shuttlecock','butterbur','bracken','hazel','beech','spruce'].includes(name));
    stock[name]=source.map(({geometry,material,evergreen})=>{
      if (crown && name==='grass') geometry=crown;
      // Use the same outer edge for the shader and the draw list. In
      // particular the tall saplings on High still have leaves past 44 m.
      let reach=flora[name]?.reach ?? reachOf[name] ?? 24;
      if (material.customProgramCacheKey().includes('leaf-') && name!=='grass') {
        reach=carries && flora[name]?.portrait || max(reach,(TINY.has(name) ? 30 : 39)*far);
        if(Q.extraHigh) reach*=1.25;
        material=kin(material,{fade:carries && AFAR.has(name) ? [reach*.76,reach,reach*.08] : [reach*.62,reach,reach*.14]});
      }
      const id=slots.length;
      models[id]={ name, geometry, material, reach, evergreen:evergreen || name==='spruce' || name==='snowjuniper' };
      const s=slot(name,geometry,material,reach,round((caps[name] ?? (carries ? 640 : 420))/source.length*(phone ? .7 : 1)),cast,evergreen);
      if (name==='grass') {
        const to=Q.extraHigh ? 72 : high ? 55 : phone ? 38 : 46;
        s.short=slot('short-grass',skirt,kin(material,{fade:[to*.58,to,6]}),to,high ? 13000 : phone ? 4200 : 7200);
      }
      return id;
    });
  }
  // How tall each kind grows at size one.
  const tall={};
  for (const [name,ids] of Object.entries(stock)) tall[name]=max(...ids.map(id=>{ const g=models[id].geometry; g.boundingBox ?? g.computeBoundingBox(); return g.boundingBox.max.y; }));
  yield;
  const stand={ oat:'sedge', bramble:'bracken', hazel:'beech', tongue:'sorrel', silverwort:'sedge' };
  const widest=max(...slots.map(s=>s.reach)), cells=new Map(), key=(i,j)=>(i+2048)*8192+j+4096;

  // The flying route thaws the winter meadow in its ground and season map.
  // Plant those same banks in spring without changing the walking world.
  const snowAt=p=>flightStart ? 0 : p.snow;
  // The phone's closest mesh smooths a few ridges. Keep the same seed sites
  // as on desktop but place their stems on the visible surface.
  const phoneTop=phone && land.beds && surface(land.noise,'light').sample;
  const u={ x:0, y:0, z:0 };
  // distant lists only what is seen beyond the models.
  function grow(i,j,distant=false) {
    const own=(i*73856093)^(j*19349663)^(seed*83492791), R=Rand(own>>>0), sets=[], x0=i*C, z0=j*C;
    let G=R; // whose luck a plant depends on: its cell's, or that of its family alone
    if (abs(x0+4)<40 && z0>-66 && z0<34) return sets;
    const roofs=bare.filter(b=>hypot(x0+4-b.x,z0+4-b.z)<b.r+6.5), lawns=grazed.filter(b=>hypot(x0+4-b.x,z0+4-b.z)<(b.reach ?? GRAZED)+12);
    const lane=tracks?.near?.(x0+C/2,z0+C/2);
    function set(name,x,z,s,facts,ledge,sample) {
      const stem=stock[name] ? name : stand[name], id=stock[stem]; if (!id) return false;
      // Families spread past their centre. Check each sapling here so
      // neither a near tree nor its distant card can refill a glade.
      if (Q.fullWorld && SAPLINGS.has(stem) && (woodland.canopy?.(x,z)===0 || reserved?.(x,z,.5))) return false;
      if (lane && tall[stem]*s>.4) s*=lane(x,z,tall[stem]*s);
      for (const b of roofs) if ((x-b.x)**2+(z-b.z)**2<b.r*b.r) return false;
      // Round a big animal everything is kept short, so that it can be made out from the trail.
      for (const b of lawns) {
        const most=((b.low ?? .42)+(b.slope ?? .03)*hypot(x-b.x,z-b.z))/tall[stem];
        if (s>most) { if (most<.36*s) return false; s=most; }
      }
      const kind=KINDS[name], p=sample ?? land.probe(x,z), d=p.trail-p.half;
      if (p.gravel>.36 || p.dryBed>.1 && SAPLINGS.has(stem)) return false;
      if (d<kind[4]+.28*s*kind[0] || z>-92 && patch(x,z)>-.4 || solids.hits(x,z,.02)) return false;
      const y=ledge ? (phoneTop ? land.beds.height(x,z,phoneTop) : ledge.y) : p.y;
      if (ledge ? y<p.y+.015 || abs(y-ledge.y)>.2 : land.beds && land.beds.height(x,z)>y-.03) return false;
      const depth=max(LAKE,p.level)-y; if (depth>(facts.wade ? .42 : -.03) || snowAt(p)>.6 && !facts.cold) return false;
      // Lean with the slope by the plant's own habit.
      const a=ledge ? ledge.angle : G()*TAU, k=land.paint && name==='mushrooms' ? .94 : kind[1], e=.22;
      const gx=(ledge ? ledge.gx : (y-land.probe(x+e,z).y)/e)*k, gz=(ledge ? ledge.gz : (y-land.probe(x,z+e).y)/e)*k, l=1/hypot(gx,1,gz);
      u.x=gx*l; u.y=l; u.z=gz*l;
      if (l<.55) return false;
      const fx=sin(a), fz=cos(a); let ax=u.y*fz, ay=u.z*fx-u.x*fz, az=-u.y*fx; const m=1/hypot(ax,ay,az); ax*=m; ay*=m; az*=m;
      const rng=ledge?.rng || G;
      const bx=ay*u.z-az*u.y, by=az*u.x-ax*u.z, bz=ax*u.y-ay*u.x, t=s*rng.range(.85,1.14), slot=id[floor(rng()*id.length)];
      // Check the actual steepness too. An upright shrub can otherwise hang off a cut bank.
      if (land.paint && gx*gx+gz*gz>(name==='hummock' && facts.cold ? .4 : 2*k*k)) return false;
      // The centre tangent is a poor fit across a gully. Check both ends of a fallen limb.
      if (land.paint && name==='windfall') {
        const gap=d=>y+ay*d-land.probe(x+ax*d,z+az*d).y;
        if (abs(gap(-.8*s))>.09*s || abs(gap(.8*s))>.09*s) return false;
      }
      (sets[slot] ||= []).push(ax*s,ay*s,az*s,0,u.x*t,u.y*t,u.z*t,0,bx*s,by*s,bz*s,0,x,y-(ledge ? .053 : .025)*s,z,1);
      return true;
    }
    const read=(x,z)=>{
      const p=land.probe(x,z), y=p.y, depth=max(LAKE,p.level)-y, wet=p.wet, snow=snowAt(p), trail=p.trail-p.half, up=y-LAKE, w=woodland(x,z,y), s=land.season(x,z,snow);
      return { y, depth, wet, snow, trail, up, w, dryBed:p.dryBed, autumn:s.autumn, mineral:s.mineral, hot:s.hot, brush:land.paint?.(x,z).brush };
    };
    // A sward first. It thins under trees, in leaf litter and on stone, and stops at the snow.
    const mid=read(x0+4,z0+4);
    const lush=dense && thawed(x0+4,z0+4,n2,land.garden)>.5;
    if (!distant && Q.fullWorld) {
      // Read the same shade map as the ground, before expensive terrain
      // probes. Independent seeds keep gaps from reshuffling nearby roots.
      const sites=Rand((own^0x916a1123)>>>0), shade=[0,0,0,0];
      const blades=round(C*C*2.85*thick*(lush ? 2.1 : 1)*1.5);
      for (let k=0;k<blades;k++) {
        const x=x0+sites()*C, z=z0+sites()*C, roll=sites();
        const [snow,autumn,wood,stone]=seasonAt(seasons,x,z,shade);
        const light=1-.62*wood, soil=lush ? 1 : light*(1-.85*autumn)*(1-snow)*(1-.96*stone);
        if (roll*1.5>soil*clamp(.91+.7*n2(x*.045,z*.045)+.27*n2(x*.42,z*.42),.2,1.5)) continue;
        const p=land.probe(x,z), scale=grassSize(p,lush ? 1 : wood,R());
        if (!scale) continue;
        const height=clamp(1.26+.84*n2(x*.09,z*.09),.83,1.68)*R.range(.79,1.17);
        set('grass',x,z,Math.min(2.1,scale*height),mid,null,p);
      }
    } else if (!distant) {
      const sward=(mid.depth>.1 ? .1 : 1)*(1-.62*mid.w)*(1-.85*mid.autumn)*(1-mid.snow)*(1-.96*mid.mineral)*(1-.7*mid.hot)*lerp(1,.6,smooth(70,130,mid.up));
      const blades=round(C*C*(land.paint ? 2.85 : 1.55)*thick*(lush ? 2.1 : sward)*clamp(.86+.7*n2(x0*.045,z0*.045),.2,1.5));
      for (let k=0; k<blades; k++) {
        const x=x0+R()*C, z=z0+R()*C, tall=lerp(.75,1.5,clamp(.5+.9*n2(x*.09,z*.09),0,1))*R.range(.75,1.2);
        set('grass',x,z,tall*(mid.up<9 ? 1.15 : .92)*(land.paint ? 1.18 : 1),mid);
      }
    }
    // Then families. Each reads its own spot, so a seam can run through the middle of a cell.
    // A second round brings only what stands high enough to be seen from afar.
    const families=round((land.paint ? 11.6 : 6.4)*thick*(lush ? 2 : 1+.5*mid.w+.7*mid.autumn)), all=carries ? round(families*1.6) : families;
    for (let k=0; k<all; k++) {
      if (carries) G=Rand((own^Math.imul(k+1,0x9e3779b1))>>>0);
      const x=x0+G()*C, z=z0+G()*C, f=read(x,z);
      let life, chance=1;
      const garden=dense && thawed(x,z,n2,land.garden)>.35;
      if (f.dryBed>.08) { life='reeds'; chance=.86; }
      else if (garden) life='garden';
      else if (f.depth>.03) { if (f.depth>.38) continue; life='shallows'; f.wade=true; chance=.55; }
      else if (f.depth>-.55 || f.wet<1.9) { life='reeds'; f.wade=true; }
      else if (f.mineral>.45) { life='stone'; chance=.16; }
      else if (f.snow>.5) { life='winter'; f.cold=true; chance=land.paint ? (k<families ? .17 : .42)+.46*f.w : .26; }
      else if (f.hot>.5) { life='stone'; chance=.4; }
      else if (f.hot>.03 || f.snow>.04 && f.up<60) life='thaw';
      else if (f.autumn>.42) life='amber';
      else if (f.up>92) life='heath';
      else if (f.w>.36) life='wood';
      else life='meadow';
      if (G()>chance) continue;
      let list=LIFE[life];
      if (land.paint && life!=='stone' && !garden) {
        const district=f.wade || f.dryBed>.08 ? 'willow' : f.cold && f.brush!=='glacier' ? 'snow' : f.brush;
        const cluster=n2(x*.044+2,z*.044+11);
        if (DRIFTS[district] && G()<(f.cold ? .81 : .51)+.57*cluster) list=DRIFTS[district];
      }
      let q=G()*list.reduce((a,b)=>a+b[1],0); const [name,,lo,hi]=list.find(b=>(q-=b[1])<0) || list[0], kind=KINDS[name];
      if ((distant || k>=families) && !AFAR.has(stock[name] ? name : stand[name])) continue;
      const n=max(1,round(G.range(kind[2],kind[3])*(TINY.has(name) ? thick : 1))), spread=sqrt(n)*kind[0]*.95, turn=G()*TAU;
      for (let m=0; m<n; m++) {
        const a=G.gauss()*1.3, b=G.gauss()*.8, out=clamp(hypot(a,b)*.6,0,1);
        set(name,x+(a*cos(turn)-b*sin(turn))*spread,z+(a*sin(turn)+b*cos(turn))*spread,lerp(hi,lo,out)*G.range(.9,1.08),f);
      }
    }
    // A separate stream puts small thickets on woodland margins without
    // changing any grass, creature clearings or existing contact sites.
    if(stock.dogwood && mid.depth<-.4 && mid.snow<.37 && mid.hot<.1 && mid.mineral<.3) {
      G=Rand((own^0x741bc8ab)>>>0);
      if(G()<.12+.31*mid.w) {
        const x=x0+G()*C, z=z0+G()*C;
        const plant=mid.up<13 || mid.wet<6 || mid.autumn>.4?'dogwood':'whortleberry';
        set(plant,x,z,G.range(.74,1.13),mid);
        if(G()<.45)set(plant,x+1.23,z-.67,G.range(.61,.85),mid);
      }
    }
    if (tracks) {
      G=Rand((own^0x6a07d4f1)>>>0);
      tracks.fringe(x0,z0,C,G,set,mid);
    }
    G=R;
    if (distant) return sets;
    // Leaves gather along both edges of a tread.
    if (mid.trail<7 && mid.snow<.4) for (let k=0; k<12*thick; k++) { const x=x0+R()*C, z=z0+R()*C, t=land.trail(x,z); if (t.d<t.w+1.1) set(mid.autumn>.3 || R()<.35 ? 'fallen-leaves' : 'sorrel',x,z,R.range(.6,1.2),mid); }
    // Roots trap litter and wet soil on one side. Plant the patch with its trunk's cell,
    // after the other families, so neither the view nor a new tree can move a meadow.
    eachTrunk?.(x0+C/2,z0+C/2,C*.71,(x,z,r,kind)=>{
      if (x<x0 || x>=x0+C || z<z0 || z>=z0+C || r<.25) return;
      const f=read(x,z);
      if (f.hot>.18 || f.mineral>.25 || f.depth>0) return;
      const cold=f.snow>.42, a=R()*TAU, count=phone || cold ? 3 : high ? 7 : 5;
      f.cold=cold;
      for (let j=0;j<count;j++) {
        const yaw=a+R.gauss()*1.28, d=r*1.34+R.range(.18,.95), u=x+d*cos(yaw), v=z+d*sin(yaw);
        const name=j<2 ? 'hummock' : cold ? (j===2 && R()<.5 ? 'snowjuniper' : 'windfall')
          : f.autumn>.32 ? (j===2 ? 'mushrooms' : 'raked-leaves')
          : j===2 ? (kind===5 ? 'butterbur' : 'shuttlecock') : R.pick(['tongue','sorrel','hummock','windfall']);
        set(name,u,v,name==='hummock' ? R.range(1.09,1.81)*(cold ? .68 : 1) : R.range(.56,1.18),f);
      }
    });
    if (land.beds) rockGarden(land,seed,x0,z0,C,phone,high,
      (name,x,y,z,s,slope,angle,rng)=>set(name,x,z,s,{cold:true},{...slope,y,angle,rng}),
      (name,x,z,s)=>set(name,x,z,s,mid));
    return sets.map(a=>a && new Float32Array(a));
  }

  // Ground that turns over brings plants of its own, each with its own way up (see breaker/meadow.js).
  function turned(i,j,distant=false) {
    const list=land.breaker?.meadow?.get(key(i,j)), sets=[]; if (!list) return sets;
    for (const { name,roll,luck,matrix,card } of list) {
      const stem=stock[name] ? name : stand[name], id=stock[stem]; if (!id || luck>thick/1.3 || distant && !AFAR.has(stem)) continue;
      (sets[id[floor(roll*id.length)]] ||= []).push(...(distant ? card : matrix));
    }
    return sets.map(a=>a && new Float32Array(a));
  }

  // Keep the entire walking circle ready, independently of yaw. In flight
  // add the next bend to it. An extra ring absorbs motion between plans,
  // and a second ring on the way out prevents churn along a cell boundary.
  // Families may spill beyond their original cell by up to five metres.
  const fringe=11+STEP, ready=widest+fringe, queue=[], near=[], view=plantView();
  let lastX=Infinity, lastZ=Infinity, leadX=Infinity, leadZ=Infinity;
  function plan(x,z,lead) {
    lastX=x; lastZ=z; leadX=lead.x; leadZ=lead.z;
    queue.length=0;
    const r=ready+C;
    for (const [k,c] of cells) {
      if (!c.pinned && hypot(c.x-x,c.z-z)>r+C && hypot(c.x-lead.x,c.z-lead.z)>r+C) cells.delete(k);
    }
    // Discard the previous queue on a jump or change of course. The two
    // circles can overlap or be far apart, so visit each just once.
    function circle(cx,cz,forward) {
      const ci=floor(cx/C), cj=floor(cz/C), n=Math.ceil(r/C);
      for (let i=ci-n;i<=ci+n;i++) for (let j=cj-n;j<=cj+n;j++) {
        const k=key(i,j); if (cells.has(k)) continue;
        const px=(i+.5)*C, pz=(j+.5)*C, d=hypot(px-x,pz-z);
        if (forward ? d<=r || hypot(px-cx,pz-cz)>r : d>r) continue;
        // A gate can show the second patch immediately. Fill its centre alongside our own.
        queue.push({i,j,k,x:px,z:pz,d:forward && lead.gate ? hypot(px-cx,pz-cz)+8 : d});
      }
    }
    circle(x,z,false);
    if (x!==lead.x || z!==lead.z) circle(lead.x,lead.z,true);
    queue.sort((a,b)=>b.d-a.d);
  }
  function growNext(pinned=false) {
    const c=queue.pop();
    c.sets=grow(c.i,c.j); c.over=turned(c.i,c.j); c.pinned=pinned;
    cells.set(c.k,c);
    return (c.sets.length || c.over.length) && c.d<=ready+C/2;
  }
  // One fixed patch for Fly again. It grows during the existing loading
  // steps so a first frame or a restart needs no synchronous planting.
  if (flightStart) {
    plan(flightStart.x,flightStart.z,flightStart);
    while (queue.length) { growNext(true); yield; }
  }
  function pack(s,a,x,z,eye) {
    const target=s.mesh.instanceMatrix.array;
    for (let i=0;i<a.length && s.n+s.hidden<s.cap;i+=16) {
      const px=a[i+12], pz=a[i+14];
      if ((px-x)**2+(pz-z)**2>s.limit) continue;
      if (eye) {
        // On the far side of the earth it grows on.
        const dx=eye.x-px, dy=eye.y-a[i+13], dz=eye.z-pz, up=dx*a[i+4]+dy*a[i+5]+dz*a[i+6];
        if (up<0 && up*up>.05*(dx*dx+dy*dy+dz*dz)*(a[i+4]**2+a[i+5]**2+a[i+6]**2)) continue;
      }
      // A fern behind the eye may still throw a shadow in front of it. Pack
      // those casters from the other end, then expose them only to the sun.
      const seen=!art && s.mesh.castShadow || view.includes(px,a[i+13],pz,s.radius);
      if (!seen && !s.mesh.castShadow) continue;
      const at=(seen?s.n++:s.cap-++s.hidden)*16;
      for (let j=0;j<16;j++) target[at+j]=a[i+j];
    }
  }
  function compose(eye) {
    const {x,z}=eye;
    for (const s of slots) s.n=s.hidden=0;
    near.length=0;
    for (const c of cells.values()) {
      c.d=hypot(c.x-x,c.z-z);
      if (c.d<=ready) near.push(c);
    }
    near.sort((a,b)=>a.d-b.d);
    for (const c of near) {
      for (let k=0;k<c.sets.length;k++) {
        const a=c.sets[k]; if (!a) continue;
        const s=slots[k];
        if (c.d<=s.reach+fringe) pack(s,a,x,z);
        if (s.short && c.d<=s.short.reach+fringe) pack(s.short,a,x,z);
      }
      for (let k=0;k<c.over.length;k++) {
        const a=c.over[k]; if (!a) continue;
        const s=slots[k];
        if (c.d<=s.reach+fringe) pack(s,a,x,z,eye);
        if (s.short && c.d<=s.short.reach+fringe) pack(s.short,a,x,z,eye);
      }
    }
    for (const s of slots) {
      s.mesh.count=s.n; s.mesh.visible=s.n>0;
      if (s.n+s.hidden) {
        const m=s.mesh.instanceMatrix;
        if(s.hidden)m.array.copyWithin(s.n*16,(s.cap-s.hidden)*16);
        m.clearUpdateRanges(); m.addUpdateRange(0,(s.n+s.hidden)*16); m.needsUpdate=true;
      }
    }
  }
  const underwood=carries ? yield* createUnderwood({ parent:group, Q, shared, seasons, slots:models, grow:(i,j)=>grow(i,j,true), turned:(i,j)=>turned(i,j,true), cell:C }) : null;
  if (underwood) yield* underwood.prepare(0,-40);
  const field=new Meadow((x,z)=>{ const p=land.probe(x,z); return snowAt(p)>.5 || p.y<LAKE ? .12 : .62*smooth(.1,.9,p.trail-p.half); });
  return {
    field, group, underwood,
    // Sample the rooted plants before view culling so a turn of the head
    // cannot move a perch. The caller only reads the packed transforms.
    eachPlant(x,z,r,names,visit) {
      const reach=(r+fringe)**2;
      for (const c of cells.values()) {
        if ((c.x-x)**2+(c.z-z)**2>reach) continue;
        for (let k=0;k<c.sets.length;k++) {
          const a=c.sets[k];
          if (!a || !names.has(models[k].name)) continue;
          for (let i=0;i<a.length;i+=16) {
            if ((a[i+12]-x)**2+(a[i+14]-z)**2<r*r) visit(models[k],a,i);
          }
        }
      }
    },
    stage() {
      for (const s of slots) if (s.hidden) { s.mesh.count=s.n+s.hidden; s.mesh.visible=true; }
    },
    strike() {
      for (const s of slots) if (s.hidden) { s.mesh.count=s.n; s.mesh.visible=s.n>0; }
    },
    // Called before the field is handed to the materials, so that plants and grid move in the same frame.
    tread(dt,eye,contacts) { field.follow(eye.x,eye.z); field.update(dt,eye.x,eye.z,contacts); },
    waiting:()=>queue.length+(underwood?.waiting() ?? 0),
    // Repack the same warmed cells for the other eye, leaving the contact field at the walker.
    through(camera) {
      if (view.update(camera.position,camera)) compose(camera.position);
    },
    update(eye,camera,ahead=eye,behind=false) {
      const {x,z}=eye;
      const jump=hypot(x-lastX,z-lastZ);
      if (jump>C/2 || hypot(ahead.x-leadX,ahead.z-leadZ)>C/2) plan(x,z,ahead);
      const until=performance.now()+(behind ? 5 : jump>30 && z<-60 ? 16 : 1.4);
      let dirty=false;
      while (queue.length) {
        if (growNext()) dirty=true;
        if (performance.now()>=until) break;
      }
      if (view.update(eye,camera,dirty)) compose(eye);
      underwood?.update(x,z,queue.length ? 0 : until);
    },
    dispose() {
      cells.clear(); near.length=queue.length=0;
      field.texture.dispose(); skirt.dispose(); underwood?.dispose();
      if (crown) crown.dispose();
      for (const s of slots) s.mesh.material.dispose();
    },
  };
}
