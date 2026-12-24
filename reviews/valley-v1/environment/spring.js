// The rock that holds the spring. A jointed escarpment stands behind the pool, steps down along the east
// shore and breaks into worn blocks at the waterline. Drier crags of the same rock frame the warm ledge.
import * as THREE from 'three';
import { TAU, Rand, Geo, clamp, lerp, place, smooth, sweep } from '../../../prototypes/valley-01/util.js';
import { SUN } from '../../../prototypes/valley-01/layout.js';
import { waterY } from './terrain.js';
import { block, strata, outcrop, bedrockMaterial, smax } from './bedrock.js';
import { courseSill, courseSpace, plunge, spring } from './course.js';

const V=THREE.Vector3, JOINT=.32;

// The first rocks also settled where a visitor can stand, and shared one random stream with the talus
// and shore stones that follow them. Their draws are replayed here call for call, so every solid keeps
// its place, size and order while the rock itself is redrawn.
function footing(R,terrain) {
  const burn=n=>{ while (n-->0) R(); };
  return (x,z,rx,rz,top,base=terrain.height(x,z)-1.4)=>{
    if (top<=base) return;
    const fall=x===16 && z===-50.5, drop=top-base, beds=Math.ceil(drop/1.37);
    burn(fall?35:36); // spin, 17 outline points, slant
    for (let i=0; i<beds; i++) {
      burn(479); // reach, lift, tone and 119 wobbles of four draws
      if (!(fall || lerp(base,top,(i+1)/beds)<waterY-.05)) burn(131); // plants on the bed
    }
    if (top-terrain.height(x,z)>.46) terrain.solid(x,z,Math.min(rx,rz)*.94);
  };
}

// x, z, half-widths, height above the pool. The first is the lip; the next two are the tall stacks.
const FRONT=[
  [16,-50.5,2.1,1.25,5.55], [13.15,-50.6,1.74,2.1,6.83], [19.25,-49.4,1.86,1.92,7.4],
  [13.46,-48.9,1.13,1.16,4.52], [18.38,-48.8,.82,1.36,3.8], [12.13,-48.67,.88,1.21,2.8],
  [20.9,-46,1.89,2.35,5.33], [21.72,-43,1.96,1.7,3.8], [11.36,-51.8,1.04,1.4,2.12],
  [15.74,-52,1.37,1.54,5.46], [20.19,-40.3,1.33,1.04,1.81],
  [17.71,-48,.71,.83,1.62], [14.13,-48,.68,.67,2.24],
];
// Crags around the warm ledge: x, z, radius, height above the soil.
const CRAGS=[
  [-18.8,-52.7,2.13,2.5],[-20.5,-56,1.48,3.6],[-21.5,-58.1,2.2,5.2],
  [-22,-63.7,2.44,4.6],[-19.8,-65.7,1.44,2.35],[-16.4,-67.3,1.39,1.16],
  [-14.6,-68.5,1.09,.75],[-13.65,-53.8,1.17,.82],[-15.72,-54.4,.95,1.14],
  [-9,-64.7,.76,.53],[-8,-65.8,1.13,.77],[-7.24,-64.5,.84,.72],
];
// Blocks that have come down to the waterline, then the broken ledge along the east shore.
const FALLEN=[
  [12.73,-47,1.1,.55],[14.5,-47.6,1.1,.72],[16.91,-47.1,.76,.58],
  [18.4,-46.54,1.72,1.4],[19.71,-44.3,1.35,.67],[20.26,-42,2.13,1.81],
  [19.9,-40.3,1.46,1.32],[19.4,-38.9,1.53,1.16],[18.6,-38,1.15,.84],
  [15.9,-37,1.23,.87],[14.8,-37,.71,.64],[18.3,-36,1.22,.84],
];
const SHELF=[[19.94,-42.9,1.24,2.38],[20.26,-44.27,1.04,3.55],[19.25,-46.5,1.23,2.94]];
// Rock beyond anyone's reach that ties the stacks into one hillside: x, z, half-widths, top.
const BEHIND=[
  [18.9,-52.4,3.3,1.8,4.9],[16.1,-54.5,1.5,1.05,6.5],[22.4,-47.6,1.8,2.2,4.5],
  [22.8,-43.7,1.7,2.3,2.8],[22.3,-40.3,1.6,1.7,1.7],
];

export function escarpment({terrain,root,mats,seed,Q,noise},stock) {
  const {put,stone,plant}=stock, phone=Q.name==='phone', high=Q.name==='high';
  const R=Rand(seed*19+3), rest=footing(R,terrain), rear=[];
  for (const [x,z,rx,rz,h] of FRONT) rest(x,z,rx,rz,waterY+h,waterY-1.6);
  for (let i=0; i<11; i++) {
    const x=R.range(10.6,23), z=R.range(-56,-52), rx=R.range(1.42,3.1), rz=R.range(.92,1.94), top=waterY+R.range(2.6,8.4);
    rest(x,z,rx,rz,top); rear.push([x,z,rx,rz,top]);
  }
  for (const [x,z,r,h] of CRAGS) rest(x,z,r,r*.91,terrain.height(x,z)+h);

  // Several talus fans, each shedding smaller fragments downslope.
  for (const [x,z,spread] of [
    [-7,-23,2.1],[7.54,-23.7,1.43],[12,-34,3.2],[-8,-30.7,2.81],
    [-2.64,-40,2.4],[-14,-45,3.1],[11.68,-48,2.34],[-2.8,-48,1.87],
    [9.44,-56,4.2],[-16.77,-50.23,1.69],[-6.3,-60.4,2],[-11.3,-68.65,2.8],
    [-15.5,-65.6,1.8],[-17.85,-61.1,2.24],[-.04,-69.3,3.95],
  ]) {
    for (let j=0; j<(phone?9:17); j++) {
      const a=x+R.gauss()*spread, b=z+R.gauss()*spread;
      const r=.079+R()**2*(1.74-j*.077);
      if (terrain.gap(a,b)<r*1.12 || terrain.pathDist(a,b)<.83+r || b>-20.7) continue;
      stone(a,b,r,r*R.range(.47,1.04),r*R.range(.86,1.12),R()*TAU);
    }
  }
  // Stones and rushes along the margin. The water is shin-deep by the snails.
  for (let i=0; i<170; i++) {
    const a=R()*TAU, q=R.range(.80,1.23);
    const x=15.6+7.6*q*Math.sin(a), z=-43.1+5.8*q*Math.cos(a);
    if (terrain.gap(x,z)<.62 || terrain.pathDist(x,z)<1.02) continue;
    const y=terrain.height(x,z), r=R.range(.09,.64);
    if (i%3===0 && terrain.normal(x,z).y>.86) stone(x,z,r,r*R.range(.36,.86),r*.92,a,y-.075);
    if (y>=waterY-.04 && y<waterY+.83) {
      const s=R.range(.8,1.46), wild=noise.n2(x*.41+7,z*.41);
      plant(wild>.12?'sedge':wild>-.16?'silverwort':'horsetail',x,z,s*.82,.28,.6);
      for (let j=0; j<4; j++) plant(j===3 && wild<0?'sedge':'grass',x+R.gauss()*.23,z+R.gauss()*.23,j===3?.62:1.05,.19,.3);
    }
  }
  for (const [x,z,r] of FALLEN) terrain.solid(x,z,r*.91);
  for (const [x,z,r] of SHELF) terrain.solid(x,z,r*.91);
  // ---- nothing below this line may add a solid or draw from R ----

  const B=Rand(seed*31+17), rock=strata(seed*29+5,noise,{strike:JOINT}), massif=[];
  const add=o=>massif.push(block(B,o)), askew=()=>JOINT+B.range(-.14,.14);
  for (const [x,z,rx,rz,h] of FRONT) {
    // Stay close to the solid each stack stands for. No face should hide an invisible wall.
    const lip=x===16, wide=Math.min(rx,rz)*.94*1.3;
    add({x,z,rx:lip?2.15:Math.min(rx,wide),rz:Math.min(rz,wide),foot:waterY-2,top:waterY+(lip?5.75:z===-52?5.9:h),
      yaw:lip?.05:askew(),lean:Math.min(.24,.05*h),cut:lip?0:h>5?7:5});
  }
  for (const [x,z,rx,rz,top] of rear) {
    const wide=Math.min(rx,rz)*.94*(x<15.6?1.18:1.6);
    add({x,z,rx:Math.min(rx,wide),rz:Math.min(rz,wide),foot:terrain.height(x,z)-1.2,top,yaw:askew(),lean:.3,cut:7});
  }
  for (const [x,z,rx,rz,h] of BEHIND) add({x,z,rx,rz,foot:waterY-1.4,top:waterY+h,yaw:askew(),lean:.35,cut:6});
  for (const [x,z,r,h] of SHELF) add({x,z,rx:r*1.02,rz:r*1.08,foot:waterY-1.4,top:waterY+h*1.12,yaw:askew(),lean:.2,cut:7});
  for (const [x,z,r,h] of FALLEN) {
    const base=Math.max(terrain.height(x,z)-.31,waterY-.09);
    add({x,z,rx:r*1.02,rz:r*B.range(.88,1.04),foot:base-1.1,top:base+h*1.24,yaw:B()*TAU,lean:.16,wear:.36,cut:8,grain:.42});
  }

  const carve=(d,x,y,z)=>{
    if (x>14 && x<18.2 && z<-46.4 && z>-54.6) {
      if (y>waterY+3.9) d=Math.min(d,courseSill(x,y,z)); // the course keeps a floor
      if (y>waterY+.95) d=smax(d,-courseSpace(x,y,z),.1); // the boulders at its foot take the blow
      // Spray has hollowed the wall behind the sheet.
      const a=Math.hypot((x-15.95)/1.7,(y-waterY-1.95)/2.4,(z+48.92)/1.02);
      if (a<1.6 && y<waterY+4.4) d=smax(d,1-a,.3);
    }
    const tide=(y-waterY-.12)/.24; // a shallow notch at the waterline
    if (tide>-3 && tide<3 && d<.7) d+=.13*Math.exp(-tide*tide)*smooth(1.3,1,terrain.pond(x,z));
    return d;
  };
  const damp=(x,y,z)=>{
    const up=y-waterY, r=Math.hypot(x-plunge.x,z-plunge.z), pool=smooth(1.95,1.1,terrain.pond(x,z));
    const splash=Math.exp(-((r/2.2)**2))*smooth(3.6,.5,up)+.34*Math.exp(-((r/4.6)**2));
    const behind=.98*Math.exp(-(((x-spring.x)/1.15)**2))*smooth(-47.4,-48.6,z)*smooth(-54.4,-53.4,z);
    return [clamp(Math.max(splash,behind,.9*pool*smooth(.55,.06,up)),0,1),pool];
  };
  const cell=high?.17:phone?.34:.225, stoneSkin=bedrockMaterial(mats.rock);
  const show=(cliff,name)=>{
    const m=new THREE.Mesh(cliff.geometry,stoneSkin);
    m.name=name; m.castShadow=m.receiveShadow=true; m.renderOrder=1; root.add(m);
    return cliff;
  };
  const cliff=show(outcrop({ blocks:massif, rock, carve, cell, ground:terrain.height, water:damp,
    lo:[9.4,waterY-3.2,-58.4], hi:[25.2,waterY+9.2,-34.2] }),'spring-bedrock');

  const crags=CRAGS.map(([x,z,r,h])=>{
    const y=terrain.height(x,z), low=h<1.2;
    return block(B,{x,z,rx:r*.98,rz:r*.93,foot:y-1.2,top:y+h,yaw:low?B()*TAU:askew(),lean:low?.12:.26,wear:low?.3:.18,cut:7,grain:low?.6:1});
  });
  const dry=(x,y,z)=>[.05,0];
  const ledge=show(outcrop({ blocks:crags.slice(0,9), rock, cell, ground:terrain.height, water:dry,
    lo:[-25.2,-13.4,-70.4], hi:[-11.8,-.6,-50] }),'ledge-crags');
  show(outcrop({ blocks:crags.slice(9), rock, cell:cell*.8, ground:terrain.height, water:dry,
    lo:[-10.6,-12.4,-67.6], hi:[-5.8,-7.2,-63] }),'ledge-crags');

  dress(cliff,ledge);
  shore();
  drapeRoots(cliff);

  // The water asks how much of the sun reaches it past the rock.
  const S=new V(SUN.x,SUN.y,SUN.z).normalize();
  function sunlit(x,y,z) {
    let open=1;
    for (let s=.3; s<13; s+=.3) {
      const d=cliff.probe(x+S.x*s,y+S.y*s,z+S.z*s);
      if (d<=0) return 0;
      open=Math.min(open,d*7/s);
    }
    return clamp(open,0,1);
  }
  return { probe:cliff.probe, land:cliff.land, brows:cliff.brows, sunlit };

  // Each plant goes where the finished rock offers it a place: shelves hold soil, lips let things hang
  // and joints keep ferns out of the sun.
  function dress(wet,sunny) {
    const F=Rand(seed*37+29), k=phone?.4:high?1.45:1, up=waterY;
    const scatter=(list,count,gap,fn)=>{
      const taken=[];
      for (let i=0; i<count*8 && taken.length<count && list.length; i++) {
        const s=F.pick(list);
        if (taken.some(p=>p.distanceToSquared(s.p)<gap*gap) || fn(s)===false) continue;
        taken.push(s.p);
      }
    };
    const at=(name,{p,n},size,align,sy=size,sink=0)=>put(name,place(p.x,p.y-sink,p.z,F()*TAU,size,align?n:null,align,sy),Math.floor(F()*6));
    // Leave the sheet and the wall behind it bare.
    const sheet=p=>Math.abs(p.x-spring.x)<1.45 && p.z>spring.source;
    const moss=(list,count)=>scatter(list,count,.2,s=>{
      for (let j=0; j<3; j++) put('moss-cushions',place(s.p.x+F.gauss()*.07,s.p.y-.012,s.p.z+F.gauss()*.07,F()*TAU,F.range(1.1,2.5),s.n,1));
    });
    moss(wet.ledges,120*k); moss(sunny.ledges,46*k);
    scatter(wet.ledges,34*k,.85,s=>sheet(s.p)?false:at('hummock',s,F.range(.5,1.05),.85,F.range(.45,.9),.03));
    scatter(wet.ledges,52*k,.6,s=>sheet(s.p)?false:at(F()<.26?'shuttlecock':'ferns',s,F.range(.5,1),.3,undefined,.03));
    scatter(wet.joints,58*k,.3,s=>sheet(s.p) && s.p.y>up+.9?false:at('tongue',s,F.range(.65,1.25),.62,undefined,.015));
    scatter(wet.joints,40*k,.3,s=>s.wet>.92?false:at('maiden',s,F.range(.7,1.3),.7,undefined,.01));
    scatter(wet.ledges,30*k,.4,s=>sheet(s.p)?false:at('tongue',s,F.range(.8,1.35),.35,undefined,.02));
    scatter(wet.brows,54*k,.34,s=>sheet(s.p) && s.p.z>-49.9?false:at('tassels',s,F.range(.8,1.5),0,F.range(.4,1.35)));
    scatter(wet.brows,20*k,.7,s=>sheet(s.p)?false:at('hanging',s,F.range(1,1.4),0,F.range(.6,1.7)));
    scatter(wet.ledges,38*k,.35,s=>sheet(s.p)?false:at(F()<.5?'sedge':'grass',s,F.range(.45,.9),.4));
    scatter(wet.ledges,18*k,1.05,s=>sheet(s.p) || s.p.y<up+1.9?false:at('shrubs',s,F.range(.6,1.2),.2,undefined,.05));
    // Seedlings found a hold where the stacks meet the sky.
    scatter(wet.ledges,11*k,1.5,s=>sheet(s.p) || s.p.y<up+2.7?false:at(F.pick(['beech','spruce','spruce','hazel']),s,F.range(.42,.95),.1,undefined,.05));
    scatter(sunny.ledges,20*k,.6,s=>at('bilberry',s,F.range(.7,1.25),.4,undefined,.02));
    scatter(sunny.ledges,26*k,.4,s=>at(F()<.35?'oat':'grass',s,F.range(.5,.95),.5));
    scatter(sunny.joints,18*k,.5,s=>at('ferns',s,F.range(.35,.6),.4,undefined,.02));
    scatter(sunny.ledges,5*k,1.8,s=>s.p.y<terrain.height(s.p.x,s.p.z)+1.4?false:at('spruce',s,F.range(.4,.75),.1,undefined,.05));
    // The accessible side of each cliff is a small fraction of its total
    // surface. Plant the lit margins separately so the foliage is visible
    // from shore, keeping the white water and the warm ledge clear.
    const flank=p=>p.z>-49.2 && p.y>up+.38 && !sheet(p)
      && (p.x<16 ? p.x<14.9 : p.x>17.15);
    scatter(wet.ledges.filter(s=>flank(s.p)),42*k,.38,s=>{
      at(F()<.5?'ferns':'shuttlecock',s,F.range(.7,1.25),.24,undefined,.05);
      at('tongue',s,F.range(.92,1.37),.42,undefined,.03);
    });
    scatter(wet.brows.filter(s=>flank(s.p)),33*k,.38,s=>{
      at('tassels',s,F.range(.95,1.72),0,F.range(.66,1.52));
      at('maiden',s,F.range(.82,1.35),.52,undefined,.02);
    });
    scatter(sunny.brows.filter(({n})=>n.x>.1||n.z>.35),22*k,.5,s=>{
      at('tassels',s,F.range(.65,1.1),0,F.range(.51,1.2));
      at('ferns',s,F.range(.45,.82),.5,undefined,.03);
    });
  }

  // Beyond the rock the bank closes over with shrubs and fern. The strand itself keeps cobbles, sedge
  // and a few golden kingcups, low enough to look across.
  function shore() {
    const F=Rand(seed*41+13), k=phone?.5:high?1.35:1;
    for (let i=0; i<150*k; i++) {
      const x=F.range(14.5,26), z=F.range(-46,-33.5), q=terrain.pond(x,z);
      if (q<1.16 || cliff.probe(x,terrain.height(x,z)+.4,z)<.25) continue;
      const deep=smooth(1.2,1.75,q), pick=F();
      if (pick<.34) plant('ferns',x,z,F.range(.8,1.35),.3,.5);
      else if (pick<.5) plant('shuttlecock',x,z,F.range(.8,1.2),.25,.5);
      else if (pick<.6) plant('butterbur',x,z,F.range(.8,1.3),.4,.4);
      else if (deep>.35) plant(pick<.92?'shrubs':F()<.5?'hazel':'beech',x,z,pick<.92?F.range(1,1.8):F.range(.7,1.25),.12,.6);
      else plant('sedge',x,z,F.range(.8,1.25),.3,.3);
    }
    for (let i=0; i<330*k; i++) { // cobbles gather in bars, mostly half under water
      const a=F()*TAU, q=F.range(.82,1.2), x=15.6+7.6*q*Math.sin(a), z=-43.1+5.8*q*Math.cos(a);
      if (terrain.gap(x,z)<.2 || terrain.pathDist(x,z)<.7 || noise.n2(x*.8,z*.8+3)<-.1) continue;
      const r=.035+.2*F()**2.4; stone(x,z,r,r*F.range(.45,.8),r*F.range(.8,1.1),F()*TAU,terrain.height(x,z)-r*.2);
    }
    for (let i=0; i<64*k; i++) {
      const a=F()*TAU, q=F.range(1,1.14), x=15.6+7.6*q*Math.sin(a), z=-43.1+5.8*q*Math.cos(a);
      if (terrain.gap(x,z)<.5 || terrain.pathDist(x,z)<.95 || noise.n2(x*.55-4,z*.55)<.02) continue;
      plant('kingcup',x,z,F.range(.85,1.35),.4,.2);
    }
  }

  // Roots of the trees above feel their way down to the water without ever leaving the stone.
  function drapeRoots({probe,land}) {
    const F=Rand(seed*43+7), g=new Geo({aBark:4}), n=new V(), d=new V(), step=high?.14:.19;
    for (const [x,z,hx,hz,len,r] of [
      [12.6,-49.7,-.5,1,5.4,.075],[13.3,-49.4,.2,1,6,.09],[12.2,-49.1,-.8,.7,3.6,.05],[11.7,-51.2,-.9,.5,3,.07],
      [18.7,-48.9,-.2,1,6.2,.085],[19.5,-48.7,.2,1,5.6,.06],[20.2,-46.4,-1,.2,5,.075],[20.6,-45.2,-1,.4,4,.05],[21.1,-42.8,-1,.3,3.4,.06],
    ].slice(0,phone?4:9)) {
      const p=new V(x,land(x,z),z), pts=[], away=new V(hx,0,hz).normalize();
      if (!Number.isFinite(p.y)) continue;
      for (let s=0; s<len; s+=step) {
        n.set(probe(p.x+.12,p.y,p.z)-probe(p.x-.12,p.y,p.z),probe(p.x,p.y+.12,p.z)-probe(p.x,p.y-.12,p.z),probe(p.x,p.y,p.z+.12)-probe(p.x,p.y,p.z-.12)).normalize();
        p.addScaledVector(n,clamp(r*.5*(1-s/len)-probe(p.x,p.y,p.z),-.3,.3));
        if (p.y<waterY-.2) break;
        pts.push(p.clone());
        // Outwards across a shelf, downwards on a face, wandering a little on both.
        d.copy(away).multiplyScalar(.25+1.3*smooth(.4,.9,n.y)); d.x+=F.gauss()*.42; d.z+=F.gauss()*.42; d.y-=1;
        d.addScaledVector(n,-d.dot(n)); if (d.lengthSq()<.01) break;
        p.addScaledVector(d.normalize(),step);
      }
      if (pts.length<5) continue;
      const phase=F()*TAU;
      sweep(g,pts,(t,a)=>lerp(r,.012,t**.8)*(1+.14*Math.sin(a*2+t*9+phase)+.1*Math.sin(t*27+phase)),high?7:5,
        (t,u,l)=>[u,l*.44+phase],(t,a)=>[[0,.66+.28*Math.cos(a),.5+.2*Math.cos(a),.5]]);
      for (let i=2; i<pts.length-1; i+=3) if (F()<.5) put('moss-cushions',place(pts[i].x,pts[i].y+r*.4,pts[i].z,F()*TAU,F.range(.7,1.3)));
    }
    if (!g.count) return;
    const m=new THREE.Mesh(g.build(),mats.bark); m.name='cliff-roots'; m.castShadow=m.receiveShadow=true; root.add(m);
  }
}
