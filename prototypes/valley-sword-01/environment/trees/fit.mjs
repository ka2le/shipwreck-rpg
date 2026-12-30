// Offline, after bake.mjs. A pair covers both views used in an angular
// transition, including the mirrored frame after the fourth azimuth.
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const sharp=createRequire(import.meta.url)('sharp');
const {data,info}=await sharp(fileURLToPath(new URL('./models/crowns.webp',import.meta.url)))
  .extractChannel('alpha').raw().toBuffer({resolveWithObject:true});
const width=320, height=448, columns=info.width/width, bands=8, pad=10;
const edges=[];
for(let kind=0;kind<columns;kind++) for(let angle=0;angle<4;angle++) {
  const row=[];
  const solid=(view,x,y)=>data[((view%4)*height+y)*info.width+kind*width+(view===4 ? width-1-x : x)];
  // Both ends of a band must enclose all its leaves. Include one band
  // above and one below this seam, with room for filtering in either.
  for(let i=0;i<=bands;i++){
    const from=Math.max(0,(i-1)*height/bands-pad), to=Math.min(height,(i+1)*height/bands+pad);
    let left=width/2,right=left;
    for(let y=from;y<to;y++) for(let x=0;x<width;x++) if(solid(angle,x,y)||solid(angle+1,x,y)) {
      left=Math.min(left,x);right=Math.max(right,x+1);
    }
    row.push(Math.max(0,Math.floor((left-pad)*255/width)),Math.min(255,Math.ceil((right+pad)*255/width)));
  }
  edges.push(row);
}
await writeFile(new URL('./models/edges.json',import.meta.url),'[\n'+edges.map(row=>JSON.stringify(row)).join(',\n')+'\n]\n');
