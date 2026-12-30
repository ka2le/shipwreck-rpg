import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { canvasMap } from './rifle/finish.js';

// Keep reflections local to issued equipment. The valley illuminates its own
// trees, water and landmarks, including the second view through a portal.
export function arsenal(renderer) {
  const gen=new T.PMREMGenerator(renderer), room=new RoomEnvironment();
  const map=gen.fromScene(room,.03);
  gen.dispose();
  room.dispose();
  function polish(root) {
    root.traverse(o=>{
      for(const m of Array.isArray(o.material)?o.material:[o.material]) {
        if(!m?.isMeshStandardMaterial || m.envMap) continue;
        m.envMap=map.texture;
        m.envMapIntensity=.43;
      }
    });
  }
  return {polish,dispose:()=>map.dispose()};
}

const paint={
  black:0x1c2429, alloy:0x63737a, ceramic:0x939c92, steel:0xaab5b7,
  enamel:0xf36024, shadow:0x343d3a, cases:0x485448, stripe:0xffe6a8
};

// The same finish wraps the equipment cases and the galvanized uprights.
// Scuffs along the folded corners expose lighter metal underneath.
function enamel() {
  let seed=615;
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  return canvasMap(512,512,c=>{
    const grain=c.createImageData(512,512);
    for(let i=0;i<grain.data.length;i+=4) {
      const shade=175+rand()*74;
      grain.data.set([shade,shade,shade,255],i);
    }
    c.putImageData(grain,0,0);
    const wash=c.createLinearGradient(0,0,0,512);
    wash.addColorStop(0,'#0006');
    wash.addColorStop(.08,'#0000');
    wash.addColorStop(.67,'#0000');
    wash.addColorStop(1,'#291c1688');
    c.fillStyle=wash;
    c.fillRect(0,0,512,512);
    for(let i=0;i<830;i++) {
      const x=rand()*512,y=rand()*512;
      c.fillStyle=rand()<.52?'#18120c41':'#ffffff21';
      c.fillRect(x,y,rand()*3,rand()*22);
    }
    for(let i=0;i<4;i++) {
      c.rotate(Math.PI*.5);
      c.translate(0,-512);
      for(let j=0;j<175;j++) {
        c.fillStyle=rand()<.54?'#251f1a61':'#ffffff66';
        c.fillRect(rand()*512,3+rand()**3*29,rand()*26,rand()*3.5);
      }
    }
  });
}

export function buildPost(scene,finish) {
  // All of the seams, handles, ribs and fasteners are instances within a
  // handful of batches. Refill them when the next checkpoint opens.
  const metal=new T.MeshStandardMaterial({metalness:.44,roughness:.39,map:enamel()});
  const lamp=new T.MeshBasicMaterial({color:0xff431b,toneMapped:false});
  const group=new T.Group();
  group.name='stormline-cover';
  scene.add(group);
  const batch=(geometry,n,mat=metal)=>{
    const mesh=new T.InstancedMesh(geometry,mat,n);
    mesh.castShadow=mesh.receiveShadow=mat===metal;
    mesh.count=0;
    group.add(mesh);
    return mesh;
  };
  const armour=batch(new RoundedBoxGeometry(1,1,1,1,.05),384);
  const parts=batch(new T.BoxGeometry(),2048);
  const pins=batch(new T.CylinderGeometry(.5,.5,1,8),768);
  const lights=batch(new T.BoxGeometry(),96,lamp);
  const dummy=new T.Object3D(), color=new T.Color();
  function form(mesh,shade,x,y,z,w,h,d,twist=0,rx=0) {
    dummy.position.set(x,y,z);
    dummy.rotation.set(rx,0,twist);
    dummy.scale.set(w,h,d);
    dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count,dummy.matrix);
    if(mesh!==lights) mesh.setColorAt(mesh.count,color.setHex(paint[shade]));
    mesh.count++;
  }
  function crate({x,y,z,w,h,d},index) {
    const top=y+h, stack=h>1.6 ? 2 : 1;
    const plate=index%3 ? 'cases' : 'ceramic';
    for(let i=0;i<stack;i++) {
      const centre=y+h*(i+.5)/stack, s=h/stack;
      form(armour,'shadow',x,centre,z,w-.08,s-.01,d-.06);
      form(armour,plate,x,centre,z,w-.032,s-.16,d);
      for(const sign of [-1,1]) {
        form(armour,'black',x,centre+sign*(s*.5-.065),z,w,.095,d+.015);
        const face=z+sign*d*.5;
        form(armour,'shadow',x,centre,face,w*.54,s*.48,.017);
        form(armour,plate,x,centre,face+.015*sign,w*.52,s*.42,.019);
        for(const t of [-1,1]) {
          form(parts,'shadow',x+t*w*.173,centre,face+.032*sign,w*.068,s*.32,.027);
          form(armour,'alloy',x+t*w*.173,centre,face+.041*sign,w*.05,s*.299,.032);
          form(pins,'steel',x+t*w*.224,centre+s*.137,face+.027*sign,.032,.015,.032,0,Math.PI*.5);
        }
        form(parts,'black',x,centre+.04,face+.012*sign,w*.23,.092,.03);
        form(parts,'steel',x,centre+.065,face+.035*sign,w*.16,.033,.026);
        for(const t of [-1,1]) {
          const a=x+t*(w*.5-.145);
          form(armour,'alloy',a,centre,z,.16,s-.028,d+.055);
          form(parts,'black',a,centre+s*.26,face+.042*sign,.126,.177,.04);
          form(parts,'steel',a,centre+s*.27,face+.063*sign,.085,.095,.023);
          form(pins,'black',a,centre-s*.29,face+.033*sign,.062,.025,.062,0,Math.PI*.5);
          form(parts,'black',x+sign*w*.5,centre,z+t*d*.26,.044,s-.21,.06);
        }
        for(let l=0;l<4;l++) form(parts,'black',x+sign*w*.5,centre+.095-l*.06,z,.04,.031,d*.38);
        // Orange stencils mark the front and back edges of an emplacement.
        form(parts,'enamel',x,centre-s*.28,face+.014*sign,w*.56,.07,.019);
        for(let l=-1;l<=1;l++) form(parts,'stripe',x+.087*l,centre-s*.28,face+.027*sign,.045,.085,.015,-.4);
      }
    }
    for(const a of [-1,1]) {
      form(parts,'alloy',x+a*w*.31,top,z,.068,.04,d*.75);
      form(parts,'enamel',x+a*w*.37,top-.12,z,.17,.073,d+.068);
      form(armour,'shadow',x,top,z+a*d*.29,.49*w,.044,.08);
      form(armour,'black',x,top+.018,z+a*d*.29,.465*w,.02,.048);
      for(const t of [-1,1]) form(pins,'alloy',x+t*w*.41,top,z+a*d*.33,.064,.043,.064);
    }
  }
  function mast({x,y,z,h},side) {
    const base=y+h;
    form(armour,'black',x,base+.14,z,.44,.28,.46);
    form(pins,'alloy',x,base+1.57,z,.105,2.95,.105);
    form(pins,'black',x,base+3.09,z,.064,1.66,.064);
    form(pins,'black',x,base+4.18,z,.02,1.4,.02);
    for(const offset of [.42,1.83,2.26,3.8]) form(pins,'steel',x,base+offset,z,.125,.095,.125);
    form(armour,'alloy',x,base+3.13,z,.16,1.03,.22);
    for(let k=0;k<6;k++) form(lights,null,x,base+2.78+k*.14,z,.19,.115,.24);
    form(parts,'black',x,base+3.69,z,.26,.06,.29);
    form(parts,'black',x,base+2.57,z,.26,.06,.29);
    form(parts,'black',x+side*.36,base+2.18,z,.82,.078,.102);
    form(parts,'enamel',x+side*.405,base+1.7,z,.54,.91,.03);
    form(parts,'shadow',x+side*.405,base+2.12,z,.54,.057,.044);
    for(const i of [-1,1]) for(const h of [1.84,1.67])
      form(parts,'stripe',x+side*.405+i*.102,base+h,z,.256,.068,.045,i*.55);
  }
  finish.polish(group);
  return {
    place(cover) {
      for(const mesh of group.children) mesh.count=0;
      cover.forEach(crate);
      const posts=cover.slice(2).filter(b=>b.h>1.75);
      posts.slice(0,2).forEach((box,i)=>mast(box,i?1:-1));
      for(const mesh of group.children) {
        mesh.instanceMatrix.needsUpdate=true;
        if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
        mesh.computeBoundingSphere();
      }
    },
    signal(clear) { lamp.color.setHex(clear?0x56ffdc:0xff5420); }
  };
}
