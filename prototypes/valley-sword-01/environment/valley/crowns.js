// Three trees that a district can be known by: a willow that lets its hair down over the lake, an old oak on
// crooked arms, and a mountain cedar in level plates with sky between them. The main limbs are set by hand.
//
// Yaw is measured as x = cos, z = sin. The willow leans toward +z. Trees expect to be sunk by about .16 m, as
// forest.js does it, and their roots go on far below that.
import * as THREE from 'three';
import { TAU, Rand, Geo, clamp, lerp, smooth, sweep, wrapPi } from '../../../valley-01/util.js';
import { needleUV, wildUV } from '../atlas.js';

const V=THREE.Vector3, { PI, asin, atan2, cos, exp, floor, hypot, max, min, pow, round, sin }=Math;
const BARK=1.15, CHEST=1.4, DEEP=-1.35; // metres of bark across one tile, where girth is measured, foot of a trunk

// Radius at chest height of willow, oak and cedar: what a walker is stopped by.
export const DISTRICT_GIRTH=[.47,.72,.51];

// Pairs are [sides, steps] for wood, [on a side branch, on a limb] for what hangs there, [fewest, most] for plate.
const DETAIL={
  high:{ ring:16, rows:18, limb:[8,9], side:[4,4], root:[6,6], arm:[5,4], roots:6, sides:4, twigs:true, sprigs:9, snags:6,
    withe:3, withes:[5,8], dress:[2,3], shelf:14, forks:1.9, plate:[3,10], tufts:4, spray:2, wide:1, fold:true, cast:.5 },
  low:{ ring:12, rows:13, limb:[6,7], side:[4,3], root:[5,5], arm:[4,3], roots:6, sides:3, twigs:false, sprigs:6, snags:4,
    withe:2, withes:[4,6], dress:[2,3], shelf:9, forks:1.4, plate:[3,7], tufts:2, spray:2, wide:1.15, fold:true, cast:.6 },
  phone:{ ring:8, rows:9, limb:[5,5], side:[3,3], root:[3,4], arm:[3,2], roots:5, sides:2, twigs:false, sprigs:3, snags:2,
    withe:2, withes:[4,5], dress:[1,2], shelf:8, forks:1.2, plate:[2,6], tufts:1, spray:1, wide:1.35, fold:false, cast:.8 },
};

// ---- lines ----
// A limb in n steps. By its end it has turned by swing and risen by curl; kink throws it from side to side.
function reach(R, from, yaw, pitch, L, n, { curl=0, swing=0, kink=0 }={}) {
  const out=[from.clone()], step=L/n; let side=R.sign();
  for (let i=0; i<n; i++) {
    const u=(i+.5)/n, a=yaw+swing*u+side*kink*R.range(.45,1), e=pitch+curl*u+kink*R.range(-.45,.45), p=out[i]; side=-side;
    out.push(new V(p.x+cos(e)*cos(a)*step,p.y+sin(e)*step,p.z+cos(e)*sin(a)*step));
  }
  return out;
}
function at(path, t) {
  const f=clamp(t,0,1)*(path.length-1), i=min(path.length-2,floor(f)), a=path[i], b=path[i+1];
  return { p:a.clone().lerp(b,f-i), yaw:atan2(b.z-a.z,b.x-a.x), pitch:asin(clamp((b.y-a.y)/a.distanceTo(b),-1,1)) };
}
const stretch=(path,from,to,n)=>Array.from({ length:n+1 },(_,i)=>at(path,lerp(from,to,i/n)).p);

// ---- wood ----
// aBark: grain split, light, moss, tint.
function tube(g, R, path, r0, r1, seg, { moss=.3, tone=.4, collar=0, snapped=false }={}) {
  const ph=R()*TAU, tile=max(1,round(TAU*r0/BARK)), v0=R()*3;
  sweep(g,path,(t,a)=>lerp(r0,r1,pow(t,.8))*(1+collar*exp(-t*8))*(snapped && t===1 ? .15 : 1)*(1+.09*sin(a*3+t*8+ph)+.06*sin(t*23+ph)),seg,
    (t,u,l)=>[u*tile,v0+l/(2*BARK)],(t,a)=>[[.2,.70+.26*cos(a),moss*(.55+.45*cos(a)),tone]]);
}

// What a storm left of a limb. The last ring closes the wound.
function stub(g, R, from, yaw, pitch, L, r, seg) {
  const path=reach(R,from,yaw,pitch,L,3,{ kink:.3 }); path.push(path[3].clone().lerp(path[2],-.06));
  tube(g,R,path,r,r*.62,seg,{ moss:.46, tone:.7, collar:.4, snapped:true });
}

const feetOf=(R,n,yaw,r)=>Array.from({ length:n },(_,i)=>({ yaw:yaw+(i+R.range(-.28,.28))/n*TAU, r:r*R.range(.75,1.2), out:R.range(.8,1.2), bend:R.range(-.5,.5), wave:R()*TAU }));

// A trunk from under the ground up to top, where it has the share end of its girth. Its flanks swell toward every
// foot. Burls are [yaw, height, size, bulge]. A trunk that ends in limbs gets a cap.
function bole(g, R, D, { axis, girth, top, end, feet, burls=[], cap=true, moss, tone }) {
  const ph=R()*TAU, tile=max(2,round(TAU*girth/BARK)), ring=D.ring, P=[];
  const mean=h=>girth*lerp(1,end,pow(clamp((h-CHEST)/(top-CHEST),0,1),.85)), foot=h=>pow(clamp((CHEST-h)/CHEST,0,1.25),2);
  const lobe=(a,f)=>exp(-((wrapPi(a-f.yaw)/.44)**2));
  const radius=(a,h)=>{
    let r=mean(h)*(1+.055*sin(a*3+h*.7+ph)+.035*sin(a*7-h*.45+ph*2)+.14*foot(h));
    for (const f of feet) r+=1.3*f.r*lobe(a,f)*foot(h);
    for (const [yaw,y,size,bulge] of burls) r+=bulge*exp(-((wrapPi(a-yaw)*girth)**2+(h-y)**2)/(size*size));
    return r;
  };
  const rings=Array.from({ length:D.rows },(_,i)=>[lerp(DEEP,top,pow(i/(D.rows-1),top>9 ? 1.7 : 1.2)),1]);
  if (cap) rings.push([top+.30*mean(top),.72],[top+.44*mean(top),.04]);
  for (const [h,k] of rings) { const c=axis(h); for (let j=0; j<ring; j++) { const a=-j/ring*TAU, r=radius(a,h)*k; P.push(c.x+cos(a)*r,c.y,c.z+sin(a)*r); } }
  g.surface(rings.length,ring,P,true,(i,j)=>[j/ring*tile,rings[i][0]/(2*BARK)],(i,j)=>{
    const a=-j/ring*TAU, h=rings[i][0], ridge=min(1,max(...feet.map(f=>lobe(a,f))));
    return [[.4*smooth(1.1,0,h),lerp(.5,.95,smooth(0,1.5,h))*(1-.26*min(1,foot(h))*(1-ridge)),moss*(.4+.6*smooth(3.2,0,h))+.08*cos(a-.8),tone]];
  });
  return { axis, radius };
}

// Every foot runs on as a root. It lies along level ground for a stride, then dives and goes on well below, so
// that it still arrives where the hill falls away from the tree.
function roots(g, R, D, trunk, feet, { girth, run, dive }) {
  const [seg,n]=D.root, c=trunk.axis(.2);
  for (const f of feet) {
    const pts=[];
    for (let i=0; i<=n; i++) {
      const u=i/n, q=lerp(girth*.7,girth+run*f.out,pow(u,.9)), a=f.yaw+f.bend*u*u+.13*sin(u*6+f.wave)*u;
      pts.push(new V(c.x+cos(a)*q,lerp(girth*.55+.16,.07,smooth(0,.5,u))-dive*pow(clamp((u-.42)/.58,0,1),1.7),c.z+sin(a)*q));
    }
    tube(g,R,pts,f.r,.035,seg,{ moss:.52 });
  }
}

// ---- leaves ----
const T=new V(), S=new V(), N=new V(), n=new V();
// A spray along a line of points. It lies flat like a roof unless yaw says which way it is broad. aFx: flex, own
// number, light, glow. uv(s, t) is its place in the atlas, crop the share of the painted width that is used, and a
// negative one turns it over. out, if given, is the side of the crown it hangs on and lights it as a part of that.
function ribbon(g, uv, path, W, { yaw=null, twist=0, roll=0, fold=0, crop=1, out=null, tone=0, flex=()=>0, light=()=>1 }={}) {
  const base=g.count, rows=path.length-1, sides=fold ? [-1,0,1] : [-1,1], m=sides.length;
  for (let i=0; i<=rows; i++) {
    const t=i/rows, p=path[i], fx=[flex(t),tone,light(p,t),0]; T.subVectors(path[min(rows,i+1)],path[max(0,i-1)]).normalize();
    if (yaw===null) S.set(-T.z,0,T.x); else { S.set(cos(yaw+twist*t),0,sin(yaw+twist*t)); S.addScaledVector(T,-S.dot(T)); }
    if (S.lengthSq()<1e-4) S.set(1,0,0);
    S.normalize(); N.crossVectors(S,T);
    if (roll) { n.copy(S); S.multiplyScalar(cos(roll)).addScaledVector(N,sin(roll)); N.multiplyScalar(cos(roll)).addScaledVector(n,-sin(roll)); }
    for (const s of sides) {
      const k=s*W*.5, f=s ? fold*W : 0, [u,v]=uv(.5+.5*crop*s,t);
      if (out) { n.copy(out).multiplyScalar(.7).addScaledVector(S,s*.35); n.y+=.45; }
      else { n.copy(N).multiplyScalar(.9).addScaledVector(S,s*.42).addScaledVector(T,.18*t); n.y+=.35; }
      n.normalize();
      g.v(p.x+S.x*k+N.x*f,p.y+S.y*k+N.y*f,p.z+S.z*k+N.z*f,n.x,n.y,n.z,u,v,fx);
    }
  }
  for (let r=0; r<rows; r++) for (let c=0; c<m-1; c++) { const a=base+r*m+c; g.tri(a,a+1,a+m); g.tri(a+1,a+m+1,a+m); }
}

const start=()=>({ wood:new Geo({aBark:4}), leaves:new Geo({aFx:4}), shade:new Geo() });
const finish=(t,map,broad)=>({ wood:t.wood.build(), leaves:t.leaves.build(), shade:t.shade.build(), map, broad });
// A spray for the eye and, if it casts, one plain card for the shadow map.
function lay(t, uv, path, W, o) {
  ribbon(t.leaves,uv,path,W,o);
  if (o.cast) ribbon(t.shade,uv,[path[0],path[path.length-1]],W*1.15,{ yaw:o.yaw, crop:o.crop });
}
// Wood as the shadow map sees it. Every corner shares one solid texel of the crown's own atlas.
const stake=(t,path,r0,r1,seg,uv)=>sweep(t.shade,path,u=>lerp(r0,r1,u),seg,()=>uv,()=>[]);

const oval=cell=>(s,t)=>[(cell+.004+.992*s)/2,.996-.992*t]; // the two broad sprays of the grove
// A texel of them with nothing but leaf around it. Without pixels, as in a test, any will do.
function solidTexel(map) {
  const { data, width, height }=map?.image ?? {};
  if (data) for (let y=8; y<height-8; y+=5) for (let x=8; x<width-8; x+=5) {
    let ok=true;
    for (let j=-4; j<=4 && ok; j+=2) for (let i=-4; i<=4 && ok; i+=2) ok=data[((y+j)*width+x+i)*4+3]>250;
    if (ok) return [(x+.5)/width,(y+.5)/height];
  }
  return [.25,.5];
}

// Young shoots straight out of old bark, where a walker looks at it.
function sprigs(t, R, D, trunk) {
  for (let i=0; i<D.sprigs; i++) {
    const a=R()*TAU, h=R.range(.7,2.7), c=trunk.axis(h), r=trunk.radius(a,h)*.96, L=R.range(.36,.66);
    ribbon(t.leaves,oval(i&1),reach(R,new V(c.x+cos(a)*r,h,c.z+sin(a)*r),a+R.range(-.5,.5),R.range(.2,.9),L,2,{ curl:-.7 }),L*.8,
      { fold:D.fold ? -.12 : 0, crop:R.sign(), tone:R(), flex:u=>.06+.4*u, light:()=>.62 });
  }
}

// ---- willow ----
// It leans out over the water and lets the crown down on that side almost to the surface. Landward, about yaw 4.7,
// the curtain stands open like a door. Main limbs: yaw, height on the trunk, pitch, length, radius, curl.
const WILLOW=[
  [1.50,2.75,.95,6.4,.25,-1.15], [.42,2.55,1.15,5.5,.20,-1.35], [2.62,2.85,1.18,5.6,.21,-1.35],
  [3.95,2.95,1.45,7.6,.24,-.78], [.98,3.00,1.40,6.0,.20,-1.0], [5.62,2.70,1.0,3.9,.15,-1.3],
];
function willow(R, D, map, girth) {
  const t=start(), solid=solidTexel(map), fold=D.fold ? 1 : 0, feet=feetOf(R,D.roots,.3,.15), axis=h=>new V(.07*sin(h*1.5),h,-.15+.95*pow(max(0,h)/3.1,1.7));
  const trunk=bole(t.wood,R,D,{ axis, girth, top:3.1, end:.84, feet, burls:[[3.6,2.0,.26,.10],[.7,2.55,.30,.12]], moss:.42, tone:.5 });
  roots(t.wood,R,D,trunk,feet,{ girth, run:1.5, dive:1.9 }); stake(t,[axis(-.3),axis(1.5),axis(3.2)],girth*1.1,girth*.8,4,solid);
  const open=p=>clamp(.34+.5*smooth(.8,4.2,hypot(p.x,p.z-1))+.35*smooth(4.5,8.5,p.y),0,1), leaf=()=>oval(R()<.5 ? 0 : 1);
  const hem=p=>max(.25,lerp(2,.5,smooth(0,4.5,p.z))+.45*sin(atan2(p.z,p.x)*5+1.3)+R.range(-.25,.55));

  // One hanging withe. Drawn out to two metres and more, and cut to its middle, a broad spray turns into the
  // narrow leaves of a willow. A long withe is two sprays that overlap, so that no leaf is drawn out too far.
  const withe=({ p },yaw)=>{
    const L=clamp(p.y-hem(p),.9,4.9)*R.range(.74,1), two=L>2.2, w=D.withe, m=two ? 2*w-1 : w, swing=R.range(.25,.65), face=yaw+PI/2+R.range(-.8,.8), turn=R.range(-1.7,1.7);
    const line=Array.from({ length:m+1 },(_,i)=>{ const u=i/m, o=swing*(1-exp(-4*u)); return new V(p.x+cos(yaw)*o,p.y-L*pow(u,1.3),p.z+sin(yaw)*o); });
    const W=D.wide*R.range(.5,.76), tone=R(), out=new V(p.x,0,p.z-1).normalize();
    for (const from of two ? [0,w-1] : [0]) {
      const a=from/m, b=(from+w)/m;
      ribbon(t.leaves,leaf(),line.slice(from,from+w+1),W,{ yaw:face+turn*a, twist:turn*(b-a), fold:fold*.17, crop:.64*R.sign(), out, tone, flex:u=>.05+.9*pow(lerp(a,b,u),1.2), light:open });
    }
    if (R()<D.cast) ribbon(t.shade,oval(0),[p,line[m]],W*1.3,{ yaw:face, crop:.7 });
  };
  // The fountain that the withes fall from.
  const dress=(path,u)=>{
    const q=at(path,u), L=R.range(1.2,1.7)*lerp(1,D.wide,.6);
    lay(t,leaf(),reach(R,q.p,q.yaw+R.range(-.6,.6),q.pitch+R.range(.15,.5),L,2,{ curl:-1.3 }),L*.86,
      { roll:R.range(-.35,.35), fold:fold*-.14, crop:R.sign(), tone:R(), flex:v=>.05+.4*v, light:(p,v)=>open(p)*lerp(.72,1,v), cast:true });
  };
  const clothe=(path,k,from)=>{
    for (let j=0; j<D.dress[k]; j++) dress(path,lerp(.45,1,(j+1)/D.dress[k]));
    for (let j=0; j<D.withes[k]; j++) { const q=at(path,lerp(from,1,(j+R())/D.withes[k])); withe(q,q.yaw+R.range(-.7,.7)); }
  };
  WILLOW.forEach(([yaw,h,pitch,L,r,curl],i)=>{
    const limb=reach(R,axis(h),yaw,pitch,L,D.limb[1],{ curl, kink:.12 });
    tube(t.wood,R,limb,r,r*.16,D.limb[0],{ moss:.34, tone:.5, collar:.35 }); stake(t,stretch(limb,0,1,2),r,r*.2,3,solid); clothe(limb,1,.45);
    for (let k=0; k<D.sides; k++) {
      const u=lerp(.34,.92,(k+R.range(.2,.8))/D.sides), q=at(limb,u), s=(k+i)&1 ? 1 : -1;
      const side=reach(R,q.p,q.yaw+s*R.range(.55,1.1),max(q.pitch,.1)*.6+R.range(.1,.4),L*lerp(.42,.25,u)*R.range(.85,1.15),D.side[1],{ curl:-1.2, kink:.12 });
      tube(t.wood,R,side,r*lerp(.5,.24,u),.012,D.side[0],{ moss:.24, tone:.5 }); clothe(side,0,.28);
    }
  });
  sprigs(t,R,D,trunk);
  return finish(t,map,true);
}

// ---- oak ----
// Four heavy arms that wander off sideways, one crooked riser and one leader. Leaves lie in shelves at the ends
// of the branches, so the arms can be followed between them from below and against the sky.
const OAK=[
  [.25,3.55,.10,7.6,.36,.42], [2.30,4.15,.42,7.1,.34,.20], [3.90,3.95,.28,6.3,.30,.46],
  [5.15,4.35,.62,6.6,.31,.26], [1.30,4.65,1.02,8.4,.35,-.15], [3.35,4.70,1.36,10.9,.40,-.16],
];
function oak(R, D, map, girth) {
  const t=start(), solid=solidTexel(map), feet=feetOf(R,D.roots+1,.5,.21), axis=h=>new V(.28*sin((h-1.2)*.75),h,.2*sin((h-CHEST)*.62));
  const trunk=bole(t.wood,R,D,{ axis, girth, top:4.7, end:.80, feet, burls:[[.6,2.0,.36,.17],[2.9,2.8,.44,.21],[4.4,.8,.30,.12],[5.3,3.5,.40,.18]], moss:.5, tone:.42 });
  roots(t.wood,R,D,trunk,feet,{ girth, run:2.2, dive:2.35 }); stake(t,[axis(-.3),axis(2.2),axis(4.9)],girth*1.1,girth*.8,4,solid);
  const open=p=>clamp(.30+.42*smooth(1.5,6.5,hypot(p.x,p.z))+.4*smooth(6,13,p.y),0,1), size=lerp(1.7,1.7*D.wide,.7);

  // Leaves about the end of a branch: a broad storey that hangs at its rim and a smaller one on top of it.
  const shelf=(p,size,count)=>{
    const turn=R()*TAU, broad=round(count*.62);
    for (let i=0; i<count; i++) {
      const upper=i>=broad, yaw=turn+(i+R.range(-.3,.3))/(upper ? count-broad : broad)*TAU, L=size*(upper ? .78 : 1)*R.range(.84,1.16);
      const from=new V(p.x+cos(yaw)*size*.1,p.y+size*((upper ? .24 : 0)+R.range(-.08,.08)),p.z+sin(yaw)*size*.1);
      lay(t,oval(i&1),reach(R,from,yaw,upper ? R.range(.45,.85) : R.range(-.05,.32),L,2,{ curl:upper ? -.55 : -.8 }),L*R.range(.9,1.08),
        { roll:R.range(-.3,.3), fold:D.fold ? -.14 : 0, crop:R.sign(), tone:R(), flex:u=>.08+.52*u, light:(q,u)=>open(q)*(upper ? 1 : .84)*lerp(.62,1,u), cast:i%2===0 });
    }
  };
  OAK.forEach(([yaw,h,pitch,L,r,curl],i)=>{
    const riser=pitch>.9, limb=reach(R,axis(h),yaw,pitch,L,D.limb[1],{ curl, swing:R.range(-.3,.3), kink:riser ? .26 : .42 });
    tube(t.wood,R,limb,r,r*.2,D.limb[0],{ moss:riser ? .34 : .54, tone:.42, collar:.5 }); stake(t,stretch(limb,0,1,2),r,r*.25,3,solid);
    for (let k=0; k<D.sides; k++) {
      const u=lerp(.32,.94,(k+R.range(.2,.8))/D.sides), q=at(limb,u), s=(k+i)&1 ? 1 : -1;
      const side=reach(R,q.p,q.yaw+s*R.range(.6,1.15),R.range(.12,.58),L*lerp(.44,.26,u)*R.range(.85,1.15),D.side[1],{ curl:.1, kink:.45 });
      tube(t.wood,R,side,r*lerp(.52,.3,u),.025,D.side[0],{ moss:.42, tone:.42, collar:.3 }); shelf(side[side.length-1],size*R.range(.85,1.1),D.shelf);
      if (D.twigs) {
        const b=at(side,.55), twig=reach(R,b.p,b.yaw-s*R.range(.7,1.1),R.range(.25,.6),R.range(.9,1.5),2,{ kink:.3 });
        tube(t.wood,R,twig,.045,.012,3,{ moss:.3 }); shelf(twig[2],size*.72,4);
      }
    }
    const over=at(limb,R.range(.56,.68)).p; over.y+=.25;
    shelf(limb[limb.length-1],size,D.shelf); shelf(over,size*.82,D.shelf);
  });
  stub(t.wood,R,axis(2.95),5.95,.55,1.9,.21,D.arm[0]); stub(t.wood,R,axis(3.4),1.75,.25,1.6,.16,D.arm[0]);
  sprigs(t,R,D,trunk);
  return finish(t,map,true);
}

// ---- cedar ----
// Plates at uneven heights, each with a side left open, longer on the lee. Height, reach, arms.
// A second stem turns up beside the first and carries plates of its own.
const CEDAR=[[4.5,4.7,4],[6.2,5.5,4],[7.9,4.1,3],[9.7,5.0,4],[11.4,3.5,3],[13.1,3.9,3],[14.6,2.7,3],[16.0,2.7,3],[17.2,1.8,3],[18.1,1.3,3]];
const MATE=[[0,7],[.9,7.25],[1.65,7.9],[1.95,9.2],[2,11],[2.15,13],[2.1,15.3]], MATE_PLATES=[[.66,2.7],[.8,2.3],[.92,1.9],[1,1.4]]; // out, up; share of the stem, reach
const LEE=.6, BESIDE=2.7;
function cedar(R, D, tex, girth) {
  const t=start(), map=tex.needles || tex.wild, cell=name=>(s,v)=>tex.needles ? needleUV(name,s,v) : wildUV(name==='bark' ? name : 'spruce',s,v);
  const solid=cell('bark')(.5,.5), spray=()=>cell(R()<.55 ? 'sprayA' : 'sprayB'), fold=D.fold ? -.13 : 0;
  const feet=feetOf(R,D.roots,1.1,.16), axis=h=>new V(.35*sin(h*.19),h,.25*(cos(h*.16)-1));
  const trunk=bole(t.wood,R,D,{ axis, girth, top:18.4, end:.05, feet, cap:false, moss:.3, tone:.62 });
  roots(t.wood,R,D,trunk,feet,{ girth, run:1.7, dive:2 }); stake(t,[axis(-.3),axis(9),axis(18.4)],girth*1.1,.04,4,solid);
  const open=p=>{ const c=axis(p.y); return clamp(.3+.6*smooth(.4,3.2,hypot(p.x-c.x,p.z-c.z))+.25*smooth(10,18,p.y),0,1); };
  const lit=(p,v)=>open(p)*lerp(.74,1,v);

  // An arm rises from the stem, levels out and carries one flat plate: sprays to both sides, widest past the
  // middle, one at the end, and short shoots that stand up from it and give it body when seen from the side.
  const arm=(from,yaw,L)=>{
    const h=from.y, line=reach(R,from,yaw,lerp(.14,.5,smooth(9,18,h))+R.range(-.08,.1),L,D.arm[1],{ curl:-.36, swing:R.range(-.3,.3), kink:.1 });
    const tone=R(), own=()=>clamp(tone+R.range(-.1,.1),0,1), bend=u=>lerp(.03,.2+.014*h,pow(u,1.3)), bare=L>2 ? .34 : .12, forks=clamp(round(L*D.forks),...D.plate);
    tube(t.wood,R,line,.04+.017*L,.012,D.arm[0],{ moss:.2, tone:.62, collar:.5 });
    for (let k=0; k<forks; k++) {
      const f=(k+R.range(.2,.8))/forks, u=lerp(bare,.94,f), q=at(line,u), s=k&1 ? 1 : -1, l=clamp(L*.36*sin(PI*lerp(.24,.9,f)),.5,1.55)*R.range(.85,1.15);
      lay(t,spray(),reach(R,q.p,q.yaw+s*R.range(.75,1.15),R.range(-.02,.16),l,D.spray,{ curl:-.32 }),l*R.range(.84,1),
        { roll:-s*R.range(.02,.26), fold, crop:R.sign(), tone:own(), flex:v=>bend(u)+.12*v, light:lit, cast:k%2===0 });
    }
    const a=1-min(1-bare,1.5/L), end=(1-a)*L;
    lay(t,spray(),stretch(line,a,1,D.spray+1),end*.95,{ roll:R.range(-.14,.14), fold, crop:R.sign(), tone, flex:v=>bend(lerp(a,1,v)), light:lit, cast:true });
    for (let k=0; k<D.tufts; k++) {
      const u=lerp(bare,.92,(k+R())/D.tufts), q=at(line,u), l=R.range(.5,.85)*min(1,.5+L*.2);
      lay(t,spray(),reach(R,q.p,q.yaw+R.range(-1.2,1.2),R.range(.6,1.05),l,D.spray,{ curl:-.4 }),l*.85,{ roll:R.range(-.5,.5), crop:R.sign(), tone:own(), flex:v=>bend(u)+.1*v, light:lit });
    }
  };
  const tip=(p,h)=>{ for (const k of [0,1]) lay(t,cell('tip'),[p,p.clone().setY(p.y+h)],h*.36,{ yaw:k*1.6, tone:.5+.2*k, flex:v=>.2+.25*v, light:()=>.92 }); };

  let turn=R()*TAU;
  for (const [h,span,arms] of CEDAR) {
    turn+=2+R.range(-.3,.3);
    for (let j=0; j<arms; j++) {
      const yaw=turn+(j+R.range(-.22,.22))/arms*TAU*.86, shy=h>8.5 && cos(yaw-BESIDE)>.5 ? .5 : 1; // two crowns keep their distance
      arm(axis(h+R.range(-.22,.22)),yaw,span*R.range(.82,1.14)*(1+.22*cos(yaw-LEE))*shy);
    }
  }
  const foot=axis(7), mate=MATE.map(([out,y])=>new V(foot.x+cos(BESIDE)*out,y,foot.z+sin(BESIDE)*out));
  tube(t.wood,R,mate,.22,.03,D.limb[0],{ moss:.24, tone:.62, collar:.4 }); stake(t,[mate[0],mate[3],mate[6]],.2,.03,3,solid);
  MATE_PLATES.forEach(([u,span],i)=>{ for (let j=0; j<3; j++) arm(at(mate,u).p,BESIDE+(j-1)*1.45+(i&1 ? .5 : -.3)+R.range(-.2,.2),span*R.range(.85,1.12)); });
  tip(axis(17.9),1.1); tip(mate[6].clone(),.8);
  // Dead twigs below the crown, over the head of a walker.
  for (let i=0; i<D.snags; i++) tube(t.wood,R,reach(R,axis(R.range(2.1,4)),i*2.4+R.range(-.4,.4),R.range(-.15,.25),R.range(.95,1.9),3,{ kink:.25 }),.038,.008,3,{ moss:.05, tone:.8 });
  return finish(t,map,false);
}

// Willow, oak and cedar in the form that timber() gives its kinds. Nothing is borrowed from the first grove's
// models, so root may be left out. Wood is new as well: whoever takes these trees disposes of all three parts.
export function districtTrees({ Q, seed, tex }) {
  const D=DETAIL[Q.name] ?? DETAIL.low, R=k=>Rand(seed*149+k*53), [a,b,c]=DISTRICT_GIRTH;
  return [willow(R(1),D,tex.sprays,a),oak(R(2),D,tex.sprays,b),cedar(R(3),D,tex,c)];
}
