import {RepeatWrapping,SRGBColorSpace,Texture} from 'three';
import {picture} from '../pictures.js';

// Both pictures of the roost, shared by everybody who hangs there.
export function maps() {
  const ready=[];
  function paint(url,pixel) {
    // Keep a coloured fallback for headless simulation and interrupted loads.
    if (typeof document==='undefined') return null;
    const texture=new Texture(new ImageData(Uint8ClampedArray.from(pixel),1,1));
    texture.colorSpace=SRGBColorSpace;
    texture.wrapS=texture.wrapT=RepeatWrapping;
    texture.anisotropy=4;
    texture.needsUpdate=true;
    ready.push(picture(url,{onto:texture}).catch(()=>{}));
    return texture;
  }
  const scale=paint(new URL('./calcite.webp',import.meta.url),[182,182,178,255]);
  const skin=paint(new URL('./patagium.webp',import.meta.url),[171,91,125,221]);
  return {scale,skin,ready:Promise.all(ready)};
}
