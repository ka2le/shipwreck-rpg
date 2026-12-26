// Run after generating the GLBs. See README.md for pinned offline tools.
// Reuse the game's own four-sided portrait rasterizer. The whole valley gets
// a pair of small atlases at load and can draw any stand while its GLB travels.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import * as THREE from 'three';
import sharp from 'sharp';
import { portraits } from '../valley/plates.js';
import { conifers, species, vista } from './species.js';

const io=new NodeIO(), local=name=>fileURLToPath(new URL('./models/'+name,import.meta.url));
const w=192, h=256, trees=[...species,'elder'];
const models=[];
for(const name of trees) {
  const file=['oak','willow','ash'].includes(name)
    ? new URL('../../../treegen-02/models/'+name+'.glb',import.meta.url) : local(name+'.glb');
  const doc=await io.readBinary(await readFile(file)), model={};
  for(const node of doc.getRoot().listMeshes()) {
    const leaf=node.getName()==='Leaves', [part]=node.listPrimitives();
    const g=new THREE.BufferGeometry(), material=part.getMaterial();
    g.setIndex(new THREE.BufferAttribute(part.getIndices().getArray(),1));
    for(const [key,field] of [['position','POSITION'],['normal','NORMAL'],['uv','TEXCOORD_0']])
      g.setAttribute(key,new THREE.BufferAttribute(part.getAttribute(field).getArray(),key==='uv'?2:3));
    model[leaf?'leaves':'wood']=g;

    if(!leaf) {
      // Retain bark ridges, pale birch stems, dark twig tips and the
      // bleached snag in the portraits. The trunk UVs repeat along limbs.
      g.userData.bark=await sharp(material.getBaseColorTexture().getImage())
        .resize(512,512).removeAlpha().raw().toBuffer();
      g.setAttribute('aPlate',new THREE.BufferAttribute(part.getAttribute('COLOR_0').getArray(),3,true));
      // The grove's carved buttresses and walkable timber keep their own
      // texture coordinates. Pack the generator's ridges in the same channels
      // as their moss and lichen shader (value, normal XY, relief).
      if(name==='beech') {
        const value=await sharp(material.getBaseColorTexture().getImage()).resize(1024).greyscale().raw().toBuffer();
        const normal=await sharp(material.getNormalTexture().getImage()).resize(1024).removeAlpha().raw().toBuffer();
        const bytes=Buffer.alloc(value.length*4);
        for(let i=0;i<value.length;i++){
          bytes[4*i]=Math.min(255,Math.round(value[i]*1.17));
          bytes[4*i+1]=normal[3*i];
          bytes[4*i+2]=normal[3*i+1];
          bytes[4*i+3]=value[i];
        }
        await sharp(bytes,{raw:{width:1024,height:1024,channels:4}}).webp({quality:90,alphaQuality:75}).toFile(local('grain.webp'));
      }
      continue;
    }
    g.setAttribute('aPlate',new THREE.BufferAttribute(part.getAttribute('COLOR_0').getArray(),3,true));
    g.userData.gain=conifers.has(name)?1.72:name==='oak'?1.04:1.26;
    const {data,info}=await sharp(material.getBaseColorTexture().getImage()).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    model.map={image:{data,width:info.width,height:info.height}};
    g.computeBoundingBox();
    const wind=part.getAttribute('TEXCOORD_1'), p=g.attributes.position, top=g.boundingBox.max.y;
    const fx=new THREE.BufferAttribute(new Float32Array(p.count*4),4);
    for(let i=0;i<p.count;i++){
      const [weight,phase]=wind.getElement(i,[]);
      const sky=.17+(.5*p.getY(i)+1.2*Math.hypot(p.getX(i),p.getZ(i)))/top+.17*weight;
      fx.setXYZW(i,weight,phase,Math.min(1,sky),0);
    }
    g.setAttribute('aFx',fx);
  }
  models.push(model);
}
const draw=portraits(models,[w,h]);
let result;
do result=draw.next(); while(!result.done);
const {frames,colour,relief}=result.value;
for(const [file,t] of [['crowns',colour],['shading',relief]]) {
  const {data,width,height}=t.image;
  await sharp(data,{raw:{width,height,channels:4}}).webp({quality:86,alphaQuality:file==='crowns'?100:66})
    .toFile(local(file+'.webp'));
}
await writeFile(local('frames.json'),JSON.stringify(Object.fromEntries(trees.map((id,i)=>[id,frames[i]])),null,2)+'\n');

// The first view uses an eight-cell sheet. Preserve its gap to the peaks.
// The Elder's crown sits above a long tapering trunk on the edge of the spur.
const side=256, canvas=Buffer.alloc(8*side*side*4);
for(const [cell,k] of vista.entries()) {
  const elder=trees[k]==='elder', {half,high,low}=frames[k];
  const rows=elder?154:side, span=Math.min(side,Math.round(rows*2*half/(high-low)));
  const {data,width,height}=colour.image;
  const tile=await sharp(data,{raw:{width,height,channels:4}}).extract({left:k*w,top:cell%4*h,width:w,height:h})
    .resize(span,rows,{fit:'fill'}).flip().raw().toBuffer();
  const x=(cell%4)*side, y=(cell>>2)*side;
  for(let j=0;j<rows;j++)tile.copy(canvas,((j+y)*side*4+x+Math.floor((side-span)/2))*4,j*span*4,(j+1)*span*4);
  if(elder)for(let j=rows-14;j<side;j++) {
    const r=10+Math.round(.1*(j-rows));
    for(let i=-r;i<=r;i++)canvas.writeUInt32BE(0x41382eff,((j+y)*side*4+x+side/2+i)*4);
  }
}
await sharp(canvas,{raw:{width:side*4,height:side*2,channels:4}}).webp({quality:88}).toFile(local('vista.webp'));
