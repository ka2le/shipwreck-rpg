// The tree that was too large to be a tree. The first vista paints it as a shape in the haze. Here it
// stands on the end of its spur: dead at the heart, hollow, and open on two sides to the trail that walks
// through it. From the south its crown is whole. The side that faces the sun has been bare for a long time.
import * as THREE from 'three';
import { TAU, Rand, Geo, clamp, lerp, place, smooth, sweep, wrapPi } from '../../../valley-01/util.js';
import { PLACES } from './geography.js';
import { copies, still, weathered } from './relics.js';
import { merge } from './timber.js';

const V=THREE.Vector3, { abs, atan2, cos, sin, exp, hypot, max, min, round, floor, PI }=Math;
const HEIGHT=77, DOORS=[1.45,-1.39], HALF=2.5, TOP=6.4; // doors: angle (x = cos, z = sin), half-width, height
const RENT=-2.30;                                       // a long split toward the sun
const TIERS=[[.50,27],[.63,24.6],[.76,18.5],[.87,9]];   // the painted crown: height and half-width

export function* growElder({ parent, land, solids, noise, Q, seed, root, mats, bare, art, shared }) {
  const at=PLACES.elder, R=Rand(seed*61+5), high=Q.name==='high', phone=Q.name==='phone', y0=land.height(at.x,at.z)-.15;
  const group=new THREE.Group(); group.name='hollow-elder'; parent.add(group);
  // Fins stand where the great roots leave, well away from both doors.
  const roots=[.35,.86,2.05,2.62,3.2,3.86,-1.98,-.72,-.18].map(a=>({ a, L:R.range(11,19), r:R.range(.95,1.5), wave:R()*TAU }));
  const center=h=>new V(at.x+3.8*sin(h*.028)*h/HEIGHT,y0+h,at.z-3*sin(h*.021)*h/HEIGHT);
  const taper=h=>lerp(6.9,1.2,Math.pow(clamp(h/HEIGHT,0,1),.82))*(1-.96*smooth(.95,1,h/HEIGHT));
  function outer(a,h) {
    let fin=0; for (const q of roots) fin=max(fin,exp(-((wrapPi(a-q.a-.018*h)/.21)**2))*q.r);
    const low=exp(-max(0,h)/5.2), n=noise.n3(cos(a)*1.6+9,h*.13,sin(a)*1.6), m=noise.n3(cos(a)*4.6,h*.5,sin(a)*4.6), t=taper(h);
    return t*(1+.055*n+.028*sin(a*11+h*.10+2.1*n))+low*(.75+3*fin)+(.52*fin*exp(-max(0,h)/26)+.14*m)*min(1,t);
  }
  const inner=(a,h)=>max(.35,lerp(5.0,3.3,smooth(0,24,h))*(1-smooth(26,43,h)*.94)+.24*noise.n3(cos(a)*2,h*.22,sin(a)*2)+.12*sin(a*13+h*.3));

  // Below one lies the opening.
  const doorway=(a,h)=>min(...DOORS.map(d=>hypot(wrapPi(a-d)*6.6/HALF,Math.pow(max(0,h)/TOP,1.35))));
  const rent=(a,h)=>{ const t=(h-4.2)/25; return t<0 || t>1 ? 9 : abs(wrapPi(a-RENT-.10*sin(h*.32)-.012*h))*(6-h*.05)/(.12+1.5*Math.sqrt(4*t*(1-t))*(1-.35*t)); };

  // ---- two shells, with the triangles of each opening left out ----
  const cols=high ? 144 : phone ? 64 : 92, rows=high ? 74 : phone ? 32 : 48;
  function shell(radius, low, top, power, inside) {
    const g=new Geo({aBark:4}), P=new Float32Array(rows*cols*3), hs=[], turn=(inside ? 1 : -1)*TAU/cols, W=cols+1, kept=[];
    for (let i=0; i<rows; i++) {
      const h=lerp(low,top,Math.pow(i/(rows-1),power)), c=center(h); hs.push(h);
      for (let j=0; j<cols; j++) { const a=j*turn, r=radius(a,h), o=(i*cols+j)*3; P[o]=c.x+cos(a)*r; P[o+1]=c.y; P[o+2]=c.z+sin(a)*r; }
    }
    g.surface(rows,cols,P,true,(i,j)=>[j/cols*(inside ? 12 : 17),hs[i]/2.6],(i,j)=>{
      const a=j*turn, h=hs[i];
      return [inside ? [.55,lerp(.30,.92,smooth(5,30,h))*(.78+.22*sin(a*13)),.34*smooth(8,0,h),.30+.4*smooth(2,20,h)]
        : [.18+.4*smooth(3,0,h),lerp(.58,1,smooth(0,3.5,h)),.40*smooth(12,0,h)+.14*cos(a-1.1)+.10,.40]];
    });
    for (let k=0; k<g.i.length; k+=3) {
      let j=0, h=0; for (let e=0; e<3; e++) { const q=g.i[k+e]; j+=(q%W)/3; h+=hs[floor(q/W)]/3; }
      if (doorway(j*turn,h)>=1 && rent(j*turn,h)>=1) kept.push(g.i[k],g.i[k+1],g.i[k+2]);
    }
    g.i=kept; return g.build();
  }
  still(group,shell(outer,-2.4,art?32:HEIGHT,1.55,false),mats.bark,'elder-bark'); yield;
  const heart=weathered(mats.bark,{ dark:[.030,.020,.013], light:[.285,.195,.118], moss:.6 });
  const hollow=still(group,shell(inner,-1.4,43,1.25,true),heart,'elder-heartwood',{ cast:false }); yield;

  const wood=new Geo({aBark:4}), seg=high ? 11 : phone ? 6 : 8;
  const limb=(pts,r0,r1,n,moss=.4)=>sweep(wood,pts,(t,a)=>lerp(r0,r1,t)*(1+.10*sin(a*3+t*9+r0*7)+.07*sin(t*27+a)),n,(t,u,l)=>[u*max(1,round(r0*5)),l/2.4],(t,a)=>[[.25,.66+.32*cos(a),moss*(.55+.45*cos(a)),.38]]);

  // ---- rims ----
  // Living wood has tried to close each wound. It runs from the bark through to the heartwood, so the whole
  // depth of the wall can be seen in passing. Share of the way inward, metres back from the opening, lift.
  const RIM=[[0,.85,.05],[0,.34,.44],[0,-.16,.34],[.35,-.40,0],[.7,-.32,0],[1,-.04,-.26],[1,.34,-.32],[1,.85,-.03]];
  function edge(outline, q, k, back, lift) {
    const [a,h]=outline(q,back+.10*sin(q*31+k*4)+.07*sin(q*67+back*5)), up=max(0,h), r=lerp(outer(a,up),inner(a,up),k)+lift, c=center(h);
    return [c.x+cos(a)*r,y0+h,c.z+sin(a)*r];
  }
  function rim(outline, n, closed, length) {
    const P=[]; for (const [k,back,lift] of RIM) for (let i=0; i<n; i++) P.push(...edge(outline,i/(closed ? n : n-1),k,back,lift));
    const turns=round(length/2.3), light=[.82,.95,.9,.66,.6,.58,.6,.56], moss=[.5,.62,.5,.32,.22,.2,.2,.2];
    wood.surface(RIM.length,n,P,closed,(i,j)=>[i*.42,j/(closed ? n : n-1)*turns],i=>[[.5,light[i],moss[i],.46]]);
  }
  const door=d=>(q,back)=>[d-cos(q*PI)*(HALF+back)/6.6,Math.pow(max(0,sin(q*PI)),.72)*(TOP+back+1.1)-1.1];
  const split=(q,back)=>{ const t=(1-cos(q*TAU))/2, h=lerp(4.2-back,29.2+back,t); return [RENT+.10*sin(h*.32)+.012*h-sin(q*TAU)*(1.5*(1-.35*t)+.1+back)/(6-h*.05),h]; };
  for (const d of DOORS) rim(door(d),high ? 34 : phone ? 16 : 24,false,18);
  rim(split,high ? 60 : phone ? 26 : 40,true,53);

  // ---- roots like fallen trunks ----
  const seats=[];
  for (const q of roots) {
    const pts=[], crest=[];
    for (let i=0; i<=13; i++) {
      const t=i/13, r=lerp(6.2,6.2+q.L,t), a=q.a+.16*sin(t*5+q.wave)*t, x=at.x+cos(a)*r, z=at.z+sin(a)*r, w=q.r*(1.05-.86*t), g=land.height(x,z);
      const y=g+w*lerp(.75,-.25,t)+.35*sin(t*9+q.wave)*t*(1-t);
      pts.push(new V(x,y,z));
      if (i>1 && w*lerp(1.75,.75,t)>.46) { solids.add(x,z,w*.95).hold=true; if (i<11) seats.push([x,y+w*.93,z,w]); }
      crest.push([x,y,z,lerp(q.r*1.12,.16,t)]);
    }
    land.holds?.limb(crest);
    for (const [r,w] of [[7.9,1.2],[9.2,1.02]]) solids.add(at.x+cos(q.a)*r,at.z+sin(q.a)*r,w*q.r);
    limb(pts,q.r*1.12,.16,seg,.62);
    if (!phone) for (const s of [-1,1]) {
      const p=pts[5+floor(R()*4)], b=q.a+s*R.range(.5,.9), L=q.L*.34, kid=[];
      for (let i=0; i<=6; i++) { const t=i/6, x=p.x+cos(b)*L*t, z=p.z+sin(b)*L*t; kid.push(new V(x,lerp(p.y,land.height(x,z)-.15,smooth(0,.5,t)),z)); }
      limb(kid,q.r*.42,.07,6,.6);
    }
  }
  // The wall stops a walker all the way round, except in the doors.
  for (let k=0; k<48; k++) for (const [r,w] of [[5.56,.86],[6.9,.86]]) {
    const a=k/48*TAU; if (min(...DOORS.map(d=>abs(wrapPi(a-d))*r))>1.75+w) solids.add(at.x+cos(a)*r,at.z+sin(a)*r,w);
  }
  bare.push({ x:at.x, z:at.z, r:6, shade:.52 });
  yield;

  // ---- crown ----
  if(art) {
    still(group,wood.build(),mats.bark,'elder-limbs');
    art.elder(group,center(31),shared);
    yield;
  } else {
  const clouds=[];
  TIERS.forEach(([f,wide],k)=>{
    const n=(phone ? [5,4,3,2] : [7,6,4,3])[k];
    for (let i=0; i<n; i++) {
      const a=k*1.3+.3+i/n*TAU+R.range(-.2,.2), live=smooth(-.86,-.30,cos(a-1.2)), h0=HEIGHT*(f-.085)+R.range(-2,1), h1=HEIGHT*f+R.range(-2,1.6);
      const len=wide*R.range(.68,.94)*lerp(.74,1,live), foot=center(h0), r0=taper(h0)*R.range(.27,.38), pts=[];
      let b=a, x=foot.x+cos(a)*taper(h0)*.55, z=foot.z+sin(a)*taper(h0)*.55;
      for (let j=0; j<=10; j++) { const t=j/10; pts.push(new V(x,y0+lerp(h0,h1,smooth(0,.8,t))+R.range(-.7,.7)*t,z)); x+=cos(b)*len/10; z+=sin(b)*len/10; b+=R.range(-.15,.15); }
      limb(pts,r0,r0*lerp(.32,.13,live),seg,.30);
      for (let m=0; m<3; m++) {
        const j=4+m*2, p=pts[j], c=atan2(p.z-pts[j-1].z,p.x-pts[j-1].x)+((m+i)&1 ? 1 : -1)*R.range(.55,1.05), L=len*lerp(.42,.24,m/2), lift=R.range(.02,.30), kid=[];
        for (let e=0; e<=5; e++) kid.push(new V(p.x+cos(c+.10*e)*L*e/5,p.y+L*lift*e/5+R.range(-.25,.25)*e/5,p.z+sin(c+.10*e)*L*e/5));
        limb(kid,r0*.42*(1-m*.18),r0*lerp(.12,.05,live),phone ? 4 : 6,.25);
        if (live>.5) clouds.push(kid[5]);
      }
      if (live>.5) clouds.push(pts[5],pts[8],pts[10]);
    }
  });
  clouds.push(center(HEIGHT*.93));
  still(group,wood.build(),mats.bark,'elder-limbs'); yield;

  const boughs=root.children.filter(m=>m.isInstancedMesh && m.name==='canopy').map(m=>m.geometry).filter((g,i,a)=>a.indexOf(g)===i), parts=[], count=high ? 15 : phone ? 8 : 12;
  for (let i=0; i<count; i++) {
    const y=1-2*(i+.5)/count, r=Math.sqrt(1-y*y), a=i*2.4;
    parts.push({ geometry:boughs[i%boughs.length], light:lerp(.5,1,smooth(-.7,.7,y)), matrix:place(cos(a)*r*.62,y*.42,sin(a)*r*.62,R()*TAU,.66,new V(cos(a)*r*.5,1,sin(a)*r*.5).normalize(),1,.6) });
  }
  const crown=new THREE.InstancedMesh(merge(parts),mats.canopy,clouds.length);
  clouds.forEach((p,i)=>{ const s=HEIGHT*R.range(.050,.072); crown.setMatrixAt(i,place(p.x,p.y+s*.16,p.z,R()*TAU,s,null,0,s*R.range(.8,1.05))); });
  crown.name='elder-crown'; crown.castShadow=true; crown.receiveShadow=true; crown.renderOrder=3; crown.matrixAutoUpdate=false; crown.computeBoundingSphere(); group.add(crown);
  }

  // ---- what has moved in ----
  const face=(a,s)=>atan2(cos(a)*s,sin(a)*s), strands=[], shelves=[], bells=[], ferns=[];
  for (const d of DOORS) for (let i=0; i<(phone ? 4 : 9); i++) { // a fringe under each arch, over head height
    const [x,y,z]=edge(door(d),R.range(.30,.70),R.range(0,1),-.28,.05), l=min(R.range(.5,2.1),y-y0-3); if (l>.3) strands.push(place(x,y+.12,z,R()*TAU,R.range(.9,1.5),null,0,l));
  }
  for (let i=0; i<(phone ? 10 : 30); i++) {
    const a=R()*TAU, h=R.range(5.5,17), l=min(R.range(1.6,4.6),h-2.8); if (doorway(a,h-2)<1.3 || rent(a,h)<1.4) continue;
    const r=inner(a,h)-.10, c=center(h); strands.push(place(c.x+cos(a)*r,y0+h,c.z+sin(a)*r,R()*TAU,R.range(1.2,2.3),null,0,l));
  }
  for (let i=0; i<(phone ? 16 : 52); i++) { // steps of fungus, inside and out
    const within=i%3>0, h=.5+(within ? 6 : 12)*Math.pow(R(),1.2), a=[.2,2.5,3.45,-.55,-2.1][i%5]+R.range(-.35,.35); if (doorway(a,h)<1.45 || rent(a,h)<1.5) continue;
    const c=center(h), r=within ? inner(a,h)+.05 : outer(a,h)-.06; shelves.push(place(c.x+cos(a)*r,y0+h,c.z+sin(a)*r,face(a,within ? -1 : 1),R.range(.16,.5)*(within ? 1 : 1.5)));
  }
  for (let i=0; i<(phone ? 16 : 46); i++) { const a=R()*TAU, r=lerp(2.1,4.4,Math.sqrt(R())), x=at.x+cos(a)*r, z=at.z+sin(a)*r; if (land.trail(x,z).d>1.5) bells.push(place(x,land.height(x,z)-.02,z,R()*TAU,R.range(.9,1.7))); }
  for (const [x,y,z,w] of seats) for (let i=0; i<(phone ? 1 : 2); i++) { const s=R.range(.9,2.1); ferns.push(place(x+R.gauss()*w*.5,y-.05,z+R.gauss()*w*.5,R()*TAU,s,null,0,s*R.range(.8,1.1))); }
  const small=[copies(root,group,'hanging',strands),copies(root,group,'fungus',shelves),copies(root,group,'moonbell',bells),copies(root,group,'limb-ferns',ferns)].filter(Boolean);
  return { group, x:at.x, z:at.z, reach:1e9, near:[[[hollow],420],[small,64]] };
}
