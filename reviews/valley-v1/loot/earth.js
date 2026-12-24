import * as T from 'three';
import { Rand, smooth, TAU } from '../../../prototypes/valley-01/util.js';

function grit() {
  const pixels = new Uint8Array(128*128*4);
  const random = Rand(791);
  for(let i=0;i<pixels.length;i+=4) {
    const grain = 72+183*random();
    pixels[i] = pixels[i+1] = pixels[i+2] = grain;
    pixels[i+3] = 255;
  }
  const map = new T.DataTexture(pixels,128,128);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = map.needsUpdate = true;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  return map;
}

// Soil kicked up around the diving shoulders. A dark centre hides the
// join to the unbroken forest floor. Sink the outer ring into the bank.
function earth(map) {
  const random = Rand(935), ring = 52, rows = 18;
  const pos = [], uv = [], colors = [], indices = [], c = new T.Color();
  for(let i=0;i<=rows;i++) for(let j=0;j<ring;j++) {
    const a = TAU*j/ring;
    const r = i/rows;
    const peak = Math.exp(-(((r-.54)/.16)**2));
    const jitter = 1+.08*Math.sin(a*7)+.09*Math.sin(a*5+2);
    const x = r*Math.sin(a)*.71*jitter, z = r*Math.cos(a)*.69*jitter;
    const height = .018+.108*peak+random.range(-.025,.023)-.16*smooth(.67,1,r);
    pos.push(x,height,z);
    uv.push(x*1.95,z*1.95+height);
    c.setHex(0x61482e).multiplyScalar((.08+.92*smooth(.21,.57,r))*random.range(.39,1.37));
    colors.push(c.r,c.g,c.b);
    if(!i) continue;
    const b = i*ring+j, d = i*ring+(j+1)%ring;
    indices.push(b-ring,b,d, b-ring,d,d-ring);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,map}));
}

export function burrow(root) {
  const map = grit();
  const patch = new T.Group(), mound = earth(map);
  const clods = new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial({map}),52);
  clods.frustumCulled = false;
  mound.receiveShadow = clods.receiveShadow = true;
  patch.add(mound,clods);
  root.add(patch);
  const random = Rand(258), o = new T.Object3D();
  const pieces = Array.from({length:clods.count},(_,i)=>{
    clods.setColorAt(i,new T.Color(0x765838).multiplyScalar(random.range(.43,1.3)));
    const a = TAU*i/clods.count;
    return {x:Math.cos(a),z:Math.sin(a),distance:random.range(.29,.49),
      size:random.range(.018,.075),speed:random.range(.75,2.1),delay:random.range(0,.15)};
  });
  return m=>{
    patch.visible = !!m;
    if(!m) return;
    patch.quaternion.copy(m.rotation);
    patch.position.set(m.x,m.y,m.z);
    patch.translateZ(-.22);
    const close = m.phase==='burrow' ? m.age : 0;
    const rise = smooth(0,.23,m.life)*(1-smooth(.39,.79,close));
    patch.position.y -= .24*(1-rise);
    if(m.life>.82 && !close) return;
    for(let i=0;i<pieces.length;i++) {
      const {x,z,distance,size,speed,delay} = pieces[i];
      const t = Math.max(0,(close ? close-.12 : m.life)-delay);
      const fly = Math.min(1,t*5/speed);
      const radius = close ? distance+.16*fly : distance*(.52+.48*fly);
      const soil = .115*(1-smooth(.39,.55,radius));
      o.position.set(x*radius,soil+Math.max(0,t*(speed-5*t)),z*radius);
      o.scale.set(size,.7*size,size*1.31);
      o.rotation.set(i+.55*fly,i*.2+fly,fly*3);
      o.updateMatrix();
      clods.setMatrixAt(i,o.matrix);
    }
    clods.instanceMatrix.needsUpdate = true;
  };
}
