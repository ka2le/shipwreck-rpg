import sharp from 'sharp';
import { portraits } from '../valley/plates.js';

export async function willow(model,path) {
  // The GLB keeps the short crossed cards of each shoot in order. The
  // individual tip leaves carry their parent's wind phase. Keep or drop
  // whole shoots together so the gaps between sprays survive the mip chain.
  const {leaves}=model, {aFx,position}=leaves.attributes, source=leaves.index.array;
  const indices=[];
  let show,seed=1487;
  for(let i=0;i<position.count;i+=4) {
    if(i===0 || aFx.getY(i)!==aFx.getY(i-4)){
      const radius=Math.hypot(position.getX(i),position.getZ(i));
      seed=Math.imul(seed,1664525)+1013904223>>>0;
      // Keep more of the outer tassels. The overlapping curtains in the
      // interior otherwise close into a solid mass at 35–55 pixels tall.
      const density=.135+.17*Math.max(0,Math.min(1,(radius-4.4)/2.5));
      show=seed/4294967296<density;
    }
    const j=i/4*6;
    if(show)indices.push(...source.subarray(j,j+6));
  }
  const sparse=leaves.clone();
  sparse.setIndex(indices);
  const bake=portraits([{...model,leaves:sparse}],[256,224]);
  let result;
  do result=bake.next();while(!result.done);
  const {colour,relief}=result.value;
  const {data,width,height}=colour.image;
  const {data:r}=relief.image;
  for(let i=0;i<data.length;i+=4) if(data[i+3]) {
    const wood=data[i]>data[i+1];
    // The original shoot's tone ties its pendant sprays together.
    const gain=wood?.91:(.85+.30*r[i+3]/255)*(.83+.25*r[i+2]/255);
    data[i]=Math.min(255,Math.round(data[i]*gain*(wood?1:.91)));
    data[i+1]=Math.min(255,Math.round(data[i+1]*gain));
    data[i+2]=Math.min(255,Math.round(data[i+2]*gain*.95));
  }
  await sharp(data,{raw:{width,height,channels:4}}).webp({quality:91,alphaQuality:100}).toFile(path);
}
