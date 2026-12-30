import * as T from 'three';
import { ballistics } from './impacts/trace.js';
import { brushes, billboards, GLOW, RING, STREAK, PIT, BARK, DUST, SPRAY, FOAM } from './impacts/brushes.js';

const {min,max,sin,cos,random,exp}=Math;
const between=(lo,hi)=>lo+(hi-lo)*random();
const turn=()=>random()*Math.PI*2;
const up=new T.Vector3(0,1,0);
const white=new T.Color(0xffffff), blue=new T.Color(0xa6e9ff);

function pool(capacity) {
  const entries=Array.from({length:capacity},()=>({
    p:new T.Vector3(),v:new T.Vector3(),n:new T.Vector3(),color:new T.Color(),life:0
  }));
  let next=0;
  return {
    entries,
    emit(type,p,life,color,size) {
      const e=entries[next];
      next=(next+1)%capacity;
      e.type=type;
      e.age=0;
      e.life=life;
      e.size=size;
      e.color.setHex(color);
      e.p.copy(p);
      e.v.set(0,0,0);
      return e;
    },
    clear() { for(const e of entries) e.life=0; }
  };
}

// A fractured wedge with a torn tip. Long, narrow cuts for bark fibers,
// flatter, broad cuts for leaves, almost equiaxed pieces for broken stone.
function fragments(group,cap) {
  const geometry=new T.OctahedronGeometry(1);
  const {position:p}=geometry.attributes;
  for(let i=0;i<p.count;i++) {
    if(p.getY(i)>.9) p.setXYZ(i,.39,1.31,-.23);
    if(p.getX(i)<-.9) p.setXYZ(i,-.78,-.44,.37);
    if(p.getZ(i)>.9) p.setXYZ(i,.09,-.25,.78);
  }
  geometry.computeVertexNormals();
  const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial({flatShading:true}),cap);
  mesh.count=0;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=mesh.visible=false;
  group.add(mesh);
  return mesh;
}

export function createImpacts(options) {
  const {scene,world,camera,quality}=options;
  const {trace,panel,leaves}=ballistics(options);
  const phone=quality==='phone', scale=phone?.63:1;
  const chips=pool(phone?128:256), motes=pool(phone?112:224), marks=pool(phone?42:88), rounds=pool(16);
  const root=new T.Group();
  root.name='stormline-impacts';
  scene.add(root);
  const map=brushes(), shards=fragments(root,chips.entries.length);
  const smoke=billboards(root,map,marks.entries.length+motes.entries.length,false);
  const light=billboards(root,map,motes.entries.length*2+rounds.entries.length,true);
  const right=new T.Vector3(),vertical=new T.Vector3(),toward=new T.Vector3();
  const side=new T.Vector3(),lift=new T.Vector3(),mid=new T.Vector3(),center=new T.Vector3(),motion=new T.Vector3();
  const dummy=new T.Object3D(), tint=new T.Color();

  function axes(n) {
    side.crossVectors(up,n);
    if(side.lengthSq()<.0001) side.set(1,0,0);
    side.normalize();
    lift.crossVectors(n,side);
  }

  // Spread momentum across the struck face and away from the contact.
  function kick(e,n,speed,spread) {
    const theta=turn(), radius=spread*Math.sqrt(random());
    e.v.copy(n).multiplyScalar(speed).addScaledVector(side,cos(theta)*radius).addScaledVector(lift,sin(theta)*radius);
  }

  function scatter(p,n,kind,count) {
    const leaf=kind==='leaf', wood=kind==='wood', snow=kind==='snow',ice=kind==='ice';
    const paint=leaf?[0xa5ad3c,0x53752e,0x828b23]:wood?[0xc48b53,0xffd68e,0x593824,0x834c22]:
      snow||ice?[0xc2e1ed,0xf2faff,0x8db3cb]:kind==='ground'?[0x50371d,0x634936,0x94714d]:
      kind==='metal'?[0xb3b6b1,0x3c4749]:[0x646363,0xb7af98,0x7d7771];
    for(let i=0;i<count*scale;i++) {
      const e=chips.emit(kind,p,between(.31,leaf?.94:.65),paint[i%paint.length],between(.008,.025));
      e.width=leaf?e.size*1.55:e.size;
      e.length=wood?between(.024,.105):leaf?e.size*2.7:e.size*between(.95,1.95);
      e.depth=e.size*(leaf?.13:wood?.48:.93);
      e.spin=between(-21,21);
      e.angle=turn();
      kick(e,n,between(.4,leaf?1.7:3.85),leaf?1.93:3.8);
      e.v.y+=leaf?.5:1.04;
    }
  }

  function mist(p,n,kind,color,amount,size) {
    for(let i=0;i<amount*scale;i++) {
      const e=motes.emit(kind,p,between(.24,.59),color,size*between(.68,1.25));
      kick(e,n,between(.28,1.28),1.16);
      e.v.y+=.36;
      e.angle=turn();
    }
  }

  function splash(p,n) {
    // Let the same water shader that carries footfalls refract the glint.
    // A foamy crest also reads on the small pools without that shader.
    const {x,y,z}=p;
    world.contacts?.fall({},{x,y:y+.68,z},x,y-.68,z,.44);
    marks.emit('wave',p,1.03,0xe9ffff,.92).n.copy(n);
    marks.emit('froth',p,.5,0xdfffff,.38).n.copy(n);
    for(let i=0;i<10*scale;i++) {
      const e=motes.emit('jet',p,between(.19,.39),0xe8ffff,between(.062,.13));
      kick(e,n,between(2.85,5.73),1.76);
      e.n.copy(n);
    }
    for(let i=0;i<32*scale;i++) {
      const e=motes.emit('drop',p,between(.28,.65),0xcbf9ff,between(.005,.017));
      kick(e,n,between(1.64,5.52),2.71);
      e.n.copy(n);
    }
    mist(p,n,'mist',0xd6f6ff,5,.43);
  }

  function sparks(p,n,kind) {
    const magic=kind==='magic', ice=kind==='ice', plate=kind==='armor';
    const glow=motes.emit('glow',p,magic?.23:.105,magic?0x5feaff:0xffe6bf,plate?.41:.62);
    glow.p.addScaledVector(n,.068);
    for(let i=0;i<(plate?14:ice?8:23)*scale;i++) {
      const e=motes.emit('spark',p,between(.092,magic?.58:.27),magic||ice?0x89e8ff:0xffb258,between(.005,.016));
      kick(e,n,between(1,plate?3.5:5.1),plate?5.3:8);
      e.v.y+=1.36;
      e.cool=magic||ice;
    }
  }

  function hit(point,normal,material) {
    const n=toward.copy(normal).normalize();
    const contact=material==='metal'?panel(point,n):point;
    const p=center.copy(contact).addScaledVector(n,.009);
    axes(n);
    if(material==='water') { splash(p,n);return; }
    if(material==='magic' || material==='armor' || material==='metal' || material==='ice') sparks(p,n,material);
    if(material==='magic') {
      marks.emit('pulse',p,.58,0x83efff,.74).n.copy(n);
      return;
    }
    if(material==='armor') return;
    const wood=material==='wood', metal=material==='metal', snow=material==='snow';
    const mark=marks.emit(wood?'splinter':'pit',p,between(16,26),wood?0xe5c9a8:metal?0xc0c7ca:0xa59b8c,wood?.081:metal?.057:.093);
    mark.n.copy(n);
    mark.angle=wood?between(-.14,.14):turn();
    scatter(p,n,material,wood?22:metal?6:snow?20:14);
    const dust=wood?0xd4ac78:metal?0x9ca6a8:material==='ground'?0x9b7958:snow||material==='ice'?0xf1fbff:0xbab3a4;
    mist(p,n,'dust',dust,metal?3:7,metal?.29:.46);
  }

  function tracer(from,to,enemyFire=false) {
    const length=mid.subVectors(to,from).length();
    if(length<.1) return;
    const e=rounds.emit('round',from,enemyFire?.118:.088,enemyFire?0xff9951:0xffe2aa,length);
    e.v.copy(mid).normalize();
    e.enemy=enemyFire;
    const cut=leaves(from,to);
    if(cut) {
      axes(e.v);
      scatter(cut,e.v,'leaf',6);
    }
  }

  function plane(batch,brush,p,c,alpha,width,height,angle=0) {
    right.copy(side).multiplyScalar(cos(angle)).addScaledVector(lift,sin(angle)).multiplyScalar(width);
    vertical.copy(lift).multiplyScalar(cos(angle)).addScaledVector(side,-sin(angle)).multiplyScalar(height);
    batch.quad(brush,p,right,vertical,c,alpha);
  }

  function streak(batch,brush,p,vector,length,radius,color,alpha) {
    vertical.copy(vector).multiplyScalar(length*.5);
    mid.copy(p).sub(vertical);
    toward.subVectors(camera.position,mid);
    right.crossVectors(vector,toward).normalize().multiplyScalar(radius);
    batch.quad(brush,mid,right,vertical,color,alpha);
  }

  function update(dt) {
    shards.count=0;
    for(const e of marks.entries) if(e.age<e.life) {
      const {type,p,n,size,color}=e,k=e.age/e.life;
      axes(n);
      if(type==='wave' || type==='pulse' || type==='froth') {
        const r=.075+size*k*(2-k);
        plane(type==='pulse'?light:smoke,type==='froth'?FOAM:RING,p,color,1-k,r,r);
      } else {
        const split=type==='splinter';
        plane(smoke,split?BARK:PIT,p,color,min(1,(1-k)*6),size,size*(split?1.69:1),e.angle);
      }
      e.age+=dt;
    }

    for(const e of chips.entries) if(e.age<e.life) {
      const t=e.age+.013,k=e.age/e.life,leaf=e.type==='leaf';
      const drag=leaf?4:2.6;
      dummy.position.copy(e.p).addScaledVector(e.v,(1-exp(-drag*t))/drag);
      dummy.position.y-=(leaf?1.43:5.8)*t*t;
      dummy.rotation.set(e.spin*t,e.angle+t*14,e.angle+t*e.spin);
      dummy.scale.set(e.width,e.length,e.depth).multiplyScalar(min(1,(1-k)*3.1));
      dummy.updateMatrix();
      shards.setMatrixAt(shards.count,dummy.matrix);
      shards.setColorAt(shards.count++,e.color);
      e.age+=dt;
    }
    shards.visible=shards.count>0;
    if(shards.visible) shards.instanceMatrix.needsUpdate=shards.instanceColor.needsUpdate=true;

    side.set(1,0,0).applyQuaternion(camera.quaternion);
    lift.copy(up).applyQuaternion(camera.quaternion);
    for(const e of motes.entries) if(e.age<e.life) {
      const {type,size,color}=e,t=e.age+.014,k=e.age/e.life,alpha=1-k;
      center.copy(e.p).addScaledVector(e.v,t);
      if(type==='glow') {
        plane(light,GLOW,center,color,alpha,size,size);
      } else if(type==='dust' || type==='mist') {
        const r=size*(.35+1.3*Math.sqrt(k));
        plane(smoke,DUST,center,color,alpha*.45,r,r,e.angle+k);
      } else {
        const spark=type==='spark', g=spark?6:9.4;
        center.y-=g*t*t;
        motion.copy(e.v);
        motion.y-=2*g*t;
        // A tight core, lengthening as it leaves the point of contact.
        if(!spark && motion.subVectors(center,e.p).dot(e.n)<=0) {
          e.life=0;
          continue;
        }
        if(type==='jet') streak(smoke,SPRAY,center,motion,1,size*(1+k),color,alpha);
        else if(spark) {
          tint.copy(e.cool?blue:white).lerp(color,min(1,k*2.4));
          streak(light,STREAK,center,motion,min(t,.034)*alpha,size*2.7,tint,alpha);
          plane(light,GLOW,center,tint,alpha*.55,size*4,size*4);
        } else {
          motion.copy(e.v);
          motion.y-=2*g*t;
          streak(smoke,STREAK,center,motion,.012,size*1.6,color,alpha);
          plane(light,GLOW,center,color,.74*alpha,size*2.6,size*2.6);
        }
      }
      e.age+=dt;
    }
    for(const e of rounds.entries) if(e.age<e.life) {
      const k=e.age/e.life, u=min(1,.41+1.02*k);
      // Stop an incoming streak short of the near plane, where its width
      // would otherwise expand across the whole screen.
      const front=e.enemy?min(e.size*u,max(.05,camera.position.distanceTo(e.p)-1.12)):e.size*u;
      center.copy(e.p).addScaledVector(e.v,front);
      const span=min(front*.82,7.6,e.size*(.34+.16*k));
      streak(light,STREAK,center,e.v,span,e.enemy?.041:.013,e.color,(1-k)*.9);
      const r=e.enemy?.096:.041;
      plane(light,GLOW,center,e.color,(1-k)*.84,r,r);
      e.age+=dt;
    }
    smoke.flush();
    light.flush();
  }

  function reset() {
    for(const pool of [chips,motes,marks,rounds]) pool.clear();
    update(0);
  }
  function dispose() {
    root.removeFromParent();
    for(const mesh of root.children) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    shards.dispose();
    map.dispose();
  }
  return {trace,hit,tracer,update,reset,dispose};
}
