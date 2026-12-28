// Portraits of the valley's own trees. Each model is drawn once at load, twig by twig, from four sides, so that
// the card which takes its place far away has its outline, its gaps and its proportions from every direction. A
// plate keeps what the light needs to treat both alike: bare colour, normal, depth in the crown and the number
// that every spray turns, loads and lets go by.
import * as THREE from 'three';
import { solidMips } from '../atlas.js';

const { abs, ceil, floor, hypot, max, min, round }=Math, CUT=102; // the same cut as the models': .4 of 255
// The sides are an eighth of a turn apart, from +z towards +x. Turned over, each serves the opposite side too.
export const VIEWS_OF_TREE=4;

// How much room a tree or a plant takes, in metres of the model.
export function frame({ wood, leaves, plant }) {
  let r=plant ? .12 : .5, top=plant ? .2 : 1;
  for (const g of [wood,leaves]) if (g) { const p=g.attributes.position; for (let i=0; i<p.count; i++) { r=max(r,abs(p.getX(i)),abs(p.getZ(i))); top=max(top,p.getY(i)); } }
  return { half:r*1.02, low:plant ? -.04 : -.35, high:top*1.01 };
}
const srgb=v=>255*(v<.0031308 ? 12.92*v : 1.055*v**(1/2.4)-.055);

// Smaller copies of an atlas to draw from, because a whole bough is only a few dozen pixels wide here. Of a large
// one every other texel is plenty to begin with.
const pages=new WeakMap();
function pagesOf(map) {
  if (!map?.image?.data) return null;
  if (!pages.has(map)) pages.set(map,map.mipmaps?.length ? map.mipmaps : copies(map.image));
  return pages.get(map);
}
function copies({ data, width:w, height:h }) {
  if (max(w,h)>1024) {
    const all=new Uint32Array(data.buffer,data.byteOffset,w*h), few=new Uint32Array((w>>1)*(h>>1));
    for (let y=0,o=0; y<h>>1; y++) for (let x=0; x<w>>1; x++) few[o++]=all[(2*y+(x&1))*w+2*x+(y&1)];
    data=new Uint8Array(few.buffer); w>>=1; h>>=1;
  }
  return solidMips(data,w,h,[[0,0,.5,1],[.5,0,.5,1]],CUT);
}

// One geometry into one cell. view 0 looks from +z, view 2 from +x.
export function draw(g, sheet, { x0, y0, w, h, depth }, { half, low, high }, view, levels, plain, elevation=0) {
  const P=g.attributes.position.array, N=g.attributes.normal.array, U=g.attributes.uv?.array, F=g.attributes.aFx?.array, B=g.attributes.aBark?.array, K=g.attributes.aCol?.array, I=g.index?.array;
  const n=I ? I.length : P.length/3, kx=w/(2*half), ky=h/(high-low), { colour, relief, W }=sheet, turn=view*Math.PI/VIEWS_OF_TREE, C=Math.cos(turn), S=Math.sin(turn);
  const px=[0,0,0], py=[0,0,0], pz=[0,0,0], v=[0,0,0];
  const up=Math.cos(elevation), down=Math.sin(elevation);
  for (let t=0; t<n; t+=3) {
    for (let k=0; k<3; k++) {
      const i=v[k]=I ? I[t+k] : t+k, x=P[i*3], z=P[i*3+2];
      const y=P[i*3+1], near=x*S+z*C;
      px[k]=(x*C-z*S+half)*kx; py[k]=(y*up-near*down-low)*ky; pz[k]=near*up+y*down;
    }
    const area=(px[1]-px[0])*(py[2]-py[0])-(px[2]-px[0])*(py[1]-py[0]);
    if (!(abs(area)>.02)) continue;
    const ax=max(0,ceil(min(px[0],px[1],px[2])-.5)), bx=min(w-1,floor(max(px[0],px[1],px[2])-.5)), ay=max(0,ceil(min(py[0],py[1],py[2])-.5)), by=min(h-1,floor(max(py[0],py[1],py[2])-.5));
    if (ax>bx || ay>by) continue;
    let page=null;
    const [a,b,c]=v;
    if (levels) {
      const S=levels[0], du1=(U[b*2]-U[a*2])*S.width, dv1=(U[b*2+1]-U[a*2+1])*S.height, du2=(U[c*2]-U[a*2])*S.width, dv2=(U[c*2+1]-U[a*2+1])*S.height;
      page=levels[min(levels.length-1,max(0,round(.5*Math.log2(abs(du1*dv2-du2*dv1)/abs(area)+1e-6)-(g.userData.deep ? .8 : 0))))];
    }
    for (let y=ay; y<=by; y++) for (let x=ax; x<=bx; x++) {
      const X=x+.5, Y=y+.5, wa=((px[1]-X)*(py[2]-Y)-(px[2]-X)*(py[1]-Y))/area, wb=((px[2]-X)*(py[0]-Y)-(px[0]-X)*(py[2]-Y))/area, wc=1-wa-wb;
      if (wa<0 || wb<0 || wc<0) continue;
      const near=wa*pz[0]+wb*pz[1]+wc*pz[2], at=y*w+x;
      if (near<=depth[at]) continue;
      let r=plain?.[0], gr=plain?.[1], bl=plain?.[2];
      const bark=g.userData.bark;
      if(bark) {
        const u=floor((wa*U[a*2]+wb*U[b*2]+wc*U[c*2])*64)&63;
        const v=floor((wa*U[a*2+1]+wb*U[b*2+1]+wc*U[c*2+1])*64)&63;
        const o=(v*64+u)*3, tint=g.attributes.aPlate;
        const shade=Math.sqrt(wa*tint.getX(a)+wb*tint.getX(b)+wc*tint.getX(c));
        r=bark[o]*shade; gr=bark[o+1]*shade; bl=bark[o+2]*shade;
        // The shader knows timber by its being redder than it is green. Pale and mossy bark gets just enough of that.
        const cold=7+gr-r;
        if (cold>0) { r+=cold*.5; gr=max(0,gr-cold*.5); bl=min(bl,gr); }
      }
      if (K) { r=srgb(wa*K[a*3]+wb*K[b*3]+wc*K[c*3]); gr=srgb(wa*K[a*3+1]+wb*K[b*3+1]+wc*K[c*3+1]); bl=srgb(wa*K[a*3+2]+wb*K[b*3+2]+wc*K[c*3+2]); }
      if (page) {
        const s=min(page.width-1,max(0,floor((wa*U[a*2]+wb*U[b*2]+wc*U[c*2])*page.width))), q=min(page.height-1,max(0,floor((wa*U[a*2+1]+wb*U[b*2+1]+wc*U[c*2+1])*page.height))), o=(q*page.width+s)*4;
        if (page.data[o+3]<CUT) continue;
        r=page.data[o]; gr=page.data[o+1]; bl=page.data[o+2];
        const tint=g.attributes.aPlate;
        if(tint){
          // The very colour of the leaf up close. Its light is worked out when it is drawn (see LEAFLIGHT in cards.js),
          // which also tells it from timber by being greener than it is red.
          bl*=Math.sqrt(tint.getZ(a)); r*=Math.sqrt(tint.getX(a)); gr=min(255,max(r+4,gr*Math.sqrt(tint.getY(a))));
        }
      }
      depth[at]=near;
      let nx=wa*N[a*3]+wb*N[b*3]+wc*N[c*3], ny=wa*N[a*3+1]+wb*N[b*3+1]+wc*N[c*3+1], nz=wa*N[a*3+2]+wb*N[b*3+2]+wc*N[c*3+2]; const l=hypot(nx,ny,nz)||1;
      let open=.8, own=.5;
      if (F && (page || K)) { open=wa*F[a*4+2]+wb*F[b*4+2]+wc*F[c*4+2]; own=F[a*4+1]; }
      else if (B) { const ao=wa*B[a*4+1]+wb*B[b*4+1]+wc*B[c*4+1]; open=.35+.5*ao; }
      if (g.userData.deep) open=.5+.5*near/half; // how far in front of the trunk, for the sun's shadow and the open sky
      const o=((y0+y)*W+x0+x)*4;
      colour[o]=r; colour[o+1]=gr; colour[o+2]=bl; colour[o+3]=255;
      relief[o]=((nx*C-nz*S)/l*.5+.5)*255; relief[o+1]=(ny/l*.5+.5)*255; relief[o+2]=min(1,max(0,open))*255; relief[o+3]=min(1,max(0,own))*255;
    }
  }
}

function sheetTexture(levels, key, space) {
  const [first]=levels, t=new THREE.DataTexture(first[key],first.width,first.height,THREE.RGBAFormat,THREE.UnsignedByteType);
  t.mipmaps=levels.map(l=>({ data:l[key], width:l.width, height:l.height })); t.generateMipmaps=false;
  t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;
  t.colorSpace=space; t.needsUpdate=true;
  return t;
}

// kinds: [{ wood, leaves, map }]. One column for each, one row for each view. Without pixels to draw from, as in a
// test, the plates stay blank and only the frames are right.
export function* portraits(kinds, [w,h]) {
  const frames=kinds.map(frame), W=w*kinds.length, H=h*VIEWS_OF_TREE;
  if (!kinds.some(k=>pagesOf(k.map))) {
    const blank=[{ colour:new Uint8Array(4), relief:new Uint8Array(4), width:1, height:1 }];
    return { frames, colour:sheetTexture(blank,'colour',THREE.SRGBColorSpace), relief:sheetTexture(blank,'relief',THREE.NoColorSpace) };
  }
  yield;
  const colour=new Uint8Array(W*H*4), relief=new Uint8Array(W*H*4), cells=[];
  for (let k=0; k<kinds.length; k++) for (let view=0; view<VIEWS_OF_TREE; view++) {
    const { wood, leaves, map }=kinds[k], cell={ x0:k*w, y0:view*h, w, h, depth:new Float32Array(w*h).fill(-1e9) }, sheet={ colour, relief, W };
    if (wood) draw(wood,sheet,cell,frames[k],view,null,[70,61,51]);
    if (leaves) draw(leaves,sheet,cell,frames[k],view,leaves.attributes.aCol ? null : pagesOf(map),null);
    cells.push([k/kinds.length,view/VIEWS_OF_TREE,1/kinds.length,1/VIEWS_OF_TREE]);
    yield;
  }
  const levels=solidMips(colour,W,H,cells,CUT,{ mate:relief, bleed:true }).map(l=>({ colour:l.data, relief:l.mate, width:l.width, height:l.height }));
  return { frames, colour:sheetTexture(levels,'colour',THREE.SRGBColorSpace), relief:sheetTexture(levels,'relief',THREE.NoColorSpace) };
}
