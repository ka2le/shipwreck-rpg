// The species the first grove does not grow. Each one brings a silhouette the wood was missing: parasols,
// straps, combed needles, flat tiers, whorls and arching rushes. Everything is built once and instanced.
import * as THREE from 'three';
import { TAU, Rand, Geo, sweep, lerp, smooth, clamp } from '../../../prototypes/valley-01/util.js';
import { cellUV } from '../../../prototypes/valley-01/textures.js';
import { along, blade } from '../../../prototypes/valley-01/foliage.js';
import { kin } from './leaf.js';
import { wildUV } from './atlas.js';

const V = THREE.Vector3;
const STEM = wildUV('tongue', .36, .5); // one green texel serves every thin stalk

// An arching strip of the wild atlas. aFx carries sway, tone, light and glow, as in the valley.
export function strip(g, cell, { x=0, y=0, z=0, yaw, L, W, p0, curl, pow=1.25, rows, fold=0, wave=0, twist=0, tone, root=0, flex=1, flexPow=1.4, shade=.3 }) {
  const dx=Math.cos(yaw), dz=Math.sin(yaw), base=g.count, st=L/rows, sides=fold||wave?[-1,0,1]:[-1,1], m=sides.length;
  let o=0, h=0;
  for (let r=0; r<=rows; r++) {
    const t=r/rows, p=p0-curl*Math.pow(t,pow), cp=Math.cos(p), sp=Math.sin(p), tw=twist*t;
    const sx=-dz*Math.cos(tw), sz=dx*Math.cos(tw), sy=Math.sin(tw), nx=-sp*dx, nz=-sp*dz;
    for (const s of sides) {
      const w=s*W*.5, f=s?(fold+s*wave*Math.sin(t*9+tone*6))*W:0, uv=wildUV(cell,(s+1)/2,t);
      const ax=nx+sx*s*.42, ay=cp*.9+.35, az=nz+sz*s*.42, l=Math.hypot(ax,ay,az)||1;
      g.v(x+dx*o+sx*w+nx*f, y+h+sy*w+cp*f, z+dz*o+sz*w+nz*f, ax/l,ay/l,az/l, uv[0],uv[1],
        [lerp(root,flex,Math.pow(t,flexPow)), tone, lerp(shade,1,smooth(0,.55,t)), 0]);
    }
    o+=cp*st; h+=sp*st;
  }
  for (let r=0; r<rows; r++) for (let c=0; c<m-1; c++) {
    const a=base+r*m+c; g.tri(a,a+1,a+m); g.tri(a+1,a+m+1,a+m);
  }
}
const stalk=(g,pts,r0,r1,fx)=>sweep(g,pts,t=>lerp(r0,r1,t),3,()=>STEM,fx);

// ---- blades: vertex colours on the grass material ----
function tussock(R, blades, { tall, wide, arch, dry, heads=0 }) {
  const g=new Geo({aFx:4,aCol:3}), T=[0,.3,.58,.82,1];
  for (let i=0; i<blades; i++) {
    const q=Math.sqrt(R()), a=R()*TAU, yaw=a+R.range(-.6,.6), old=R()<dry, tone=R(), b=g.count;
    const L=tall*R.range(.55,1.1)*(old?.72:1), W=wide*R.range(.7,1.25), dx=Math.cos(yaw), dz=Math.sin(yaw);
    const p0=lerp(1.5,1.02,q)+R.range(-.1,.1), curl=arch*R.range(.6,1.2)*(old?1.25:1);
    const root=[.018,.028,.01], tip=old?[.235,.175,.082]:[lerp(.082,.15,tone),lerp(.142,.198,tone),.037];
    let o=0, h=-.025;
    T.forEach((t,r)=>{
      const p=p0-curl*t*t, w=W*(1-.5*t*t), col=tip.map((v,k)=>lerp(root[k],v,Math.pow(t,.65)));
      const put=s=>g.v(Math.cos(a)*q*.1+dx*o-dz*w*s, h, Math.sin(a)*q*.1+dz*o+dx*w*s,
        -Math.sin(p)*dx*.6-dz*s*.42,.75,-Math.sin(p)*dz*.6+dx*s*.42, 0,0, [Math.pow(t,1.5),tone,.3+.7*t,0], col);
      if (r===4) put(0); else { put(-1); put(1); }
      const n=r<4?(T[r+1]-t)*L:0; o+=Math.cos(p)*n; h+=Math.sin(p)*n;
    });
    for (let r=0; r<3; r++) { const k=b+r*2; g.tri(k,k+1,k+2); g.tri(k+1,k+3,k+2); }
    g.tri(b+6,b+7,b+8);
  }
  // Flowering stems stand clear of the tuft and nod under loose, dry spikelets.
  for (let i=0; i<heads; i++) {
    const yaw=R()*TAU, dx=Math.cos(yaw), dz=Math.sin(yaw), L=tall*R.range(1.3,1.72), tone=R(), bow=R.range(.5,.95), b=g.count, spine=[], n=6;
    let o=.02, h=-.02;
    for (let k=0; k<=n; k++) {
      const t=k/n, p=1.5-bow*t*t*t; spine.push([o,h,t]);
      for (const s of [-1,1]) g.v(dx*o-dz*.0019*s,h,dz*o+dx*.0019*s, dx*.4-dz*s*.3,.8,dz*.4+dx*s*.3, 0,0,
        [Math.pow(t,1.6),tone,.4+.6*t,0], [lerp(.07,.2,t),lerp(.1,.165,t),lerp(.03,.08,t)]);
      o+=Math.cos(p)*L/n; h+=Math.sin(p)*L/n;
    }
    for (let k=0; k<n; k++) { const q=b+k*2; g.tri(q,q+1,q+2); g.tri(q+1,q+3,q+2); }
    for (let k=0; k<10; k++) {
      const f=lerp(3.9,n,k/9), j=Math.min(n-1,Math.floor(f)), u=f-j, [ao,ah,at]=spine[j], [bo,bh]=spine[j+1], e=R()*TAU;
      const px=dx*lerp(ao,bo,u), py=lerp(ah,bh,u), pz=dz*lerp(ao,bo,u), r=R.range(.012,.034), sx=Math.cos(e)*r, sz=Math.sin(e)*r, c=g.count, fx=[Math.pow(at,1.6),tone,1,0], col=[.27,.215,.115];
      g.v(px,py,pz, 0,1,0, 0,0, fx,[.16,.15,.07]); g.v(px+sx-sz*.13,py-.006,pz+sz+sx*.13, 0,1,0, 0,0, fx,col); g.v(px+sx*1.1,py-.03,pz+sz*1.1, 0,1,0, 0,0, fx,col);
      g.tri(c,c+1,c+2);
    }
  }
  return g.build();
}

function horsetail(R, stems, whorls, needles) {
  const g=new Geo({aFx:4,aCol:3});
  for (let i=0; i<stems; i++) {
    const H=R.range(.4,.82), x0=R.gauss()*.11, z0=R.gauss()*.11, la=R()*TAU, lean=R.range(.02,.13)*H, tone=R(), pts=[];
    const at=t=>new V(x0+Math.cos(la)*lean*t*t, H*t-.03, z0+Math.sin(la)*lean*t*t);
    for (let k=0; k<=5; k++) pts.push(at(k/5));
    sweep(g,pts,t=>lerp(.0068,.0016,t),3,()=>[0,0],t=>[[t*t*.7,tone,.4+.6*t,0],[lerp(.05,.13,t),lerp(.085,.19,t),lerp(.03,.055,t)]]);
    for (let w=0; w<whorls; w++) {
      const t=lerp(.2,.95,w/(whorls-1)), c=at(t), len=H*.21*Math.sin(Math.PI*lerp(.34,.94,t)), phase=R()*TAU, f=t*t*.7;
      for (let j=0; j<needles; j++) {
        const a=phase+j/needles*TAU+R.range(-.1,.1), dx=Math.cos(a), dz=Math.sin(a), b=g.count;
        for (const s of [-1,1]) g.v(c.x-dz*.0025*s,c.y,c.z+dx*.0025*s, dx*.4,.85,dz*.4, 0,0, [f,tone,.5+.3*t,0],[.06,.1,.03]);
        g.v(c.x+dx*len,c.y+len*R.range(.08,.32),c.z+dz*len, dx*.3,.9,dz*.3, 0,0, [Math.min(1,f+.25),tone,1,0],[.14,.21,.052]);
        g.tri(b,b+1,b+2);
      }
    }
  }
  return g.build();
}

// ---- broad leaves and straps ----
// A round leaf held from its middle: s is across, f is towards the tip, both in leaf radii.
function parasol(g, cell, top, yaw, tilt, size, sectors, tone, root, light) {
  const cx=Math.cos(yaw), cz=Math.sin(yaw), ct=Math.cos(tilt), st=Math.sin(tilt), base=g.count;
  const F=new V(cx*ct,-st,cz*ct), S=new V(-cz,0,cx), N=new V().crossVectors(S,F), rings=[.05,.58,1];
  for (const q of rings) for (let j=0; j<=sectors; j++) {
    const a=lerp(-2.62,2.62,j/sectors), s=Math.sin(a), f=Math.cos(a), r=q*size;
    const d=size*(.07*Math.sin(Math.PI*q)-.17*q*q+.055*q*Math.sin(a*5+tone*6)), uv=wildUV(cell,.5+s*q*.5,clamp(.42+f*q*.5,0,1));
    const nx=N.x+(S.x*s+F.x*f)*.34*q, ny=N.y+.2+F.y*f*.34*q, nz=N.z+(S.z*s+F.z*f)*.34*q, l=Math.hypot(nx,ny,nz)||1;
    g.v(top.x+S.x*s*r+F.x*f*r+N.x*d, top.y+F.y*f*r+N.y*d, top.z+S.z*s*r+F.z*f*r+N.z*d, nx/l,ny/l,nz/l, uv[0],uv[1], [root+.3*q,tone,light*(.8+.2*q),0]);
  }
  const m=sectors+1;
  for (let r=0; r<2; r++) for (let j=0; j<sectors; j++) { const a=base+r*m+j; g.tri(a,a+1,a+m); g.tri(a+1,a+m+1,a+m); }
}

function butterbur(R, leaves, sectors) {
  const g=new Geo({aFx:4});
  for (let i=0; i<leaves; i++) {
    const yaw=i*2.4+R.range(-.4,.4), young=i>=leaves-2, H=R.range(.24,.5)*(young?.7:1), out=R.range(.07,.3), tone=R();
    const dx=Math.cos(yaw), dz=Math.sin(yaw), top=new V(dx*out,H,dz*out);
    stalk(g,[new V(dx*.02,-.03,dz*.02),new V(dx*out*.34,H*.6,dz*out*.34),top],.008,.005,t=>[[.45*t*t,tone,.28+.4*t,0]]);
    parasol(g,'butterbur',top,yaw+R.range(-.3,.3),R.range(.12,.5),R.range(.17,.27)*(young?.66:1),sectors,tone,.45,lerp(.55,1,H/.5));
  }
  return g.build();
}

function straps(R, leaves, rows) {
  const g=new Geo({aFx:4});
  for (let i=0; i<leaves; i++) {
    const L=R.range(.2,.4)*(i>leaves*.6?.66:1);
    strip(g,'tongue',{x:R.gauss()*.018,z:R.gauss()*.018,yaw:i*2.4+R.range(-.3,.3),L,W:L*R.range(.19,.25),p0:R.range(.75,1.4),curl:R.range(.9,1.9),rows,fold:.1,wave:.05,twist:R.range(-.3,.3),tone:R(),flex:.55,shade:.34});
  }
  return g.build();
}

function maidenhair(R, fronds) {
  const g=new Geo({aFx:4});
  for (let i=0; i<fronds; i++) {
    const L=R.range(.2,.4);
    strip(g,'maiden',{yaw:i*2.4+R.range(-.4,.4),L,W:L*.64,p0:R.range(.45,1.2),curl:R.range(1.3,2.3),rows:3,twist:R.range(-.5,.5),tone:R(),flex:.7,shade:.4});
  }
  return g.build();
}

function brake(R, fronds, rows) {
  const g=new Geo({aFx:4});
  for (let i=0; i<fronds; i++) {
    const yaw=(i/fronds)*TAU+R.range(-.55,.55), H=R.range(.4,.78), out=R.range(.08,.24), L=R.range(.55,.86), dx=Math.cos(yaw), dz=Math.sin(yaw), tone=R(), top=new V(dx*out,H,dz*out);
    stalk(g,[new V(0,-.03,0),new V(dx*out*.3,H*.58,dz*out*.3),top],.006,.0035,t=>[[.45*t*t,tone,.3+.35*t,0]]);
    strip(g,'bracken',{x:top.x,y:top.y,z:top.z,yaw,L,W:L*.78,p0:R.range(.25,.62),curl:R.range(.7,1.25),rows,fold:-.07,twist:R.range(-.28,.28),tone,root:.45,flex:1,flexPow:1,shade:.62});
  }
  return g.build();
}

function shuttlecock(R, fronds, rows) {
  const g=new Geo({aFx:4});
  for (let i=0; i<fronds; i++) {
    const inner=i%4===3, L=R.range(.92,1.24)*(inner?.7:1);
    blade(g,R()<.5?'frondA':'frondB',{yaw:(i/fronds)*TAU+R.range(-.2,.2),L,W:L*.29,p0:inner?1.5:R.range(1.26,1.46),curl:inner?.4:R.range(.7,1.25),pow:2.1,rows,fold:-.09,rnd:R(),off:.05,twist:R.range(-.25,.25)});
  }
  return g.build();
}

// ---- young trees and low woody growth ----
function sapling(R, cell, H, branches, rows) {
  const g=new Geo({aFx:4}), pts=[], ya=R()*TAU, lean=R.range(.05,.15), p=new V();
  for (let i=0; i<=6; i++) { const t=i/6, o=lean*H*t*t; pts.push(new V(Math.cos(ya)*o+.022*Math.sin(t*9)*t,H*t-.06,Math.sin(ya)*o+.022*Math.cos(t*7)*t)); }
  const sway=t=>.55*t*t, fold=t=>{ const q=(t*4)%2; return q>1?2-q:q; };
  sweep(g,pts,t=>H*lerp(.0092,.0021,t),4,(t,u)=>wildUV('bark',u,fold(t)),t=>[[sway(t),.4,.42+.4*t,0]]);
  for (let k=0; k<branches; k++) {
    const t=lerp(.26,.96,(k+R.range(.1,.9))/branches), yaw=ya+k*2.4+R.range(-.3,.3), L=H*lerp(.33,.15,t)*R.range(.85,1.18); along(pts,t,p);
    strip(g,cell,{x:p.x,y:p.y,z:p.z,yaw,L,W:L*.96,p0:R.range(.08,.5),curl:R.range(.35,.85),rows,fold:-.055,twist:R.range(-.3,.3),tone:R(),root:sway(t),flex:sway(t)+.4,flexPow:1.1,shade:.55});
  }
  along(pts,.97,p);
  for (const s of [0,2.2]) strip(g,cell,{x:p.x,y:p.y,z:p.z,yaw:ya+s,L:H*.17,W:H*.16,p0:1.15,curl:.6,rows,fold:-.05,tone:R(),root:sway(1),flex:1,flexPow:1.1,shade:.75});
  return g.build();
}

function youngSpruce(R, H, tiers, arms) {
  const g=new Geo({aFx:4}), pts=[0,.33,.66,1].map(t=>new V(.012*Math.sin(t*7),H*t-.06,.012*Math.cos(t*5)));
  sweep(g,pts,t=>H*lerp(.0135,.002,t),4,(t,u)=>wildUV('bark',u,t),t=>[[.3*t*t,.4,.35+.4*t,0]]);
  for (let i=0; i<tiers; i++) {
    const t=lerp(.09,.93,i/(tiers-1)), m=Math.round(lerp(arms,4,t)), L=H*lerp(.37,.075,Math.pow(t,.85));
    for (let j=0; j<m; j++) strip(g,'spruce',{y:H*t-.06+R.range(-.02,.02)*H,yaw:j/m*TAU+i*.7+R.range(-.2,.2),L:L*R.range(.82,1.14),W:L*.5,p0:R.range(-.1,.2)+t*.5,curl:R.range(.1,.5)*(1-t)-.12,rows:2,fold:-.1,tone:R(),root:.3*t*t,flex:.3*t*t+.25,shade:lerp(.4,.6,t)});
  }
  strip(g,'spruce',{y:H*.9,yaw:0,L:H*.14,W:H*.05,p0:1.5,curl:.1,rows:1,tone:.8,root:.28,flex:.5,shade:.8});
  return g.build();
}

function bilberry(R, twigs) {
  const g=new Geo({aFx:4});
  for (let i=0; i<twigs; i++) {
    const yaw=i*2.4+R.range(-.4,.4), L=R.range(.2,.38), o=R.range(0,.13);
    strip(g,'bilberry',{x:Math.cos(yaw)*o,z:Math.sin(yaw)*o,y:-.02,yaw,L,W:L*.6,p0:R.range(.7,1.45),curl:R.range(.2,.8),rows:2,twist:R.range(-.9,.9),tone:R(),flex:.7,shade:.3});
  }
  return g.build();
}

function bramble(R, canes, leaves) {
  const g=new Geo({aFx:4}), p=new V();
  for (let i=0; i<canes; i++) {
    const yaw=(i/canes)*TAU+R.range(-.4,.4), D=R.range(.7,1.25), H=R.range(.36,.66), dx=Math.cos(yaw), dz=Math.sin(yaw), tone=R(), pts=[];
    for (let k=0; k<=6; k++) { const t=k/6; pts.push(new V(dx*D*t-dz*.06*Math.sin(t*4),H*4*t*(1-t*.96)*.9-.02,dz*D*t+dx*.06*Math.sin(t*4))); }
    const f=t=>.6*Math.sin(Math.PI*Math.min(1,t*.95));
    sweep(g,pts,t=>lerp(.0062,.0022,t),3,(t,u)=>wildUV('bark',u,.5),t=>[[f(t),.7,.4+.3*t,0]]);
    for (let k=1; k<=leaves; k++) {
      const t=k/(leaves+.4), L=R.range(.12,.18); along(pts,t,p);
      strip(g,'bramble',{x:p.x,y:p.y,z:p.z,yaw:yaw+(k&1?1:-1)*R.range(.6,1.3),L,W:L*1.05,p0:R.range(.1,.8),curl:R.range(.5,1.2),rows:2,tone:lerp(tone,R(),.4),root:f(t),flex:f(t)+.2,shade:.62});
    }
  }
  return g.build();
}

// ---- small flowers ----
// Four facets around a dipped centre, tipped a little towards the light.
function bloom(g, cell, c, size, yaw, tip, tone) {
  const b=g.count, m=wildUV(cell,.5,.5), dx=Math.cos(yaw), dz=Math.sin(yaw);
  g.v(c.x,c.y,c.z, dx*tip*.5,1,dz*tip*.5, m[0],m[1], [.9,tone,1,0]);
  for (const [s,t] of [[0,0],[1,0],[1,1],[0,1]]) {
    const u=(s-.5)*2*size, v=(t-.5)*2*size, uv=wildUV(cell,s,t);
    g.v(c.x-dz*u+dx*v,c.y+size*.34-v*tip,c.z+dx*u+dz*v, dx*tip*.5,1,dz*tip*.5, uv[0],uv[1], [1,tone,1,0]);
  }
  for (let k=0; k<4; k++) g.tri(b,b+1+k,b+1+(k+1)%4);
}

function posy(R, stems, { flower, leaf, H, size, leafy }) {
  const g=new Geo({aFx:4});
  for (let i=0; i<stems; i++) {
    const a=R()*TAU, q=Math.sqrt(R())*.17, x=Math.cos(a)*q, z=Math.sin(a)*q, h=R.range(...H), yaw=R()*TAU, tone=R(), top=new V(x+Math.cos(yaw)*.02,h,z+Math.sin(yaw)*.02), b=g.count;
    for (const [px,py,pz,f] of [[x,-.01,z,0],[top.x,top.y,top.z,.9]]) for (const s of [-1,1]) g.v(px+Math.sin(yaw)*.0022*s,py,pz-Math.cos(yaw)*.0022*s, 0,1,0, STEM[0],STEM[1], [f,tone,.6,0]);
    g.tri(b,b+1,b+2); g.tri(b+1,b+3,b+2);
    bloom(g,flower,top,size*R.range(.85,1.15),yaw,R.range(.15,.7),tone);
    for (let k=0; k<leafy; k++) {
      const L=R.range(.07,.115); // leaves ring the stem below the flower
      strip(g,leaf,{x:lerp(x,top.x,.5),y:h*R.range(.25,.6),z:lerp(z,top.z,.5),yaw:yaw+k*TAU/leafy+R.range(-.4,.4),L,W:L*.98,p0:R.range(.15,.7),curl:R.range(.4,.9),rows:1,tone,root:.35,flex:.6,shade:.6});
    }
  }
  return g.build();
}

function kingcups(R, leaves, sectors, flowers) {
  const g=new Geo({aFx:4});
  for (let i=0; i<leaves; i++) {
    const yaw=i*2.4+R.range(-.3,.3), o=R.range(.05,.17), h=R.range(.05,.13);
    parasol(g,'pad',new V(Math.cos(yaw)*o,h,Math.sin(yaw)*o),yaw,R.range(-.1,.35),R.range(.05,.085),sectors,R(),.2,lerp(.6,1,h/.13));
  }
  for (let i=0; i<flowers; i++) {
    const yaw=i*2.4+1, o=R.range(.03,.13), h=R.range(.13,.22), top=new V(Math.cos(yaw)*o,h,Math.sin(yaw)*o), tone=R();
    stalk(g,[new V(0,0,0),top],.0028,.0018,t=>[[.8*t,tone,.6,0]]); bloom(g,'kingcup',top,R.range(.019,.026),yaw,R.range(.1,.6),tone);
  }
  return g.build();
}

// ---- the floor itself: mounds, shed branches and raked leaves ----
// aBark carries grain split, light, moss and tint for the valley's bark material.
function hummock(R, cols) {
  const g=new Geo({aBark:4}), prof=[[1.08,-.5],[.97,.12],[.76,.56],[.45,.87],[.02,1]], P=[], ph=R()*TAU;
  for (const [q,y] of prof) for (let j=0; j<cols; j++) {
    const a=j/cols*TAU, w=q*(1+.16*Math.sin(a*2+ph)+.1*Math.sin(a*3+ph*2.3)+.05*Math.sin(a*7+q*5));
    P.push(Math.cos(a)*w*.36, y*(1+.16*Math.sin(a*2+q*4+ph))*.13, -Math.sin(a)*w*.36);
  }
  g.surface(prof.length,cols,P,true,(i,j)=>[j/cols*2,i*.1],i=>[[0,[.3,.55,.86,1,1][i],.6+.07*i,.5]]);
  return g.build();
}

function windfall(R, sides) {
  const g=new Geo({aBark:4}), main=[], bend=R.range(-.13,.13);
  const limb=(pts,r0,r1,n)=>sweep(g,pts,(t,a)=>lerp(r0,r1,t)*(1+.12*Math.sin(a*3+t*9)+.08*Math.sin(t*31)),n,
    (t,u,l)=>[u,l/1.6],(t,a)=>[[0,.5+.45*Math.cos(a),.14+.36*Math.max(0,Math.cos(a)),.5]]);
  for (let i=0; i<=8; i++) { const t=i/8; main.push(new V(lerp(-.82,.82,t),.016+.03*Math.sin(t*5.2),bend*Math.sin(Math.PI*t)*1.6+.03*Math.sin(t*11))); }
  limb(main,.034,.011,sides);
  for (const [i,s,L] of [[2,1,.34],[4,-1,.42],[5,1,.3],[7,-1,.22]]) {
    const a=main[i], e=R.range(.55,.95);
    limb([a,new V(a.x+L*.5*Math.cos(e),a.y+R.range(.01,.06),a.z+s*L*.5*Math.sin(e)),new V(a.x+L*Math.cos(e*1.15),a.y+R.range(-.02,.08),a.z+s*L*Math.sin(e*1.15))],.013,.004,3);
  }
  return g.build();
}

function rakedLeaves(R, count) {
  const g=new Geo({aFx:4});
  for (let i=0; i<count; i++) {
    const q=Math.sqrt(R()), a=R()*TAU, cx=Math.cos(a)*q*.46, cz=Math.sin(a)*q*.25, y=.014+(1-q)*.055*R(), L=R.range(.055,.1), W=L*R.range(.7,.95);
    const yaw=R()*TAU, c=Math.cos(yaw), s=Math.sin(yaw), tx=R.gauss()*.42, tz=R.gauss()*.42, tone=R(), light=lerp(.55,1,q*.5+R()*.5), b=g.count;
    for (const [u,v] of [[0,0],[1,0],[0,1],[1,1]]) {
      const px=(u-.5)*W, pz=(v-.5)*L, X=px*c-pz*s, Z=px*s+pz*c, uv=cellUV('fall'+i%4,u,v);
      g.v(cx+X,y+Math.max(-.01,X*tx+Z*tz+.012),cz+Z, -tx,1,-tz, uv[0],uv[1], [0,tone,light,0]);
    }
    g.tri(b,b+2,b+1); g.tri(b+1,b+2,b+3);
  }
  return g.build();
}

// Tassels hang from the origin, one metre long. Their weight is at the root, so only the ends swing.
function tassels() {
  const g=new Geo({aFx:4});
  for (let k=0; k<2; k++) {
    const a=k*1.5, cx=Math.cos(a), cz=Math.sin(a), base=g.count;
    for (let r=0; r<=3; r++) for (const s of [0,1]) {
      const t=r/3, w=.3*(s-.5), uv=wildUV('curtain',s,t);
      g.v(cx*w,-t,cz*w, -cz*.8,.6,cx*.8, uv[0],uv[1], [t*t,.3+k*.4,.55+.45*t,0]);
    }
    for (let r=0; r<3; r++) { const b=base+r*2; g.tri(b,b+1,b+2); g.tri(b+1,b+3,b+2); }
  }
  return g.build();
}

// Returns name -> { reach, cell, cast, variants }. Reach is the distance in metres at which the
// plant has gone; fading species shrink away before it, so nothing pops out of a hedge.
export function growFlora({ Q, seed, mats, tex }) {
  const high=Q.name==='high', phone=Q.name==='phone', n=(h,l,p)=>high?h:phone?p:l, far=n(1.35,1,.74);
  const R=k=>Rand(seed*83+k*17), map=tex.wild, wide=phone?1.6:1, out={}, warm=[1.5,1.34,.52];
  const fade=(a,b,c)=>[a*far,b*far,c*far];
  const add=(name,reach,cell,material,geometries,cast=false)=>{ out[name]={reach:reach*far,cell,cast:cast&&!phone,variants:geometries.map(geometry=>({geometry,material}))}; };

  const rush=kin(mats.grass,{fade:fade(14,21,5),wind:[.075,1.5,.014,.006]});
  add('sedge',21,13,rush,(phone?[1]:[1,2]).map(k=>tussock(R(k),n(27,18,9),{tall:.8,wide:.0072*wide,arch:1.9,dry:.2})));
  add('horsetail',21,16,rush,[horsetail(R(3),n(4,3,2),n(9,7,5),n(11,8,6))]);
  if (!phone) add('oat',21,16,rush,[tussock(R(4),n(15,10,6),{tall:.5,wide:.0052,arch:1.3,dry:.32,heads:n(6,5,3)})]);

  const damp=kin(mats.leaf,{map,fade:fade(13,20,4),wind:[.02,1.15,.014,.003],field:.35,tintA:[.72,.9,.8],tintB:[1.16,1.1,.8],trans:[...warm,1.9],amb:1.24,gloss:.05});
  add('tongue',20,16,damp,(phone?[5]:[5,6]).map(k=>straps(R(k),n(11,9,6),n(5,4,3))));
  if (!phone) add('maiden',20,18,damp,[maidenhair(R(7),n(12,9,6))]);

  const broad=kin(mats.leaf,{map,fade:fade(20,28,6),wind:[.034,.8,.03,.003],field:.7,tintA:[.74,.9,.78],tintB:[1.16,1.1,.8],trans:[...warm,2.5],amb:1.2,gloss:.03});
  add('butterbur',28,16,broad,(phone?[8]:[8,9]).map(k=>butterbur(R(k),n(8,6,4),n(11,8,6))),true);

  const feather=kin(mats.pinna,{map,fade:fade(21,29,6),wind:[.055,.82,.045,.002],tintA:[.78,.92,.78],tintB:[1.3,1.13,.76],trans:[...warm,2.6],amb:1.16,gloss:.014});
  add('bracken',29,16,feather,(phone?[10]:[10,11]).map(k=>brake(R(k),n(6,5,3),n(5,4,3))),true);
  if (!phone) add('bramble',29,20,feather,[bramble(R(12),n(5,4,3),n(9,7,5))]);
  add('shuttlecock',30,16,kin(mats.fern,{fade:fade(22,30,6)}),(phone?[13]:[13,14]).map(k=>shuttlecock(R(k),n(14,11,8),n(7,5,4))),true);

  const young=kin(mats.leaf,{map,fade:fade(33,43,7),wind:[.105,.72,.035,.01],field:.45,tintA:[.8,.92,.78],tintB:[1.26,1.13,.78],trans:[...warm,2.8],amb:1.32,gloss:.018});
  add('beech',43,22,young,[sapling(R(15),'beech',2.25,n(15,12,8),n(3,2,2))],true);
  if (!phone) add('hazel',43,22,young,[sapling(R(16),'hazel',2.05,n(14,11,7),n(3,2,2))],true);
  add('spruce',43,22,kin(mats.leaf,{map,fade:fade(33,43,7),wind:[.05,.62,.02,.002],field:.3,tintA:[.74,.88,.9],tintB:[1.1,1.06,.84],trans:[.95,1,.5,1.1],amb:1.18,gloss:.01}),[youngSpruce(R(17),1.7,n(8,7,5),n(7,6,5))],true);

  const herb=kin(mats.leaf,{map,fade:fade(12,18,4),wind:[.022,1.6,.012,.003],field:.45,tintA:[.84,.94,.84],tintB:[1.14,1.08,.86],trans:[1.3,1.25,.7,1.7],amb:1.25,gloss:.016});
  add('bilberry',18,15,herb,(phone?[18]:[18,19]).map(k=>bilberry(R(k),n(17,13,8))));
  add('anemone',18,18,herb,[posy(R(20),n(9,7,5),{flower:'anemone',leaf:'palmate',H:[.11,.19],size:.024,leafy:2})]);
  add('violet',16,18,herb,[posy(R(21),n(9,7,4),{flower:'violet',leaf:'pad',H:[.05,.1],size:.013,leafy:2})]);
  add('kingcup',19,22,herb,[kingcups(R(22),n(10,8,6),n(6,5,4),n(6,5,4))]);

  add('hummock',34,16,mats.bark,(phone?[23]:[23,24]).map(k=>hummock(R(k),n(18,13,9))));
  add('windfall',26,22,mats.bark,[windfall(R(25),n(7,5,4))]);
  add('raked-leaves',Q.fadeSmall[1]/far,13,mats.fallen,[rakedLeaves(R(26),n(28,20,12))]);
  add('tassels',26,20,kin(mats.hanging,{map,alphaTest:.4,fade:fade(18,26,4),wind:[.05,.9,.004,.003],gloss:.03}),[tassels()]);
  return out;
}

// What stands in for a species a lighter tier leaves out.
export const KIN = { oat:'sedge', maiden:'tongue', bramble:'bracken', hazel:'beech' };
