import sharp from 'sharp';
import { draw, frame, VIEWS_OF_TREE } from '../valley/plates.js';
import { directions, elevation, width, height } from './horizon-layout.js';

const w=2*width, h=2*height;

// Keep the first layer of leaves along each ray. For the overhead view
// this also tells us how much canopy lies over each visible branch.
function expose({wood,leaves,map},box,turn,pitch) {
  const cell={w,h,x0:0,y0:0,depth:new Float32Array(w*h).fill(-1e9)};
  const sheet={W:w,colour:new Uint8Array(w*h*4),relief:new Uint8Array(w*h*4)};
  const view=turn*VIEWS_OF_TREE/Math.PI;
  draw(wood,sheet,cell,box,view,null,null,pitch);
  if(leaves)draw(leaves,sheet,cell,box,view,map.mipmaps,null,pitch);
  return {...sheet,depth:cell.depth};
}

export async function horizon(models,file) {
  const W=w*models.length,H=h*3*directions,atlas=Buffer.alloc(W*H*4);
  for(const [k,model] of models.entries()){
    const {half,low,high}=frame(model);
    const roof=expose(model,{half,low:-half,high:half},0,Math.PI/2).depth;
    for(let row=0;row<3*directions;row++){
      const pitch=Math.floor(row/directions)*elevation, turn=(row%directions)*2*Math.PI/directions;
      const c=Math.cos(pitch),s=Math.sin(pitch), co=Math.cos(turn),si=Math.sin(turn);
      const bottom=c*low-s*half, top=c*high+s*half;
      const {colour,depth}=expose(model,{half,low:bottom,high:top},turn,pitch);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=y*w+x;
        if(!colour[4*i+3])continue;
        // Back to model space, then into the overhead depth map.
        const across=((x+.5)/w-.5)*2*half, up=bottom+(y+.5)/h*(top-bottom);
        const front=c*depth[i]-s*up, level=s*depth[i]+c*up;
        const u=Math.floor((.5+(co*across+si*front)/(2*half))*w);
        const v=Math.floor((.5+(si*across-co*front)/(2*half))*h);
        let open=0;
        for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
          const cover=u+a<0 || u+a>=w ? -1e9 : (roof[(v+b)*w+u+a]??-1e9);
          open+=Math.min(1,Math.max(0,1.2-(cover-level)*.65));
        }
        const light=.71+.53*open/25, offset=((row*h+y)*W+k*w+x)*4;
        for(let t=0;t<3;t++)atlas[offset+t]=Math.min(255,colour[4*i+t]*light);
        atlas[offset+3]=255;
      }
    }
  }
  // Supersample the silhouettes once. Store premultiplied colours so that
  // the GPU can filter thin branches and blend views before unpremultiplying.
  const data=await sharp(atlas,{raw:{width:W,height:H,channels:4}}).resize(W/2,H/2).raw().toBuffer();
  for(let i=0;i<data.length;i+=4){
    data[i+3]=Math.round(data[i+3]/17)*17;
    for(let t=0;t<3;t++)data[i+t]=Math.round(data[i+t]*data[i+3]/255);
  }
  await sharp(data,{raw:{width:W/2,height:H/2,channels:4}}).webp({quality:82,alphaQuality:82}).toFile(file);
}
