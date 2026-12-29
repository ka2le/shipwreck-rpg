import {
  BufferGeometry,DataTexture,DoubleSide,Float32BufferAttribute,LinearFilter,LinearMipmapLinearFilter,
  Matrix4,Mesh,MeshLambertMaterial,SRGBColorSpace,Vector3
} from 'three';
import {Noise,Rand,smooth} from '../../../valley-01/util.js';
import {GALE,DODGE_HEAD} from '../../environment/leaf.js';
import {BEND} from '../../environment/valley/forest.js';

const {sin,cos,hypot,abs,max,atan2}=Math;

// Two rows of grinding teeth, with the longer strokes of the inner hooks
// running along the grain. Leave islands of old bark between the bites.
function wound() {
  const size=256, pixels=new Uint8ClampedArray(size*size*4), random=Rand(55104);
  const {n2}=Noise(11453);
  for(let i=0;i<size;i++) for(let j=0;j<size;j++) {
    const y=2*i/size-1,x=2*j/size-1;
    const grain=x+.045*n2(x*2,y*3)+.014*n2(x*9,y*7);
    const fibre=n2(104*grain,7*y)+.73*n2(45*grain,4*y)+.55*n2(20*grain,2*y);
    const u=grain+.05*n2(x*3,y*20);
    const shape=max(
      1-hypot((u+.3)*2.2,(y+.16)*2.78),
      1-hypot((u-.16)*1.98,(y-.26)*3.2),
      .95-hypot((u-.19)*2.01,(y+.16)*2.38));
    const tear=shape+(.14+.46*abs(y))*fibre+.085*random.gauss();
    if(tear<0 || abs(y)>.95 || abs(x)>.96) continue;
    const g=n2(grain*17,y*4), groove=n2(grain*7,49*y-5*x*x+2*g);
    const gouge=sin(24*grain+1.68*n2(3*x,4*y)+.2*fibre);
    const raw=smooth(.03,.46,tear);
    const light=1+.18*fibre+random.gauss()*.1+.28*g-.49*max(gouge,0)**10+.26*groove;
    const k=4*(i*size+j);
    pixels[k]=(92+128*raw)*light;
    pixels[k+1]=(39+112*raw)*light;
    pixels[k+2]=(14+59*raw)*light;
    pixels[k+3]=255;
  }
  const map=new DataTexture(new Uint8Array(pixels.buffer),size,size);
  map.colorSpace=SRGBColorSpace;
  map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

export function scars(shared) {
  const material=new MeshLambertMaterial({map:wound(),alphaTest:.47,side:DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  // Follow even the bend at the base of a tree during a gale.
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared);
    shader.vertexShader='uniform float uTime; attribute float tall;\n'+GALE+DODGE_HEAD+BEND+'\n'+
      shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.xz+=bendAway(modelMatrix[3].xz,tall);');
  };
  return material;
}

// Copy just the bark faces at the mouths' height. The instance slot may
// change on every step, so retain the planted transform, never the slot.
export function strip(tree,slot,yaw,material) {
  const {attributes:{position:p,aFoot},index}=tree.geometry;
  const matrix=new Matrix4(), point=new Vector3();
  tree.getMatrixAt(slot,matrix);
  const root=new Vector3().setFromMatrixPosition(matrix), e=matrix.elements;
  const random=Rand(Math.floor(root.x*1000));
  const width=random.range(.44,.62)*random.sign(), length=random.range(.76,1.05);
  const scale=hypot(e[0],e[2]), height=hypot(e[4],e[5],e[6]);
  const dx=aFoot.getX(slot),dz=aFoot.getY(slot);
  const pos=[],uv=[],tall=[],faces=[],seen=new Map();
  matrix.setPosition(0,0,0);
  function vertex(i) {
    if(seen.has(i)) return seen.get(i);
    const y=p.getY(i);
    point.fromBufferAttribute(p,i).applyMatrix4(matrix);
    const slope=(point.x*dx+point.z*dz)*(1-smooth(.17,1.3,y));
    const bearing=atan2(point.x-y*e[4],point.z-y*e[6])-yaw;
    const u=atan2(sin(bearing),cos(bearing))*scale*width;
    const j=pos.length/3;
    pos.push(point.x,point.y+slope,point.z);
    tall.push(y*height);
    uv.push(.5+u,.5+(point.y+slope-1.08)*length);
    seen.set(i,j);
    return j;
  }
  for(let i=0;i<(index?.count??p.count);i+=3) {
    const a=index ? index.getX(i) : i;
    if(p.getY(a)*e[5]>2.5) continue;
    const b=index ? index.getX(i+1) : i+1, c=index ? index.getX(i+2) : i+2;
    const j=vertex(a),k=vertex(b),l=vertex(c);
    // Drop the UV seam on the back of the trunk.
    const u=uv[2*j],v=uv[2*k],w=uv[2*l];
    if(max(u,v,w)-Math.min(u,v,w)<1 && Math.min(u,v,w)<1 && max(u,v,w)>0) faces.push(j,k,l);
  }
  // Fibres still attached at the top of a bite curl down off the wood.
  const n=uv.length/2;
  for(let i=0;i<6;i++) {
    const u=.29+random()*.42, v=.37+random()*.31;
    let best=.013,anchor;
    for(let k=0;k<n;k++) {
      const d=(uv[k*2]-u)**2+(uv[k*2+1]-v)**2;
      if(d<best) { best=d; anchor=k; }
    }
    if(anchor===undefined) continue;
    const a=atan2(pos[anchor*3],pos[anchor*3+2]);
    const len=random.range(.08,.27), width=random.range(.006,.021);
    for(let j=0;j<9;j++) {
      const t=j/8, out=len*(.47*t+.18*sin(2*t)), bend=width*(1-.5*t)*cos(3*t);
      for(const side of [-1,1]) {
        pos.push(pos[anchor*3]+sin(a)*out+cos(a)*bend*side,
          pos[anchor*3+1]-len*sin(t*1.95),pos[anchor*3+2]+cos(a)*out-sin(a)*bend*side);
        uv.push(.51+side*.025,.58-.12*t);
        tall.push(tall[anchor]-len*sin(t*1.95));
      }
      const k=pos.length/3-2;
      if(j) faces.push(k-2,k-1,k,k,k-1,k+1);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setAttribute('tall',new Float32BufferAttribute(tall,1));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const mesh=new Mesh(geometry,material);
  mesh.position.copy(root);
  mesh.receiveShadow=true;
  return mesh;
}
