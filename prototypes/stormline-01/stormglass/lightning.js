import * as T from 'three';
import { brushes, billboards, GLOW, RING, STREAK, DUST } from '../impacts/brushes.js';

const cyan=new T.Color(0x43f6ff), white=new T.Color(0xe4ffff), blue=new T.Color(0x3673ff);
const {sin,min,max,random}=Math;

export function lightning(scene,camera,reduced) {
  const root=new T.Group();
  root.name='stormglass';
  scene.add(root);
  const atlas=brushes();
  const glow=billboards(root,atlas,420,true);
  const glass=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({color:0x96ffff,toneMapped:false}),112);
  glass.instanceMatrix.setUsage(T.DynamicDrawUsage);
  glass.visible=glass.frustumCulled=false;
  root.add(glass);
  const shard=new T.Object3D();
  const a=new T.Vector3(), b=new T.Vector3(), center=new T.Vector3(), side=new T.Vector3();
  const ray=new T.Vector3(),p=new T.Vector3(),q=new T.Vector3();
  const burst=new T.Vector3();
  let bolts=[],spray=[],count=0;

  function crystal(point,size,angle,stretch=1) {
    shard.position.copy(point);
    shard.scale.set(size,size*stretch,size);
    shard.rotation.set(angle*.72,angle,angle*.39);
    shard.updateMatrix();
    glass.setMatrixAt(count++,shard.matrix);
  }
  function spark(point,radius,color,alpha,tile=GLOW) {
    a.set(radius,0,0).applyQuaternion(camera.quaternion);
    b.set(0,radius,0).applyQuaternion(camera.quaternion);
    glow.quad(tile,point,a,b,color,alpha);
  }
  function line(from,to,width,color,alpha) {
    center.lerpVectors(from,to,.5);
    b.subVectors(to,from).multiplyScalar(.59);
    side.subVectors(camera.position,center);
    a.crossVectors(side,b).normalize().multiplyScalar(width);
    glow.quad(STREAK,center,a,b,color,alpha);
  }
  function ripple(point,normal,r,color,alpha) {
    a.set(0,0,1);
    if(Math.abs(normal.z)>.9) a.set(0,1,0);
    a.cross(normal).normalize().multiplyScalar(r);
    b.crossVectors(normal,a);
    glow.quad(RING,point,a,b,color,alpha);
  }
  function flush() {
    glow.flush();
    glass.count=count;
    glass.visible=count>0;
    if(glass.visible) glass.instanceMatrix.needsUpdate=true;
    count=0;
  }
  function guide(path,hit,time) {
    const offset=reduced ? 0 : (time*.22)%.024;
    for(let t=.032+offset;t<hit.time;t+=.024) {
      path.display(t,p);
      const size=.0039*camera.position.distanceTo(p);
      crystal(p,size,t*18);
      spark(p,size*5,cyan,.85);
    }
    p.copy(hit.point).addScaledVector(hit.normal,.065);
    const radius=min(.84,camera.position.distanceTo(p)*.052);
    ripple(p,hit.normal,radius,cyan,.93);
    spark(p,radius*.42,cyan,1,RING);
    spark(p,radius*.87,cyan,.84);
    crystal(p,radius*.13,time,1.52);
    flush();
  }
  function flying(path,time) {
    path.display(time,p);
    crystal(p,.1,time*14,1.5);
    spark(p,.66,cyan,1);
    spark(p,.23,white,1,DUST);
    for(let i=1;i<=9;i++) {
      const t=time-i*.014;
      if(t<.025) break;
      path.display(t,q);
      line(p,q,.064,cyan,1-i*.1);
      p.copy(q);
    }
    flush();
  }
  function ignite(hit,links) {
    burst.copy(hit.point).addScaledVector(hit.normal,.09);
    bolts=links.map(({point})=>{
      const d=burst.distanceTo(point);
      const steps=Math.max(4,Math.ceil(d*3.5));
      const points=[burst];
      for(let i=1;i<steps;i++) {
        const k=i/steps;
        const next=new T.Vector3().lerpVectors(burst,point,k);
        next.addScaledVector(new T.Vector3().randomDirection(),min(.23,d*.11)*random());
        next.y+=sin(Math.PI*k)*min(.55,d*.16);
        points.push(next);
      }
      points.push(point);
      return points;
    });
    spray=Array.from({length:reduced?9:30},()=>{
      const velocity=new T.Vector3().randomDirection().multiplyScalar(3+random()*11);
      if(velocity.dot(hit.normal)<0) velocity.reflect(hit.normal);
      velocity.y+=2;
      return velocity;
    });
  }
  function flash(hit,t) {
    const fade=max(0,1-t/.55), pulse=max(0,1-t/.22);
    const radius=min(1,camera.position.distanceTo(burst)/5)*(reduced?.65:1);
    spark(burst,radius*6,cyan,pulse);
    spark(burst,radius*2,white,pulse,DUST);
    ripple(burst,hit.normal,.36+6*(1-fade*fade),cyan,fade);
    const alpha=min(1,fade*1.7);
    for(const points of bolts) {
      for(let i=1;i<points.length;i++) {
        line(points[i-1],points[i],.18,blue,.58*alpha);
        line(points[i-1],points[i],.054,cyan,alpha);
        if(i%3===0) spark(points[i],.43,cyan,.65*alpha);
      }
      spark(points.at(-1),1.1,cyan,alpha);
    }
    for(const velocity of spray) {
      p.copy(burst).addScaledVector(velocity,t/(1+t));
      p.y-=7*t*t;
      ray.copy(velocity);
      ray.y-=14*t;
      q.copy(p).addScaledVector(ray,-.035*fade);
      line(q,p,.043,cyan,fade);
      crystal(p,.03*fade,t*22,2.4);
    }
    flush();
  }
  function dispose() {
    root.removeFromParent();
    glass.dispose();
    for(const child of root.children) {
      child.geometry.dispose();
      child.material.dispose();
    }
    atlas.dispose();
  }
  return {guide,flying,ignite,flash,clear:flush,dispose};
}
