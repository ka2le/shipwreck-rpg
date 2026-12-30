// The drawn ground: a quadtree of square tiles sampled from the same height field a walker stands on. Each
// vertex slides onto the next coarser grid before its tile is replaced, and skirts close what is left.
// Tiles are built a few rows per frame and recycled, so a long walk neither stalls nor grows.
import * as THREE from 'three';
import { clamp, smooth } from '../../../valley-01/util.js';
import { LAKE } from './geography.js';
import { FLOORS, floorMaterial } from './ground.js';
import { orderAt } from './cards.js';
import { ledge } from './ledge.js';
import { homePatch, sink } from './relief.js';
import { thawed } from './keeps.js';

const { hypot, max, min } = Math;
const SIZE=24, TOP=5, X0=-2304, Z0=-2688, NX=6, NZ=5;

// thaws: somebody may take the snow away again, so no tile counts on lying under it from edge to edge.
export function createTiles({ parent, land, woodland, Q, tex, shared, bare, room, thaws=false, mountains }) {
  const N=Q.name==='high' ? 64 : Q.name==='low' ? 48 : 32;
  const near=Q.extraHigh ? 56 : Q.name==='high' ? 44 : Q.name==='low' ? 37 : 33;
  const W=N+1, verts=W*W+4*W, RANGE=Array.from({length:TOP+1},(_,l)=>near*2**l), noise=land.noise, n2=noise.n2, patch=homePatch(noise);
  const group=new THREE.Group(); group.name='valley-ground'; parent.add(group);
  const mats=RANGE.map((r,l)=>Object.fromEntries(Object.keys(FLOORS).map(kind=>[kind,
    floorMaterial({tex,shared},{ fullWorld:Q.fullWorld, gravel:!!land.dryBeds, far:l>2, highSnow:l>2 && mountains?.highSnow, fine:Q.name==='high', morph:l===TOP ? [1e6,2e6] : [r*.72,r*.98], kind })])));
  group.userData.materials=mats.flatMap(Object.values);

  // One unseen scrap of every kind, so that all of them are compiled while the game loads.
  const scrap=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(9,3)).setAttribute('normal',new THREE.Float32BufferAttribute(9,3));
  for (const l of [0,TOP]) for (const m of Object.values(mats[l])) { const s=new THREE.Mesh(scrap,m); s.name='valley-tile-kind'; s.visible=false; group.add(s); }

  // Every tile shares one index: the grid, then a strip hanging from each side.
  const index=[];
  for (let j=0; j<N; j++) for (let i=0; i<N; i++) { const a=j*W+i, b=a+1, c=a+W, d=c+1; index.push(a,c,b,b,c,d); }
  const rim=k=>[i=>i,i=>N*W+i,i=>i*W,i=>i*W+N][k];
  for (let k=0; k<4; k++) for (let i=0; i<N; i++) {
    const a=rim(k)(i), b=rim(k)(i+1), c=W*W+k*W+i, d=c+1;
    if (k===0 || k===3) index.push(a,b,c,b,d,c); else index.push(a,c,b,b,c,d);
  }
  const shape=new THREE.BufferAttribute(new Uint16Array(index),1);

  const live=new Map(), queue=[], cap=Q.extraHigh ? 330 : Q.name==='high' ? 240 : Q.name==='low' ? 205 : 175;
  const H=new Float32Array((N+3)*(N+3));
  let job=null, frame=0, roots=[], eyeX=0, eyeZ=0;
  const stats={ built:0, shown:0, waiting:0 };

  function vacant() {
    if (live.size>=cap) {
      let old=null;
      for (const t of live.values()) if (t.seen<frame-2 && (!old || t.seen<old.seen)) old=t;
      if (old) { live.delete(old.key); old.mesh.visible=false; return old.mesh; }
    }
    const g=new THREE.BufferGeometry(), add=(name,array,size,normalized=false)=>{ const a=new THREE.BufferAttribute(array,size,normalized); g.setAttribute(name,a); return a; };
    add('position',new Float32Array(verts*3),3); add('aMorph',new Float32Array(verts),1);
    // The fourth short in each packed normal was padding. Positive for
    // dried silt, negative for washed gravel on the living stream.
    const surface=new THREE.InterleavedBuffer(new Int16Array(verts*4),4);
    g.setAttribute('normal',new THREE.InterleavedBufferAttribute(surface,3,0,true));
    if (land.dryBeds) g.setAttribute('aGravel',new THREE.InterleavedBufferAttribute(surface,1,3,true));
    add('aGround',new Uint8Array(verts*4),4,true); add('aLand',new Uint8Array(verts*4),4,true);
    g.setIndex(shape); g.boundingSphere=new THREE.Sphere();
    const m=new THREE.Mesh(g,mats[0].full);
    m.name='valley-tile'; m.receiveShadow=true; m.renderOrder=2; m.matrixAutoUpdate=false; m.visible=false;
    group.add(m);
    return m;
  }

  // One tile, a few rows between pauses.
  function* build(tile) {
    const { level, x:x0, z:z0 }=tile, size=SIZE*2**level, step=size/N, G=N+3;
    const mesh=vacant(), g=mesh.geometry, P=g.attributes.position.array, V=g.attributes.normal.array, M=g.attributes.aMorph.array, A=g.attributes.aGround.array, L=g.attributes.aLand.array;
    const byte=v=>v<=0 ? 0 : v>=1 ? 255 : (v*255+.5)|0;
    const roofs=level<3 ? bare.filter(b=>b.shade && b.x+b.r>x0 && b.x-b.r<x0+size && b.z+b.r>z0 && b.z-b.r<z0+size) : [];
    const sky=(x,z)=>{ let s=1; for (const b of roofs) s*=1-b.shade*smooth(b.r,b.r*.55,hypot(x-b.x,z-b.z)); return s; };
    let lo=1e9, hi=-1e9, snowy=0, stony=0, flat=1, buried=9;
    for (let j=-1; j<=N+1; j++) {
      const z=z0+j*step;
      for (let i=-1; i<=N+1; i++) {
        const x=x0+i*step, p=land.probe(x,z), inner=i>=0 && j>=0 && i<=N && j<=N;
        const s=x<56 && x>-56 && z>-90 && z<54 ? patch(x,z) : -9;
        const ground=p.y-sink(s)+(land.paint ? ledge(x,z,p,room,n2,land.base) : 0);
        // A study may reshape the distant skyline outside the surveyed walk.
        // All tile levels, normals, skirts and morph targets use this same surface.
        const y=mountains ? mountains(x,z,ground,land.base) : ground;
        H[(j+1)*G+i+1]=y;
        if (!inner) continue;
        const o=(j*W+i)*4, d=p.trail, wet0=max(1+1.1*(LAKE-p.y+.28),p.level>-900 ? 1+1.1*(p.level-p.y+.22) : 0);
        const path=1-smooth(p.half*.42,p.half+.62,d+.39*n2(x*.92,z*.88));
        const wood=d<3 ? 0 : woodland(x,z,p.y)*smooth(3,8,d), snow=p.snow, q=land.season(x,z,snow);
        const wet=clamp(max(.27+.16*n2(x*.42,z*.4),wet0),0,1);
        V[o+3]=(p.dryBed>0 ? 32767 : -32767)*p.gravel;
        A[o]=byte(path); A[o+1]=byte(wet);
        A[o+2]=byte(.47+.47*n2(x*.14+2,z*.13-6)+.22*smooth(.1,.6,1-wood)-.68*path+.12*n2(x*.031,z*.031)+(land.paint ? thawed(x,z,n2,land.garden) : 0));
        A[o+3]=byte((1-.34*wood)*sky(x,z));
        L[o]=byte(snow); L[o+1]=byte(q.autumn); L[o+2]=byte(.5+.5*q.mineral-.5*q.hot); L[o+3]=byte(wood);
        if (y<lo) lo=y; if (y>hi) hi=y;
        snowy=max(snowy,snow); stony=max(stony,q.mineral,q.hot);
      }
      if ((j&3)===3) yield;
    }
    for (let j=0; j<=N; j++) for (let i=0; i<=N; i++) {
      const o=j*W+i, h=(j+1)*G+i+1, y=H[h], nx=H[h-1]-H[h+1], nz=H[h-G]-H[h+G], ny=2*step, l=32767/hypot(nx,ny,nz);
      P[o*3]=i*step; P[o*3+1]=y; P[o*3+2]=j*step;
      V[o*4]=nx*l; V[o*4+1]=ny*l; V[o*4+2]=nz*l;
      const up=ny*l/32767; flat=min(flat,up); buried=min(buried,L[o*4]<84 ? 0 : L[o*4]*1.14/255+(up-.74)*1.75-A[o*4]*.14/255);
      const a=i&1, b=j&1;
      M[o]=a ? b ? (H[h+1-G]+H[h-1+G])/2 : (H[h-1]+H[h+1])/2 : b ? (H[h-G]+H[h+G])/2 : y;
    }
    yield;
    const drop=1.2+step*1.6;
    for (let k=0; k<4; k++) for (let i=0; i<=N; i++) {
      const a=rim(k)(i), c=W*W+k*W+i;
      P[c*3]=P[a*3]; P[c*3+1]=P[a*3+1]-drop; P[c*3+2]=P[a*3+2]; M[c]=M[a]-drop;
      for (let e=0; e<4; e++) { V[c*4+e]=V[a*4+e]; A[c*4+e]=A[a*4+e]; L[c*4+e]=L[a*4+e]; }
    }
    for (const a of Object.values(g.attributes)) a.needsUpdate=true;
    g.boundingSphere.center.set(size/2,(lo+hi)/2,size/2); g.boundingSphere.radius=hypot(size*.7072,(hi-lo)/2+drop);
    // Leave out what this tile does not hold (see FLOORS). The limits allow for what the noise can add.
    const kind=!thaws && buried>(level>2 ? 1.36 : 1.15) ? 'snow' : stony>.02 ? 'full' : snowy>.01 ? 'mixed' : flat<.955 ? 'rocky' : 'soil';
    mesh.material=mats[level][kind]; mesh.matrix.makeTranslation(x0,0,z0); mesh.matrixWorldNeedsUpdate=true;
    tile.mesh=mesh; tile.seen=frame; live.set(tile.key,tile); stats.built++;
  }

  const key=(l,i,j)=>l*65536+i*256+j;
  function node(level,i,j) {
    const size=SIZE*2**level, x=X0+i*size, z=Z0+j*size, k=key(level,i,j);
    // Ground that lies wholly under the old grove never shows.
    const hidden=x>-39 && x+size<39 && z>-70 && z+size<38;
    return { level, i, j, x, z, size, key:k, hidden, mesh:null, seen:-9, kids:null };
  }
  for (let j=0; j<NZ; j++) for (let i=0; i<NX; i++) roots.push(node(TOP,i,j));
  // Refine a second branch of this same tree while close enough to see through a gate.
  // Both ends stay resident during the step across, even when the walker turns straight back.
  let destination;
  const distance=(t,x,z)=>hypot(max(t.x-x,0,x-t.x-t.size),max(t.z-z,0,z-t.z-t.size));
  const away=t=>destination ? min(distance(t,eyeX,eyeZ),distance(t,destination.x,destination.z)) : distance(t,eyeX,eyeZ);
  const ready=t=>t.hidden || live.get(t.key)===t;
  function ask(t,urgency) { if (!t.hidden && !ready(t)) { t.want=urgency; queue.push(t); } }

  // Choose tiles from coarse to fine. A parent stays until all four of its parts can take over.
  function choose(t,out) {
    const d=away(t);
    if (t.level>0 && d<RANGE[t.level-1]) {
      t.kids ||= [0,1,2,3].map(k=>node(t.level-1,t.i*2+(k&1),t.j*2+(k>>1)));
      let whole=true;
      for (const k of t.kids) {
        if (!ready(k)) { whole=false; ask(k,away(k)-t.level*4); }
        // When warming two banks, protect a ready quarter while its siblings are still being built.
        else if (destination) k.seen=frame;
      }
      if (whole) { t.seen=frame; for (const k of t.kids) choose(k,out); return; }
      if (!ready(t)) { ask(t,d-400); for (const k of t.kids) if (ready(k)) choose(k,out); return; }
    } else if (!ready(t)) { ask(t,d-200); for (const k of t.kids || []) if (!k.hidden && ready(k)) out.push(k); return; }
    if (!t.hidden) out.push(t);
  }
  let shown=[];
  function select(x,z) {
    eyeX=x; eyeZ=z; frame++; queue.length=0;
    const next=[]; for (const r of roots) choose(r,next);
    for (const t of shown) if (t.mesh) t.mesh.visible=false;
    for (const t of next) { t.seen=frame; t.mesh.visible=true; t.mesh.renderOrder=orderAt(away(t)); }
    shown=next; stats.shown=next.length; stats.waiting=queue.length;
    // The coarsest tiles stay at hand, so a sudden return always has ground to show.
    for (const t of roots) t.seen=frame;
    queue.sort((a,b)=>a.want-b.want);
  }
  function work(until) {
    while (true) {
      if (!job) { const t=queue.shift(); if (!t) return false; if (ready(t)) continue; job=build(t); }
      while (true) { if (job.next().done) { job=null; break; } if (performance.now()>until) return true; }
      if (performance.now()>until) return true;
    }
  }
  let lastX=1e9, lastZ=1e9;
  return {
    group, stats, patch, spacing: SIZE/N,
    beneath({x,z}) {
      return shown.find(t=>t.level===0 && x>=t.x && x<t.x+SIZE && z>=t.z && z<t.z+SIZE);
    },
    // Everything the eye needs from here, now. For the first frame, returns and resumes.
    *prepare(x,z) {
      for (let pass=0; pass<TOP+3; pass++) {
        select(x,z); if (!queue.length) break;
        while (queue.length || job) { if (!job) { const t=queue.shift(); if (ready(t)) continue; job=build(t); } if (job.next().done) { job=null; yield; } }
      }
      select(x,z); lastX=x; lastZ=z;
    },
    // hidden: nobody sees the valley just now, as after a return to the start. Then no jump is worth a stall.
    update(x,z,{ hidden=false, gate }={}) {
      const far=hypot(x-lastX,z-lastZ), change=gate!==destination;
      const crossing=destination && hypot(x-destination.x,z-destination.z)<6;
      if (far>45 && !hidden && !crossing) {
        destination=undefined;
        for (const s=this.prepare(x,z); !s.next().done;);
        if (!gate) return;
      }
      destination=gate;
      if (change || far>1.5 || queue.length || job || (hidden || gate) && stats.waiting) {
        lastX=x; lastZ=z; select(x,z); work(performance.now()+(hidden ? 5 : 2.4));
        if ((hidden || gate) && !queue.length && !job) select(x,z); // what has just been finished may need finer parts
      }
    },
    dispose() { for (const m of group.userData.materials) m.dispose(); },
  };
}
