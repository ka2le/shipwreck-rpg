// Tree models for the wider valley. Broad crowns are the grove's own boughs merged on its own trunks.
// Spruces and snags are new and share the same bark and needles.
import * as THREE from 'three';
import { TAU, Rand, Geo, lerp, place, smooth, sweep } from '../../../../prototypes/valley-01/util.js';
import { strip } from '../flora.js';

const V=THREE.Vector3, { cos, sin, max, min, round }=Math;

// Several placed copies of leafy models baked into one. light dims a copy, for the inside of a crown.
export function merge(parts) {
  let verts=0, tris=0;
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
      F[(b+i)*4]=aFx.getX(i); F[(b+i)*4+1]=aFx.getY(i); F[(b+i)*4+2]=aFx.getZ(i)*light; F[(b+i)*4+3]=aFx.getW(i);
    }
    for (let i=0; i<g.index.count; i++) I[k++]=g.index.getX(i)+b;
    b+=n;
  }
  const out=new THREE.BufferGeometry();
  out.setAttribute('position',new THREE.BufferAttribute(P,3)); out.setAttribute('normal',new THREE.BufferAttribute(N,3));
  out.setAttribute('uv',new THREE.BufferAttribute(U,2)); out.setAttribute('aFx',new THREE.BufferAttribute(F,4));
  out.setIndex(new THREE.BufferAttribute(I,1)); out.computeBoundingSphere();
  return out;
}

// A round crown on a trunk of height H, layered like the trees above the lower path.
export function broadCrown(R, boughs, H, count) {
  const parts=[{ geometry:boughs[0], matrix:place(0,H*1.02,0,R()*TAU,2.4) }];
  for (let j=0; j<count; j++) {
    const t=j/count, a=j*2.4, r=R.range(1.5,3.9)*(1-t*.56), size=R.range(1.9,2.8)*(count<24 ? 1.16 : 1);
    parts.push({ geometry:boughs[j%boughs.length], light:lerp(.62,1,smooth(0,.6,t*.7+r*.13)),
      matrix:place(cos(a)*r,H*(.44+.62*t),sin(a)*r,R()*TAU,size,new V(R.gauss()*.3,1,R.gauss()*.3).normalize(),1,size*R.range(.8,1.15)) });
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

// Tiers of drooping needles. The lowest skirts brush the ground and hold snow away from the stem.
export function spruce(R, H, { tiers, arms, rows, seg }) {
  const wood=new Geo({aBark:4}), g=new Geo({aFx:4}), lean=R.range(-1,1);
  bole(wood,H*.97,H*.0165,seg,lean);
  for (let i=0; i<tiers; i++) {
    const t=lerp(.10,.965,Math.pow(i/(tiers-1),.92)), y=H*t, m=round(lerp(arms,4.2,t)), L=H*lerp(.252,.038,Math.pow(t,1.1))*R.range(.87,1.13), x=lean*t*t*H*.05;
    for (let j=0; j<m; j++) strip(g,'spruce',{ x, y:y+R.range(-.024,.024)*H, z:0, yaw:j/m*TAU+i*.83+R.range(-.22,.22), L:L*R.range(.8,1.16), W:L*lerp(.87,1.02,t),
      p0:lerp(-.23,.52,t)+R.range(-.26,.24), curl:lerp(.79,.24,t), rows, fold:-.22, twist:R.range(-.5,.5), tone:R(), root:.05+.3*t*t, flex:.22+.5*t*t, shade:lerp(.22,.55,t) });
  }
  strip(g,'spruce',{ x:lean*H*.05, y:H*.93, z:0, yaw:R()*TAU, L:H*.085, W:H*.028, p0:1.5, curl:.1, rows:1, tone:.8, root:.4, flex:.6, shade:.8 });
  return { wood:wood.build(), leaves:g.build() };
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
export const GIRTH=[.54,.46,.36,.42,.36];

export function timber({ Q, seed, root, tex }) {
  const high=Q.name==='high', phone=Q.name==='phone', R=k=>Rand(seed*131+k*37);
  const pick=name=>root.children.filter(m=>m.isInstancedMesh && m.name===name).map(m=>m.geometry).filter((g,i,a)=>a.indexOf(g)===i);
  const boughs=pick('canopy'), trunks=pick('forest-trunks'), stones=pick('stone');
  const cones=[0,1].slice(0,phone?1:2).map(k=>spruce(R(k+3),14+k*3,high ? { tiers:26, arms:10, rows:3, seg:11 } : phone ? { tiers:14, arms:7, rows:2, seg:6 } : { tiers:21, arms:9, rows:2, seg:8 }));
  const crowns=[0,1].slice(0,phone?1:2).map(k=>broadCrown(R(k+7),boughs,[16,14][k],high ? 27 : phone ? 15 : 21));
  return { boughs, stones, kinds:[
    ...crowns.map((leaves,k)=>({ wood:trunks[[0,2][k]%trunks.length], leaves, height:[18.6,16.6][k], broad:true })),
    ...cones.map(({wood,leaves},k)=>({ wood, leaves, height:[14.2,17.2][k], broad:false })),
    { wood:snag(R(11),8.5,high?9:6), leaves:null, height:8.5, broad:false },
  ], tex };
}
