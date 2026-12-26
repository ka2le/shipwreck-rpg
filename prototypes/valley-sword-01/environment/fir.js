// Firs, from knee-high seedlings to the tall ones that stand about the valley. A limb is a curved axis. It
// carries a broad spray at its end, smaller ones that fork off to both sides, and a curtain of twigs that
// hangs beneath it, so a tree has layers from below, from the side and from above. Sprays keep the
// proportions they were painted with (atlas.js), and the limbs of a whorl are never alike.
import * as THREE from 'three';
import { TAU, Geo, clamp, lerp, smooth, sweep } from '../../valley-01/util.js';
import { needleUV } from './atlas.js';

const { cos, sin, hypot, min, max, round } = Math;

// Points along a limb with their pitch. It starts at p0 and turns by curl towards its end.
function axis(x, y, z, yaw, L, p0, curl, n) {
  const out=[], dx=cos(yaw), dz=sin(yaw), st=L/n;
  for (let i=0; i<=n; i++) { const p=p0-curl*(i/n); out.push({ x, y, z, p, dx, dz }); x+=cos(p)*st*dx; y+=sin(p)*st; z+=cos(p)*st*dz; }
  return out;
}
function at(path, t) {
  const f=clamp(t,0,1)*(path.length-1), i=min(path.length-2,Math.floor(f)), u=f-i, a=path[i], b=path[i+1];
  return { x:lerp(a.x,b.x,u), y:lerp(a.y,b.y,u), z:lerp(a.z,b.z,u), p:lerp(a.p,b.p,u), dx:a.dx, dz:a.dz };
}

// A spray along a stretch of limb, pitched like a roof about its stem. aFx: flex, number, light, glow.
function spray(g, cell, path, from, W, { rows, fold=0, roll=0, flip=false, tone, flex, light }) {
  const base=g.count, sides=fold ? [-1,0,1] : [-1,1], m=sides.length, cr=cos(roll), sr=sin(roll);
  for (let r=0; r<=rows; r++) {
    const t=r/rows, q=at(path,lerp(from,1,t)), cp=cos(q.p), sp=sin(q.p);
    const nx=-sp*q.dx, nz=-sp*q.dz, sx=-q.dz*cr+nx*sr, sy=cp*sr, sz=q.dx*cr+nz*sr;
    for (const s of sides) {
      const w=s*W*.5, f=s ? fold*W : 0, uv=needleUV(cell,(flip ? 1-s : s+1)/2,t);
      const ax=nx+sx*s*.42+q.dx*.18*t, ay=cp*.9+.35, az=nz+sz*s*.42+q.dz*.18*t, l=hypot(ax,ay,az)||1;
      g.v(q.x+sx*w+nx*f, q.y+sy*w+cp*f, q.z+sz*w+nz*f, ax/l,ay/l,az/l, uv[0],uv[1], [flex(lerp(from,1,t)),tone,light(t),0]);
    }
  }
  for (let r=0; r<rows; r++) for (let c=0; c<m-1; c++) { const a=base+r*m+c; g.tri(a,a+1,a+m); g.tri(a+1,a+m+1,a+m); }
}

// One half of a spray, hung from the limb by its stem.
function curtain(g, cell, path, from, to, drop, side, { rows, tone, flex, light }) {
  const base=g.count;
  for (let r=0; r<=rows; r++) {
    const t=r/rows, e=lerp(from,to,t), q=at(path,e), lean=.22*side*drop, px=-q.dz, pz=q.dx;
    for (const k of [0,1]) {
      const uv=needleUV(cell,.5+side*.48*k,lerp(.12,.96,t)), y=k ? -drop : drop*.05;
      const ax=px*side*.75+q.dx*.3, ay=.55, az=pz*side*.75+q.dz*.3, l=hypot(ax,ay,az);
      g.v(q.x+px*lean*k, q.y+y, q.z+pz*lean*k, ax/l,ay/l,az/l, uv[0],uv[1], [flex(e)+.05*k,tone,light(t)*(k ? .74 : .5),0]);
    }
  }
  for (let r=0; r<rows; r++) { const a=base+r*2; g.tri(a,a+1,a+2); g.tri(a+1,a+3,a+2); }
}

// The bare part of a limb between its sprays and the trunk.
function stick(g, path, r, tone, flex) {
  const base=g.count;
  for (const t of [0,.55]) { const q=at(path,t); for (const s of [-1,1]) { const uv=needleUV('bark',s*.3+.5,t); g.v(q.x-q.dz*r*s,q.y-r*.6,q.z+q.dx*r*s, 0,.7,.7, uv[0],uv[1], [flex(t),tone,.34,0]); } }
  g.tri(base,base+1,base+2); g.tri(base+1,base+3,base+2);
}

const BIG=1.55; // metres of limb that one spray can clothe before its needles would look coarse

// A limb with everything on it. shade, if given, takes the one card that throws its shadow.
function limb(g, R, o, D, shade, wood) {
  const { L, yaw, tone, root, flex, dark }=o, path=axis(o.x,o.y,o.z,yaw,L,o.p0,o.curl,4), cell=()=>R()<.55 ? 'sprayA' : 'sprayB';
  const bend=t=>lerp(root,flex,t**1.3), near=max(.05,1-BIG/L), light=t=>lerp(dark,1,smooth(0,.62,lerp(near*.6,1,t))), wide=min(L*(1-near),BIG);
  spray(g,cell(),path,near,wide*R.range(.84,1),{ rows:L>.7 ? D.rows : max(1,D.rows-1), fold:R.range(-.2,-.12), roll:R.range(-.16,.16), flip:R()<.5, tone, flex:bend, light });
  if (shade) spray(shade,'sprayA',path,near*.4,wide*1.1,{ rows:1, tone, flex:()=>0, light:()=>1 });
  if (L>.5) { // a long limb hangs several, so that no twig is drawn out along it
    const a=min(.3,near+.12), n=max(1,round((.93-a)*L/1.35)), drop=min(.62,L*.3);
    for (let k=0; k<n; k++) curtain(g,cell(),path,lerp(a,.93,max(0,k-.08)/n),lerp(a,.93,min(n,k+1.08)/n),drop*R.range(.8,1.25),R.sign(),{ rows:max(1,round(D.curtain/n)), tone, flex:bend, light:t=>light((k+t)/n) });
  }
  const forks=L>1.7 ? D.forks : L>.85 ? min(2,D.forks) : 0;
  for (let k=0; k<forks; k++) {
    const q=lerp(.14,.56,(k+R.range(.2,.8))/max(forks,2)), a=at(path,q), s=k&1 ? 1 : -1, l=clamp(L*lerp(.62,.46,q),.4,1.3)*R.range(.82,1.15), f0=bend(q);
    const side=axis(a.x,a.y,a.z,yaw+s*R.range(.62,.98),l,a.p-R.range(.02,.2),R.range(-.12,.26),2);
    spray(g,cell(),side,0,l*R.range(.82,.98),{ rows:D.side, fold:D.side>1 ? -.13 : 0, roll:-s*R.range(.05,.3), flip:R()<.5, tone:clamp(tone+R.range(-.05,.05),0,1), flex:t=>f0+(flex-root)*.6*t, light:t=>lerp(dark,1,smooth(0,.62,lerp(q*.7,1,t))) });
  }
  if (wood && L>1.55) {
    // The heavier, low limbs are visible from below. Follow their actual curve through
    // the first pairs of forks so they stay attached even when seen edge on.
    const pts=path.slice(0,3).map(q=>new THREE.Vector3(q.x,q.y,q.z));
    sweep(wood,pts,(t,a)=>(.027+.011*L)*lerp(1.5,.16,t**.7)*(1+.12*cos(a*3+tone*8)),3,
      (t,u,l)=>[u,l/1.35],(t,a)=>[[.12,.62+.29*cos(a),.23,.48]]);
  } else if (D.stick && L>1) stick(g,path,.011+.004*L,tone,bend);
}

// Whorls of limbs on a stem of height H: short and hanging at the foot, longest a quarter of the way up,
// reaching for the light at the top. Wind, snow and age have taken some.
export function firCrown(R, H, { tiers, arms, detail, reach=.225, foot=.13, lean=0, shade=null, wood=null }) {
  const g=new Geo({ aFx:4 }), windward=R()*TAU, stem=t=>lean*t*t*H*.05;
  let turn=R()*TAU;
  for (let i=0; i<tiers; i++) {
    const step=(i+R.range(-.3,.3)*(i>0 && i<tiers-1 ? 1 : 0))/(tiers-1), t=lerp(foot,.955,step**.92), m=max(3,round(lerp(arms,3.2,t**.8))), whorl=R.range(.86,1.12);
    const span=H*lerp(reach,wood ? .047 : .03,t**(wood ? 1.28 : .95))*lerp(.7,1,smooth(foot*.8,foot+.16,t))*whorl; turn+=2.4+R.range(-.3,.3);
    for (let j=0; j<m; j++) {
      const yaw=turn+j/m*TAU+R.range(-.24,.24), lost=t<.8 && R()<.07;
      const L=span*R.range(.8,1.16)*(1+.13*cos(yaw-windward))*(lost ? .45 : 1), young=smooth(.35,.95,t);
      const joint=t+(wood ? R.range(-.039,.039) : R.range(-.016,.016));
      const pitch=wood ? lerp(-.38,.67,young)+R.range(-.28,.32) : lerp(-.24,.62,young)+R.range(-.15,.15);
      limb(g,R,{ x:stem(wood ? joint : t), y:H*joint, z:0, yaw, L, p0:pitch, curl:lerp(-.16,.2,young)+R.range(-.14,.14),
        tone:R(), root:.02+.16*t*t, flex:.2+.38*t, dark:lerp(.2,.5,t*t) },detail,shade,wood);
    }
  }
  for (const k of [0,1]) { // the leader
    const path=axis(stem(1),H*.915,0,windward+k*1.6,H*.092,1.5,.06,2);
    spray(g,'tip',path,0,H*.031,{ rows:1, flip:!!k, tone:.55+.2*k, flex:t=>.18+.4*t, light:()=>.92 });
  }
  return g;
}

export const FIR_DETAIL={
  high:{ rows:3, side:2, curtain:3, forks:4, stick:true },
  low:{ rows:2, side:2, curtain:2, forks:4, stick:true },
  phone:{ rows:1, side:1, curtain:1, forks:2, stick:false },
};

// A tree no taller than the walker: one stem and whorls that nearly touch the ground.
export function youngFir(R, H, { tiers, arms, rows }) {
  const g=firCrown(R,H,{ tiers, arms, reach:.36, foot:.09, detail:{ rows, side:1, curtain:1, forks:0, stick:false } });
  sweep(g,[0,.35,.7,1].map(t=>new THREE.Vector3(.01*sin(t*7),H*(t*.95-.04),.01*cos(t*5))),t=>H*lerp(.0135,.002,t),4,(t,u)=>needleUV('bark',u,t),t=>[[.02+.16*t*t,.4,.35+.4*t,0]]);
  return g.build();
}
