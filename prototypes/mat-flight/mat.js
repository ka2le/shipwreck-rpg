import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, Rand } from '../valley-01/util.js';
import { createEllie } from './ellie/index.js';
import { createLumi } from './lumi/index.js';

const gold='#ffc351', cream='#ffefa7', plum='#562363', jade='#15c5bc', berry='#c22269';

// Woven borders and a sun medallion. The canvas is generated once and wraps
// the same rippling surface on both sides.
function weave() {
  const tile=document.createElement('canvas');
  tile.width=960; tile.height=720;
  const c=tile.getContext('2d');
  c.translate(480,360);
  const box=(d,color)=>{ c.fillStyle=color; c.fillRect(d-480,d-360,960-2*d,720-2*d); };
  const diamond=(x,y,w,h,color)=>{
    c.fillStyle=color;
    c.beginPath(); c.moveTo(x,y-h); c.lineTo(x+w,y); c.lineTo(x,y+h); c.lineTo(x-w,y); c.fill();
  };
  box(0,gold); box(9,plum); box(16,jade); box(23,plum); box(30,berry);
  box(85,plum); box(91,gold); box(98,plum); box(106,'#783692');
  for(let i=0;i<4;i++){
    const half=420-120*(i%2), y=300+120*(i%2);
    for(let x=-half;x<half;x+=60) {
      diamond(x,y,30,27,gold);
      diamond(x,y,18,16,plum);
      diamond(x,y,10,9,jade);
      diamond(x+30,y,6,9,cream);
      diamond(x+30,y-64,28,21,plum);
      diamond(x+30,y-64,14,13,berry);
    }
    c.rotate(Math.PI/2);
  }
  for(const [w,h,color] of [[345,220,plum],[320,205,cream],[310,195,jade],[265,140,plum],[170,110,berry]]) diamond(0,0,w,h,color);
  for(let i=0;i<12;i++){
    diamond(0,90,16,42,gold);
    c.rotate(TAU/12);
  }
  for(let j=0;j<2;j++) {
    c.scale(-1,1);
    diamond(307,0,50,80,gold); diamond(307,0,34,60,plum); diamond(307,0,22,44,jade);
    const shadow=c.createRadialGradient(171,0,16,171,0,172);
    shadow.addColorStop(0,'#2d082ecc'); shadow.addColorStop(1,'#2d082e00');
    c.fillStyle=shadow;c.fillRect(-8,-180,360,360);
  }
  const r=Rand(51);
  for(let i=0;i<48000;i++){
    c.fillStyle=i%2?'#ffffff23':'#28182b29';
    c.fillRect(r()*960-480,r()*720-360,1,6);
  }
  const map=new THREE.CanvasTexture(tile);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

// One mesh per end, including the little cords, turquoise beads and silk.
function fringe() {
  const parts=[];
  function part(geometry,x,y,z,tint) {
    geometry.translate(x,y,z);
    const a=geometry.attributes.position;
    const colors=new THREE.BufferAttribute(new Float32Array(a.count*3),3), color=new THREE.Color(tint);
    for(let i=0;i<a.count;i++) colors.setXYZ(i,color.r,color.g,color.b);
    geometry.setAttribute('color',colors);
    parts.push(geometry);
  }
  for(let i=-12;i<=12;i++){
    const x=i*.094, corner=Math.abs(i)===12, s=corner?1.5:1;
    part(new THREE.CylinderGeometry(.017,.014,.1,6),x,-.045,0,gold);
    part(new THREE.SphereGeometry(.034*s,8,6),x,-.087,0,i%2?berry:jade);
    part(new THREE.CylinderGeometry(.012,.036*s,.136*s,8),x,-.095-.07*s,0,i%2?cream:gold);
  }
  const fringe=mergeGeometries(parts).rotateX(-.95);
  const p=fringe.attributes.position;
  for(let i=0;i<p.count;i++) p.setY(i,p.getY(i)+.048*p.getX(i)**4);
  return new THREE.Mesh(fringe,new THREE.MeshStandardMaterial({vertexColors:true, roughness:.64}));
}

export function createMat() {
  const root=new THREE.Group(), ellie=createEllie(), lumi=createLumi();
  ellie.root.position.x=-.45;
  lumi.root.position.x=.45;
  root.add(ellie.root,lumi.root);
  const cloth=new THREE.PlaneGeometry(2.4,1.8,20,24).rotateX(-Math.PI/2);
  const material=new THREE.MeshStandardMaterial({
    map:weave(), side:THREE.DoubleSide, roughness:.85, emissive:0xffffff, emissiveIntensity:.3
  });
  material.emissiveMap=material.map;
  const front=fringe(), back=front.clone();
  root.add(new THREE.Mesh(cloth,material),front,back);
  // party: null in flight, or {age, perfect} while the friends celebrate.
  function update(t,dt,lean,party=null) {
    const wave=z=>z*z*(.105+.078*Math.sin(t*5-z*5));
    const a=cloth.attributes.position;
    for(let i=0;i<a.count;i++) a.setY(i,wave(a.getZ(i))+.048*a.getX(i)**4-.025);
    a.needsUpdate=true;
    cloth.computeVertexNormals();
    for(const [end,side] of [[front,-1],[back,1]]) {
      end.position.set(0,wave(.9*side)-.019,.892*side);
      end.rotation.set(.13*Math.cos(t*6+side),side===1 ? 0 : Math.PI,0,'YXZ');
    }
    const cheer=party ? Math.min(1,party.age*2) : 0;
    ellie.root.position.y=cheer*.17*Math.abs(Math.sin(t*5.2));
    lumi.root.position.y=cheer*.17*Math.abs(Math.cos(t*5.2));
    ellie.update(t,dt,lean);
    lumi.update(t,dt,lean);
  }
  return {root,update};
}
