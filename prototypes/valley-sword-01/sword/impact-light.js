// One ribbon of light for the wave, the hooked briars and the facets of
// ice. The anchors follow their bodies even after changing the sword.
import * as THREE from 'three';

const {sin,cos,min,PI,hypot}=Math;
const {lerp}=THREE.MathUtils;
const [earth,dust,thorn,petal,ice,rime]=[0xffdf85,0xf66012,0xb60e41,0xff87a1,0x9775ff,0xdafbff].map(c=>new THREE.Color(c));

export function impactLight({scene,height}) {
  const capacity=4096, geometry=new THREE.BufferGeometry();
  function attribute(name,n) {
    const data=new THREE.BufferAttribute(new Float32Array(capacity*n),n).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name,data);
    return data;
  }
  const at=attribute('position',3), colour=attribute('color',4);
  const faces=new THREE.BufferAttribute(new Uint16Array(capacity*3),1).setUsage(THREE.DynamicDrawUsage);
  geometry.setIndex(faces);
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
    vertexColors:true,transparent:true,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:false
  }));
  mesh.name='sword impacts';
  mesh.visible=mesh.frustumCulled=false;
  mesh.renderOrder=5;
  scene.add(mesh);
  let front, count, used;
  function vertex(x,y,z,c,alpha) {
    at.setXYZ(count,x,y,z);
    colour.setXYZW(count++,c.r,c.g,c.b,alpha);
  }
  function connect() {
    const i=count-4;
    faces.array[used++]=i;
    faces.array[used++]=i+1;
    faces.array[used++]=i+2;
    faces.array[used++]=i+2;
    faces.array[used++]=i+1;
    faces.array[used++]=i+3;
  }

  function wave({x,z,scale=1},radius) {
    front={x,z,scale,radius,age:0};
  }
  function roll(dt) {
    const {x,z,scale,radius}=front, t=(front.age+=dt)/.44;
    if(t>=1) { front=null; return; }
    const reach=radius*(1-(1-t)**2), bright=min(1,(1-t)*2);
    for(let i=0;i<=72;i++) {
      const a=i*PI/36, s=sin(a), c=cos(a), ripple=sin(a*15+t*5)*sin(a*7-t*9);
      const r=reach*(1+.017*ripple), u=x+s*r,v=z+c*r,y=height(u,v);
      vertex(u,y+.056*scale,v,earth,bright);
      const back=(.22+.1*ripple)*scale;
      vertex(u-s*back,y+(.28+.09*ripple)*scale,v-c*back,dust,.07*bright);
      if(i) connect();
    }
  }

  function briar({a,b,left}) {
    const dx=b.x-a.x,dz=b.z-a.z, gap=hypot(dx,dz)||1;
    const size=a.combatScale ?? 1, sag=min(.26*size,gap*.12), bright=min(1,left*3);
    for(let i=0;i<=48;i++) {
      const t=i/48, hoop=t*PI*8+left*4;
      const sway=sin(hoop)*.041*size, x=a.x+dx*t+dz/gap*sway, z=a.z+dz*t-dx/gap*sway;
      const y=lerp(a.y,b.y,t)+.04*size*cos(hoop)-sin(PI*t)*sag;
      // Alternating barbs, tilted away from the animals trying to pull free.
      const hook=i%6===3 ? (i%12===3 ? 1 : -1) : 0;
      const tilt=hook ? (t>.5 ? -.052 : .052)*size : 0;
      vertex(x+(hook<0 ? tilt*dx/gap : 0),y-(hook<0 ? .112 : .021)*size,z+(hook<0 ? tilt*dz/gap : 0),hook<0 ? petal : thorn,bright);
      vertex(x+(hook>0 ? tilt*dx/gap : 0),y+(hook>0 ? .14 : .024)*size,z+(hook>0 ? tilt*dz/gap : 0),petal,bright);
      if(i) connect();
    }
  }

  function frost(t,{pace,left}) {
    const r=t.radius, frozen=!pace, n=frozen ? 18 : 10;
    const bright=min(1,left*4), grow=min(1,((frozen ? 1.15 : 3.8)-left)*9);
    for(let i=0;i<n;i++) {
      const a=i*2*PI/n, s=sin(a), c=cos(a);
      const x=t.x+s*r*.94, z=t.z+c*r*.94, y=t.y-.4*r;
      const wide=r*(frozen ? .102 : .058), high=r*(frozen ? 1.4 : .71)*(.8+.24*sin(i*8))*grow;
      const glint=(.68+.26*cos(a*7+left*9))*bright;
      vertex(x-c*wide,y,z+s*wide,ice,0);
      vertex(x+c*wide,y,z-s*wide,ice,0);
      vertex(x-c*wide,y+high*.49,z+s*wide,ice,.7*glint);
      vertex(x+c*wide,y+high*.49,z-s*wide,rime,glint);
      connect();
      const point=r*(.25+.1*sin(i*13));
      vertex(x+s*point,y+high,z+c*point,rime,glint);
      vertex(x+s*point,y+high,z+c*point,rime,0);
      connect();
    }
  }

  function update(dt,rules) {
    count=used=0;
    if(front) roll(dt);
    for(const bond of rules.bonds) if(count+98<=capacity) briar(bond);
    for(const [target,ice] of rules.frost) if(count+108<=capacity) frost(target,ice);
    mesh.visible=used>0;
    if(!used) return;
    geometry.setDrawRange(0,used);
    for(const data of [at,colour,faces]) {
      data.clearUpdateRanges();
      data.addUpdateRange(0,data===faces ? used : count*data.itemSize);
      data.needsUpdate=true;
    }
  }
  return {
    wave,update,
    reset() { front=null; mesh.visible=false; },
    dispose() { mesh.removeFromParent(); geometry.dispose(); mesh.material.dispose(); }
  };
}
