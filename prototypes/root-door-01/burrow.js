import * as T from 'three';
import { Rand, TAU } from '../valley-01/util.js';
import { tiny, doorAngle } from './scale.js';

export function mesh(parent,geometry,material,x=0,y=0,z=0) {
  const part = new T.Mesh(geometry,material);
  part.position.set(x,y,z);
  part.receiveShadow=true;
  parent.add(part);
  return part;
}
const block = new T.BoxGeometry();
const round = new T.SphereGeometry(1,24,16);
const small = new T.SphereGeometry(1,10,7);
export function oval(parent,mat,x,y,z,w,h,d) {
  const o=mesh(parent,Math.max(w,h,d)<.08 ? small : round,mat,x,y,z);
  o.scale.set(w,h,d);
  return o;
}
function box(parent,mat,x,y,z,w,h,d) {
  const o=mesh(parent,block,mat,x,y,z);
  o.scale.set(w,h,d);
  return o;
}
function hoop(parent,mat,x,y,z,r,w) {
  return mesh(parent,new T.TorusGeometry(r,w,8,48),mat,x,y,z);
}
function surface(color,options={}) {
  return new T.MeshStandardMaterial({color,...options});
}

function grainMap() {
  const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
  canvas.width=256; canvas.height=512;
  ctx.fillStyle='#eddfc9'; ctx.fillRect(0,0,256,512);
  const r=Rand(721);
  for(let i=0;i<720;i++) {
    const x=r()*256;
    ctx.strokeStyle=r.pick(['#ffeccb42','#491f0d26','#6d310e38']);
    ctx.lineWidth=r.range(.4,2.1);
    ctx.beginPath();
    for(let y=0;y<=512;y+=4) {
      const knot=Math.exp(-(((y-226)/57)**2));
      ctx.lineTo(x+2*Math.sin(.033*x+y*.035)+knot*12*Math.sin(x*.066),y);
    }
    ctx.stroke();
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

function softDisc() {
  const tex=document.createElement('canvas');
  tex.width=tex.height=128;
  const ctx=tex.getContext('2d'), g=ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#ffffffcd'); g.addColorStop(.21,'#ffffff68');
  g.addColorStop(.5,'#ffffff1d'); g.addColorStop(1,'#ffffff00');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  return new T.CanvasTexture(tex);
}
const fade=softDisc();
export function shade(parent,w,d) {
  const mat=new T.MeshBasicMaterial({map:fade,color:0x100503,transparent:true,depthWrite:false});
  mesh(parent,new T.PlaneGeometry(w,d),mat,0,.005,0).rotation.x=-Math.PI/2;
}

function halo(parent,x,y,z,size,color) {
  const sprite=new T.Sprite(new T.SpriteMaterial({map:fade,color,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  sprite.position.set(x,y,z);
  sprite.scale.setScalar(size);
  parent.add(sprite);
  return sprite;
}

const radius=.84, spring=1.61;
function arch(parent,mat,size,width,z) {
  const arc=new T.TorusGeometry(size,width,10,42,Math.PI);
  mesh(parent,arc,mat,0,spring,z);
  for(const s of [-1,1]) {
    mesh(parent,new T.CylinderGeometry(width,width,spring,12),mat,s*size,spring/2,z);
  }
}

function door(room,{brass,iron,beam,glass,plank}) {
  const wall=new T.Shape();
  wall.moveTo(-2.87,-.04); wall.lineTo(-2.87,4); wall.lineTo(2.87,4);
  wall.lineTo(2.87,-.04); wall.lineTo(radius,-.04);
  wall.absarc(0,spring,radius,0,Math.PI,false);
  wall.lineTo(-radius,-.04);
  mesh(room,new T.ExtrudeGeometry(wall,{depth:.13,bevelEnabled:false}),beam,0,0,-.17);
  arch(room,iron,.98,.17,0);
  arch(room,plank,1,.117,.086);
  arch(room,brass,1.08,.025,.166);
  arch(room,glass,.867,.019,.123);
  box(room,beam,0,.026,.13,2.42,.09,.47);

  const hinge=new T.Group();
  hinge.position.set(-radius,0,-.018);
  room.add(hinge);
  const leaf=new T.Group();
  leaf.position.x=radius;
  hinge.add(leaf);
  // Individual boards follow the curve of the frame.
  const span=radius-.035;
  for(let i=0;i<7;i++) {
    const x=span*(2*i/7-1)+.006,w=2*span/7-.012;
    const board=new T.Shape();
    board.moveTo(x,.043); board.lineTo(x+w,.043);
    for(let j=0;j<=8;j++) {
      const u=x+w*(1-j/8);
      board.lineTo(u,spring+Math.sqrt(span*span-u*u));
    }
    const slab=new T.ExtrudeGeometry(board,{depth:.083,bevelSize:.004,bevelThickness:.004,bevelSegments:1});
    mesh(leaf,slab,plank,0,0,-.052);
  }
  for(const h of [.42,1.35]) {
    box(leaf,iron,-.49,h,.074,.74,.1,.047);
    for(const x of [-.68,-.46,-.24]) oval(leaf,brass,x,h,.115,.029,.029,.018);
  }
  oval(leaf,glass,0,1.777,.064,.305,.305,.019);
  hoop(leaf,iron,0,1.777,.079,.335,.06);
  hoop(leaf,brass,0,1.777,.135,.321,.021);
  for(const a of [-.8,.8]) box(leaf,iron,0,1.777,.124,.038,.62,.034).rotation.z=a;
  halo(leaf,0,1.777,.16,1.74,0xff9836).material.opacity=.34;
  oval(leaf,iron,.51,1.012,.052,.126,.159,.048);
  oval(leaf,brass,.51,1.012,.156,.081,.081,.084);
  hoop(leaf,brass,.51,.91,.201,.102,.018);

  for(const s of [-1,1]) {
    const x=s*1.41;
    box(room,iron,x,1.55,.14,.074,.5,.4);
    for(const y of [1.32,1.79]) {
      mesh(room,new T.CylinderGeometry(.135,.185,.102,8),brass,x,y,.37);
    }
    oval(room,glass,x,1.55,.37,.14,.251,.14);
    halo(room,x,1.55,.49,2.25,0xff8829);
  }
  return hinge;
}

function sanctuary(room,{beam,brass,glass,iron,plank}) {
  box(room,beam,0,1.72,-5.65,5.69,3.8,.25);
  box(room,beam,0,3.65,-2.8,5.69,.2,5.63);
  for(const side of [-1,1]) box(room,beam,side*2.7,1.8,-2.8,.2,3.76,5.5);
  for(let i=-5;i<=5;i++) box(room,plank,i*.485,0,-2.84,.47,.057,5.59);
  for(const z of [-1.25,-3.3,-5.29]) arch(room,beam,2,.14,z);
  for(const z of [-1.27,-3.32,-5.26]) arch(room,brass,1.9,.027,z);
  for(let i=0;i<3;i++) {
    const r=.93-.18*i;
    mesh(room,new T.CylinderGeometry(r*.88,r,.235,24),i===1?brass:beam,0,.14+i*.23,-4.29);
  }
  const shadow=new T.Group();
  shadow.position.set(0,.027,-4.29);
  room.add(shadow);
  shade(shadow,4,3.8);
  // An amber acorn in the hollow oak. Its light is visible through the gaps
  // in the door from the very beginning of the walk.
  const seed=new T.Group();
  seed.position.set(0,1.43,-4.29);
  seed.rotation.z=-.23;
  room.add(seed);
  const nut=surface(0xff9f31,{emissive:0xff5500,emissiveIntensity:.75,roughness:.27});
  oval(seed,nut,0,-.08,0,.411,.56,.416);
  oval(seed,brass,0,.236,0,.474,.277,.474);
  hoop(seed,iron,0,.16,0,.45,.039).rotation.x=Math.PI/2;
  const stem=new T.CatmullRomCurve3([new T.Vector3(0,.39,0),new T.Vector3(0,.65,0),new T.Vector3(.24,.83,0)]);
  mesh(seed,new T.TubeGeometry(stem,12,.052,8),beam);
  oval(seed,surface(0x56b951),-.215,.691,.014,.286,.091,.053).rotation.z=-.31;
  halo(seed,0,-.12,.6,2.68,0xff8a1e).material.opacity=.36;
  hoop(room,brass,0,1.52,-4.84,1.1,.058);
  hoop(room,glass,0,1.52,-4.88,1.21,.014);
  for(let i=0;i<12;i++) {
    const a=TAU*i/12;
    oval(room,brass,1.4*Math.cos(a),1.52+1.4*Math.sin(a),-4.81,.16,.049,.048).rotation.z=a;
  }
  return seed;
}

export function burrow(scene,forest) {
  const room=new T.Group();
  room.scale.setScalar(tiny);
  scene.add(room);
  const map=grainMap();
  const materials={
    plank:surface(0xab6434,{map,bumpMap:map,bumpScale:.001}),
    beam:surface(0x533625,{map}),
    iron:surface(0x2b211d,{metalness:.22,roughness:.49}),
    brass:surface(0xf6b957,{metalness:.38,roughness:.32}),
    glass:new T.MeshBasicMaterial({color:new T.Color().setRGB(6,2.9,.4)})
  };
  const interior=new T.Group();
  room.add(interior);
  const hinge=door(room,materials), seed=sanctuary(interior,materials);
  const light=new T.PointLight(0xffb467,.101,.58);
  light.position.set(0,2.4,2.28);room.add(light);
  const amber=new T.PointLight(0xffb248,.116,.44);
  amber.position.set(.56,2.12,-3.45);room.add(amber);
  return (z,time)=>{
    const angle=doorAngle(z);
    if(hinge.rotation.y===0 && angle>0 && forest.ctx && !forest.muted) {
      forest.sound(false,-.45,0,.226,1820,210,.26);
      for(const [i,hz] of [659,988,1318].entries()) forest.sound(true,0,.16*i,.93,hz,hz,.041);
    }
    hinge.rotation.y=angle;
    interior.visible=angle>0;
    seed.position.y=1.46+.058*Math.sin(time*1.85);
    amber.intensity=.103+.015*Math.sin(time*1.85);
  };
}
