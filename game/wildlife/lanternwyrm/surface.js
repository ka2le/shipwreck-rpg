import {
  Bone, Color, MeshStandardMaterial, Skeleton, SkinnedMesh, Sphere, SRGBColorSpace, TextureLoader,
  Uint16BufferAttribute, Vector3
} from 'three';
import {Geo,sweep,TAU} from '../../../prototypes/valley-01/util.js';

export function surfaces(phone) {
  const queue=[];
  function layer(url,srgb) {
    if(typeof document==='undefined') return null;
    let finish;
    queue.push(new Promise(resolve=>{finish=resolve;}));
    const texture=new TextureLoader().load(url.href,loaded,undefined,finish);
    texture.flipY=false;
    texture.anisotropy=phone?1:4;
    if(srgb) texture.colorSpace=SRGBColorSpace;
    async function loaded(map) {
      if(phone && globalThis.createImageBitmap) {
        const bitmap=await createImageBitmap(map.image,{
          resizeWidth:map.image.width/2,resizeHeight:map.image.height/2,
          colorSpaceConversion:'none',premultiplyAlpha:'none'
        }).catch(()=>map.image);
        // Full world can render a frame during the asynchronous resize.
        // Drop its immutable allocation before replacing the dimensions.
        map.dispose();
        map.image=bitmap;
        map.needsUpdate=true;
      }
      finish();
    }
    return texture;
  }
  const map=layer(new URL('./coat.webp',import.meta.url),true);
  const normalMap=layer(new URL('./normal.webp',import.meta.url),false);
  const honey=layer(new URL('./honey.webp',import.meta.url),true);
  const skin=new MeshStandardMaterial({
    name:'Charcoal scales',vertexColors:true,map,normalMap,roughness:.48,metalness:.065
  });
  return {skin,honey,ready:Promise.all(queue)};
}

export const paint=(a,b,t=0,k=1)=>new Color(a).lerp(new Color(b??a),t).multiplyScalar(k).toArray();
export const smoothUV=[.455,.956];
export const hideUV=(u,v)=>[.004+.992*u,.005+.49*v];
export const hornUV=(u,v)=>[.01+.39*u,.51+.48*v];

// The loops grow along the length of a limb or plate. Keep a second UV
// at the seam while sharing normals around the entire section.
export function form(g,rows,sides,section,closed=true) {
  const p=[],uv=[],extra=[];
  const width=closed?sides+1:sides;
  for(let i=0;i<rows;i++) for(let j=0;j<width;j++) {
    const u=j/(width-1);
    const [x,y,z,tint,map=smoothUV,joint]=section(i/(rows-1),TAU*u,u,i);
    if(j<sides) p.push(x,y,z);
    uv.push(map);
    extra.push(g.bindAt?g.bindAt(tint,joint):[tint]);
  }
  g.surface(rows,sides,p,closed,(i,j)=>uv[i*width+j],(i,j)=>extra[i*width+j]);
}

export class Hide extends Geo {
  constructor(phone) {
    super({color:3,skinIndex:4,skinWeight:4});
    this.bones=[];
    this.phone=phone;
  }
  joint(name,z=0) {
    const bone=new Bone();
    bone.name=name;
    bone.position.z=z;
    this.bones.push(bone);
    return this.bones.length-1;
  }
  bindAt(tint,i) {
    const first=Math.floor(i),k=i-first;
    return [tint,[first,Math.ceil(i),0,0],[1-k,k,0,0]];
  }
  strand(index,path,color,n=6,uv=()=>smoothUV) {
    sweep(this,path.map(([x,y,z])=>new Vector3(x,y,z)),
      t=>path[Math.round(t*(path.length-1))][3],n,uv,
      t=>this.bindAt(typeof color==='function'?color(t):paint(color),index));
  }
  mesh(material) {
    const geo=this.build();
    geo.setAttribute('skinIndex',new Uint16BufferAttribute(geo.attributes.skinIndex.array,4));
    // Posing retains the joints, never the temporary JS vertex arrays.
    this.p=this.n=this.u=this.i=this.x=null;
    const skin=new SkinnedMesh(geo,material);
    skin.name='Lantern Wyrm';
    skin.add(...this.bones);
    skin.bind(new Skeleton(this.bones));
    skin.boundingSphere=new Sphere(new Vector3(0,.35,0),2.85);
    return skin;
  }
}
