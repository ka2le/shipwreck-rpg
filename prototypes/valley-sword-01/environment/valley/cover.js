// Everything knee-high. The grove's own plants and its new species grow in cells around the walker. A cell
// always grows the same way, because water, shade, height and season decide its community. Nothing is
// stored for places out of reach and nothing is planted twice.
import * as THREE from 'three';
import { TAU, Rand, clamp, lerp, smooth } from '../../../valley-01/util.js';
import { FlexField } from '../../../valley-01/interaction.js';
import { kin } from '../leaf.js';
import { LAKE } from './geography.js';
import { seasonal } from './habitat.js';

const { abs, cos, sin, floor, hypot, max, min, round, sqrt }=Math, C=8;

// Footprint, how far it follows the slope, fewest and most in a family, metres a trail keeps clear of it.
const KINDS={
  grass:[.2,.7,1,1,.1], sedge:[.3,.4,3,7,.2], oat:[.3,.4,3,6,.25], sorrel:[.22,1,6,12,.05], anemone:[.2,.7,7,14,.05], violet:[.17,.8,5,9,.02],
  tongue:[.24,.5,3,5,.15], bracken:[.6,.2,3,6,.55], butterbur:[.46,.35,4,8,.4], shuttlecock:[.55,.2,2,5,.6], fern:[.5,.35,3,6,.5], horsetail:[.26,.2,5,10,.3],
  kingcup:[.3,.5,3,6,.2], silverwort:[.34,.5,2,5,.2], bilberry:[.3,.6,6,13,.25], hummock:[.36,1,2,5,.3], 'raked-leaves':[.4,1,4,8,-.4], 'fallen-leaves':[.3,1,5,9,-.9],
  shrub:[.7,.2,1,4,.9], hazel:[.9,.06,1,2,1.1], beech:[.9,.06,1,2,1.1], spruce:[.8,.04,1,3,1], moonbell:[.16,.4,5,11,.1], windfall:[.5,1,1,1,.7], bramble:[.8,.35,1,3,.8], mushrooms:[.16,.6,2,5,0],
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
};
const TINY=new Set(['grass','sorrel','anemone','violet','sedge','oat','raked-leaves','fallen-leaves','bilberry','kingcup','tongue','mushrooms','horsetail','moonbell']);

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

export function* createCover({ parent, land, woodland, patch, solids, bare, Q, seed, root, mats, seasons, flora }) {
  const high=Q.name==='high', phone=Q.name==='phone', thick=high ? 1.3 : phone ? .5 : .92, far=high ? 1 : phone ? .72 : .86, n2=land.noise.n2;
  const group=new THREE.Group(); group.name='valley-cover'; parent.add(group);
  // Models come from the first walk, whichever of its two gardens grew them.
  const own=name=>{
    const list=[]; for (const m of root.children) if (m.isInstancedMesh && m.name===name && !list.some(v=>v.geometry===m.geometry)) list.push({ geometry:m.geometry, material:m.material });
    return list;
  };
  const stock={}, slots=[], reachOf={ grass:Q.fadeGrass[1]+1, sorrel:Q.fadeSmall[1]+1, 'fallen-leaves':Q.fadeSmall[1]+1, 'raked-leaves':Q.fadeSmall[1]+1, fern:42*far, shrub:43*far, silverwort:26*far, moonbell:26*far, mushrooms:17 };
  const caps={ grass:high ? 3400 : phone ? 620 : 1500, sorrel:900, 'raked-leaves':900, 'fallen-leaves':800, bilberry:900, anemone:900, oat:700, sedge:800, fern:620, violet:600 };
  for (const name of Object.keys(KINDS)) {
    const source=flora[name] ? flora[name].variants : own(name==='fern' ? (phone ? 'fern-far' : 'fern') : name).slice(0,2);
    if (!source.length) continue;
    const reach=min(flora[name]?.reach ?? reachOf[name] ?? 24,44), cast=!phone && ['fern','shrub','shuttlecock','butterbur','bracken','hazel','beech','spruce'].includes(name);
    stock[name]=source.map(({geometry,material})=>{
      // The first grove never had to let its larger plants go. Here they thin out before their reach.
      const kept=/leaf-\w+-\w+-true/.test(material.customProgramCacheKey()) || !material.customProgramCacheKey().includes('leaf-') || flora[name];
      if (!kept) material=kin(material,{ fade:[reach*.66,reach-1,5] });
      const cap=round((caps[name] ?? 420)/source.length*(phone ? .7 : 1)), mesh=new THREE.InstancedMesh(geometry,seasonal(material,seasons,{snow:.8}),cap);
      mesh.name='valley-'+name; mesh.castShadow=cast; mesh.receiveShadow=true; mesh.renderOrder=1; mesh.frustumCulled=false; mesh.matrixAutoUpdate=false; mesh.count=0; mesh.visible=false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh);
      slots.push({ mesh, reach, cap, n:0, sector:TINY.has(name) });
      return slots.length-1;
    });
  }
  yield;
  const stand={ oat:'sedge', bramble:'bracken', hazel:'beech', tongue:'sorrel', silverwort:'sedge' };
  const widest=max(...slots.map(s=>s.reach)), cells=new Map(), key=(i,j)=>(i+2048)*8192+j+4096;

  const u={ x:0, y:0, z:0 };
  function grow(i,j) {
    const R=Rand(((i*73856093)^(j*19349663)^(seed*83492791))>>>0), sets=[], x0=i*C, z0=j*C;
    if (abs(x0+4)<40 && z0>-66 && z0<34) return sets;
    const roofs=bare.filter(b=>hypot(x0+4-b.x,z0+4-b.z)<b.r+6.5);
    function set(name,x,z,s,facts) {
      let id=stock[name]; if (!id) id=stock[stand[name]]; if (!id) return false;
      for (const b of roofs) if ((x-b.x)**2+(z-b.z)**2<b.r*b.r) return false;
      const kind=KINDS[name], p=land.probe(x,z), y=p.y, d=p.trail-p.half;
      if (d<kind[4]+.28*s*kind[0] || z>-92 && patch(x,z)>-.4 || solids.hits(x,z,.02)) return false;
      const depth=max(LAKE,p.level)-y; if (depth>(facts.wade ? .42 : -.03) || p.snow>.6 && !facts.cold) return false;
      // Lean with the slope by the plant's own habit.
      const a=R()*TAU, k=kind[1], e=.22, gx=(y-land.probe(x+e,z).y)/e*k, gz=(y-land.probe(x,z+e).y)/e*k, l=1/hypot(gx,1,gz);
      u.x=gx*l; u.y=l; u.z=gz*l;
      if (l<.55) return false;
      const fx=sin(a), fz=cos(a); let ax=u.y*fz, ay=u.z*fx-u.x*fz, az=-u.y*fx; const m=1/hypot(ax,ay,az); ax*=m; ay*=m; az*=m;
      const bx=ay*u.z-az*u.y, by=az*u.x-ax*u.z, bz=ax*u.y-ay*u.x, t=s*R.range(.85,1.14), slot=id[floor(R()*id.length)];
      (sets[slot] ||= []).push(ax*s,ay*s,az*s,0,u.x*t,u.y*t,u.z*t,0,bx*s,by*s,bz*s,0,x,y-.025*s,z,1);
      return true;
    }
    const read=(x,z)=>{
      const p=land.probe(x,z), y=p.y, depth=max(LAKE,p.level)-y, wet=p.wet, snow=p.snow, trail=p.trail-p.half, up=y-LAKE, w=woodland(x,z,y), s=land.season(x,z,snow);
      return { y, depth, wet, snow, trail, up, w, autumn:s.autumn, mineral:s.mineral, hot:s.hot };
    };
    // A sward first. It thins under trees, in leaf litter and on stone, and stops at the snow.
    const mid=read(x0+4,z0+4), sward=(mid.depth>.1 ? .1 : 1)*(1-.62*mid.w)*(1-.85*mid.autumn)*(1-mid.snow)*(1-.96*mid.mineral)*(1-.7*mid.hot)*lerp(1,.6,smooth(70,130,mid.up));
    const blades=round(C*C*1.55*thick*sward*clamp(.86+.7*n2(x0*.045,z0*.045),.2,1.5));
    for (let k=0; k<blades; k++) {
      const x=x0+R()*C, z=z0+R()*C, tall=lerp(.75,1.5,clamp(.5+.9*n2(x*.09,z*.09),0,1))*R.range(.75,1.2);
      set('grass',x,z,tall*(mid.up<9 ? 1.15 : .92),mid);
    }
    // Then families. Each reads its own spot, so a seam can run through the middle of a cell.
    const families=round(6.4*thick*(1+.5*mid.w+.7*mid.autumn));
    for (let k=0; k<families; k++) {
      const x=x0+R()*C, z=z0+R()*C, f=read(x,z);
      let life, chance=1;
      if (f.depth>.03) { if (f.depth>.38) continue; life='shallows'; f.wade=true; chance=.55; }
      else if (f.depth>-.55 || f.wet<1.9) { life='reeds'; f.wade=true; }
      else if (f.mineral>.45) { life='stone'; chance=.16; }
      else if (f.snow>.5) { life='winter'; f.cold=true; chance=.26; }
      else if (f.hot>.5) { life='stone'; chance=.4; }
      else if (f.hot>.03 || f.snow>.04 && f.up<60) life='thaw';
      else if (f.autumn>.42) life='amber';
      else if (f.up>92) life='heath';
      else if (f.w>.36) life='wood';
      else life='meadow';
      if (R()>chance) continue;
      const list=LIFE[life]; let q=R()*list.reduce((a,b)=>a+b[1],0); const [name,,lo,hi]=list.find(b=>(q-=b[1])<0) || list[0], kind=KINDS[name];
      const n=max(1,round(R.range(kind[2],kind[3])*(TINY.has(name) ? thick : 1))), spread=sqrt(n)*kind[0]*.95, turn=R()*TAU;
      for (let m=0; m<n; m++) {
        const a=R.gauss()*1.3, b=R.gauss()*.8, out=clamp(hypot(a,b)*.6,0,1);
        set(name,x+(a*cos(turn)-b*sin(turn))*spread,z+(a*sin(turn)+b*cos(turn))*spread,lerp(hi,lo,out)*R.range(.9,1.08),f);
      }
    }
    // Leaves gather along both edges of a tread.
    if (mid.trail<7 && mid.snow<.4) for (let k=0; k<12*thick; k++) { const x=x0+R()*C, z=z0+R()*C, t=land.trail(x,z); if (t.d<t.w+1.1) set(mid.autumn>.3 || R()<.35 ? 'fallen-leaves' : 'sorrel',x,z,R.range(.6,1.2),mid); }
    return sets.map(a=>a && new Float32Array(a));
  }

  let lastX=1e9, lastZ=1e9, lastA=9, dirty=false, tick=0, shown=0;
  const queue=[], near=[];
  function plan(x,z) {
    tick++; queue.length=0;
    const r=widest+C*.71, ci=floor(x/C), cj=floor(z/C), n=Math.ceil(r/C);
    for (let a=-n; a<=n; a++) for (let b=-n; b<=n; b++) {
      const i=ci+a, j=cj+b, d=hypot((i+.5)*C-x,(j+.5)*C-z); if (d>r) continue;
      const k=key(i,j), cell=cells.get(k);
      if (cell) { cell.d=d; cell.tick=tick; } else queue.push({ i, j, k, d });
    }
    queue.sort((a,b)=>a.d-b.d);
    if (cells.size>420) for (const [k,c] of cells) if (c.tick<tick-40) cells.delete(k);
  }
  // Small plants behind the walker are not submitted. half is the view's own half angle: a cell counts as seen as
  // soon as any corner of it could come into view before the next turn is noticed. Where a species is short of
  // room, the farthest cells go without, and they hold the plants that have thinned out already.
  function compose(x,z,angle,half) {
    for (const s of slots) s.n=0;
    const dx=-sin(angle), dz=-cos(angle);
    near.length=0;
    for (const c of cells.values()) if (c.tick===tick) { c.far=hypot((c.i+.5)*C-x,(c.j+.5)*C-z); near.push(c); }
    near.sort((a,b)=>a.far-b.far);
    for (const c of near) {
      const d=c.far, seen=d<13 || Math.acos(clamp((((c.i+.5)*C-x)*dx+((c.j+.5)*C-z)*dz)/d,-1,1))<half+.3+Math.asin(5.7/d);
      for (let k=0; k<c.sets.length; k++) {
        const a=c.sets[k], s=slots[k]; if (!a || d>s.reach+5.7 || s.sector && !seen) continue;
        const n=min(a.length,(s.cap-s.n)*16); if (n<=0) continue;
        s.mesh.instanceMatrix.array.set(n===a.length ? a : a.subarray(0,n),s.n*16); s.n+=n/16;
      }
    }
    for (const s of slots) {
      s.mesh.count=s.n; s.mesh.visible=s.n>0;
      if (s.n) { const m=s.mesh.instanceMatrix; m.clearUpdateRanges(); m.addUpdateRange(0,s.n*16); m.needsUpdate=true; }
    }
  }
  const field=new Meadow((x,z)=>{ const p=land.probe(x,z); return p.snow>.5 || p.y<LAKE ? .12 : .62*smooth(.1,.9,p.trail-p.half); });
  function fill(until) { while (queue.length) { const c=queue.shift(); if (!cells.has(c.k)) cells.set(c.k,{ i:c.i, j:c.j, d:c.d, tick, sets:grow(c.i,c.j) }); dirty=true; if (performance.now()>until) break; } }

  return {
    field, group,
    // Called before the field is handed to the materials, so that plants and grid move in the same frame.
    tread(dt,eye) { field.follow(eye.x,eye.z); field.update(dt,eye.x,eye.z); },
    update(eye,camera) {
      const on=eye.z<-14; group.visible=on; if (!on) return; // the nearest cell is still out of every plant's reach
      const e=camera.matrixWorld.elements, angle=Math.atan2(e[8],e[10]), jump=hypot(eye.x-lastX,eye.z-lastZ), turn=abs(Math.atan2(sin(angle-lastA),cos(angle-lastA)));
      const now=performance.now();
      if (jump>1.4) plan(eye.x,eye.z);
      if (queue.length) fill(now+(jump>30 && eye.z<-60 ? 90 : 1.3)); // all at once only after a jump
      if (jump>1.4 || turn>.2 || dirty && (queue.length===0 || now-shown>130)) {
        compose(eye.x,eye.z,angle,Math.atan(1/camera.projectionMatrix.elements[0])); lastA=angle; dirty=false; shown=now;
        if (jump>1.4) { lastX=eye.x; lastZ=eye.z; }
      }
    },
    dispose() { field.texture.dispose(); for (const s of slots) s.mesh.material.dispose(); },
  };
}
