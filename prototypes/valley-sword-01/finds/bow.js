// The Storm emerald. When the great ship came down its bow broke off and stayed whole, and in the very tip of it the
// storm is still at work. Violet light runs along the ribs and out between the planks. The way in is over the side
// that lies lowest, and then up the planks toward the stem.
import * as T from 'three';
import { BOW, bowFloor, bowMatrix, cheek } from '../environment/valley/hull.js';
import { jewel } from './jewel.js';
import { arcs, halo, motes } from './light.js';

const { abs, exp, hypot, max, min, sin }=Math;
const V=(x,y,z)=>new T.Vector3(x,y,z);

// Light on planks and ribs: a skin just inside them that brightens whatever is drawn behind it.
function lit(matrix,from,uniforms) {
  const skins=[bowFloor(matrix,{ out:-.24,from:1.2,to:9.5,low:1.8,high:0,rows:26,cols:16 }),bowFloor(matrix,{ out:-.24,from:1.2,to:9.5,low:0,high:1.8,rows:26,cols:16 })];
  const pos=[], k=[], index=[];
  for(const g of skins) {
    const base=pos.length/3, P=g.attributes.position;
    for(let i=0;i<P.count;i++) {
      const d2=(P.getX(i)-from.x)**2+(P.getY(i)-from.y)**2+(P.getZ(i)-from.z)**2;
      pos.push(P.getX(i),P.getY(i),P.getZ(i));
      k.push(min(.85,1.25/(.45+d2))*max(0,1-d2/42));
    }
    for(const i of g.index.array) index.push(base+i);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('aK',new T.Float32BufferAttribute(k,1));
  g.setIndex(index);
  const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.CustomBlending,blendSrc:T.DstColorFactor,blendDst:T.OneFactor,
    vertexShader:'attribute float aK; varying float v; void main() { v=aK; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader:'uniform vec3 uColour; uniform float uK; varying float v; void main() { gl_FragColor=vec4(uColour*v*uK,1.); }'}));
  mesh.name='storm-light'; mesh.renderOrder=18;
  return mesh;
}

export function bow({ scene, sword, height, quality }) {
  const matrix=bowMatrix(height(BOW.x,BOW.z)), seat=cheek(8.75,-1,.62).applyMatrix4(matrix).add(V(-.35,.62,-.1));
  const group=new T.Group(), light={ uColour:{value:new T.Color(0x9a55ff)},uK:{value:1} };
  group.name='storm-bow';
  const gem=jewel('ward',{size:.3,shine:1.9,strength:.6});
  gem.group.position.copy(seat);
  const shine=halo(0x7a3cff,4.6,.22), glitter=motes({count:quality==='phone' ? 16 : 30,radius:1.5,height:2.6,rise:.1,size:.018,colour:0xd2a8ff,swirl:1.1});
  shine.position.copy(seat);
  glitter.points.position.copy(seat).add(V(-.5,-1.5,0));
  const bolts=arcs(quality==='phone' ? 2 : 3,0xc79bff);
  // Where the lightning lands: on ribs and planks round about.
  const ribs=[];
  for(const w of [6.8,8.5]) for(const side of [-1,1]) for(const f of [.35,.8,1.25,1.6]) ribs.push(cheek(w,side,f).applyMatrix4(matrix));
  group.add(lit(matrix,seat,light),gem.group,shine,glitter.points,bolts.mesh);
  scene.add(group);

  let clock=0, next=.4, flash=0, taken=false, k=1;
  return {
    id:'ward', x:seat.x, y:seat.y-1.2, z:seat.z, reach:210, group, call:1,
    near(p) {
      const dx=seat.x-p.x, dz=seat.z-p.z, d=hypot(dx,dz);
      return d<1.75 && abs(seat.y-p.y)<1.7 && (d<.6 || (-sin(p.yaw)*dx-Math.cos(p.yaw)*dz)/d>.3);
    },
    take() { taken=true; flash=1.4; sword.set('ward',gem.from()); },
    set(gone) { taken=gone; k=gone ? 0 : 1; flash=0; bolts.clear(); },
    update(dt,{ d }) {
      clock+=dt;
      k+=((taken ? 0 : 1)-k)*(1-exp(-1.6*dt));
      flash*=exp(-7*dt);
      next-=dt;
      if(next<0 && dt>0 && k>.3) {
        next=Math.random()<.4 ? .09 : .5+Math.random()*1.5;
        flash=max(flash,.6+Math.random()*.7);
        if(d<70) for(let i=0;i<bolts.count;i++) if(Math.random()<.7) bolts.strike(gem.from().at,ribs[Math.floor(Math.random()*ribs.length)]);
        if(d<20) sword.sound('crackle',seat,min(1,1.25-d/20));
      }
      const beat=.62+.12*sin(clock*2.7)+.08*sin(clock*7.1);
      light.uK.value=k*(beat+flash*1.8)*2.6;
      shine.material.opacity=k*(.13+.05*sin(clock*2.7)+flash*.3);
      glitter.uniforms.uTime.value=clock; glitter.uniforms.uK.value=k;
      bolts.update(dt);
      gem.update(dt,taken ? 0 : 1);
    }
  };
}
