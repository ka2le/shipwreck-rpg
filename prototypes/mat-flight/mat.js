// The flying mat of plum velvet with golden rope and tassels, and what its two riders get up to.
import * as THREE from 'three';
import { TAU, Rand } from '../valley-01/util.js';
import { createEllie } from './ellie/index.js';
import { createLumi } from './lumi/index.js';
import { Clay, rgb } from './clay.js';
import { ease } from './flight.js';

const { sin, cos, abs, min, max, floor }=Math;
const W=1.2, D=.9; // half the width and depth, in metres

// The cloth ripples from front to back and curls up at its corners. The same in the shader and for the tassels.
const lift=(x,z,t)=>z*z*(.105+.078*sin(t*5-z*5))+.048*x**4+.1*(abs(x)/W)**5*(abs(z)/D)**3;
const uTime={value:0};
function ripple(material) {
  material.customProgramCacheKey=()=>'velvet-ripple';
  material.onBeforeCompile=shader=>{
    shader.uniforms.uTime=uTime;
    shader.vertexShader=`uniform float uTime;
      float lift(vec2 p){ return p.y*p.y*(.105+.078*sin(uTime*5.-p.y*5.))+.048*p.x*p.x*p.x*p.x+.1*pow(abs(p.x)/${W},5.)*pow(abs(p.y)/${D},3.); }
      `+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        { float h=lift(position.xz), e=.02; vec2 s=vec2(lift(position.xz+vec2(e,0.))-h,lift(position.xz+vec2(0.,e))-h)/e;
          objectNormal=normalize(vec3(objectNormal.x-s.x*objectNormal.y,objectNormal.y+dot(s,objectNormal.xz),objectNormal.z-s.y*objectNormal.y)); }`)
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.y+=lift(position.xz);');
    // The pile of velvet and the turns of the rope catch the light along their edges.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.2)*.75;
      #include <opaque_fragment>`);
  };
  return material;
}

function velvet() {
  const tile=document.createElement('canvas'), w=1024, h=768, c=tile.getContext('2d'), r=Rand(51);
  tile.width=w; tile.height=h;
  const gold=(x0,y0,x1,y1)=>{ const g=c.createLinearGradient(x0,y0,x1,y1); g.addColorStop(0,'#fff2ab'); g.addColorStop(.4,'#ffcb3c'); g.addColorStop(1,'#d98a16'); return g; };
  const diamond=(x,y,a,b,fill)=>{ c.fillStyle=fill; c.beginPath(); c.moveTo(x,y-b); c.lineTo(x+a,y); c.lineTo(x,y+b); c.lineTo(x-a,y); c.closePath(); c.fill(); };
  const field=c.createRadialGradient(w/2,h/2,60,w/2,h/2,w*.56);
  field.addColorStop(0,'#a03aa6'); field.addColorStop(.6,'#852c90'); field.addColorStop(1,'#661f74');
  c.fillStyle=field; c.fillRect(0,0,w,h);
  // Large, quiet diamonds pressed into the pile.
  c.lineWidth=9;
  for(let i=-8;i<18;i++) for(const s of [1,-1]) { c.strokeStyle=s>0 ? '#5a176a55' : '#c45fc93a'; c.beginPath(); c.moveTo(i*96,0); c.lineTo(i*96+s*h*.75,h); c.stroke(); }
  // Border: a dark band between golden cords, with turquoise stones.
  const B=106;
  c.fillStyle='#4a1457';
  c.fillRect(0,0,w,B); c.fillRect(0,h-B,w,B); c.fillRect(0,0,B,h); c.fillRect(w-B,0,B,h);
  const cord=(x0,y0,x1,y1)=>{
    const L=Math.hypot(x1-x0,y1-y0), n=Math.round(L/15), dx=(x1-x0)/n, dy=(y1-y0)/n;
    c.strokeStyle='#8d4d0e'; c.lineWidth=19; c.lineCap='round'; c.beginPath(); c.moveTo(x0,y0); c.lineTo(x1,y1); c.stroke();
    for(let i=0;i<n;i++) {
      const x=x0+(i+.5)*dx, y=y0+(i+.5)*dy;
      c.save(); c.translate(x,y); c.rotate(Math.atan2(dy,dx)+.62);
      c.fillStyle=gold(-9,-6,9,6); c.beginPath(); c.ellipse(0,0,10.5,6.2,0,0,TAU); c.fill(); c.restore();
    }
  };
  const e=B+4;
  cord(e,e,w-e,e); cord(e,h-e,w-e,h-e); cord(e,e,e,h-e); cord(w-e,e,w-e,h-e);
  const gem=(x,y,big)=>{
    if(!big) return diamond(x,y,14,21,gold(x-9,y-15,x+9,y+15));
    diamond(x,y,39,37,'#8d4d0e'); diamond(x,y,36,34,gold(x-20,y-30,x+20,y+30));
    const g=c.createLinearGradient(x-14,y-20,x+14,y+20); g.addColorStop(0,'#8ffcf0'); g.addColorStop(.45,'#22cfc9'); g.addColorStop(1,'#0c8f9c');
    diamond(x,y,25,23,g);
    diamond(x-6,y-6,6,6,'#eafffb');
  };
  for(const y of [B/2-3,h-B/2+3]) for(let i=0;i<9;i++) { const x=B/2+(i+.0)*(w-B)/8; gem(x,y,true); if(i<8) gem(x+(w-B)/16,y,false); }
  for(const x of [B/2-3,w-B/2+3]) for(let i=1;i<6;i++) { const y=B/2+i*(h-B)/6; gem(x,y,true); gem(x,y-(h-B)/12,false); if(i===5) gem(x,y+(h-B)/12,false); }
  // A golden sun between the friends.
  c.save(); c.translate(w/2,h/2);
  for(let i=0;i<8;i++) { c.rotate(TAU/8); diamond(0,-74,17,46,'#8d4d0e'); diamond(0,-74,14,42,gold(-12,-110,12,-40)); }
  c.fillStyle='#8d4d0e'; c.beginPath(); c.arc(0,0,47,0,TAU); c.fill();
  c.fillStyle=gold(-30,-36,30,36); c.beginPath(); c.arc(0,0,43,0,TAU); c.fill();
  c.restore();
  gem(w/2,h/2,true);
  for(const s of [-1,1]) { // soft shade under the riders
    const g=c.createRadialGradient(w/2+s*196,h/2,20,w/2+s*196,h/2,170);
    g.addColorStop(0,'#2d082eaa'); g.addColorStop(1,'#2d082e00');
    c.fillStyle=g; c.fillRect(w/2+s*196-170,h/2-170,340,340);
  }
  for(let i=0;i<26000;i++) { c.fillStyle=i%2 ? '#ffffff12' : '#1d062216'; c.fillRect(r()*w,r()*h,1.6,5); }
  const map=new THREE.CanvasTexture(tile);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=8;
  return map;
}

const honey=['#c9780f','#ffc42e','#fff0a3'].map(rgb), blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const golden=t=>[...(t<.5 ? blend(honey[0],honey[1],t*2) : blend(honey[1],honey[2],t*2-1)),1];

// Three strands twisted around the edge of the cloth.
function rope() {
  const g=new Clay(), n=420, sides=9, P=[], turn=[], w=W-.02, d=D-.02, r=.16;
  const straight=[2*(d-r),2*(w-r),2*(d-r),2*(w-r)], arc=TAU/4*r, total=straight.reduce((a,b)=>a+b)+4*arc;
  const at=q=>{ // along the rounded rectangle, starting at the right side
    let s=((q%1)+1)%1*total;
    const corners=[[w-r,d-r,0],[-(w-r),d-r,1],[-(w-r),-(d-r),2],[w-r,-(d-r),3]];
    for(let i=0;i<4;i++) {
      const [cx,cz,k]=corners[i], a0=k*TAU/4;
      if(s<straight[i]) { const u=s-straight[i], x=cx+cos(a0)*r, z=cz+sin(a0)*r; return [x-sin(a0)*u,z+cos(a0)*u,a0]; }
      s-=straight[i];
      if(s<arc) { const a=a0+s/r; return [cx+cos(a)*r,cz+sin(a)*r,a]; }
      s-=arc;
    }
    return [w,-(d-r),0];
  };
  for(let i=0;i<=n;i++) {
    const [x,z,a]=at(i/n), twist=i/n*TAU*54;
    for(let j=0;j<sides;j++) {
      const q=j/sides*TAU, bump=cos((q-twist/1)*3), k=.052*(1+.2*bump);
      P.push(x+cos(a)*cos(q)*k,sin(q)*k,z+sin(a)*cos(q)*k);
      turn.push(.5+.5*bump);
    }
  }
  g.surface(n+1,sides,P,true,()=>[0,0],(i,j)=>[golden(.12+.76*turn[i*sides+j%sides])]);
  return g.build();
}

function tassel() {
  const g=new Clay(), n=18, P=[], tone=[], rows=[[.02,.02],[.05,-.01],[.03,-.04],[.085,-.085],[.092,-.13],[.055,-.17],[.05,-.185],[.075,-.2],[.105,-.27],[.135,-.36],[.15,-.45],[.1,-.455],[0,-.44]];
  rows.forEach(([r,y],i)=>{ for(let j=0;j<n;j++) {
    const a=-j/n*TAU, f=i>6 && i<11 ? 1+.13*(j%2 ? 1 : -1) : 1;
    P.push(cos(a)*r*f,y-(i===10 ? .03*(j%2) : 0),sin(a)*r*f);
    tone.push(i>10 ? .1 : i>6 ? (j%2 ? .82 : .3) : i===5 || i===6 ? .25 : .7);
  } });
  g.surface(rows.length,n,P,true,()=>[0,0],(i,j)=>[golden(tone[i*n+j%n])]);
  return g.build();
}

// What the friends do: one lively plan for both, half a beat apart. All numbers are 0 to 1 unless noted.
function choreography(who,t,{look=0,up=0,wind=1,cheer=9,oops=9,party=null,star=0}) {
  const act={look,up,wind,hop:0,spin:0,face:0,squash:0,rear:0,wave:0,laugh:0,joy:false,trunk:0,shake:0,droop:0};
  if(party) {
    const go=ease(party.age/.4), beat=party.age*1.25+who*.5, n=floor(beat), k=beat-n, j=min(1,k/.6);
    const big=(n+who)%4===0, spin=(n+who*2)%6===4;
    act.hop=go*(big ? .4 : .2)*4*j*(1-j);
    act.squash=go*(k>.6 ? .1*sin((k-.6)/.4*Math.PI) : -.05*sin(j*Math.PI));
    act.spin=spin ? ease(j)*TAU*(who ? -1 : 1) : 0;
    act.rear=go*(.62+.38*sin(party.age*1.3+who*2.4));
    act.wave=go; act.trunk=go*(.75+.25*sin(party.age*2.2));
    act.laugh=go*(.72+.28*sin(party.age*8+who));
    act.joy=party.age>.5 && (party.age+who*1.4)%3.6>2;
    act.look=.25*sin(party.age*1.7+who*2); act.up=0;
  } else if(cheer<1.7) {
    // The star is ours! One twirls with joy while the other hops and looks back at the child, taking turns.
    const go=ease(cheer/.12)*(1-ease((cheer-1.2)/.5)), hops=max(0,1-cheer/1.35), twirls=(star+who)%2===0;
    act.hop=.24*abs(sin(cheer*6.6+who*.5))*hops;
    act.spin=twirls ? ease(cheer/.95)*TAU*(who ? 1 : -1) : 0;
    act.face=twirls ? 0 : go*(who ? 1.15 : -1.15);
    act.look=twirls ? 0 : go*(who ? -1.1 : 1.1);
    act.rear=go*.5; act.wave=go*.8; act.laugh=go; act.trunk=go; act.joy=cheer>.12 && cheer<1.25;
  } else if(oops<1.5) {
    // Never mind! A little shake of the head, a look at the friend, and on with a nod.
    const go=ease(oops/.15)*(1-ease((oops-1)/.5));
    act.shake=go*.34*sin(oops*10)*(1-ease((oops-.75)/.3));
    act.look=go*ease((oops-.7)/.2)*(who ? -.8 : .8);
    act.droop=go*(1-ease((oops-.7)/.3));
    act.laugh=.4*ease((oops-.9)/.2)*go;
    act.hop=.07*max(0,sin((oops-.95)*9))*go*(oops>.95 ? 1 : 0);
  }
  return act;
}

export function createMat() {
  const root=new THREE.Group(), riders=[createEllie(),createLumi()];
  const cloth=new THREE.PlaneGeometry(2*W-.05,2*D-.05,32,24).rotateX(-Math.PI/2).translate(0,-.02,0), map=velvet();
  const plush=ripple(new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.22}));
  const metal=ripple(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.05,emissive:'#b06a08',emissiveIntensity:.3}));
  const loose=metal.clone(); // the tassels swing on their own
  loose.onBeforeCompile=()=>{}; loose.customProgramCacheKey=()=>'tassel';
  const sheet=new THREE.Mesh(cloth,plush), edge=new THREE.Mesh(rope(),metal), shape=tassel();
  sheet.frustumCulled=edge.frustumCulled=false;
  const ends=[[-1,-1],[1,-1],[-1,1],[1,1],[0,-1],[0,1]].map(([x,z],i)=>{
    const m=new THREE.Mesh(shape,loose);
    m.position.set(x*(W+.0),0,z*(D+.0));
    m.scale.setScalar(x ? 1.12 : .82);
    m.userData={x,z,phase:i*1.3};
    root.add(m);
    return m;
  });
  root.add(sheet,edge);
  for(const [i,rider] of riders.entries()) { rider.root.position.x=i ? .45 : -.45; rider.root.rotation.order='YXZ'; root.add(rider.root); }

  // mood: {look, up, wind, cheer, oops, party, star} as choreography() takes it.
  function update(t,dt,lean,mood={}) {
    uTime.value=t;
    const wind=mood.wind ?? 1;
    for(const m of ends) {
      const {x,z,phase}=m.userData, X=m.position.x, Z=m.position.z;
      m.position.y=lift(X*.98,Z*.98,t)-.02;
      // Tassels stream backwards in flight and swing out in a bank.
      m.rotation.set(-.55*wind+.16*sin(t*5.2+phase),0,x*.34-lean*1.3+.13*sin(t*4.1+phase*2));
    }
    riders.forEach((rider,who)=>{
      const act=choreography(who,t,mood), {root}=rider;
      root.position.y=act.hop;
      root.rotation.set(0,act.spin+act.face,0);
      root.scale.set(1+act.squash*.6,1-act.squash,1+act.squash*.6);
      rider.update(t+who*.7,dt,lean*(1-min(1,abs(act.face)+abs(act.spin))),act);
    });
  }
  return {root,update};
}
