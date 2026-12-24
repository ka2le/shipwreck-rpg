// What grows under the trees. Damp, shade and wear decide which community holds a place. Inside it plants
// stand in families that stretch along the contour, large in the middle and small at the margin. Hand-set
// groups mark the turns of the walk; they are planted first and everything else gives way to them.
import * as THREE from 'three';
import { TAU, Rand, clamp, lerp, smooth } from '../../../prototypes/valley-01/util.js';
import { MOONBELLS, coversGap } from '../../../prototypes/valley-01/layout.js';
import { habitats, routes, valleyFloor } from './terrain.js';
import { ecology } from './soil.js';
import { ancients } from './growth.js';

// Height and footprint in metres at full size, how far it follows the slope, how much it rustles, and how
// many stand together.
const KINDS = {
  grass:[.36,.15,.66,.29,9,16], sedge:[.6,.27,.5,.4,4,9], oat:[.72,.25,.4,.34,3,6], bilberry:[.33,.24,.6,.34,7,14],
  sorrel:[.11,.2,1,.22,8,14], anemone:[.19,.17,.7,0,7,13], violet:[.1,.15,.8,0,5,9], tongue:[.3,.2,.5,.2,3,6], maiden:[.28,.2,.6,.2,2,4],
  ferns:[.7,.46,.4,.9,3,6], shuttlecock:[1.02,.5,.2,.9,3,5], bracken:[.95,.58,.2,.9,3,6], butterbur:[.5,.4,.35,.6,3,7], horsetail:[.76,.22,.15,.3,4,9],
  silverwort:[.34,.28,.5,.6,3,5], bramble:[.62,.7,.35,.8,1,3], hummock:[.13,.3,1,0,2,5],
  shrubs:[1.12,.6,.18,.85,2,4], hazel:[2.05,.8,.08,.7,1,2], beech:[2.25,.85,.06,.7,1,2], spruce:[1.7,.62,.04,.6,1,2],
  'raked-leaves':[.06,0,1,0,4,8], 'fallen-leaves':[.03,0,1,0,5,9], windfall:[.1,.4,1,.2,1,1],
};
const WOODY = new Set(['shrubs','hazel','beech','spruce']); // these stand over the others

// Species, share, smallest and largest size.
const COMMUNITY = {
  dell:   [['shuttlecock',2.6,.68,1.12],['ferns',4.2,.68,1.25],['tongue',1.4,.8,1.3],['sorrel',2.6,.8,1.3],['violet',.7,.8,1.2],['hummock',.8,.6,1.3],['butterbur',.7,.7,1]],
  flush:  [['sedge',5,.66,1.2],['butterbur',2.2,.7,1.25],['horsetail',1.6,.7,1.1],['silverwort',1,.7,1.1],['ferns',1,.6,1],['grass',1.6,.8,1.2]],
  brake:  [['bracken',4.6,.7,1.18],['bramble',1.1,.7,1.1],['grass',2.8,.7,1.2],['ferns',.8,.7,1.1],['anemone',1,.8,1.2]],
  glade:  [['grass',5,.75,1.3],['oat',1.9,.7,1.12],['anemone',2,.8,1.3],['violet',1,.9,1.2],['sedge',.9,.6,.9],['sorrel',1.6,.8,1.2]],
  heath:  [['bilberry',6.2,.72,1.35],['hummock',1.5,.7,1.5],['oat',1.1,.6,1],['sorrel',1,.7,1.1],['spruce',.3,.4,.95],['grass',1,.6,1]],
  hollow: [['raked-leaves',3.2,.8,1.5],['fallen-leaves',2.4,.8,1.4],['windfall',.5,.6,1.15],['anemone',1.3,.8,1.2],['ferns',1,.6,1],['hummock',.9,.6,1.2],['grass',.8,.5,.9]],
  thicket:[['shrubs',3.6,.95,1.75],['ferns',3.4,.8,1.35],['hazel',1,.65,1.22],['beech',.9,.55,1.22],['spruce',.75,.6,1.4],['bramble',1.5,.8,1.2],['bracken',1.3,.8,1.2]],
};

// Each turn of the walk has a group of its own: species, x, z, how many, spread, smallest and largest size.
const ACCENTS = [
  // Coming over the lip, a fern bank on the open side and a young beech above it.
  ['beech',6.4,-23.5,1,1,.82,.9], ['shuttlecock',5.0,-22.1,4,1,.8,1.12], ['anemone',4.5,-24.7,13,1.2,.9,1.25],
  // The fork: tall plumes hold the wedge between the two trails, a shed branch and moss lie at its point.
  ['beech',.75,-31.5,1,1,.7,.8], ['shuttlecock',1.35,-29.7,4,.9,.84,1.12], ['windfall',1.55,-28.35,1,0,1,1], ['hummock',1.7,-28.5,5,.9,.7,1.35], ['anemone',1.8,-28.1,11,1,.9,1.25],
  // Bracken closes the back of the pelican bloom's clearing.
  ['hazel',9.7,-31.9,1,1,.8,.9], ['bracken',8.6,-31.6,5,1.1,.85,1.15], ['ferns',8.3,-34.1,4,1,.75,1.05],
  // Plumes on the hill side answer broad leaves on the water side, and the pool opens between them.
  ['shuttlecock',4.9,-38.3,4,1,.85,1.1], ['butterbur',9.9,-35.9,6,1,.85,1.2], ['hazel',3.3,-39.4,1,1,.85,.95],
  // Rushes stand in the shallows where they frame the fall without crossing it.
  ['horsetail',9.7,-45.9,9,1.1,.75,1], ['sedge',8.9,-46.9,6,1,.7,1], ['horsetail',14.2,-38.1,8,1.1,.7,1], ['kingcup',9.0,-45.1,5,1,.9,1.25],
  ['beech',3.4,-43.4,1,1,.78,.9], ['ferns',4.3,-44.8,5,1.2,.8,1.15], ['tongue',6.7,-49.0,6,1,.9,1.3],
  // Past the octo-rat the slope dries out.
  ['hazel',7.6,-51.4,1,1,.85,1], ['spruce',-4.5,-58.9,2,1.6,.6,.95], ['bilberry',-4.9,-57.7,15,1.3,.9,1.35], ['hummock',-3.7,-57.0,4,1,.8,1.4],
  // Two spruces frame the last view. Bracken makes a gate on the way back.
  ['spruce',-12.1,-69.7,1,1,.72,.8], ['spruce',-4.6,-70.1,1,1,.6,.7], ['bracken',-9.6,-34.9,4,1,.85,1.12], ['bracken',-5.3,-36.9,4,1,.8,1.1], ['bramble',-12.6,-43.6,2,1,.9,1.1],
];

export function floorCover({terrain,seed,Q,noise},{plant,stone}) {
  const R=Rand(seed*479+91), phone=Q.name==='phone', high=Q.name==='high', thick=phone?.6:high?1.25:1;
  const soil=ecology(terrain,noise,valleyFloor), slope=new THREE.Vector3(), beds=[new Map(),new Map()];

  // Both trails, half a metre at a time.
  const walk=[];
  for (const route of routes) for (let i=1; i<route.length; i++) {
    const [ax,az]=route[i-1], [bx,bz]=route[i], l=Math.hypot(bx-ax,bz-az);
    for (let t=0; t<l; t+=.5) walk.push({x:lerp(ax,bx,t/l),z:lerp(az,bz,t/l),dx:(bx-ax)/l,dz:(bz-az)/l});
  }
  // Nothing hides an animal from the stretch of trail that leads up to it.
  const watch=Object.values(habitats).map(s=>({...s,from:walk.filter(p=>Math.hypot(p.x-s.x,p.z-s.z)<s.r+5.5)}));
  const between=(s,x,z)=>{
    const ex=x-s.x, ez=z-s.z;
    return ex*ex+ez*ez<(s.r+5.6)**2 && s.from.some(p=>{
      const ux=p.x-s.x, uz=p.z-s.z, t=(ex*ux+ez*uz)/(ux*ux+uz*uz);
      return t>0 && t<1 && (ex-ux*t)**2+(ez-uz*t)**2<.3;
    });
  };
  // How tall a plant may stand. Growth leans back from the walk and keeps its views open.
  function ceiling(x,z,d) {
    let h=(d-.52)*1.02;
    if (watch.some(s=>between(s,x,z))) h=Math.min(h,.36);
    if (z<-36.5 && z>-47.6 && x>6.4 && x<15.6) h=Math.min(h,.46); // the pool and its fall
    else if (z<-32.4 && z>-47.6 && x>5 && x<16.5) h=Math.min(h,1.2); // the first sight of them from above
    if (z<-66 && Math.abs(x+8.35)<3.4) h=Math.min(h,z<terrain.end(x)?.8:.5);
    if (Math.hypot(x+12,z+60)<6.6) h=Math.min(h,.4); // only tufts take hold on the warm ledge
    return h;
  }
  function settle(bed,x,z,r) {
    const i=Math.floor(x/.7), j=Math.floor(z/.7);
    for (let a=-2; a<3; a++) for (let b=-2; b<3; b++) {
      for (const q of bed.get((i+a)*4096+j+b)||[]) if ((x-q.x)**2+(z-q.z)**2<((r+q.r)*.76)**2) return false;
    }
    const k=i*4096+j; if (!bed.has(k)) bed.set(k,[]);
    bed.get(k).push({x,z,r}); return true;
  }
  function sow(name,x,z,s,free=false) {
    if (z>-20.4) return false;
    const [tall,wide,lean,rustle]=KINDS[name], size=free ? s : Math.min(s,ceiling(x,z,terrain.pathDist(x,z))/tall);
    if (size<s*.58 || terrain.blocked(x,z,.035)) return false;
    if (wide && !settle(beds[WOODY.has(name)?1:0],x,z,wide*size)) return false;
    return plant(name,x,z,size,lean,rustle);
  }
  function family(name,x,z,{n,spread=1,low=.75,top=1.2,free}={}) {
    const [,wide,,,lo,hi]=KINDS[name], count=n ?? Math.max(1,Math.round(R.range(lo,hi)*thick));
    if (count===1 && sow(name,x,z,R.range(low,top),free)) return;
    const r=Math.sqrt(count)*Math.max(wide,.16)*1.05*spread; terrain.normal(x,z,slope);
    const l=Math.hypot(slope.x,slope.z)||1, gx=slope.x/l, gz=slope.z/l;
    for (let i=0,made=0; i<count*1.7 && made<count; i++) {
      const a=R.gauss(), b=R.gauss(), out=clamp(Math.hypot(a,b)*.62+R.range(-.22,.22),0,1);
      if (sow(name,x+(gx*b*.8-gz*a*1.35)*r,z+(gz*b*.8+gx*a*1.35)*r,lerp(top,low,out),free)) made++;
    }
  }
  const choose=list=>{ let k=R()*list.reduce((s,q)=>s+q[1],0); return list.find(q=>(k-=q[1])<0)||list[0]; };

  for (const [name,x,z,n,spread,low,top] of ACCENTS) {
    if (name==='kingcup') { for (let i=0; i<n; i++) plant(name,x+R.gauss()*.6,z+R.gauss()*.5,R.range(low,top),.4); continue; }
    family(name,x,z,{n:n>3?Math.max(3,Math.round(n*Math.min(1,thick+.15))):n,spread,low,top,free:name==='horsetail'||name==='windfall'});
  }
  // The strange plants keep the places they had on the first walk down.
  for (const [x,z] of [[4.7,-23.9],[-1.42,-27.8],[2.65,-32.6],[9.2,-37.4],
    [6.45,-42.6],[4.3,-46],[3.3,-54.4],[-5.8,-55.2],[-9,-42],[-14,-36],[-8,-67]]) {
    for (let j=0; j<14; j++) {
      const a=x+R.gauss()*.72, b=z+R.gauss()*.69;
      if (terrain.pathDist(a,b)>.6) plant(j<8?'moonbell':j<11?'crosier':'mushrooms',a,b,R.range(.71,1.26),.37,.26);
    }
  }

  // The verge. Small things crowd the edge of the tread, thin out to bare litter and close up again.
  walk.forEach((p,i)=>{
    for (const side of [-1,1]) {
      const wave=noise.n2(i*.12+side*40,side*7.7), at=o=>[p.x-p.dz*side*o+p.dx*R.range(-.3,.3),p.z+p.dx*side*o+p.dz*R.range(-.3,.3)];
      const count=wave<-.26 ? 0 : (wave>.18 ? 3 : 2)*thick;
      for (let j=0; j<count; j++) {
        const o=.64+Math.abs(R.gauss())*.58, [x,z]=at(o), s=soil(x,z);
        const name=s.moist>.6 ? R.pick(['sedge','grass','violet','tongue','sorrel','grass'])
          : s.moist<.38 || s.needles>.4 ? R.pick(['grass','bilberry','oat','hummock','grass','raked-leaves'])
            : R.pick(['grass','grass','sorrel','violet','anemone','hummock']);
        sow(name,x,z,R.range(.6,1.1)*lerp(.62,1,smooth(.6,1.5,o)));
      }
      if (R()<(wave<-.26 ? .5 : .16)) { const [x,z]=at(R.range(.72,1.5)); sow('raked-leaves',x,z,R.range(.7,1.35)); }
      // Behind it, knee-high shoulders that lean in from the bank.
      if (i%3===0 && noise.n2(i*.06+side*11,3.3)>-.16) {
        const [x,z]=at(R.range(1.3,2.6)), s=soil(x,z);
        const name=s.moist>.6 ? R.pick(['ferns','shuttlecock','butterbur','ferns']) : s.moist<.38 ? R.pick(['bracken','bilberry','ferns','shrubs'])
          : R.pick(['ferns','bracken','shuttlecock','ferns','shrubs']);
        family(name,x,z,{n:R()<.5?2:3,low:.55,top:1});
      }
    }
    // On the tread itself: leaves where they drift, stones where rain has run.
    const o=R.gauss()*.6, x=p.x-p.dz*o, z=p.z+p.dx*o; if (z>-20.4) return;
    const s=soil(x,z);
    if (R()<.42+.5*s.drift) plant('fallen-leaves',x,z,R.range(.6,1.45),1);
    if (R()<s.gravel*.6 && terrain.gap(x,z)>.35) for (let j=0; j<4; j++) {
      const r=.018+.075*R()**2; stone(x+R.gauss()*.32,z+R.gauss()*.32,r,r*R.range(.4,.75),r*R.range(.7,1.1),R()*TAU);
    }
    if (R()<.07) plant('sticks',x+R.gauss()*.4,z+R.gauss()*.4,R.range(.6,1.2),1);
  });

  // Old trunks gather ferns in their hollows and leaves on their lee side.
  for (const [tx,tz,r] of ancients) for (let i=0; i<22*thick; i++) {
    const a=i*2.4+R.range(-.3,.3), o=r*1.25+.2+Math.abs(R.gauss())*1.1, x=tx+Math.cos(a)*o, z=tz+Math.sin(a)*o, lee=Math.cos(a)*.83+Math.sin(a)*.55;
    sow(lee>.4 && R()<.55 ? 'raked-leaves' : R.pick(['ferns','tongue','sorrel','hummock','ferns','violet','maiden']),x,z,R.range(.6,1.15));
  }
  for (let i=0; i<1500*thick; i++) {
    const z=R.range(-72,-20.6), x=R.range(terrain.west(z)-3,terrain.east(z)+3), t=terrain.trunkDist(x,z);
    if (t>.06 && t<.85) sow(R.pick(['hummock','raked-leaves','ferns','sorrel','tongue','bilberry']),x,z,R.range(.55,1.1));
  }
  for (const s of watch) for (let i=0; i<40*thick; i++) {
    const a=R()*TAU, l=s.r+R.range(.12,1.15), x=s.x+l*Math.cos(a), z=s.z+l*Math.sin(a);
    if (terrain.pathDist(x,z)<.97 || z>s.z && Math.abs(x-s.x)<s.r*.94) continue;
    sow(s.r===5 ? R.pick(['oat','grass','grass','bilberry']) : R.pick(['grass','sedge','grass','hummock','ferns','violet']),x,z,R.range(.5,.92));
  }

  // The rest of the hill, one family and its companions at a time.
  function holds(s,x,z,outer) {
    const n=k=>.42*noise.n2(x*.1+k*13.7,z*.1-k*7.3), light=1-s.shade;
    const score=[['dell',.95*s.moist+.7*s.shade-.62+n(1)], ['flush',1.7*s.moist-.86+.35*smooth(2.3,1.2,s.q)+n(2)],
      ['brake',.35*light-1.1*Math.abs(s.moist-.46)+n(3)], ['glade',.8*light-.25-.5*Math.abs(s.moist-.5)+n(4)],
      ['heath',.75*s.needles+.7*(1-s.moist)-.42+n(5)], ['hollow',.55*s.shade+.5*s.drift-.2+n(6)], ['thicket',outer]];
    return score.reduce((a,b)=>b[1]>a[1]?b:a)[0];
  }
  const step=phone?3.1:high?2.05:2.4;
  for (let z0=-74; z0<-19.6; z0+=step) for (let x0=terrain.west(z0)-7; x0<terrain.east(z0)+7; x0+=step) {
    const x=x0+R.range(-.5,.5)*step, z=z0+R.range(-.5,.5)*step;
    if (z>-20.4 || terrain.pond(x,z)<1.05) continue;
    const s=soil(x,z), beyond=Math.max(terrain.west(z)-x,x-terrain.east(z),terrain.end(x)-z);
    const list=COMMUNITY[holds(s,x,z,.75*smooth(3.4,7.5,s.d)+.45*smooth(-1.5,1,beyond)-.12)];
    const [lead,,low,top]=choose(list); family(lead,x,z,{low,top});
    if (beyond>3.5) continue; // seen only as a green wall
    for (let j=0; j<2; j++) {
      if (R()>.72) continue;
      const [mate,,a,b]=choose(list), [,,,,lo]=KINDS[mate];
      family(mate,x+R.gauss()*.9,z+R.gauss()*.9,{n:Math.max(1,Math.round(lo*.75*thick)),low:a,top:b});
    }
  }
  // The last metres open between knee-high fans, with the trail disappearing in the grass before the drop.
  for (let i=0; i<150*thick; i++) {
    const x=R.range(-21,14), z=terrain.end(x)+R.range(-5.6,.9);
    sow(R.pick(['ferns','ferns','shrubs','bracken','bilberry','spruce','oat','shrubs']),x,z,R.range(.75,1.5));
  }
  // Fill the low gaps behind the designed verge, away from contact with
  // animals and the dodge space on either side of the path.
  for (let i=0; i<540*thick; i++) {
    const z=R.range(-69,-21), x=R.range(terrain.west(z),terrain.east(z));
    const d=terrain.pathDist(x,z);
    if (d<1.6 || d>5.1 || terrain.gap(x,z)<.52 || terrain.pond(x,z)<1.07) continue;
    const wet=soil(x,z).moist>.52;
    family(wet?R.pick(['sedge','ferns','tongue','butterbur']):R.pick(['grass','bracken','bilberry','bramble']),
      x,z,{n:phone?2:4,low:.55,top:1.04});
  }
}

// The first grove keeps its composition. A few small families join it off the tread, all of them lower
// than the ferns already there and none of them in front of the framed peaks.
export function groveFloor({terrain,seed,Q},{plant}) {
  const R=Rand(seed*487+53), count=Q.name==='phone'?26:Q.name==='high'?120:74;
  const kinds=[['violet',6,.8,1.2],['anemone',8,.8,1.2],['tongue',4,.7,1.1],['hummock',3,.6,1.2],['raked-leaves',5,.7,1.3],['sedge',4,.5,.75],['bilberry',7,.7,1.1]];
  for (let i=0; i<count; i++) {
    const z=R.range(-19.6,15.5), x=terrain.pathX(z)+R.sign()*lerp(1.15,7.5,R()**1.3), [name,n,low,top]=R.pick(kinds);
    if (MOONBELLS.some(([a,b])=>Math.hypot(a-x,b-z)<1.1)) continue;
    const near=terrain.trunkDist(x,z)<1.3, kind=near && R()<.5 ? 'tongue' : name;
    for (let j=0; j<n; j++) {
      const a=x+R.gauss()*.5, b=z+R.gauss()*.42, s=R.range(low,top);
      if (terrain.pathDist(a,b)<.95 || terrain.blocked(a,b,.05) || coversGap(a,terrain.height(a,b)+.3,b,.3)) continue;
      plant(kind,a,b,s,.6);
    }
  }
}
