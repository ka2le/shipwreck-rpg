import {DoubleSide} from 'three';
import {surface, loft, grain, dye, v, smooth, TAU} from '../scavenger/surfaces.js';
import {Noise, Rand} from '../../../prototypes/valley-01/util.js';
import {crown, trefoil} from './leaves.js';

const {sin, cos, abs, PI, hypot, max, min} = Math;
export const heart = .492;
export const sides = [-1, 1];

// All drawings use the same rest frame, +Z forward. The long digit's
// hook and knuckle also define the swept edge used for thorn contact.
export const palm = s => v(s*.612, .502, .094);
export const hook = s => v(s*.682, .268, .203);

// Twisted periderm runs lengthwise along each branch and into its forks.
// Keep the bend flexible near a joint but rigid along the thorn itself.
function branch(mesh, sections, n, m, shade, bone, next=bone, end=.73) {
  const shape=loft(sections);
  let u,vv;
  mesh.grid(n,m,(w,t)=>{
    const [x,y,z,r]=shape(t);
    if (!w) {
      const a=shape(max(0,t-.004)), b=shape(min(1,t+.004));
      const d=v(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      u ??= abs(d.z)<.92 ? v(0,0,1) : v(1,0,0);
      vv=d.clone().cross(u).normalize();
      u=vv.clone().cross(d);
    }
    const a=TAU*w+.79*t, fold=sin(4*a+2.7*t)+.64*sin(7*a-3*t)+.25*sin(53*t+3*a);
    const rad=r*(1+.097*fold);
    const point=v(x,y,z).addScaledVector(u,rad*cos(a)).addScaledVector(vv,rad*sin(a));
    const tint=dye(shade).multiplyScalar(.84+.264*fold+.16*sin(17*t+a));
    return [point,tint,bone,next,smooth(end-.53,end,t)];
  },false,.41,.88);
}

function shell(bark, j, detail, rand) {
  // Pear-shaped burl hollowed at both eyes. Broken ridges part and flow
  // around the grain of each socket, with deep shade below the crown.
  function point(a,b) {
    const y=sin(b), f=cos(b);
    const d=hypot((abs(a)-.47)*.286,(b-.17)*.28);
    const wave=sin(a*5+b*4)+.48*cos(9*a-2*b)+.39*sin(13*b+5*a);
    const grain=a+.19*b+.09*wave;
    const ridges=sin(19*grain+1.3*sin(6*b))+.61*sin(39*grain-6*b)+.48*cos(72*a+5*b);
    const depth=smooth(.087,.043,d);
    const rad=.286+.015*wave+.009*ridges-.068*depth;
    const p=v(sin(a)*f*(1+.088*y)*rad*1.04,heart+y*(.279+.007*wave),cos(a)*f*rad*.963);
    const c=dye(0x87512c).lerp(dye(0x382012),smooth(.2,-1.34,ridges)*.85)
      .lerp(dye(0x464116),smooth(.38,.93,y)*.76)
      .multiplyScalar((.73+.16*ridges+.14*wave)*(.35+.65*smooth(-1,-.38,y))*(1-.82*depth));
    return [p,c];
  }
  bark.grid(detail?92:68,detail?43:32,(u,t)=>{
    const [p,c]=point((u-.5)*TAU,(t-.5)*PI);
    return [p,c,j.core];
  },false,4,1.8);

  // The face is an unbroken knot. Thin overlapping sheaves curl back
  // into the dark cambium, not through the light-sensitive part.
  for(let i=0;i<(detail?107:64);i++){
    const a=rand.range(-PI,PI), b=rand.range(-1.22,1.12);
    const bend=rand.range(.2,.52), width=rand.range(.091,.26), k=rand.range(.74,1.29);
    const shade=dye(rand.pick([0x945f38,0x714026,0x65402a,0x955934,0xb87e52]));
    bark.grid(detail?6:5,detail?7:5,(u,t)=>{
      const w=u*2-1;
      const lat=b+bend*(t-.5)*2;
      const lon=a+width*w*(.41+.6*sin(PI*t))-.21*t+.056*sin(8*t+a*3);
      const [p,c]=point(lon,lat);
      const d=hypot(abs(lon)-.47,lat-.17);
      const ridge=(1-w*w)*sin(PI*t), groove=.23*sin(w*9+2*t)+.13*sin(43*t+21*w);
      const h=(.026+groove*.018)*ridge*smooth(.28,.44,d)-.004;
      p.addScaledVector(v(sin(lon)*cos(lat),sin(lat),cos(lon)*cos(lat)),h);
      c.lerp(shade,.87).lerp(dye(0x5d6419),smooth(.47,.89,lat)*.74)
        .multiplyScalar(k*(.25+.84*ridge+groove)*(.24+.76*smooth(.23,.4,d)));
      return [p,c,j.core];
    },false,.36,.91,false);
  }
}

// Concentric broken lips sit in front of the burl. The lower tear duct
// sits farther inside the shell than the folded, overhanging brow.
function eye(bark, resin, j, side, detail) {
  const dx=side*.128;
  const orbit=(x,y,z)=>v(dx+.9*x+side*.435*z,heart+.044+y,.225+z*.9-side*.435*x);
  const lip=loft([[.033,-.027],[.045,.018],[.053,.037],[.059,.024],
    [.071,.042],[.083,.028],[.085,.019],[.096,.036],[.119,-.005],[.138,-.049]]);
  bark.grid(detail?48:32,19,(u,t)=>{
    const a=TAU*u,[r,z]=lip(t), upper=sin(a);
    const ripple=.4*sin(a*7+t*16)+.68*sin(a*3+side*2)+.32*sin(a*17+t*4)+.3*cos(a*9-t*23);
    const x=r*cos(a)*(1.08+.14*t+.106*t*ripple);
    const y=r*upper*(.98-.14*t+.12*t*ripple)+.19*side*x;
    const p=orbit(x,y,z+.012*ripple*t+.006*upper-.046*t*t*upper);
    const c=dye(0x21100a).lerp(dye(0xad7349),smooth(.12,.49,t)*smooth(.005,.046,z))
      .multiplyScalar(.75+.27*ripple+.19*sin(46*t+2*a));
    return [p,c,j.core];
  },true,2,.43);

  // A reflective brown cap shades the top half of the amber organ.
  resin.grid(detail?42:28,16,(u,t)=>{
    const a=u*TAU, r=sin(t*PI), h=cos(t*PI);
    const stria=.72+.21*sin(a*16)+.15*sin(a*25+7*r);
    const fire=smooth(.26,.65,h)*smooth(.97,.84,h)*(.65-.59*sin(a))*stria;
    const c=dye(0x2d0e08).lerp(dye(0xff870f).multiplyScalar(2.84),fire);
    return [orbit(.043*r*cos(a),.043*r*sin(a),.033*h+.014),c,j.eyes];
  },true);
  for(const [x,y,r] of [[-.014,.019,.006],[.001,.023,.0026]]) {
    resin.oval(orbit(x,y,.043),r,r,r,dye(0xfff9df).multiplyScalar(4),j.eyes,7,4);
  }
}

function bough(bark, resin, j, side, detail) {
  const s=side;
  const path=[
    [.218,.47,.008,.072],[.311,.502,.006,.053],[.363,.51,.01,.036],
    [.433,.536,.034,.029],[.48,.557,.05,.038],[.524,.544,.077,.028],
    [.582,.512,.077,.023],[.617,.501,.104,.033],[.644,.482,.128,.021]
  ].map(([x,y,z,r])=>[s*x,y,z,r]);
  branch(bark,path,detail?14:10,24,0x925930,j.arm,j.hand,.98);
  // Long recurved central hook, split outer digits and an opposing spur.
  const fingers=[
    [[.65,.45,.185],[.65,.387,.235],[.623,.335,.245],[.607,.32,.227]],
    [[.696,.447,.148],[.724,.36,.178],[.709,.292,.201],[.682,.268,.203]],
    [[.721,.46,.066],[.771,.402,.084],[.804,.35,.115],[.798,.32,.137]],
    [[.664,.485,.012],[.684,.445,-.022],[.673,.389,-.01],[.662,.383,.003]]
  ];
  for (const [i,digit] of fingers.entries()) {
    const start=palm(s);
    const path=[[start.x,start.y,start.z,.027],...digit.map(([x,y,z],i)=>[s*x,y,z,[.019,.016,.009,.0005][i]])];
    branch(bark,path,7,detail?14:10,i===1?0xa16435:0x825132,j.hand);
    const [x,y,z]=path[2];
    bark.oval(v(x,y,z),.018,.019,.017,dye(0x784226),j.hand,6,4);
  }
  for(const [i,sign,r] of [[2,-1,.064],[3,1,.082],[4,-1,.051],[5,1,.062],[6,-1,.053],[7,1,.051]]){
    const [x,y,z,base]=path[i];
    const bone=i<6?j.arm:j.hand;
    bark.cord(8,5,t=>[v(x+s*(i%3?-1:1)*.032*t*t,y+sign*(.01+t*(r+base*.77)),z+.019*t),
      .026*(1-t)**1.44+.0004,dye(0x6a2c14).lerp(dye(0xffb05b),t*t)],bone);
  }
  // One drop hangs at the heel of a thorn.
  if(s<0) resin.cord(8,6,t=>[v((.345-.013*t)*s,.425-.059*t,.029),.013*(.1+sin(PI*t)*t*1.28),
    dye(0xd86b02).multiplyScalar(1.7)],j.arm);
}

function roots(bark, green, j, side, detail, rand) {
  const s=side;
  branch(bark,[
    [.097*s,.314,-.011,.074],[.131*s,.269,-.014,.06],[.169*s,.181,.036,.058],
    [.151*s,.127,.006,.046],[.158*s,.078,.015,.068],[.172*s,.042,.026,.057]
  ],detail?15:11,17,0x845431,j.core,j.foot);
  for(let i=0;i<6;i++) {
    const a=(i-2.37)*.91, dx=sin(a)*s, dz=cos(a);
    const len=.127+.053*dz+rand.range(0,.026);
    const p=(u,y,r)=>[.158*s+len*dx*u,y,.015+len*dz*u,r];
    const path=[p(.03,.119,.037),p(.36,.077,.033),p(.61,.049,.022),
      p(.86,.038,.016),p(1,.01,.01),p(1.04,-.031,.003)];
    branch(bark,path,7,10,0x835136,j.foot);
    // Finer roots pull out still trailing soil. The crumbs below them
    // have a separate joint, so they can break free and fall.
    for(let k=0;k<2;k++){
      const [x,y,z]=path[k+2],len=rand.range(.066,.158);
      bark.cord(4,5,t=>[v(x+dx*t*.031+.007*sin(t*12),y-len*t,z+dz*t*.044+.009*cos(t*13)),
        .0046*(1-.95*t),dye(0x452619)],j.foot);
      const r=rand.range(.011,.026);
      bark.oval(v(x,y-.032,z),r,r*.71,r*.82,dye(0x472614),j.foot,5,4);
      bark.oval(v(x+dx*.032,y-.059,z),r*.56,r*.38,r*.57,dye(0x371f14),j.dirt,5,3);
    }
  }
  if(s<0) trefoil(green,v(-.192,.042,.057),v(-.282,.089,.187),.061,j.foot);
}

// Dark hairline fissures across a warped grain. The same small tile
// gives the leaf veins their height at a much lower bump strength.
function fissures() {
  const map=grain(284,5.6);
  const {data,width:n}=map.image, {tile}=Noise(486);
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const u=x/n,t=y/n, k=4*(n*y+x);
    const warp=tile(u*7,t*5,7,5)+.37*tile(u*17,t*14,17,14);
    const ridge=tile(u*31+warp*1.7,t*9,31,9);
    const crack=smooth(.42,.62,ridge+.27*warp);
    const g=clampByte(data[k]*(1.11+.39*ridge-.82*crack)+34*warp);
    data[k]=data[k+1]=data[k+2]=g;
  }
  return map;
}

const clampByte=v=>min(255,max(0,v));

// Bake the three finishes only once. The younger plants share these
// buffers while keeping independent joints, timing and silhouettes.
export function sculpt(j, quality, skeleton) {
  const detail=quality==='high', rand=Rand(719);
  const bark=surface(true), green=surface(true), resin=surface(true);
  shell(bark,j,detail,rand);
  for(const limb of j.limbs) {
    const joints={...j,...limb};
    eye(bark,resin,j,limb.side,detail);
    bough(bark,resin,joints,limb.side,detail);
    roots(bark,green,joints,limb.side,detail,rand);
  }
  crown(green,j,detail);
  const map=fissures();
  return [
    bark.build('Chestnut and thorns',{map,bumpMap:map,bumpScale:.0026,roughness:.72,side:DoubleSide},skeleton),
    green.build('Briar leaves and flowers',{side:DoubleSide,roughness:.55,map,bumpMap:map,bumpScale:.00043},skeleton),
    resin.build('Amber and sap',{roughness:.19},skeleton)
  ];
}
