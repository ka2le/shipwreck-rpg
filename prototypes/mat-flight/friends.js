// Little clay folk who wait beside the trail and wave: bunnies, bears, ducks, penguins and gentle monsters.
import * as THREE from 'three';
import { Clay, clay, rgb } from './clay.js';
import { TAU } from '../valley-01/util.js';
import { ease, length } from './flight.js';

const V=THREE.Vector3, { sin, cos, abs, sqrt, atan2, max, min }=Math;
const ink='#3b2032', rose='#ff8a9c';
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const spin=new THREE.Euler(), turn=new THREE.Quaternion();
export const pose=(x,y,z,tilt=0,nod=0,yaw=0,size=1)=>new THREE.Matrix4().compose(new V(x,y,z),turn.setFromEuler(spin.set(nod,yaw,tilt,'YXZ')),new V(size,size,size));

// A turned egg of clay, given by its centre and half-axes.
export function lump(g,color,x,y,z,rx,ry=rx,rz=rx,{tilt=0,nod=0,yaw=0,n=4}={}) {
  const one=new Clay().ball(0,0,0,1,color,{n,sx:rx,sy:ry,sz:rz});
  return g.stamp(one,pose(x,y,z,tilt,nod,yaw));
}
// Spots on such an egg, by angle to the right and upwards.
export const egg=(x,y,z,rx,ry=rx,rz=rx)=>({rx,at:(az,el,lift=0)=>[x+(rx+lift)*sin(az)*cos(el),y+(ry+lift)*sin(el),z+(rz+lift)*cos(az)*cos(el)]});

export function face(g,e,{eyes='dots',count=2,size=.17,spread=.42,up=.1,mouth='smile',wide=.34,low=-.26,cheeks=rose,ring='#ffffff'}={}) {
  const r=e.rx, put=(az,el,k,color,{lift=0,sy=1,n=3}={})=>{ const [x,y,z]=e.at(az,el,lift*r); g.ball(x,y,z,k*r,color,{n,sy,sz:.62}); };
  const line=(points,k,color)=>g.limb(points.map(([az,el],i)=>[...e.at(az,el,k*r*.35),k*r*(i%(points.length-1) ? 1 : .6)]),color,{sides:6,steps:10});
  const spots=count===1 ? [0] : count===3 ? [-spread*1.35,0,spread*1.35] : [-spread,spread];
  for(const az of spots) {
    const el=count===3 && !az ? up+.26 : up;
    if(eyes==='happy') line([-1,-.5,0,.5,1].map(u=>[az+u*size*1.1,el-.05+.2*(1-u*u)*size*6*.5]),.05,ink);
    else {
      const big=eyes==='big';
      if(big) put(az,el,size*1.34,ring,{n:4,sy:1.06});
      const k=big ? size*.78 : size, out=big ? size*.62 : 0, a=az*(big ? .93 : 1);
      put(a,el-.01,k,ink,{lift:out,sy:big ? 1.1 : 1.24,n:4});
      put(a-k*.36,el+k*.5,k*.36,'#ffffff',{lift:out+k*.56,n:2});
      put(a+k*.34,el-k*.42,k*.18,'#ffffff',{lift:out+k*.6,n:2});
    }
    if(cheeks && count!==1 && az) put(az*1.72,el-.31,size*.62,cheeks,{lift:-size*.3,sy:.74});
  }
  if(cheeks && count===1) for(const s of [-1,1]) put(s*.7,up-.32,size*.4,cheeks,{lift:-size*.2,sy:.74});
  if(mouth==='smile') line([-1,-.6,0,.6,1].map(u=>[u*wide,low-.17*(1-u*u)]),.045,ink);
  if(mouth==='laugh') {
    const P=[], cols=11, rows=5, tint=[...rgb('#8c1f3d'),0];
    for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
      const u=(i/(cols-1)*2-1)*.999, v=1-j/(rows-1), top=low+.05*u*u;
      P.push(...e.at(u*wide,top-v*.42*sqrt(1-u*u),.014*r+.01*r*sin(v*3.1)));
    }
    g.surface(rows,cols,P,false,()=>[0,0],()=>[tint]);
    put(0,low-.27,wide*.42,'#ff7288',{lift:-.02,sy:.5});
    const [x,y,z]=e.at(0,low-.045,.012*r); g.ball(x,y,z,.05*r,'#fffaf0',{n:3,sx:wide*8.4,sy:1,sz:.7}); // one soft row of teeth
  }
}

// A bloom that faces +z.
export function bloom(g,x,y,z,r,color,heart='#ffd13d',yaw=0) {
  const f=new Clay();
  for(let i=0;i<5;i++) { const a=i/5*TAU; f.ball(sin(a)*r*.62,cos(a)*r*.62,0,r*.46,color,{n:2,sz:.45}); }
  f.ball(0,0,r*.12,r*.32,heart,{n:2,sz:.6});
  return g.stamp(f,pose(x,y,z,0,0,yaw));
}

const hats={
  party(g,y,[a='#ff5f8f',b='#ffe45c',c='#48d1e8']=[]) {
    const h=new Clay(), bands=[a,a,b,b,a,a,c,c,a,a,b,b].map(rgb), rows=[];
    for(let i=0;i<bands.length;i++) rows.push([.235*(1-(i+(i%2 ? 1 : 0))/13),.5*(i+(i%2 ? 1 : 0))/12]);
    h.turned([[.0,-.02],...rows,[.0,.5]],(t,yy)=>bands[min(bands.length-1,max(0,Math.round(t*(bands.length+1))-1))],{sides:16});
    h.ball(0,.52,0,.075,b,{n:3});
    g.stamp(h,pose(.12,y-.075,0,-.24,-.08));
  },
  flowers(g,y,colors=['#ff7fb2','#ffffff','#ffd84a','#b594ff','#ff9f5a']) {
    for(let i=0;i<9;i++) {
      const a=i/9*TAU, r=.4;
      lump(g,'#59b845',sin(a+.3)*r,y-.2,.03+cos(a+.3)*r,.085,.05,.085,{n:2});
      bloom(g,sin(a)*(r+.05),y-.17,.03+cos(a)*(r+.05),.115,colors[i%colors.length],i%5===2 ? '#ff8d3a' : '#ffcf3a',a);
    }
  },
  beanie(g,y,[a='#ff6b6b',b='#ffffff']=[]) {
    lump(g,a,0,y-.2,.02,.455,.33,.44,{n:5});
    g.limb(Array.from({length:13},(_,i)=>{ const q=i/12*TAU; return [sin(q)*.46,y-.21,.02+cos(q)*.445,.075]; }),b,{sides:8,steps:24});
    g.ball(0,y+.15,.02,.115,b,{n:3});
  },
  top(g,y,[a='#5b3f86',b='#ffd248']=[]) {
    const h=new Clay();
    h.turned([[0,0],[.42,.0],[.44,.03],[.42,.06],[.27,.07]],a,{sides:20}).turned([[.275,.06],[.285,.16]],b,{sides:20}).turned([[.27,.16],[.29,.46],[.25,.5],[0,.5]],a,{sides:20});
    g.stamp(h,pose(.05,y-.1,0,-.14,-.05));
  }
};
const ears={
  bunny(g,fur,inner) { for(const s of [-1,1]) { lump(g,fur,s*.2,1.66,-.03,.115,.37,.075,{tilt:-s*.2}); lump(g,inner,s*.2,1.64,.03,.066,.28,.04,{tilt:-s*.2,n:3}); } },
  bear(g,fur,inner) { for(const s of [-1,1]) { lump(g,fur,s*.37,1.4,0,.165,.165,.1); lump(g,inner,s*.37,1.4,.06,.1,.1,.07,{n:3}); } },
  cat(g,fur,inner) { for(const s of [-1,1]) { const e=new Clay().turned([[.17,0],[.145,.1],[.08,.24],[0,.31]],fur,{sides:10}); g.stamp(e,pose(s*.31,1.34,0,-s*.34)); lump(g,inner,s*.335,1.43,.1,.055,.095,.05,{tilt:-s*.34,n:2}); } },
  horns(g,fur,inner) { for(const s of [-1,1]) g.limb([[s*.24,1.36,0,.1],[s*.36,1.52,0,.085],[s*.38,1.68,.02,.06],[s*.33,1.78,.03,.02]],inner,{sides:9,steps:8}); },
  antenna(g,fur,inner) { for(const s of [-1,1]) { g.limb([[s*.16,1.4,0,.035],[s*.22,1.62,.02,.03],[s*.33,1.76,.05,.028]],fur,{sides:6,steps:6}); g.ball(s*.34,1.8,.05,.09,inner,{n:3}); } },
  tuft(g,fur,inner) { for(const [x,z,h] of [[-.12,0,.24],[0,.02,.34],[.12,0,.24]]) g.limb([[x*.5,1.4,z,.09],[x*1.2,1.4+h*.6,z,.07],[x*2.1,1.4+h,z,.015]],inner,{sides:7,steps:6}); },
  sprout(g) { g.limb([[0,1.42,0,.035],[.02,1.6,0,.028]],'#4f9e38',{sides:6,steps:3}); for(const s of [-1,1]) lump(g,'#74c94a',s*.13,1.65,0,.15,.05,.085,{tilt:s*.35,n:3}); }
};

// Everything that stands on two feet, some 1.5 metres tall, looking along +z. Big head, small body.
export function toy({fur='#9a78e6',belly='#f0e6ff',inner='#ffb3c4',feet=null,ear=null,hat=null,hatColors,look={},snout=null,nose=ink,beak=null,tail=null,spots=null,wing=false,scarf=null}={}) {
  const g=new Clay(), top=rgb(fur), low=top.map((v,i)=>v*[.72,.66,.78][i]), y=1.5;
  g.puffs([[0,.42,0,.43,.98,.93],[0,1.03,.03,.51,.93,.94]],{n:8,bump:0,crease:.3,paint:(t,ao)=>[...mix(low,top,min(1,t*1.7)).map(v=>v*ao),0]});
  lump(g,belly,0,.41,.1,.34,.34,.335,{n:5});
  for(const s of [-1,1]) lump(g,feet ?? fur,s*.21,.075,.15,.165,.1,.21);
  const head=egg(0,1.03,.03,.51,.474,.479);
  if(snout) {
    lump(g,snout,0,.9,.43,.2,.15,.14,{n:5});
    lump(g,nose,0,.985,.55,.068,.05,.045,{n:3});
    face(g,egg(0,.9,.43,.2,.15,.14),{count:0,size:0,mouth:'none',cheeks:null});
    g.limb([-1,-.5,0,.5,1].map(u=>[u*.085,.872-.036*(1-u*u),.565-.03*u*u,.0135]),ink,{sides:5,steps:8});
    face(g,head,{mouth:'none',up:.12,spread:.46,...look});
  } else if(beak) {
    lump(g,belly,0,1.0,.09,.4,.36,.425,{n:5});
    lump(g,beak,0,.96,.55,.13,.062,.12,{n:4});
    face(g,egg(0,1.03,.08,.45,.42,.45),{mouth:'none',up:.16,spread:.4,size:.15,...look});
  } else face(g,head,look);
  if(ear) ears[ear](g,fur,inner);
  if(hat) hats[hat](g,y,hatColors);
  if(tail) lump(g,tail,0,.34,-.44,.17,.17,.15,{n:3});
  if(spots) for(const [az,el,r] of [[2.2,.5,.13],[2.75,.05,.1],[-2.3,.3,.14],[-2.8,.75,.09],[1.6,.72,.08],[-1.55,.62,.09]]) { const [x,yy,z]=head.at(az,el,-.02); g.ball(x,yy,z,r,spots,{n:3}); }
  if(scarf) {
    g.limb(Array.from({length:13},(_,i)=>{ const q=i/12*TAU; return [sin(q)*.36,.66+.02*cos(q*2),.02+cos(q)*.35,.085]; }),scarf,{sides:8,steps:24});
    lump(g,scarf,.17,.48,.37,.085,.19,.05,{tilt:.12,n:3});
  }
  const arm=new Clay();
  if(wing) lump(arm,fur,0,-.2,0,.06,.27,.15);
  else { lump(arm,fur,0,-.15,0,.105,.2,.105); lump(arm,belly,0,-.31,.01,.1,.1,.1,{n:3}); }
  return {body:g.build(),arm:arm.build(),shoulder:[.41,.66,.05]};
}

export function snowman() {
  const g=new Clay(), white=rgb('#ffffff'), blue=rgb('#c3d8f7');
  g.puffs([[0,.5,0,.6,.93],[0,1.23,0,.45,.95],[0,1.8,0,.36,.97]],{n:7,bump:.03,crease:.35,paint:(t,ao)=>[...mix(blue,white,min(1,.35+t*1.1)*ao),0]});
  face(g,egg(0,1.8,0,.37,.36,.37),{size:.15,spread:.4,up:.16,low:-.3,wide:.44});
  const carrot=new Clay().turned([[.075,0],[.06,.1],[.035,.24],[0,.34]],'#ff8f2e',{sides:9});
  g.stamp(carrot,pose(0,1.78,.33,0,Math.PI/2-.06));
  for(const h of [1.1,1.3,1.46]) g.ball(0,h,.4+.05*(1.3-h)-abs(h-1.25)*.14,.05,'#7a4bb0',{n:2});
  g.limb(Array.from({length:13},(_,i)=>{ const q=i/12*TAU; return [sin(q)*.33,1.55,cos(q)*.33,.1]; }),'#ff5f6d',{sides:8,steps:24});
  lump(g,'#ff5f6d',.2,1.34,.37,.1,.24,.05,{tilt:.14,n:3});
  hats.top(g,2.2);
  const arm=new Clay().limb([[0,0,0,.04],[.03,-.3,0,.034],[0,-.58,0,.028]],'#8a5a3a',{sides:6,steps:5}).limb([[.01,-.42,0,.024],[.13,-.56,0,.016]],'#8a5a3a',{sides:5,steps:3});
  lump(arm,'#ffcf3f',0,-.6,0,.11,.12,.09,{n:3});
  return {body:g.build(),arm:arm.build(),shoulder:[.4,1.34,.03]};
}

export function duck(color='#ffd42e') {
  const g=new Clay(), top=rgb(color), low=mix(top,rgb('#ff9a1f'),.55);
  g.puffs([[0,.3,-.05,.5,.72,1.2],[0,.4,-.62,.2,.8,1.1],[0,.92,.3,.36]],{n:7,bump:0,crease:.25,paint:(t,ao)=>[...mix(low,top,min(1,t*1.9)).map(v=>v*ao),0]});
  lump(g,'#ff7f2a',0,.86,.7,.15,.055,.15,{n:4});
  face(g,egg(0,.92,.3,.36),{mouth:'none',size:.17,spread:.52,up:.2});
  const wing=new Clay();
  lump(wing,color,0,-.06,-.08,.075,.2,.34,{nod:.25});
  return {body:g.build(),arm:wing.build(),shoulder:[.46,.46,-.04],swims:true};
}

export function crab(color='#ff6a4d') {
  const g=new Clay();
  lump(g,color,0,.42,0,.62,.36,.44,{n:6});
  for(const s of [-1,1]) {
    for(const [z,k] of [[.2,.9],[0,1],[-.2,.9]]) g.limb([[s*.45,.36,z,.07],[s*.8*k,.4,z*1.5,.06],[s*.98*k,.02,z*1.9,.035]],color,{sides:6,steps:5});
    g.limb([[s*.2,.7,.2,.05],[s*.22,.92,.24,.045]],color,{sides:6,steps:3});
  }
  face(g,egg(0,.95,.26,.3,.2,.12),{eyes:'big',size:.4,spread:.85,up:.15,mouth:'none',cheeks:null});
  face(g,egg(0,.42,0,.63,.37,.45),{count:0,low:.02,wide:.36,cheeks:null,mouth:'laugh'});
  for(const s of [-1,1]) lump(g,'#ffa08a',s*.36,.46,.35,.09,.06,.05,{n:3});
  const arm=new Clay().limb([[0,0,0,.08],[.12,-.14,.05,.07],[.08,-.3,.08,.07]],color,{sides:7,steps:5});
  lump(arm,color,.02,-.46,.08,.17,.2,.12,{tilt:.35}); lump(arm,color,.17,-.42,.08,.08,.17,.09,{tilt:-.3,n:3});
  return {body:g.build(),arm:arm.build(),shoulder:[.55,.5,.12]};
}

// Folk along a course. list: [metres, side, geometry, {size, y, lift, yaw}]. Returns update(s,time).
export function crowd(parent,{at,heading},list,ground,{reach=66}={}) {
  const material=clay(), folk=[], spots=[], up=new V(0,1,0);
  for(const [s,side,make,{size=1,y,lift=0,yaw=0,wave=true}={}] of list) {
    const a=heading(s), over=max(0,s-length), p=at(s), root=new THREE.Group(), body=new THREE.Mesh(make.body,material);
    p.x+=side*cos(a)-over*sin(a); p.z-=side*sin(a)+over*cos(a);
    p.y=(y ?? ground(p.x,p.z))+lift;
    root.position.copy(p);
    root.rotation.y=a+yaw;
    root.scale.setScalar(size);
    root.add(body);
    const arms=[-1,1].map(q=>{ const m=new THREE.Mesh(make.arm,material); const [x,h,z]=make.shoulder; m.position.set(q*x,h,z); m.scale.x=q; body.add(m); return m; });
    root.visible=false;
    parent.add(root);
    folk.push({s,side,root,body,arms,p,size,make,yaw,wave,phase:s*1.7});
    if(!make.swims && !lift) spots.push(new THREE.Matrix4().compose(p.clone().setY(p.y+.03),new THREE.Quaternion().setFromUnitVectors(up,new V((ground(p.x-.3,p.z)-ground(p.x+.3,p.z))/.6,1,(ground(p.x,p.z-.3)-ground(p.x,p.z+.3))/.6).normalize()),new V(size,size,size)));
  }
  // A soft patch of shade at their feet. The shadow map is only drawn now and then and would lag behind.
  if(spots.length) {
    const g=new THREE.CircleGeometry(.72,20).rotateX(-Math.PI/2);
    const shade=new THREE.InstancedMesh(g,new THREE.ShaderMaterial({name:'shade',transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
      vertexShader:'varying vec2 vP; void main(){ vP=position.xz/.72; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
      fragmentShader:'varying vec2 vP; void main(){ float r=dot(vP,vP); gl_FragColor=vec4(.1,.05,.25,.42*(1.-r)*(1.-r)); }'}),spots.length);
    spots.forEach((m,i)=>shade.setMatrixAt(i,m));
    shade.name='shade';
    shade.computeBoundingSphere();
    parent.add(shade);
  }
  return (s,time)=>{
    for(const f of folk) {
      const gap=f.s-s;
      f.root.visible=gap>-7 && gap<reach;
      if(!f.root.visible) continue;
      const t=time+f.phase, near=ease((30-gap)/12), hop=near*ease((15-gap)/8), beat=abs(sin(t*4.6));
      f.root.scale.setScalar(f.size*ease((reach-gap)/6));
      f.root.position.y=f.p.y+(f.make.swims ? .06*sin(t*1.9) : f.size*.24*hop*beat);
      // Follow the mat with the eyes while it goes by.
      f.root.rotation.y+=((atan2(-f.side,max(3,gap+2))*-.8*near+heading(f.s)+f.yaw)-f.root.rotation.y)*.2;
      f.body.rotation.z=.05*sin(t*2.1)*(1+near);
      const squash=f.make.swims ? 0 : .06*hop*(1-beat*2);
      f.body.scale.set(1+squash,1-squash+.018*sin(t*3),1+squash);
      f.arms.forEach((m,i)=>{
        const q=i ? 1 : -1, greets=f.wave && (q*f.side<0 || hop>.3) ? near : 0, own=greets*(q*f.side<0 ? 1 : ease((hop-.3)/.7));
        m.rotation.z=q*(.32+.07*sin(t*3)+own*(2.15+.42*sin(t*9+i)))*(f.make.swims ? .3 : 1);
      });
    }
  };
}
