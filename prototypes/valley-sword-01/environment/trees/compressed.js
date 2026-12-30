import * as THREE from 'three';
import { directions, width, height } from './horizon-layout.js';
import { species } from './species.js';

// BC3 keeps colour and alpha separate, sixteen bytes per 4 × 4 block.
// The texture stays compressed on the way to the GPU, including the mips.
export function compressedHorizon(data) {
  const w=(species.length+1)*width, h=3*directions*height;
  const mipmaps=[];
  let offset=0;
  for(let i=0;;i++) {
    const width=Math.max(1,w>>i), height=Math.max(1,h>>i);
    const length=Math.ceil(width/4)*Math.ceil(height/4)*16;
    mipmaps.push({width,height,data:new Uint8Array(data,offset,length)});
    offset+=length;
    if(width===1 && height===1)break;
  }
  if(data.byteLength!==offset)throw Error('Unexpected distant tree sheet size');
  const sheet=new THREE.CompressedTexture(mipmaps,w,h,THREE.RGBA_S3TC_DXT5_Format);
  sheet.needsUpdate=true;
  return sheet;
}
