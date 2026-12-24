import {DoubleSide,Float32BufferAttribute,MeshBasicMaterial} from 'three';
import {Rand} from '../../../prototypes/valley-01/util.js';
import {v, dye, surface, TAU, smooth} from '../scavenger/surfaces.js';
import {bead} from './silk.js';

const {sin,cos,abs,max,PI}=Math;
const up=v(0,1,0);

export function garden(root,site,phone) {
  const leaves=surface(), stream=surface(), drop=surface();
  const r=Rand(site.seed);
  const anchor=site.point(-.903,.731);
  const heart=v(anchor.x,anchor.y+.267,anchor.z);

  // The rippled blades open in a spiral around one tight, raised cup.
  function rosette(x,z,size,n) {
    const base=site.point(x,z);
    for(let i=0;i<n;i++) {
      const row=i/(n-1), angle=i*2.39+r.range(-.13,.13);
      const width=size*r.range(.094,.159)*(1-.56*row);
      const length=size*r.range(.51,.73)*(1-.85*row);
      const dx=sin(angle)*length, dz=cos(angle)*length;
      const tip=site.point(x+dx,z+dz);
      const lift=size*r.range(.164,.276);
      const mottling=r();
      const depth=max(0,tip.y-base.y);
      function blade(u,t) {
        const a=u*2-1;
        const wave=sin(27*t+1.9*a+i);
        const edge=abs(a)**4;
        const half=width*(.021+sin(PI*t)**.66)*(.69+.72*t)*(.95+.092*wave);
        const w=a*half;
        const p=v(base.x+t*dx+w*cos(angle),base.y+.018,base.z+t*dz-w*sin(angle));
        p.y+=size*(.01+.304*row)*t+sin(PI*t)*lift*(.54+.53*row)+t*depth;
        p.y+=half*(.308*edge+.086*wave-.15*abs(a)+.045*sin(58*t)*a);
        const veins=sin(48*t-abs(a)*4);
        const light=.59+.59*smooth(0,.78,t)+.09*wave+.069*veins;
        const c=dye(0x152f1a).lerp(dye(0x799533),.33*mottling+.39*row)
          .lerp(dye(0xb9c343),.18*edge+.21*smooth(.28,.023,abs(a)))
          .multiplyScalar(light);
        return [p,c];
      }
      leaves.grid(phone?4:8,phone?8:15,blade,false,1,1,false);
      leaves.cord(3,6,t=>[blade(.5,t)[0],size*(.007-.006*t),dye(0x657a28)]);
      if(i%2===0) {
        const p=blade(r.range(.25,.76),r.range(.45,.87))[0];
        p.y+=.008*size;
        bead(leaves,p,size*r.range(.008,.019),[],6,4,.78);
      }
    }
  }
  rosette(-.903,.731,1,16);
  rosette(-1.35,.657,.54,9);
  rosette(-.521,.981,.42,8);
  rosette(.873,-.043,.64,10);
  rosette(.677,-.369,.37,8);
  const plants=leaves.build('Wet broadleaf rosettes',{side:DoubleSide,roughness:.48});
  plants.castShadow=true;
  root.add(plants);

  stream.cord(5,6,t=>[v(0,t,0),.0031+.001*cos(t*7),dye(0xfaf0f5)]);
  for(let i=0;i<11;i++) bead(stream,v(0,r(),0),r.range(.003,.011),[],5,4,1.27);
  const line=stream.build('Drain filament',{roughness:.24,emissive:0x807692});
  line.position.copy(heart);
  bead(drop,v(),.053,[],12,9,1.34);
  bead(drop,v(.004,.091,0),.013,[],6,5,1.52);
  const mist=drop.build('Running droplet',{roughness:.087});
  root.add(line,mist);

  const axis=v();
  return (source,time,water)=>{
    line.visible=mist.visible=water;
    if(!water) return;
    line.scale.y=axis.subVectors(source,heart).length();
    line.quaternion.setFromUnitVectors(up,axis.normalize());
    const cycle=(time*.56+.74)%1;
    const run=smooth(.493,1,cycle);
    mist.position.lerpVectors(source,heart,run*run);
    mist.scale.setScalar((.13+.92*smooth(0,.51,cycle))*smooth(1,.957,cycle));
    mist.scale.y*=1+.34*sin(PI*run);
    mist.quaternion.copy(line.quaternion);
  };
}

// A soft contact patch follows the ground under the belly even on the
// phone tier where the animal casts no real-time shadow.
export function contact(root,ctx) {
  const penumbra=surface();
  penumbra.grid(16,4,(u,t)=>[v(1.37*t*cos(u*TAU),0,1.31*t*sin(u*TAU)),dye(0x170e19)]);
  const mesh=penumbra.build('Ground shade');
  const g=mesh.geometry, p=g.attributes.position;
  const local=p.clone();
  const rgba=[];
  for(let i=0;i<p.count;i++) {
    rgba.push(.012,.009,.017,.58*smooth(1,.017,Math.floor(i/17)/4));
  }
  mesh.material.dispose();
  mesh.material=new MeshBasicMaterial({transparent:true,vertexColors:true,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  g.setAttribute('color',new Float32BufferAttribute(rgba,4));
  root.add(mesh);
  let prevX=Infinity,prevZ=Infinity;
  return (x,z,near)=>{
    mesh.visible=near;
    if(!near||Math.hypot(x-prevX,z-prevZ)<.045) return;
    prevX=x;
    prevZ=z;
    mesh.position.set(x,ctx.height(x,z)+.017,z);
    for(let i=0;i<p.count;i++) p.setY(i,ctx.height(x+local.getX(i),z+local.getZ(i))-mesh.position.y+.017);
    p.needsUpdate=true;
  };
}
