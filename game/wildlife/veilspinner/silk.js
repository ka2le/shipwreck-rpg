import {CanvasTexture, DoubleSide, Group} from 'three';
import {Rand} from '../../../prototypes/valley-01/util.js';
import {v, dye, surface, TAU, smooth} from '../scavenger/surfaces.js';
import {sleeve} from './anatomy.js';

const {sin,cos,abs,PI}=Math;

// Painted in fan coordinates. Load-bearing rays run from the gathering
// point to the rim. Shorter filaments bow between adjacent rays.
const spun=new Map();
function spunSilk(phone) {
  if(typeof document==='undefined') return null;
  if(spun.has(phone)) return spun.get(phone);
  const canvas=document.createElement('canvas'), size=phone?512:1024;
  canvas.width=canvas.height=size;
  const g=canvas.getContext('2d'), r=Rand(1818);
  g.scale(size/1024,size/1024);
  g.fillStyle='rgba(225,214,249,.092)';
  g.fillRect(0,0,1024,1024);
  function fibre(x,y,u,t,sag,alpha,width) {
    g.strokeStyle='rgba(252,240,255,'+alpha+')';
    g.lineWidth=width;
    g.beginPath();
    g.moveTo(x,y);
    g.quadraticCurveTo(.5*(x+u),.5*(y+t)+sag,u,t);
    g.stroke();
  }
  g.fillStyle='rgba(255,255,255,.92)';
  let prev=0,last=0;
  for(let i=0;i<=16;i++) {
    const x=i===0||i===16?i*64:i*64+r.range(-17,17);
    const lean=r.range(-11,11);
    const tilt=y=>x+lean*sin(y*PI/1024);
    const strength=i%3?.82:1;
    for(let j=0;j<20;j++) {
      const y=j*51.2;
      if(r()>.022) fibre(tilt(y),y,tilt(y+51.2),y+51.2,0,strength*r.range(.76,1),r.range(2.9,6.3));
      if(!i) continue;
      const yy=y+r.range(-14,14);
      if(r()<.73) fibre(prev+last*sin(yy*PI/1024),yy,tilt(yy),yy+r.range(-20,20),
        r.range(6,23),r.range(.22,.65),r.range(.8,2.2));
    }
    for(let j=0;j<22;j++) {
      const y=r()*1018, radius=r.range(1.7,6.1);
      g.beginPath();
      g.ellipse(tilt(y),y,radius,radius*.65,0,0,TAU);
      g.fill();
    }
    prev=x; last=lean;
  }
  for(let i=0;i<420;i++) {
    const x=r()*1024, y=r()**1.74*1024;
    fibre(x,y,x+r.range(-233,233),y+r.range(-121,121),r.range(4,51),r.range(.09,.31),r.range(.6,1.8));
  }
  for(let i=0;i<5;i++) fibre(0,r()*22,1024,r()*22,r()*35,.75,2.4);
  fibre(0,0,0,1024,0,1,7);
  fibre(1024,0,1024,1024,0,1,8);
  const texture=new CanvasTexture(canvas);
  texture.anisotropy=4;
  spun.set(phone,texture);
  return texture;
}

// Small curved lenses. The dark waist and bright lower rim are the
// inverted reflection of the dark ground and pale sky inside each bead.
export function bead(mesh,p,r,links=[],n=5,m=4,stretch=1) {
  mesh.grid(n,m,(u,t)=>{
    const a=TAU*u,h=PI*t, w=sin(h)*r*(1-.38*t**3);
    const point=v(p.x+w*cos(a),p.y-r*stretch*cos(h),p.z-w*sin(a));
    const ring=abs(t-.46);
    const c=dye(0x485166).lerp(dye(0xdef4ff),smooth(.02,.29,ring))
      .multiplyScalar(1+2.21*smooth(.37,.19,t)+1.2*smooth(.76,.92,t));
    return [point,c,...links];
  });
}

function half(rig,cloth,s) {
  const {joint,random,phone,enamel}=rig;
  const pt=(x,y,z)=>v(s*x,y,z);
  const root=pt(.267,.789,.068);
  const apex=pt(.867,2.811,-.307);
  const crown=pt(1.638,2.682,.072);
  const spur=pt(2.449,2.116,-.283);
  const hook=pt(2.681,1.119,-.603);
  const hub=pt(.873,1.232,.244);
  const shoulder=joint('High arch',root);
  const tip=joint('Outer arch',spur,shoulder);
  const bone=shoulder.slot;
  function branch(points,radii,slot=bone) {
    for(let i=1;i<points.length;i++) {
      sleeve(rig,points[i-1],points[i],radii[i-1],radii[i],slot,(i&1?-.012:.013)*s);
    }
  }
  branch([root,pt(.488,1.388,-.127),pt(.661,2.16,-.19),apex,
    pt(.934,2.457,-.722),pt(.973,1.723,-1.167),pt(.895,1.273,-1.331)],
    [.06,.039,.037,.036,.027,.02,.004]);
  branch([root,pt(.697,1.271,.201),pt(1.097,1.971,.194),
    crown,pt(2.044,2.361,-.078),spur],[.061,.045,.04,.039,.027,.031]);
  branch([spur,pt(2.639,1.571,-.492),hook],[.031,.02,.006],tip.slot);
  // A short fork at the heel holds the wet point apart from the leg.
  branch([pt(.655,1.21,.198),hub],[.022,.009]);

  const edge=[apex,crown,spur,hook];
  for(let i=0;i<3;i++) {
    function pleat(u,t) {
      const arch=sin(u*PI), notch=abs(sin(PI*u*3+.4*sin(TAU*u)));
      const rim=edge[i].clone().lerp(edge[i+1],u);
      rim.y-=arch*(i===0?.139:i===1?.121:.103)+.022*notch;
      rim.x-=s*arch*(i===2?.067:.024);
      rim.z-=.107*arch;
      const p=hub.clone().lerp(rim,t);
      const shell=sin(PI*t);
      const rib=sin(8*PI*u)*arch;
      p.y+=shell*((i+u)**3*.0091-.029)+.013*rib*t;
      p.z+=shell*(.119*arch+.037*rib)-.044*sin(3*PI*u)*t*arch;
      const c=dye(0xbdb6d2).lerp(dye(0xffefd7),.29+.48*t+.16*rib)
        .multiplyScalar(.92+.19*cos(8*PI*u)+.31*t**7);
      return [p,c,bone,tip.slot,i===2?u*t:0];
    }
    cloth.grid(phone?17:28,phone?7:13,pleat,false,1,1,false);
    for(let j=0;j<(phone?14:33);j++) {
      const lower=i===2&&j%2;
      const [p,,a,b,w]=pleat(lower?1:random(),lower||j%3===0?random.range(.19,.97):1);
      const r=random.range(.004,.016)*(j%7?1:1.55);
      p.y-=r*.52;
      bead(enamel,p,r,[a,b,w],5,4,1.23);
    }
  }

  return {shoulder,apex,hub,pose(a) {
    const {rise,time,alert,charge,drive,impact,side,down}=a;
    const wave=sin(time*2.19+.38*s);
    const fold=charge+.087*wave+.066*alert;
    shoulder.position.y=root.y+rise;
    shoulder.rotation.set(.031*wave+.152*charge-.099*drive-.998*down,
      -s*(.093+1.037*fold-.246*drive+.38*impact-.134*down),
      s*(.023*wave+.083*alert+.076*charge-.132*drive-.308*down)+.12*side*impact,'YXZ');
    shoulder.scale.set(1-.24*down,1-.61*down,1-.71*down);
    tip.rotation.set(.173*sin(2.41*time+s)+.397*charge,-s*(.29*charge+.42*drive),
      s*(.086*wave-.22*charge+.091*drive));
  }};
}

export function fans(rig) {
  const cloth=surface(true,'veilspinner cloth'+rig.phone);
  const left=half(rig,cloth,-1), right=half(rig,cloth,1);
  // A sparse hanging bridge between the two inside knees.
  function bridge(u,t) {
    const p=left.apex.clone().lerp(right.apex,u);
    p.y-=sin(u*PI)*(.277+.25*(1-t)+.014*cos(6*PI*u));
    p.z+=sin(u*PI)*(.086+.047*sin(9*t+2*u));
    return [p,dye(0xc9bed5),left.shoulder.slot,right.shoulder.slot,u];
  }
  cloth.grid(7,24,(u,t)=>bridge(t,u),false,.32,1,false);
  for(let i=1;i<13;i++) {
    const [p,,a,b,w]=bridge(i/13,0);
    bead(rig.enamel,p,rig.random.range(.004,.017),[a,b,w],5,4,1.31);
  }
  const map=spunSilk(rig.phone);
  return {map, left, build(skeleton) {
    return cloth.build('Fog-catching silk',{
      map,transparent:true,side:DoubleSide,forceSinglePass:true,
      depthWrite:false,roughness:.36,emissive:0xd9cadf,emissiveIntensity:.75
    },skeleton);
  },pose(a) {
    left.pose(a);
    right.pose(a);
  }};
}

// A thrown knot unfurls into a cup, trailing a twisting fringe. Its centre
// and spread in world metres also define the swept contact test.
export function cast(map) {
  const model=new Group();
  const silk=surface(false,'veilspinner net'),knot=surface(false,'veilspinner snarl');
  const point=(u,t)=>{
    const angle=u*TAU;
    const lobe=cos(angle*8);
    const radius=t*(1+t**3*(.115*lobe+.042*sin(17*angle)));
    return v(radius*cos(angle),radius*sin(angle),.316-.69*t+.083*lobe*t);
  };
  silk.grid(72,9,(u,t)=>[point(u,t),dye(0xfde5e7)],false,1,1,false);
  for(let i=0;i<8;i++) {
    const a=i/8;
    knot.cord(5,9,t=>[point(a,t),.016-.011*t,dye(0xffe6de)]);
    knot.cord(4,12,t=>{
      const p=point(a,1);
      p.z-=1.65*t;
      p.x+=.162*sin(9*t+i)*t-p.x*.74*t;
      p.y+=.14*cos(8*t+i)*t-p.y*.73*t;
      return [p,.019*(1-t),dye(0xd8bcff)];
    });
  }
  // Open the wet centre into a tangle of overlaid, offset silk loops.
  for(let i=0;i<9;i++) {
    const phase=i*2.39;
    knot.cord(4,23,t=>{
      const a=TAU*t;
      const w=.155+.082*cos(a*3+phase);
      return [v(w*cos(a+phase)+.055*cos(phase),w*sin(a+phase)+.083*sin(phase),
        .235+.12*cos(a*2+phase)),.017,dye(0xdfcbea)];
    });
  }
  const cup=silk.build('Cast net',{map,side:DoubleSide,transparent:true,forceSinglePass:true,
    depthWrite:false,emissive:0xffe2ce,emissiveIntensity:1.65});
  const cord=knot.build('Silk snarl',{emissive:0xc2a2ba,emissiveIntensity:.54});
  model.add(cup,cord);
  return model;
}
