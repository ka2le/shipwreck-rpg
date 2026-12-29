import * as T from 'three';
import { jewel } from './jewel.js';
import { motes, glow } from './light.js';

const { cos,sin,PI,hypot,exp }=Math;
const ease=T.MathUtils.smoothstep;

// Five lobes, scalloped hems and a pale throat. The outside darkens
// before the flower folds. Each bell keeps its own memory of a footfall.
function bell() {
  const rows=[[.02,0,0x297967],[.065,.047,0x359d9b],[.08,.12,0x5bcedf],
    [.106,.162,0xa2f9ff],[.155,.173,0xe2ffff],[.16,.192,0xffffff]];
  const geometry=new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(r,y)),30);
  const points=geometry.attributes.position,colours=[];
  for(let i=0;i<points.count;i++) {
    const j=i%rows.length,a=Math.floor(i/rows.length)*PI/15;
    const lobe=cos(a*5), k=1+lobe*.18*ease(j,2,5);
    points.setXYZ(i,points.getX(i)*k,points.getY(i)+.061*ease(j,2,5)*lobe,points.getZ(i)*k);
    const c=new T.Color(rows[j][2]).multiplyScalar(1+.25*lobe);
    colours.push(c.r,c.g,c.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  return geometry;
}

export function moonbells({height,sword,gear},site) {
  const {id,x,z,start}=site, y=height(x,z);
  const group=new T.Group();
  group.name='Quiet meadow';
  group.position.set(x,y,z);
  const buds=[];
  function plant(dx,dz,ring=false) {
    const i=buds.length,lift=.58+.18*sin(i*7.9);
    buds.push({x:dx,z:dz,y:height(x+dx,z+dz)-y,lift,ring,open:1,quiet:0});
  }
  for(let i=0;i<22;i++) {
    const t=1.28-.049*i;
    plant((start.x-x)*t+.94*sin(6.7*t)+.3*cos(i*3.1),(start.z-z)*t+.18*sin(i*4.4));
  }
  for(let i=0;i<18;i++) plant(2.03*cos(i*PI/9),2.03*sin(i*PI/9),true);
  const stems=new T.InstancedMesh(new T.CylinderGeometry(.013,.025,1,6),new T.MeshStandardMaterial({color:0x459865}),buds.length);
  const cups=new T.InstancedMesh(bell(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),buds.length);
  const pollen=new T.InstancedMesh(new T.SphereGeometry(.059,7,5),new T.MeshBasicMaterial({color:0xffffb3}),buds.length);
  const spark=motes({count:88,radius:1.75,height:1.7,rise:.4,colour:0xbdfdaa,swirl:1.42});
  const pool=glow(0xa7fb72,2.1,{strength:.78,fit:(u,v)=>height(x+u,z+v)-y+.06});
  const gem=jewel(id,{size:.32,shine:1.95,strength:.54,bob:.036});
  group.add(stems,cups,pollen,gem.group,spark.points,pool.mesh);
  const stem=new T.Object3D(),colour=new T.Color();
  let t=0,still=0,taken=false;
  function flowers(dt,eye,noisy) {
    for(let i=0;i<buds.length;i++) {
      const b=buds[i],d=hypot(eye.x-x-b.x,eye.z-z-b.z);
      if(noisy && d<1.98) b.quiet=.72;
      else b.quiet=Math.max(0,b.quiet-dt);
      const close=b.quiet>0 && !gear.has('moss');
      b.open+=((close ? 0 : 1)-b.open)*(1-exp(-dt*(close ? 18 : 6)));
      const lean=.12*sin(i*6.92+t*1.1)-.2*cos(i*7.8);
      stem.rotation.set(.11*cos(i*5),i,lean,'YXZ');
      stem.position.set(b.x,b.y-.035,b.z);
      stem.translateY(b.lift*.5);
      stem.scale.set(1,b.lift,1);
      stem.updateMatrix();
      stems.setMatrixAt(i,stem.matrix);
      stem.translateY(b.lift*.5);
      const spread=.2+.8*b.open;
      stem.scale.set(spread,1+.12*close,spread);
      stem.updateMatrix();
      cups.setMatrixAt(i,stem.matrix);
      const lit=.22+b.open*(.88+.34*sin(i*.57-t*3)**6);
      cups.setColorAt(i,colour.setRGB(lit,lit,lit));
      stem.translateY(.2);
      stem.scale.setScalar(b.open*(b.ring ? 1.15 : .84));
      stem.updateMatrix();
      pollen.setMatrixAt(i,stem.matrix);
    }
    for(const mesh of [stems,cups,pollen]) mesh.instanceMatrix.needsUpdate=true;
    cups.instanceColor.needsUpdate=true;
  }
  return {
    id,x,y,z,reach:68,group,call:.78,
    near:()=>still>=.92 && !taken,
    set(gone) {
      taken=gone;
      still=0;
      for(const b of buds) { b.quiet=0;b.open=1; }
    },
    take() { taken=true; sword.set(id,gem.from()); },
    show(on) { if(!on) still=0; },
    update(dt,{eye,d}) {
      t+=dt;
      const moving=hypot(eye.vx || 0,eye.vz || 0)>.32;
      const resting=!moving && d<1.98 && !eye.debugFlight && eye.steady!==false;
      still=resting && !taken ? still+dt : 0;
      flowers(dt,eye,moving && !eye.debugFlight && !gear.has('moss'));
      const rise=ease(still,0,.84);
      gem.group.position.y=.85+rise*.52;
      gem.update(dt,taken ? 0 : .58+.64*rise);
      spark.uniforms.uTime.value=t;
      spark.uniforms.uK.value=taken ? .21 : .84+rise;
      pool.uniforms.uK.value=taken ? .15 : .75+.27*sin(t*2)+rise;
    }
  };
}
