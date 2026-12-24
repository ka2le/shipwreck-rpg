// node game/wildlife/lanternwyrm/bake.mjs
// Paint the three surfaces together so even the claws can share a draw.
import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {Noise,Rand,TAU,smooth,lerp} from '../../../prototypes/valley-01/util.js';

const {floor,sin,cos,hypot,min,max,abs,pow}=Math;
const random=Rand(1903),noise=Noise(1944);
function cells(nx,ny,jitter) {
  const seeds=Array.from({length:nx*ny},()=>[(random()-.5)*jitter,(random()-.5)*jitter,random()]);
  return (u,v)=>{
    let a=10,b=10,k=0,p=0,q=0;
    for(let i=floor(v*ny)-1;i<=floor(v*ny)+1;i++) {
      const fx=u*nx-(i&1)*.5;
      for(let j=floor(fx)-1;j<=floor(fx)+1;j++) {
        const [dx,dy,id]=seeds[(i+ny)%ny*nx+(j+nx)%nx];
        const x=fx-j-.5+dx,y=v*ny-i-.5+dy,d=x*x+y*y;
        if(d<a) { b=a; a=d; k=id; p=x; q=y; }
        else if(d<b) b=d;
      }
    }
    return {gap:Math.sqrt(b)-Math.sqrt(a),k,p,q};
  };
}

function slate() {
  const w=1024,h=w,relief=new Float32Array(w*h),coat=new Uint8ClampedArray(4*w*h);
  const normal=new Uint8ClampedArray(4*w*h),mosaic=cells(39,26,.42),fracture=cells(7,8,.95);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=x+y*w,hide=y<512,rock=!hide&&x>=512;
    const u=hide?x/w:x%512/512,v=y%512/512;
    const n=(f,g=f)=>noise.tile(u*f,v*g,f,g);
    const dust=random()-.5,grit=n(258,189),wrinkle=n(92,88);
    let r,g,b,depth;
    if(hide){
      const warp=u+.005*n(10,8)+.0017*wrinkle;
      const {gap,k,p,q}=mosaic(warp,v+.009*n(9,7)+.009*sin(TAU*warp*5)+.002*wrinkle);
      const shell=smooth(.008,.11,gap),ridge=pow(max(0,1-abs(p)*1.84),2);
      const amber=smooth(.77,1,k)*smooth(-.1,.5,n(72,52));
      const age=n(6,5)+.38*n(20,14),edge=smooth(.22,.067,gap);
      const tone=(180+42*k+32*age+26*q+37*ridge+18*edge)*(.55+.45*shell)+34*grit+25*dust;
      r=tone+123*amber;g=tone+51*amber;b=tone-48*amber;
      depth=shell*(.73+.24*ridge+.27*gap+.15*q)+.19*wrinkle+.19*grit+.18*dust;
    } else if(rock){
      const block=n(8,7)*.59+.42*n(19,15)+.37*n(51,30)+.18*n(152,100);
      const flake=n(64,92)+.62*wrinkle+.44*grit, quartz=smooth(.54,.9,flake+.8*dust);
      const {gap,k}=fracture(u+.005*wrinkle+.013*n(7,7),v+.009*n(9,8));
      const crack=smooth(.08,.005,gap)*smooth(.32,.68,k);
      const value=(152+78*block+39*flake+74*dust+31*(k-.5))*(1-.83*crack);
      r=value+90*quartz;g=value+51*quartz;b=value+31*quartz;
      depth=.91*abs(block)+.31*flake+.27*dust+.21*quartz-1.42*crack;
    } else {
      const line=n(100,14)+.54*n(138,38)+.24*n(21,8);
      const marbling=.7*n(8,12)+.43*n(17,26)+.3*wrinkle;
      const value=180+32*marbling+24*line+36*dust+31*grit;
      r=value+5;g=value;b=value-7;
      depth=.23*line+.13*grit+.16*dust+.17*marbling;
      if(u>.84 && v>.84){ r=g=b=255; depth=0; }
    }
    relief[i]=depth;
    coat.set([r,g,b,255],4*i);
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=x+y*w;
    const a=relief[y*w+(x+w-1)%w]-relief[y*w+(x+1)%w];
    const b=relief[(y+h-1)%h*w+x]-relief[(y+1)%h*w+x];
    const k=127/hypot(a,b,1);
    normal.set([128+k*a,128+k*b,128+k,255],4*i);
  }
  return {w,h,images:{coat,normal}};
}

// Arteries follow growth from the jaw to the free edge. A finer network
// of translucent cell walls remains visible between the major vessels.
function membrane() {
  const w=1024,h=512,net=cells(63,30,.97),broad=cells(28,14,.91);
  const honey=new Uint8ClampedArray(4*w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h,i=x+y*w;
    const n=(f,g=f)=>noise.tile(f*u,g*v,f,g);
    const wrinkle=n(95,57),dust=random()-.5;
    const U=u+.002*wrinkle+.006*n(11,7),V=v+.004*wrinkle+.01*n(16,12);
    const {gap,k}=net(U,V);
    const branch=broad(U,V);
    const wall=.49*smooth(.105,.003,gap)+.26*smooth(.071,.004,branch.gap);
    const fold=pow(.5+.5*cos(TAU*(u*49+n(4,5)*.45)),3)*.29*smooth(.66,0,v);
    const shade=(1-wall-fold)*(.87+.16*k+.13*n(8,5)+.062*wrinkle+.057*dust);
    const rim=.18+.82*smooth(.025,.305,v)*smooth(1.26,.714,v);
    honey.set([255*(.51+.52*shade)*rim**.61,194*shade*rim,91*shade**1.8*rim,255],i*4);
  }
  return {w,h,images:{honey}};
}

function paint({w,h,name,pixels}) {
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.width=w; canvas.height=h;
  const arr=Uint8ClampedArray.from(atob(pixels),c=>c.charCodeAt(0));
  ctx.putImageData(new ImageData(arr,w,h),0,0);
  if(name==='honey'){
    let seed=144;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    function branch(x,y,vx,dy,thick) {
      const steps=Math.ceil(dy/12);
      for(let j=0;j<steps;j++){
        const d=(rand()-.5)*.46;
        vx=vx*.95+d;
        const nx=x+12*vx,ny=y+12;
        const width=thick*(1-.89*j/steps);
        for(const offset of [-w,0,w]){
          ctx.beginPath();
          ctx.moveTo(x+offset,y);
          ctx.lineTo(nx+offset,ny);
          ctx.lineCap='round';
          ctx.strokeStyle='rgba(167,52,5,.25)';
          ctx.lineWidth=width*2.7;
          ctx.stroke();
          ctx.strokeStyle='rgba(140,32,1,.8)';
          ctx.lineWidth=width;
          ctx.stroke();
        }
        if(rand()<.19 && width>1.5) branch(x,y,vx+(rand()<.5?-.85:.85),90+125*rand(),width*.54);
        x=nx;y=ny;
      }
    }
    for(let i=0;i<15;i++) branch((i+.6*rand())*w/15,-5,(rand()-.5)*.86,280+rand()*248,3+rand()*4);
  }
  return canvas.toDataURL('image/webp',name==='normal'?.92:.89).split(',')[1];
}
const browser=await chromium.launch();
try {
  const page=await browser.newPage();
  for(const {w,h,images} of [slate(),membrane()])for(const [name,data] of Object.entries(images)){
    const encoded=await page.evaluate(paint,{w,h,name,pixels:Buffer.from(data).toString('base64')});
    await writeFile(new URL('./'+name+'.webp',import.meta.url),Buffer.from(encoded,'base64'));
  }
} finally { await browser.close(); }
