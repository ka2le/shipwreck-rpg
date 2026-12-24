// Bedrock described as a solid and drawn as one skin. Blocks are bounded by fracture planes, fall back
// along shared bedding, open at the joints and wear round at the edges. A surface net turns the solid
// into a single mesh, so faces, ledges and undercuts meet. The same solid answers for shade, for sun
// on the water and for where a fern can root.
import * as THREE from 'three';
import { TAU, Rand, clamp, lerp, smooth } from '../../../prototypes/valley-01/util.js';
import { waterY } from './terrain.js';

const V = THREE.Vector3;
const notch = t => t<1 ? (1-t)*(1-t) : 0;
const hash = (i,j,k) => { const s=Math.sin(i*127.1+j*311.7+k*74.7)*43758.5453; return s-Math.floor(s); };
export const smax = (a,b,k) => { const h=k-Math.abs(a-b); return Math.max(a,b)+(h>0 ? h*h/(4*k) : 0); };

// A fractured block standing at x, z. rx and rz are half-widths at mid height, foot and top are
// heights, lean is how far a side falls back towards the crest. All in metres.
export function block(R, { x, z, rx, rz, foot, top, yaw=0, lean=.14, wear=.17, cut=5, grain=1 }) {
  const h=(top-foot)/2, c=Math.cos(yaw), s=Math.sin(yaw), planes=[];
  const plane=(u,up,v,d)=>{ const l=Math.hypot(u,up,v); planes.push((u*c-v*s)/l, up/l, (u*s+v*c)/l, d/l); };
  const reach=(u,up,v)=>Math.abs(u)*rx+Math.abs(up)*h+Math.abs(v)*rz;
  const slope=()=>lean*R.range(-.3,1.3)/h;
  for (const [u,v,r] of [[1,0,rx],[-1,0,rx],[0,1,rz],[0,-1,rz]]) {
    plane(u||R.gauss()*.09, slope(), v||R.gauss()*.09, r*R.range(.94,1.05));
  }
  plane(R.gauss()*.08,1,R.gauss()*.08,h); plane(0,-1,0,h+.3);
  for (const [a,b] of [[1,1],[1,-1],[-1,1],[-1,-1]]) { // corners go first
    const u=a*R.range(.5,1.1), v=b*R.range(.5,1.1);
    plane(u,slope(),v,reach(u,0,v)*R.range(.77,.93));
  }
  for (let i=0; i<cut; i++) { // then the crest breaks away
    const a=R()*TAU, u=Math.cos(a), v=Math.sin(a), up=R.range(.5,1.6);
    plane(u,up,v,reach(u,up,v)-Math.hypot(1,up)*R.range(.14,.55)*Math.min(1,rx,rz,h));
  }
  return { x, y:foot+h, z, planes, wear, grain, rad:Math.hypot(rx*1.08+lean,h+.3,rz*1.08+lean)+.1 };
}

// Shared bedding and two joint sets. recess() answers how far a face has fallen back, tone() how
// dark the bed is there.
export function strata(seed, noise, { dip=[.1,-.07], strike=.32, beds=[.6,1.45] }={}) {
  const R=Rand(seed), n3=noise.n3, cu=Math.cos(strike), su=Math.sin(strike), layers=[], at={};
  for (let s=-14; s<9;) {
    s+=R.range(...beds);
    layers.push({ s, inset:R.range(-.12,.17), a:R()*5, b:R()*5, tone:R.range(.72,1.24) });
  }
  function locate(x,y,z) {
    const w=.22*n3(x*.31,y*.23,z*.31), s=y+x*dip[0]+z*dip[1]+w;
    let k=0; while (k<layers.length-1 && layers[k].s<s) k++;
    const b=layers[k], u=(x*cu+z*su)/1.4+b.a+w*.6, v=(z*cu-x*su)/1.1+b.b-w*.5, iu=Math.floor(u), iv=Math.floor(v);
    at.bed=b; at.k=k; at.iu=iu; at.iv=iv;
    at.e=Math.max(0,Math.min(b.s-s,k ? s-layers[k-1].s : 9));
    at.eu=Math.min(u-iu,1-u+iu)*1.4; at.ev=Math.min(v-iv,1-v+iv)*1.1;
    return at;
  }
  return {
    recess(x,y,z) {
      const { bed,k,iu,iv,e,eu,ev }=locate(x,y,z);
      const face=smooth(0,.13,e)*smooth(0,.12,eu)*smooth(0,.12,ev);
      const gap=Math.max(.1*notch(e/.14),.075*notch(eu/.12),.075*notch(ev/.12));
      return (bed.inset+(hash(iu,iv,k)-.5)*.27)*face+gap
        +.06*n3(x*1.1+7,y*1.5,z*1.1)+.026*n3(x*2.9,y*3.2+5,z*2.9);
    },
    tone(x,y,z) { const { bed,k,iu,iv }=locate(x,y,z); return bed.tone*(.84+.32*hash(iu,iv,k+31)); },
  };
}

function solid(blocks, recess, carve) {
  return (x,y,z)=>{
    let d=1e3, grain=0;
    for (const b of blocks) {
      const qx=x-b.x, qy=y-b.y, qz=z-b.z;
      if (Math.sqrt(qx*qx+qy*qy+qz*qz)-b.rad>=d) continue;
      const P=b.planes, k=b.wear; let v=-1e3;
      for (let i=0; i<P.length; i+=4) {
        const t=P[i]*qx+P[i+1]*qy+P[i+2]*qz-P[i+3], h=k-Math.abs(v-t);
        v=Math.max(v,t)+(h>0 ? h*h/(4*k) : 0);
      }
      if (v<d) { d=v; grain=b.grain; }
    }
    if (d<.9 && d>-.9) d+=recess(x,y,z)*grain;
    return carve ? carve(d,x,y,z) : d;
  };
}

// Naive surface net. One vertex sits in every cell the surface crosses, at the mean of its edge
// crossings, and every crossed edge joins the four cells around it. Bricks of samples that cannot
// contain the surface keep the value at their middle.
const EDGES=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
function net(field, lo, hi, cell) {
  const [nx,ny,nz]=lo.map((v,a)=>Math.ceil((hi[a]-v)/cell)+1), slab=nx*ny, B=4, reach=cell*3.7+.4;
  const D=new Float32Array(slab*nz), ids=new Int32Array(slab*nz).fill(-1), pos=[], index=[];
  for (let k0=0; k0<nz; k0+=B) for (let j0=0; j0<ny; j0+=B) for (let i0=0; i0<nx; i0+=B) {
    const k1=Math.min(nz,k0+B), j1=Math.min(ny,j0+B), i1=Math.min(nx,i0+B);
    const mid=field(lo[0]+(i0+i1-1)*.5*cell, lo[1]+(j0+j1-1)*.5*cell, lo[2]+(k0+k1-1)*.5*cell), near=Math.abs(mid)<reach;
    for (let k=k0; k<k1; k++) for (let j=j0; j<j1; j++) for (let i=i0; i<i1; i++) {
      D[k*slab+j*nx+i]=near ? field(lo[0]+i*cell, lo[1]+j*cell, lo[2]+k*cell) : mid;
    }
  }
  const off=[0,1,nx,nx+1,slab,slab+1,slab+nx,slab+nx+1], v=new Float32Array(8); // bits of a corner: x, y, z
  for (let k=0; k<nz-1; k++) for (let j=0; j<ny-1; j++) for (let i=0; i<nx-1; i++) {
    const o=k*slab+j*nx+i; let m=0;
    for (let c=0; c<8; c++) { v[c]=D[o+off[c]]; if (v[c]<0) m|=1<<c; }
    if (m===0 || m===255) continue;
    let sx=0, sy=0, sz=0, n=0;
    for (const [a,b] of EDGES) {
      if (((m>>a)&1)===((m>>b)&1)) continue;
      const t=v[a]/(v[a]-v[b]);
      sx+=lerp(a&1,b&1,t); sy+=lerp((a>>1)&1,(b>>1)&1,t); sz+=lerp(a>>2,b>>2,t); n++;
    }
    ids[o]=pos.length/3;
    pos.push(lo[0]+(i+sx/n)*cell, lo[1]+(j+sy/n)*cell, lo[2]+(k+sz/n)*cell);
  }
  // a, b, c, d run anticlockwise around an axis whose lower end is inside the rock when out is true.
  const quad=(a,b,c,d,out)=>{ if (out) index.push(a,b,c,a,c,d); else index.push(a,c,b,a,d,c); };
  for (let k=1; k<nz-1; k++) for (let j=1; j<ny-1; j++) for (let i=1; i<nx-1; i++) {
    const o=k*slab+j*nx+i, s=D[o]<0;
    if (s!==(D[o+1]<0)) quad(ids[o-nx-slab],ids[o-slab],ids[o],ids[o-nx],s);
    if (s!==(D[o+nx]<0)) quad(ids[o-slab-1],ids[o-1],ids[o],ids[o-slab],s);
    if (s!==(D[o+slab]<0)) quad(ids[o-1-nx],ids[o-nx],ids[o],ids[o-1],s);
  }
  function probe(x,y,z) { // signed distance between the samples, held at the edge of the box
    const fx=clamp((x-lo[0])/cell,0,nx-1.001), fy=clamp((y-lo[1])/cell,0,ny-1.001), fz=clamp((z-lo[2])/cell,0,nz-1.001);
    const i=Math.floor(fx), j=Math.floor(fy), k=Math.floor(fz), u=fx-i, w=fy-j, t=fz-k, o=k*slab+j*nx+i;
    const a=lerp(lerp(D[o],D[o+1],u),lerp(D[o+nx],D[o+nx+1],u),w);
    const b=lerp(lerp(D[o+slab],D[o+slab+1],u),lerp(D[o+slab+nx],D[o+slab+nx+1],u),w);
    return lerp(a,b,t);
  }
  return { pos, index, probe };
}

// Build one formation. ground(x,z) is the height field it stands in, water(x,y,z) returns how wet a
// point is and how close it lies to the pool, both 0 to 1.
export function outcrop({ blocks, rock, carve, lo, hi, cell, ground, water }) {
  const { pos, index, probe }=net(solid(blocks,rock.recess,carve),lo,hi,cell);
  // Faces well under the soil are never seen.
  const count=pos.length/3, soil=new Float32Array(count), at=new Int32Array(count).fill(-1), P=[], G=[], I=[];
  for (let i=0; i<count; i++) soil[i]=ground(pos[i*3],pos[i*3+2]);
  const deep=i=>pos[i*3+1]<soil[i]-.24;
  const keep=i=>{
    if (at[i]<0) { at[i]=P.length/3; P.push(pos[i*3],pos[i*3+1],pos[i*3+2]); G.push(soil[i]); }
    return at[i];
  };
  for (let i=0; i<index.length; i+=3) {
    const a=index[i], b=index[i+1], c=index[i+2];
    if (!(deep(a) && deep(b) && deep(c))) I.push(keep(a),keep(b),keep(c));
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
  geometry.setIndex(I); geometry.computeVertexNormals();

  const N=geometry.attributes.normal, info=new Float32Array(G.length*4), ledges=[], brows=[], joints=[];
  for (let i=0; i<G.length; i++) {
    const x=P[i*3], y=P[i*3+1], z=P[i*3+2], nx=N.getX(i), ny=N.getY(i), nz=N.getZ(i);
    let shut=0;
    for (const [d,w] of [[.17,.34],[.46,.36],[1.15,.3]]) {
      const open=Math.min(probe(x+nx*d,y+ny*d,z+nz*d),y+ny*d-G[i]);
      shut+=w*clamp(1-open/d,0,1);
    }
    const light=clamp(1.04-shut*1.06,.07,1), [wet,pool]=water(x,y,z);
    info.set([light,wet,rock.tone(x,y,z),pool],i*4);
    if (y<G[i]+.06 || y<waterY+.1 && pool>.4) continue;
    const spot={ p:new V(x,y,z), n:new V(nx,ny,nz), light, wet, pool };
    if (ny>.74 && light>.3) ledges.push(spot);
    else if (ny>.12 && ny<.7 && probe(x+nx*.34,y-.42,z+nz*.34)>.14) brows.push(spot);
    else if (ny>-.15 && ny<.62 && light<.66) joints.push(spot);
  }
  geometry.setAttribute('aRock',new THREE.BufferAttribute(info,4));
  geometry.computeBoundingSphere();
  // Height of the rock under a point, looking down from the top of the box.
  const land=(x,z)=>{ for (let y=hi[1]; y>lo[1]; y-=cell*.4) if (probe(x,y,z)<.02) return y; return -Infinity; };
  return { geometry, probe, land, ledges, brows, joints };
}

// Triplanar valley stone, plus lamination along the beds, seepage, a scoured splash zone, wet sheen and
// the net of light that a moving pool throws back up the wall.
export function bedrockMaterial(stone) {
  const m=stone.clone();
  m.customProgramCacheKey=()=>stone.customProgramCacheKey()+'-bedrock';
  m.onBeforeCompile=(shader,renderer)=>{
    stone.onBeforeCompile(shader,renderer);
    const hook=(from,to)=>{
      if (!shader.fragmentShader.includes(from)) console.warn(`[grove] bedrock hook "${from}" not found`);
      shader.fragmentShader=shader.fragmentShader.replace(from,()=>to);
    };
    shader.vertexShader='attribute vec4 aRock; varying vec4 vRock;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',()=>'#include <begin_vertex>\n vRock=aRock;');
    shader.fragmentShader=`varying vec4 vRock;\n#define WATER (${waterY.toFixed(2)})\n`+shader.fragmentShader;
    hook('diffuseColor.rgb = mix(cR, cM, mw);',`
      float up=clamp(rWN.y,0.,1.), above=vWP.y-WATER;
      float streak=texture2D(uNoise,vec2(dot(vWP.xz,vec2(.43,.31)),vWP.y*.045)).g;
      float bedding=vWP.y+dot(vWP.xz,vec2(.1,-.07))+.13*(bz.g-.5)+.042*(rk.r-.5);
      float bedline=texture2D(uNoise,vec2(dot(vWP.xz,vec2(.035,.028)),bedding*.33)).a;
      float split=1.-smoothstep(.0,.07,abs(fract(bedding*.92+.18*bz.b)-.5));
      float wet=clamp(vRock.y*1.12+(streak-.5)*2.1*(.16+vRock.w)*(1.-up*.7),0.,1.);
      cR*=mix(vec3(.80,.87,.98),vec3(1.17,1.,.79),bz.b)*vRock.z*mix(.54,1.52,bedline);
      cR*=1.-split*(1.-up)*smoothstep(.27,.65,bz.r)*.62;
      cR=mix(cR,cR*vec3(.34,.37,.35),wet);
      // Growth prefers the damp shelves. Falling water keeps its own path clean.
      float scour=smoothstep(.70,.97,vRock.y);
      mw=clamp(mw+(.20+.34*vRock.w)*smoothstep(-.1,.64,rWN.y)+(streak-.42)*vRock.w*.86-scour*1.1,0.,1.);
      cM*=mix(vec3(1.),vec3(.66,.80,.62),wet);
      float tide=(1.-smoothstep(.03,.30,above))*step(.35,vRock.w);
      diffuseColor.rgb=mix(mix(cR,cM,mw),vec3(.016,.021,.011)*(.6+rk.r),tide*.82);`);
    hook('#include <lights_fragment_end>',`#include <lights_fragment_end>
      { reflectedLight.indirectDiffuse*=vRock.x; reflectedLight.directDiffuse*=mix(1.,vRock.x,.4);
        vec3 toEye=normalize(vViewPosition), nW=normalize((vec4(normal,0.)*viewMatrix).xyz);
        vec3 away=reflect(normalize(vWP-cameraPosition),nW);
        float sheen=max(wet,tide)*(1.-mw*.72), graze=.03+.97*pow(1.-clamp(dot(normal,toEye),0.,1.),5.);
        reflectedLight.directDiffuse+=mix(vec3(.018,.028,.016),vec3(.44,.54,.58),smoothstep(-.05,.85,away.y))*graze*sheen*vRock.x;
        reflectedLight.directDiffuse+=directLight.color*pow(max(dot(normal,normalize(directLight.direction+toEye)),0.),85.)*sheen*.2;
        if (vRock.w>.05 && above>-.2 && above<3.4) {
          vec2 q=vWP.xz*.5+vWP.y*vec2(.62,-.55); float lod=log2(max(vViewPosition.z/9.,1.));
          float a=textureLod(uNoise,q*.46+uTime*vec2(.017,.011),lod).r, b=textureLod(uNoise,q*.53-uTime*vec2(.013,.019)+.37,lod).b;
          float net=pow(1.-min(abs(a-b)*5.2,1.),4.)*exp(-max(above,0.)*.8)*vRock.w*(1.-up*.8);
          reflectedLight.directDiffuse+=(diffuseColor.rgb*.89+.003)*vec3(1.,.93,.78)*net*vRock.x;
        } }`);
  };
  return m;
}
