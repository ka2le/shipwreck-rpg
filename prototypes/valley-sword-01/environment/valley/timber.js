// Tree models for the wider valley. Broad crowns are the grove's own boughs merged on its own trunks.
// Firs and snags are new and share the same bark.
import * as THREE from 'three';
import { TAU, Rand, Geo, lerp, place, smooth, sweep } from '../../../valley-01/util.js';
import { FIR_DETAIL, firCrown } from '../fir.js';
import { needleUV } from '../atlas.js';
import { DISTRICT_GIRTH, uplandTrees } from './crowns.js';

const V=THREE.Vector3, { cos, sin, max, min, round }=Math;

// Several placed copies of leafy models baked into one. light dims a copy, for the inside of a crown. The
// numbers that parts turn and let go by are dealt anew, or every copy would do the same at the same moment.
export function merge(parts) {
  let verts=0, tris=0, copy=0;
  for (const { geometry:g } of parts) { verts+=g.attributes.position.count; tris+=g.index.count; }
  const P=new Float32Array(verts*3), N=new Float32Array(verts*3), U=new Float32Array(verts*2), F=new Float32Array(verts*4);
  const I=verts>65535 ? new Uint32Array(tris) : new Uint16Array(tris), p=new V(), nm=new THREE.Matrix3();
  let b=0, k=0;
  for (const { geometry:g, matrix, light=1 } of parts) {
    const { position, normal, uv, aFx }=g.attributes, n=position.count; nm.getNormalMatrix(matrix);
    for (let i=0; i<n; i++) {
      p.fromBufferAttribute(position,i).applyMatrix4(matrix).toArray(P,(b+i)*3);
      p.fromBufferAttribute(normal,i).applyMatrix3(nm).normalize().toArray(N,(b+i)*3);
      U[(b+i)*2]=uv.getX(i); U[(b+i)*2+1]=uv.getY(i);
      F[(b+i)*4]=aFx.getX(i); F[(b+i)*4+1]=(aFx.getY(i)+copy*.618)%1; F[(b+i)*4+2]=aFx.getZ(i)*light; F[(b+i)*4+3]=aFx.getW(i);
    }
    for (let i=0; i<g.index.count; i++) I[k++]=g.index.getX(i)+b;
    b+=n; copy++;
  }
  const out=new THREE.BufferGeometry();
  out.setAttribute('position',new THREE.BufferAttribute(P,3)); out.setAttribute('normal',new THREE.BufferAttribute(N,3));
  out.setAttribute('uv',new THREE.BufferAttribute(U,2)); out.setAttribute('aFx',new THREE.BufferAttribute(F,4));
  out.setIndex(new THREE.BufferAttribute(I,1)); out.computeBoundingSphere();
  return out;
}

// A round crown on a trunk of height H, layered like the trees above the lower path. Many boughs of a moderate
// size, those outside tipped outward, keep their leaves the size of leaves and let sky in between.
export function broadCrown(R, boughs, H, count) {
  const parts=[{ geometry:boughs[0], matrix:place(0,H*1.02,0,R()*TAU,2.1) }];
  for (let j=0; j<count; j++) {
    const t=j/count, a=j*2.4+R.range(-.3,.3), r=lerp(1.1,4.2,R()**.6)*(1-t*.56), size=R.range(1.6,2.3)*(count<20 ? 1.35 : count<32 ? 1.1 : 1), out=.1+.13*r;
    parts.push({ geometry:boughs[j%boughs.length], light:lerp(.55,1,smooth(0,.62,t*.62+r*.14)),
      matrix:place(cos(a)*r,H*(.43+.63*t)+R.range(-.35,.35),sin(a)*r,R()*TAU,size,new V(cos(a)*out+R.gauss()*.2,1,sin(a)*out+R.gauss()*.2).normalize(),1,size*R.range(.8,1.15)) });
  }
  return merge(parts);
}

function bole(g, H, r, seg, lean, flare=1.75) {
  const pts=[]; for (let i=0; i<=9; i++) { const t=i/9; pts.push(new V(lean*t*t*H*.05+.05*sin(t*8),-.5+(H+.5)*t,.05*cos(t*6))); }
  const tile=max(1,round(r*6));
  sweep(g,pts,(t,a)=>r*lerp(1,.10,t)*(1+(flare-1)*Math.exp(-max(0,t*H-.45)*1.7)*(.7+.3*cos(a*5)))*(1+.05*sin(a*3+t*20)),seg,(t,u,l)=>[u*tile,l/2.3],
    (t,a)=>[[.35*smooth(.15,0,t),lerp(.52,.95,smooth(0,.12,t)),.38*smooth(.35,0,t)+.12*cos(a),.36]]);
  return pts;
}

// A plain stem for a tree's shadow. Every corner shares one solid texel of the crown's own atlas.
function stake(g, H, r, lean, uv) {
  const base=g.count, seg=4;
  for (const t of [0,1]) for (let j=0; j<seg; j++) { const a=j/seg*TAU, q=r*lerp(1,.15,t); g.v(cos(a)*q+lean*t*t*H*.05,H*t-.3,sin(a)*q, cos(a),0,sin(a), ...uv); }
  for (let j=0; j<seg; j++) { const a=base+j, b=base+(j+1)%seg; g.tri(a,a+seg,b); g.tri(b,a+seg,b+seg); }
}

// A fir of height H: crown on a slim stem with a few dead twigs below. shade is the light copy of it that the
// shadow map gets to see: one card for each limb.
export function fir(R, H, { tiers, arms, seg, detail }) {
  const wood=new Geo({aBark:4}), shade=new Geo(), lean=R.range(-1,1), pts=bole(wood,H*.97,H*.0165,seg,lean);
  const leaves=firCrown(R,H,{ tiers, arms, detail, lean, shade });
  for (let i=0; i<(detail.stick ? 7 : 0); i++) {
    const p=pts[1+Math.floor(i/3.5)], a=i*2.4+R.range(-.5,.5), L=R.range(.35,.95), y=p.y+R.range(0,.9), tip=[0,.5,1].map(u=>new V(p.x+cos(a)*L*u,y-.16*L*u*u,p.z+sin(a)*L*u));
    sweep(wood,tip,u=>H*.0014*lerp(1,.3,u),3,(u,v,l)=>[v,l/2],()=>[[.2,.55,.05,.7]]);
  }
  stake(shade,H,H*.0165,lean,needleUV('bark',.5,.5));
  return { wood:wood.build(), leaves:leaves.build(), shade:shade.build() };
}

// A texel of a leaf atlas with nothing but leaf around it, if its pixels are at hand.
function solidTexel(map) {
  const { data, width, height }=map?.image ?? {};
  if (!data) return null;
  const leaf=(x,y)=>data[(y*width+x)*4+3]>250;
  for (let y=8; y<height-8; y+=5) for (let x=8; x<width-8; x+=5) {
    let ok=true;
    for (let j=-4; j<=4 && ok; j+=2) for (let i=-4; i<=4 && ok; i+=2) ok=leaf(x+i,y+j);
    if (ok) return [(x+.5)/width,(y+.5)/height];
  }
  return null;
}

// Shadow of a broad crown: its own leaves and a stem.
function crownShade(leaves, H, map) {
  const uv=solidTexel(map); if (!uv) return leaves;
  const g=new Geo(); stake(g,H*.9,H*.02,0,uv);
  const stem=g.build(), a=leaves.attributes, b=stem.attributes, n=a.position.count, out=new THREE.BufferGeometry();
  const join=(x,y,size)=>{ const all=new Float32Array(x.length+y.length); all.set(x); all.set(y,x.length); return new THREE.BufferAttribute(all,size); };
  out.setAttribute('position',join(a.position.array,b.position.array,3)); out.setAttribute('uv',join(a.uv.array,b.uv.array,2));
  const I=leaves.index.array, J=stem.index.array, all=n+b.position.count>65535 ? new Uint32Array(I.length+J.length) : new Uint16Array(I.length+J.length);
  all.set(I); J.forEach((v,i)=>{ all[I.length+i]=v+n; }); out.setIndex(new THREE.BufferAttribute(all,1)); out.computeBoundingSphere(); stem.dispose();
  return out;
}

// What the wind leaves at the treeline.
export function snag(R, H, seg) {
  const g=new Geo({aBark:4}), pts=bole(g,H,H*.034,seg,1.6,2);
  for (let i=0; i<8; i++) {
    const t=lerp(.24,.9,i/7), p=pts[min(8,Math.floor(t*9))], a=i*2.4+R.range(-.4,.4), L=H*lerp(.30,.10,t)*R.range(.7,1.15), d=new V(cos(a),R.range(.05,.5),sin(a)), limb=[];
    for (let k=0; k<=4; k++) { const u=k/4; limb.push(new V(p.x+d.x*L*u,p.y+d.y*L*u-.14*L*u*u+.05*sin(u*7+i),p.z+d.z*L*u)); }
    sweep(g,limb,u=>H*.0115*lerp(1,.2,u)*lerp(1,.6,t),4,(u,v,l)=>[v,l/2],(u,b)=>[[.2,.6+.35*cos(b),.2,.62]]);
  }
  return g.build();
}

// A repeatable number for one cell of ground, whatever order the cells are visited in.
export function dice(seed) {
  return (i,j,k=0)=>{
    let h=(Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(k+1,2246822519)+Math.imul(seed,3266489917))|0;
    h=Math.imul(h^(h>>>15),2246822519); h=Math.imul(h^(h>>>13),3266489917); h^=h>>>16;
    return (h>>>0)/4294967296;
  };
}

// What a walker meets at the foot of each kind. Light detail draws fewer models but stops at the same place.
export const GIRTH=[.54,.46,.36,.42,.36,...DISTRICT_GIRTH];

export function timber({ Q, seed, root, tex, painted=false }) {
  if (painted) return { kinds:uplandTrees({ Q, seed, tex, girth:GIRTH }) };
  // The flying course keeps the old valley and its original treetops.
  const high=Q.name==='high', phone=Q.name==='phone', R=k=>Rand(seed*131+k*37);
  const pick=name=>root.children.filter(m=>m.isInstancedMesh && m.name===name).map(m=>m.geometry).filter((g,i,a)=>a.indexOf(g)===i);
  const boughs=pick('canopy'), trunks=pick('forest-trunks'), stones=pick('stone');
  const cones=[0,1].slice(0,phone?1:2).map(k=>fir(R(k+3),14+k*3,high ? { tiers:19+k*3, arms:5.6, seg:11, detail:FIR_DETAIL.high } : phone ? { tiers:12, arms:4.4, seg:6, detail:FIR_DETAIL.phone } : { tiers:15+k*2, arms:5.2, seg:8, detail:FIR_DETAIL.low }));
  const crowns=[0,1].slice(0,phone?1:2).map(k=>broadCrown(R(k+7),boughs,[16,14][k],high ? 38 : phone ? 17 : 29)), snagged=snag(R(11),8.5,high?9:6);
  return { boughs, stones, kinds:[
    ...crowns.map((leaves,k)=>({ wood:trunks[[0,2][k]%trunks.length], leaves, shade:crownShade(leaves,[16,14][k],tex.sprays), map:tex.sprays, broad:true })),
    ...cones.map(({wood,leaves,shade})=>({ wood, leaves, shade, map:tex.needles || tex.wild, broad:false })),
    { wood:snagged, leaves:null, shade:snagged, map:null, broad:false },
  ], tex };
}
