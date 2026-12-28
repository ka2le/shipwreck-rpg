import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rand, place, TAU, smooth } from '../valley-01/util.js';
import { instances } from './crown.js';

// One fruit with five lobes, shaded shoulders, a dark calyx and a curved stalk.
// Keep the centre at the origin on the grass and the stem tip there in the tree.
export function apple(hanging) {
  const shape=new T.SphereGeometry(1,14,10);
  const p=shape.attributes.position;
  const rind=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    const lobe=Math.sin(Math.atan2(z,x)*5);
    const d=1+.13*y+.049*lobe;
    p.setXYZ(i,x*d,y-.275*y**9+.044*lobe*(1-y*y),z*d);
    const blush=.44+.5*x+.22*y;
    const c=(.86-.73*Math.abs(y)**11)*(.84+.19*y);
    rind.push(c,c*(.027+.48*blush**2+.32*Math.max(y,0)**3),.028*c);
  }
  shape.setAttribute('color',new T.Float32BufferAttribute(rind,3));
  shape.computeVertexNormals();
  const stalk=new T.CylinderGeometry(.047,.059,1.42,5,3).translate(0,1.35,0);
  const q=stalk.attributes.position, color=[];
  for(let i=0;i<q.count;i++){
    q.setX(i,q.getX(i)+Math.sin((q.getY(i)-.64)*2.21)*.14);
    color.push(.15,.077,.014);
  }
  stalk.setAttribute('color',new T.Float32BufferAttribute(color,3));
  const result=mergeGeometries([shape,stalk]);
  return hanging?result.translate(0,-2.05,0):result;
}

export function orchardFruit(tree,spurs,season) {
  const rand=Rand(710);
  const fruit=[],ice=[],colors=[];
  for(const p of spurs){
    if(rand()<.43 || p.y<4.2) {
      const r=rand.range(.057,.092);
      fruit.push(place(p.x,p.y,p.z,rand()*TAU,r,null,0,r*1.52,r));
      colors.push(new T.Color().setRGB(rand.range(.86,1.27),rand.range(.47,2.1),rand.range(.3,.72)));
    }
    const length=rand.range(.118,.68);
    for(let i=0;i<(length>.39?3:1);i++){
      const d=i*rand.range(.009,.013), r=rand.range(.012,.033);
      ice.push(place(p.x+d,p.y,p.z+d,rand()*TAU,r,null,0,length/(1+i*.7),r));
    }
  }

  function pendants(name,shape,list,material) {
    const size={value:0};
    material.customProgramCacheKey=()=>name;
    material.onBeforeCompile=shader=>{
      shader.uniforms.growth=size;
      shader.vertexShader='uniform float growth;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n transformed*=growth;');
    };
    const mesh=instances(tree,name,shape,material,list);
    return { mesh, grow(value){ size.value=value; mesh.visible=value>.01; } };
  }
  const apples=pendants('oak-apples',apple(true),fruit,
    new T.MeshStandardMaterial({roughness:.31,vertexColors:true,emissive:0x380d03}));
  colors.forEach((v,i)=>apples.mesh.setColorAt(i,v));
  const shards=new T.CylinderGeometry(1,.057,1,6,2).translate(0,-.5,0);
  const pos=shards.attributes.position, frost=[];
  for(let i=0;i<pos.count;i++) {
    const side=pos.getX(i);
    const t=-pos.getY(i), d=1-.39*Math.sin(t*Math.PI);
    pos.setXYZ(i,side*d-.24*t*t,-t,pos.getZ(i)*d);
    frost.push(.56+.31*side,.78+.18*side,1);
  }
  shards.setAttribute('color',new T.Float32BufferAttribute(frost,3));
  const icicles=pendants('oak-ice',shards,ice,
    new T.MeshStandardMaterial({roughness:.15,flatShading:true,vertexColors:true,emissive:0x5f8195}));
  return ({y:summer,z:fall,w:winter})=>{
    apples.grow(smooth(.19,.87,summer+.18*fall));
    icicles.grow(smooth(.16,.88,winter));
  };
}
