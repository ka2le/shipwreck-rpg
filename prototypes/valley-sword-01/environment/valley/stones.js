// Stone that marks the high places, and ice that marks the low one. Basalt columns stand around the warm
// ground between two snowfields. An arch on the ridge frames everything walked so far. Slabs ring the summit.
// In the frozen hollow the sun has cut old snow into blades that all lean its way.
import * as THREE from 'three';
import { TAU, Rand, Geo, lerp, place, smooth, sweep } from '../../../valley-01/util.js';
import { SUN } from '../../../valley-01/layout.js';
import { kin } from '../leaf.js';
import { PLACES, TARNS, VIEWS, WARM } from './geography.js';
import { crag, still } from './relics.js';
import { boulder, mineral } from './mineral.js';

const V=THREE.Vector3, { abs, atan2, cos, sin, hypot, max, min, floor, sqrt, PI }=Math;
// Where the ground breathes: x, z, strength.
export const VENTS=[[91,-1121,1.25],[101,-1126,1],[79,-1117,.75],[83,-1127,.7],[66,-1089,.95],[128,-1087,1.05]];

// A column one metre high and one across the corners' radius, a little uneven where its joints are.
function column(rows) {
  const g=new Geo({}), ring=rows>2 ? [[0,1],[.38,.985],[.40,1.01],[.70,.99],[.72,1],[.965,.99],[1,.9]] : [[0,1],[.96,.99],[1,.9]];
  for (let k=0; k<6; k++) {
    const a=k/6*TAU, b=(k+1)/6*TAU, P=[]; for (const [y,r] of ring) P.push(cos(b)*r,y,sin(b)*r,cos(a)*r,y,sin(a)*r);
    g.surface(ring.length,2,P,false,()=>[0,0],()=>[]);
    const c=g.count; g.v(0,1,0,0,1,0,0,0); g.v(cos(b)*.9,1,sin(b)*.9,0,1,0,0,0); g.v(cos(a)*.9,1,sin(a)*.9,0,1,0,0,0); g.tri(c,c+1,c+2);
  }
  return g.build();
}

function* columns({ land, solids, noise, Q, seed, bare, reserved }, group, stone) {
  const R=Rand(seed*79+5), D=1.04, wide=D/sqrt(3), n2=noise.n2, list=[], hot=PLACES.vents; // the same columns at every detail
  const stand=(x,z,H,lean=.025)=>{
    if (H<.3 || reserved?.(x,z,wide) || VIEWS.some(v=>hypot(v.x-x,v.z-z)<3.6)) return;
    const t=land.trail(x,z), y=land.height(x,z); if (t.d<t.w+wide+.55) return;
    const wear=land.paint ? n2(x*.85,z*.85) : 0;
    list.push(place(x,y-.7,z,PI/6+.19*wear,wide*(.975+.13*wear),new V(R.gauss()*lean,1,R.gauss()*lean).normalize(),1,H+.7));
    solids.add(x,z,wide*.94);
  };
  const lattice=(cx,cz,r,height)=>{
    for (let j=-floor(r/(D*.866)); j<=r/(D*.866); j++) for (let i=-floor(r/D)-1; i<=r/D+1; i++) {
      const dx=(i+(j&1)*.5)*D, dz=j*D*.866, d=hypot(dx,dz); if (d<r) stand(cx+dx,cz+dz,height(dx,dz,d));
    }
  };
  // The north side of the warm ground is one long broken wall, set in steps like an organ.
  lattice(hot.x,hot.z,29,(dx,dz,d)=>{
    const north=(dx*-.22+dz*-.975)/max(d,1), arc=smooth(.30,.72,north+.16*n2(dx*.09,dz*.09)), front=smooth(14.5,26,d+3.6*n2(dx*.13+7,dz*.13));
    if (arc*front>.04) return arc*(.5+8.6*front)*(.70+.42*n2(dx*.21,dz*.21+4))+R.range(-.45,.45);
    const heap=n2(dx*.24+30,dz*.24); return d>7 && heap>.46 ? (heap-.40)*R.range(1.6,4.2) : 0;
  });
  yield;
  for (const [x,z,r] of WARM.slice(1)) lattice(x,z,r-3,(dx,dz,d)=>d<2 ? 0 : 5.6*smooth(r-3,2,d)*(.5+.8*n2(dx*.27+x,dz*.27))+R.range(-.4,.2));
  for (const [x,z,s] of VENTS) { // a worn collar round each opening
    for (let k=0; k<9; k++) { const a=k/9*TAU+x, r=(1.05+.25*R())*s; stand(x+cos(a)*r,z+sin(a)*r,R.range(.32,.85)*s,.08); }
    bare.push({ x, z, r:1.5*s, shade:.8 });
  }
  const m=new THREE.InstancedMesh(column(Q.name==='high' ? 3 : 2),stone,list.length); list.forEach((q,i)=>m.setMatrixAt(i,q));
  m.name='basalt-columns'; m.castShadow=m.receiveShadow=true; m.matrixAutoUpdate=false; m.computeBoundingSphere(); group.add(m);
}

// The last steps to the Lantern lead through a stone arch. Seen back through it lie the wood, the lake, the
// Elder and the way down from the grove.
function gate({ land, solids, noise, Q, seed }, group, stone) {
  const way=land.trails.find(l=>l.id==='amber-way').pts, end=way[way.length-1].s, i=way.findIndex(p=>p.s>end-9.5), p=way[i], q=way[i+1], l=hypot(q.x-p.x,q.z-p.z), ox=-(q.z-p.z)/l, oz=(q.x-p.x)/l;
  const g=new Geo({}), n3=noise.n3, pts=[], n=Q.name==='high' ? 42 : Q.name==='phone' ? 20 : 30, seg=Q.name==='high' ? 26 : Q.name==='phone' ? 11 : 18, rough=seed%17;
  const thick=t=>lerp(1.28,2.35,Math.pow(abs(2*t-1),1.5));
  const span=t=>{
    const a=PI*t, side=-cos(a)*(4.7+.35*sin(t*5)), off=.55*sin(t*7+1), x=p.x+ox*side+oz*off, z=p.z+oz*side-ox*off;
    return new V(x,lerp(min(p.y,land.height(x,z))-2.2,p.y+7.9+.7*t,Math.pow(max(0,sin(a)),.6)),z);
  };
  const rows=land.paint ? n*3 : n;
  for (let k=0; k<=rows; k++) pts.push(span(k/rows));
  for (let k=0; k<=28; k++) { const c=span(k/28); if (c.y-min(p.y,land.height(c.x,c.z))<2.6) solids.add(c.x,c.z,thick(k/28)*1.18); }
  sweep(g,pts,(t,a)=>{
    const c=cos(a)*1.5, s=sin(a)*1.5, y=pts[Math.round(t*rows)].y, f=(y*.62+.5*n3(c,t*4,s))%1;
    return thick(t)*(1+.26*n3(t*5+rough,c,s)+.11*n3(t*17,c*2.7,s*2.7)-.11*smooth(.30,.0,abs(((f+1)%1)-.5)*2));
  },land.paint ? seg*2 : seg,()=>[0,0],()=>[]);
  const geometry=g.build();
  if (land.paint) {
    // The arch is a remnant of a tilted bed. Cut one continuous fold across
    // both piers and let the thicker cap project over the footpath.
    const {position,normal}=geometry.attributes, fault=[];
    for (let i=0;i<position.count;i++) {
      const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
      const bed=y+.22*x+.13*z+.3*n3(x*.6,y*.48,z*.6), split=smooth(.23,0,abs(sin(bed*1.45)));
      const offset=.18*n3(x*1.6,y*1.8,z*1.6)-.28*split;
      position.setXYZ(i,x+normal.getX(i)*offset,y+normal.getY(i)*offset,z+normal.getZ(i)*offset);
      fault.push(bed,split,.07,.63+.34*smooth(p.y,p.y+5,y)-.27*split);
    }
    geometry.setAttribute('aFault',new THREE.Float32BufferAttribute(fault,4));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }
  still(group,geometry,stone,'lantern-arch');
}

// A joint at the crest splits each fin into a tall windward blade and
// two shorter splinters. The spalls at its foot sit inside the same footing.
function fin(g,noise,seed,seg,x,y,z,a,w,d,H) {
  const R=Rand(seed), yaw=-a-PI/2;
  const shard=(along,out,width,depth,h,n)=>{
    const cx=x-sin(a)*along+cos(a)*out, cz=z+cos(a)*along+sin(a)*out;
    boulder(g,noise,seed+R()*7000,n,seg+4,{
      x:cx, y:y+.34*h-.14, z:cz, rx:width, ry:.68*h, rz:depth, yaw:yaw+R.gauss()*.23,
    });
  };
  const side=R.sign();
  shard(-.23*w*side,.06,w*.82,d,H,2*seg);
  shard(.54*w*side,-.11,w*.51,d*.82,H*R.range(.46,.93),seg+4);
  shard(-.77*w*side,.12,w*.37,d*.72,H*R.range(.32,.68),seg+2);
  for (let i=0;i<6;i++) {
    const r=R.range(.22,.62);
    shard(R.range(-1,1)*w,-.46*d+R.gauss()*.33,r,r*.87,r*R.range(1.05,2.1),6);
  }
}

// Slabs around the summit, tallest to the north. From the valley floor they show as a small dark crown.
function crown({ land, solids, noise, Q, seed }, group, stone) {
  const at=PLACES.nest, R=Rand(seed*83+31), g=new Geo(land.paint ? {aFault:4} : {}), seg=Q.name==='phone' ? 7 : 12;
  const rise=[0,.18,.38,.58,.76,.90,1,1.002], girth=[1.12,1,.96,.90,.80,.64,.40,.02];
  for (let k=0; k<9; k++) {
    const a=2.98+k*.50+R.range(-.07,.07), r=R.range(6.1,7.6), x=at.x+cos(a)*r, z=at.z+sin(a)*r, H=lerp(2.1,6.4,smooth(-.3,1,-sin(a)))*R.range(.82,1.1), w=R.range(.85,1.3), d=w*R.range(.42,.6), lean=R.range(.03,.15), y=land.height(x,z);
    if (land.trail(x,z).d<2.6) continue;
    if (land.paint) fin(g,noise,seed*33+k,seg,x,y,z,a,w,d,H);
    else sweep(g,rise.map(t=>new V(x+cos(a)*lean*H*t,y-1.1+(H+1.1)*t,z+sin(a)*lean*H*t)),(t,b)=>{ // thin across the ring, broad along it
      const f=b+a, i=Math.round(t*7); return girth[i]/hypot(cos(f)/d,sin(f)/w)*(1+.17*noise.n3(cos(b)*1.6+k*7,rise[i]*H*.8,sin(b)*1.6));
    },seg,()=>[0,0],()=>[]);
    solids.add(x,z,d*1.15); solids.add(x-sin(a)*w*.5,z+cos(a)*w*.5,d); solids.add(x+sin(a)*w*.5,z-cos(a)*w*.5,d);
  }
  still(group,g.build(),stone,'summit-ring');
}

function blades({ land, solids, noise, Q, seed, mats, reserved }, group) {
  const R=Rand(seed*89+3), g=new Geo({aFx:4,aCol:3}), cols=6, P=[], T=[[-.12,1.1],[.10,.82],[.42,.46],[.76,.22],[1,.015]];
  const deep=[.20,.40,.56], pale=[.80,.88,.95];
  for (const [y,w] of T) for (let j=0; j<cols; j++) { const a=-j/cols*TAU; P.push(cos(a)*w*.24,y,sin(a)*w*.105+.05*y*y); }
  g.surface(T.length,cols,P,true,()=>[0,0],(i,j)=>{ const t=max(0,T[i][0]); return [[0,.3+.1*(j%3),lerp(.62,1,t),.05],deep.map((v,k)=>lerp(v,pale[k],Math.pow(t,.7)))]; });
  const tarn=TARNS.find(t=>t.id==='ice'), list=[], count=Q.name==='high' ? 190 : Q.name==='phone' ? 60 : 120, sun=new V(SUN.x,1.5,SUN.z).normalize();
  // The tall ones come first and are the same at every detail, since they are the ones that stop a walker.
  for (let k=0; k<900 && list.length<count; k++) {
    const a=R()*TAU, q=lerp(1.2,3.1,sqrt(R())), x=tarn.x+cos(a)*tarn.rx*q, z=tarn.z+sin(a)*tarn.rz*q, thick=noise.n2(x*.13+2,z*.13); if (thick<.02) continue;
    const p=land.probe(x,z); if (p.snow<.82 || p.trail-p.half<1.3 || p.wet<.8 || reserved?.(x,z,.5)) continue;
    const tall=list.length<42, s=(tall ? R.range(1.05,1.85) : R.range(.32,.85))*lerp(.72,1,smooth(.02,.3,thick));
    list.push(place(x,p.y-.03,z,atan2(SUN.x,SUN.z)+R.range(-.22,.22),s*R.range(.8,1.2),sun,.75,s,s)); if (tall) solids.add(x,z,.2*s);
  }
  if (!list.length) return null;
  const ice=kin(mats.solid,{ wind:[0,1,0,0], tintA:[.90,.97,1.02], tintB:[1.02,1.02,1.02], trans:[.75,1.05,1.3,1.5], amb:1.15, gloss:.10, field:0 });
  const m=new THREE.InstancedMesh(g.build(),ice,list.length); list.forEach((q,i)=>m.setMatrixAt(i,q));
  m.name='sun-blades'; m.castShadow=m.receiveShadow=true; m.matrixAutoUpdate=false; m.computeBoundingSphere(); group.add(m);
  return m;
}

export function* raiseStones(env) {
  const stone=crag(env.mats.rock,env.seasons), sites=[];
  const site=(name,at,reach)=>{ const group=new THREE.Group(); group.name=name; env.parent.add(group); sites.push({ group, x:at.x, z:at.z, reach, near:[] }); return group; };
  yield* columns(env,site('warm-stones',PLACES.vents,900),stone); yield;
  const ridge=env.land.paint ? crag(mineral(env.mats.rock),env.seasons) : stone;
  gate(env,site('lantern',PLACES.lantern,1700),ridge);
  crown(env,site('nest',PLACES.nest,2200),ridge); yield;
  blades(env,site('frozen-hollow',PLACES.hollow,190));
  return sites;
}
