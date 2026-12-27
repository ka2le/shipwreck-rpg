import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { kin } from '../leaf.js';
import { shoots } from './light.js';
import { inGrove } from '../../../living-grove-01/wildlife/index.js';
import { borrow } from '../../../../game/wildlife/pictures.js';
import frames from './models/frames.json';

const glb=new GLTFLoader();
export async function loadTree(id) {
  const url=['willow','oak','ash'].includes(id)
    ? new URL(`../../../treegen-02/models/${id}.glb`,import.meta.url)
    : new URL(`./models/${id}.glb`,import.meta.url);
  try {
    const {scene}=await glb.loadAsync(url.href);
    const wood=scene.getObjectByName('Bark'), leaves=scene.getObjectByName('Leaves');
    return {scene,wood,leaves};
  } catch(error) {
    throw Object.assign(new Error(String(error)),{model:id+' tree'});
  }
}

export function releaseTree({scene}) {
  scene.traverse(m=>{
    if(!m.isMesh)return;
    for(const t of [m.material.map,m.material.normalMap]) {
      t?.dispose();
      t?.image?.close?.();
    }
    m.geometry.dispose();
    m.material.dispose();
  });
}

async function texture(id,srgb=false) {
  const t=await new THREE.TextureLoader().loadAsync(new URL(`./models/${id}.webp`,import.meta.url).href);
  t.flipY=false;
  if(srgb)t.colorSpace=THREE.SRGBColorSpace;
  return t;
}

// Five small plants share the grove's contact field, the underwood's four
// portraits and the existing per-species batches. One draw includes every
// woody stem. A narrow strip of the atlas is reserved for its bark.
function sapling({leaves,wood},mats,reach) {
  const image=leaves.material.map.image, w=image.width, h=image.height;
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h+32;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(image,0,0);
  ctx.drawImage(wood.material.map.image,0,h,w,32);
  const bytes=new Uint8Array(ctx.getImageData(0,0,w,h+32).data.buffer);
  const map=new THREE.DataTexture(bytes,w,h+32);
  map.colorSpace=THREE.SRGBColorSpace;
  map.generateMipmaps=true;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  const g=new THREE.BufferGeometry(), indices=[], pos=[], normal=[], uv=[], fx=[], colors=[];
  for(const node of [wood,leaves]){
    const {position:p,normal:n,uv:t,uv1:wind,color}=node.geometry.attributes;
    const base=pos.length/3, high=node.geometry.boundingBox.max.y;
    for(let i=0;i<p.count;i++){
      const y=Math.max(0,p.getY(i)/high);
      pos.push(p.getX(i),p.getY(i),p.getZ(i));
      normal.push(n.getX(i),n.getY(i),n.getZ(i));
      colors.push(color.getX(i),color.getY(i),color.getZ(i));
      const u=t.getX(i), v=t.getY(i);
      if(wind){
        uv.push(u,v*h/(h+32));
        fx.push(.55*y+.45*wind.getX(i),wind.getY(i),.52+.48*y,0);
      }else{
        uv.push(u-Math.floor(u),(h+7+18*(v-Math.floor(v)))/(h+32));
        fx.push(.55*y,.45,.52+.48*y,0);
      }
    }
    for(const j of node.geometry.index.array)indices.push(j+base);
  }
  for(const [name,array,size] of [['position',pos,3],['normal',normal,3],['uv',uv,2],['aFx',fx,4],['color',colors,3]])
    g.setAttribute(name,new THREE.Float32BufferAttribute(array,size));
  g.setIndex(indices); g.computeBoundingSphere();
  const material=kin(mats.leaf,{map,alphaTest:.36,fade:[reach*.69,reach,2],field:.55,
    wind:[.096,.67,.031,.009],tintA:[.94,.88,.62],tintB:[1.36,1.12,.8],amb:1.55});
  material.vertexColors=true;
  return {geometry:g,material};
}

// Never load a distant species GLB for its picture. Only the small plants,
// branch sprays and the coast's permanent landmark accompany every start.
export async function nursery(Q) {
  const small={beechling:'beech',hazel:'hazel',spruce:'spruce',dogwood:'dogwood',bilberry:'whortleberry'};
  const names=[...Object.keys(small),'grove','pendant','elder'];
  const light=Q.name==='phone' ? '-light' : '';
  const [colour,relief,far,bark,...models]=await Promise.all([
    texture('crowns'+light,true),texture('shading'+light),texture('vista',true),texture('grain'),...names.map(loadTree)
  ]);
  bark.wrapS=bark.wrapT=THREE.RepeatWrapping;
  bark.anisotropy=Math.min(4,Q.aniso);
  const files=Object.fromEntries(names.map((id,i)=>[id,models[i]])), variants=[];
  const wildlife=new Map();
  return {
    far,bark,files,plates:{frames:Object.values(frames),colour,relief},
    grow(mats,flora) {
      for(const [id,name] of Object.entries(small)){
        const tree=files[id];
        const bush=id==='dogwood'||id==='bilberry';
        const reach=(bush?31:38)*(Q.name==='phone'?.73:Q.name==='high'?1.31:1);
        const portrait=(bush?18:22)*(Q.name==='phone'?.73:Q.name==='high'?1.95:1);
        const variant=sapling(tree,mats,reach);
        variants.push(variant);
        flora[name]={reach,portrait,cell:21,cast:Q.name!=='phone',variants:[variant]};
        releaseTree(tree);
        delete files[id];
      }
    },
    branch(i,shared) {
      const m=files[i?'pendant':'grove'].leaves;
      return {geometry:m.geometry,material:shoots(m,shared,0,true)};
    },
    elder(parent,position,shared) {
      const {wood,leaves}=files.elder;
      wood.position.copy(position);
      wood.castShadow=wood.receiveShadow=true;
      wood.material.side=THREE.FrontSide;
      wood.name='elder-upper-limbs';
      inGrove(wood.material,shared,{value:1});
      const crown=new THREE.InstancedMesh(leaves.geometry,shoots(leaves,shared,0,true),1);
      crown.name='elder-crown';
      crown.setMatrixAt(0,new THREE.Matrix4().makeTranslation(position));
      crown.castShadow=crown.receiveShadow=true;
      parent.add(wood,crown);
    },
    async habitat(kind) {
      const id=kind==='barkjaw'?'willowling':kind==='claspwood'||kind==='alarmcaller'?'yew':null;
      if(!id)return;
      if(!wildlife.has(id))wildlife.set(id,loadTree(id));
      const {scene}=await wildlife.get(id);
      // Each animal owns its local movement and dissolve uniforms. The pictures are only lent to it.
      return (parent,x,y,z,scale,cut=0)=>{
        const tree=scene.clone();
        tree.traverse(m=>{
          if(!m.isMesh)return;
          m.material=m.material.clone();
          for(const [key,map] of Object.entries(m.material)) if(map?.isTexture) m.material[key]=borrow(map);
          m.castShadow=true;
          if(m.name==='Bark' && cut){
            const g=m.geometry=m.geometry.clone(), p=g.attributes.position;
            const source=g.index.array, indices=[];
            for(let i=0;i<source.length;i+=3){
              const a=source[i],b=source[i+1],c=source[i+2];
              if(Math.max(p.getY(a),p.getY(b),p.getY(c))>cut)indices.push(a,b,c);
            }
            g.setIndex(indices);
          }
        });
        tree.position.set(x,y,z);tree.scale.setScalar(scale);
        parent.add(tree);
      };
    },
    dispose() {
      for(const m of Object.values(files))releaseTree(m);
      for(const p of wildlife.values())p.then(releaseTree,()=>{});
      for(const {geometry,material} of variants){ geometry.dispose();material.map.dispose();material.dispose(); }
    }
  };
}
