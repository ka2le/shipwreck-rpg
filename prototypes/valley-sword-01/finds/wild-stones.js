import * as T from 'three';
import { jewel } from './jewel.js';
import { drift, motes, glow } from './light.js';
import { emerald } from '../sword/gear.js';
import { RIDES } from '../apparition/place.js';
import { BRIDGE } from '../environment/valley/gorge.js';
import { discoveries } from './places.js';
import { moonbells } from './moonbells.js';

const { cos,sin,PI,hypot }=Math;
const ease=T.MathUtils.smoothstep;
const V=(x,y,z)=>new T.Vector3(x,y,z);

function cluster(parent,geometry,colour,count) {
  const mesh=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({color:colour,side:T.DoubleSide}),count);
  parent.add(mesh);
  const leaf=new T.Object3D();
  return fn=>{
    for(let i=0;i<count;i++) {
      fn(leaf,i);
      leaf.updateMatrix();
      mesh.setMatrixAt(i,leaf.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
    mesh.boundingSphere=null;
  };
}

// Petals along the wet timber run one way even when a gust blows across
// the gorge. On the high bank, milkweed seeds are drawn up like the water.
function stream(group,seeds) {
  const shape=new T.SphereGeometry(1,6,4);
  const scatter=cluster(group,shape,seeds ? 0xfffbe0 : 0x9bfff2,seeds ? 50 : 75);
  return t=>scatter((p,i)=>{
    const u=(i*.618+t*(.13+.03*sin(i)))%1, a=i*9.7+t;
    if(seeds) {
      p.position.set(1.54*sin(a*.67),.36+3.46*u,.73*cos(a)+2.4*sin(i*8)*u);
      p.scale.set(.064,.015,.048);
    } else {
      p.position.set(.56*cos(a)+.11*sin(t*4+i),.98+.43*sin(a*.86),.18+2*BRIDGE.half*(1-u));
      p.scale.set(.038,.013,.087);
    }
    p.scale.multiplyScalar(ease(u,0,.1)*ease(1-u,0,.14));
    p.rotation.set(.5*cos(t+i),i+t*1.35,seeds ? .24*sin(a) : a);
  });
}

// Cloven prints alongside the last stretch all three rides share.
function tracks(group,point,height) {
  const last=RIDES[0].slice(-3);
  const way=new T.CatmullRomCurve3(last.map(({x,z})=>V(x,height(x,z),z)));
  const hoof=cluster(group,new T.SphereGeometry(1,7,5),0xffd5bc,36);
  return t=>hoof((p,i)=>{
    const n=i>>1,u=(n+.5)/18;
    const q=way.getPoint(u), a=way.getTangent(u);
    const toe=i%2 ? 1 : -1, side=(n%2 ? .18 : -.18)+toe*.079;
    q.x+=a.z*side;
    q.z-=a.x*side;
    q.y=height(q.x,q.z)+.079;
    p.position.copy(q).sub(point);
    p.rotation.set(0,Math.atan2(a.x,a.z)+toe*.16,0);
    p.scale.set(.059,.047,.137).multiplyScalar(1.2+.22*sin(t*3-n));
  });
}

function strand(group,points,radius,colour,taper=false) {
  const curve=new T.CatmullRomCurve3(points);
  const tube=new T.TubeGeometry(curve,24,radius,7,false);
  if(taper) {
    const vertex=tube.attributes.position;
    for(let i=0;i<vertex.count;i++) {
      const u=Math.floor(i/8)/24;
      const p=V().fromBufferAttribute(vertex,i).lerp(curve.getPointAt(u),u**3);
      vertex.setXYZ(i,p.x,p.y,p.z);
    }
    tube.computeVertexNormals();
  }
  group.add(new T.Mesh(tube,new T.MeshStandardMaterial({color:colour,roughness:.83})));
  return curve;
}

// A line of dew catches on a snag between the ribs.
function dew(group) {
  const thread=strand(group,[V(-3.1,3.8,2.95),V(-1,1.53,.91),V(0,1.18,0),V(1.24,1.6,-1.47),V(3.43,3.7,-3.96)],.009,0xffedde);
  const beads=cluster(group,new T.IcosahedronGeometry(1,1),0xffc7d7,38);
  return t=>beads((p,i)=>{
    p.position.copy(thread.getPoint(i/37));
    p.scale.setScalar(.025+.044*Math.max(0,cos(i*.38-t*3))**10);
  });
}

function frostrose(group) {
  const shape=new T.SphereGeometry(1,8,6);
  const petals=cluster(group,shape,0xcca7ff,14);
  petals((p,i)=>{
    const a=2*PI*i/7+(i>6 ? .37 : 0),outside=i<7;
    p.scale.set(.15,.17,.4);
    p.rotation.set(outside ? -.25 : -.98,a,.2,'YXZ');
    p.position.set(0,outside ? .21 : .26,0);
    p.translateZ(.27);
  });
  const wings=cluster(group,shape,0xbcecff,18);
  return t=>wings((p,i)=>{
    const n=i>>1,a=3.85*n+t*(.73+.27*cos(n)),r=1.36+.7*sin(n*6.1+t);
    p.position.set(r*cos(a),1.01+.5*sin(a*2.7),r*sin(a));
    p.rotation.set(.27,-a,(i%2 ? -1 : 1)*(.18+.97*sin(t*15+i-(i%2))),'YXZ');
    p.translateX(i%2 ? -.065 : .065);
    p.scale.set(.078,.01,.054);
  });
}

function roots(group) {
  for(const s of [-1,1]) {
    const root=new T.Group();
    group.add(root);
    strand(root,[V(s*.94,-.25,-.32),V(s*.61,.22,-.12),V(s*.21,.65,.16),V(s*.11,.91,.12)],.087,0x744126,true);
    strand(root,[V(s*.49,.3,-.03),V(s*.26,.58,-.15),V(s*.14,.83,-.13)],.042,0xb06836,true);
    root.name='root';
  }
  return (t,d)=>{
    const open=1-ease(d,1.2,4.7);
    for(const root of group.children) root.position.y=-.34*open;
  };
}

const ways={tailwind:g=>stream(g,false),hare:tracks,milkweed:g=>stream(g,true),hookthorn:dew,aftershock:roots,frostrose};

function wildStone({sword,height,world,footing},site) {
  const {id}=site,inverted=id==='aftershock';
  const {x,y,z}=inverted ? world.land.breaker.at(site) : {...site,y:height(site.x,site.z)};
  const group=new T.Group(), details=new T.Group();
  group.position.set(x,y,z);
  group.name=site.where;
  if(inverted) group.rotation.x=PI;
  const {colour,core}=emerald(id);
  const gem=jewel(id,{size:.31,shine:1.75,strength:.62,bob:.036});
  const air=motes({count:65,radius:.73,height:2.17,rise:id==='milkweed' ? .74 : .29,colour:core,size:.029,swirl:1.26});
  const pool=glow(colour,2.5,{strength:1.56,fit:(u,v)=>inverted ? .09 : height(x+u,z+v)-y+.06});
  const dance=ways[id](details,group.position,height);
  group.add(gem.group,pool.mesh,details,air.points);
  // The earlier prints of the white stag fade. The last part of the track
  // continues to glimmer, so missing the chase never loses the prize.
  const trail=id==='hare' && drift({path:RIDES[0].map(p=>V(p.x,height(p.x,p.z)+1,p.z)),spread:.45,count:180,size:.26,colour:core,pace:3});
  if(trail) group.add(trail.points);
  let t=0,taken=false;
  return {
    id,x,y,z,reach:id==='hare' ? 120 : 74,group,call:.78,inverted,
    near(p) {
      if(taken || inverted && cos(footing.lean(p))>-.92) return false;
      return hypot(p.x-x,p.z-z)<(inverted ? 2.45 : 1.65);
    },
    set(gone) { taken=gone; },
    take() { taken=true; sword.set(id,gem.from()); },
    update(dt,{d}) {
      t+=dt;
      if(trail) {
        trail.points.visible=!taken;
        trail.uniforms.uTime.value=t;
      }
      gem.group.position.y=inverted ? .87+.41*(1-ease(d,2.2,4.5)) : id==='milkweed' ? 1.46 : 1.14;
      gem.update(dt,taken ? 0 : 1);
      air.uniforms.uTime.value=t;
      air.points.visible=pool.mesh.visible=!taken;
      details.visible=!taken || inverted || id==='frostrose';
      if(details.visible) dance(t,taken ? 9 : d);
    }
  };
}

export function wildStones(ctx) {
  return discoveries.map(site=>site.id==='moss' ? moonbells(ctx,site) : wildStone(ctx,site));
}
