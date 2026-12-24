// node game/wildlife/duskcoil/bake.mjs
// One continuous hide. V follows growth from snout towards tail, with
// alternating rows of keeled upper scales and flat overlapping belly plates.
import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
import {Noise,Rand,lerp,clamp,smooth,TAU} from '../../../prototypes/valley-01/util.js';

function hide() {
  const {sin,abs,max,min,floor,round,hypot}=Math;
  const {tile}=Noise(2015), rand=Rand(351);
  const W=768,H=1024, N=W*H;
  const relief=new Float32Array(N);
  const color=new Uint8ClampedArray(N*4);
  const normal=new Uint8ClampedArray(N*4);
  const orm=new Uint8ClampedArray(N*4);
  const spots=Array.from({length:24*30},()=>[rand()-.5,rand()-.5,rand()]);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++) {
    const i=y*W+x, u=x/W, v=y/H;
    const n=(f,g=f)=>tile(f*u,g*v,f,g);
    const dust=rand()-.5, grain=n(116,141), deep=n(11), ripple=n(42);
    const U=u+.0025*n(12)+.001*grain;
    const V=v+.0024*n(6,11)+.0041*sin(TAU*2*u)+.0011*ripple;
    const side=min(u,1-u);
    const belly=smooth(.301,.154,side);
    const plate=smooth(.16,.108,side);
    // Meet neighbouring rows along a shallow pointed arc. The V at the
    // exposed tip lays over the half-row to either side of the next seam.
    const tx=24*U, ty=30*V;
    let row=floor(ty);
    const roundEnd=f=>(.52-1.6*f*f-.24*f)*(1-plate);
    const offset=r=>tx-.5*(r&1);
    const delta=r=>abs(offset(r)-round(offset(r)));
    if(ty-row<roundEnd(.5-delta(row))) row--;
    const col=round(offset(row)), f=delta(row);
    const far=roundEnd(f), near=roundEnd(.5-f);
    const dy=(ty-row-near)/(1+far-near);
    const [warm,light,gold]=spots[(row+30)%30*24+(col+24)%24];
    const join=min(.5-f+plate*.5,max(dy,0)*.62,abs(1-dy)*.8);
    const edge=smooth(0,.084,join);
    const ridge=max(0,1-f*2);
    const wear=grain*.12+dust*.07;
    const tip=smooth(.08,.98,dy);
    const keel=.8*ridge**3+max(0,1-f*f*4)+.43*sin(48*f)*ridge*.18;
    const veins=.32*n(222,66)+.24*n(122,109);
    relief[i]=edge*(1.12+.78*tip+.42*keel*(1-plate))+.22*veins+.13*grain+.14*dust;
    const patina=.6*deep+.42*ripple+wear+.25*light;
    const line=V+.002*deep+.001*ripple;
    const ring=(at,width)=>smooth(width+.006,width-.003,abs(line-at));
    const copper=max(ring(.426,.034),ring(.788,.027),ring(.876,.016));
    const glint=(1-smooth(.09,.176,join))*edge*max(0,.94-f+patina);
    const dusting=smooth(.69,1,gold)*max(0,grain+.77*veins-.1)*57;
    const amber=[165+53*patina,96+47*patina,52+38*patina];
    const plum=[66+19*warm+21*patina,44+14*warm+19*patina,64-23*warm+19*deep];
    const lilac=[142+25*patina,101+16*patina,89+20*patina];
    const shade=(.53+.47*edge)*(.8+.24*tip+.12*ridge+.23*light+wear+.1*veins);
    for(let k=0;k<3;k++) {
      const hue=lerp(lerp(plum[k],lilac[k],belly),amber[k],copper);
      color[4*i+k]=shade*(hue+glint*(k===0?37:16)+dusting*(1-.4*k));
    }
    orm.set([255,clamp(146-28*tip+48*patina+65*(1-edge)-42*copper,52,244),28+111*copper,255],i*4);
    color[4*i+3]=255;
  }
  for(let y=0;y<H;y++)for(let x=0;x<W;x++) {
    const p=(a,b)=>relief[(H+y+b)%H*W+(W+x+a)%W];
    const a=.46*(p(-1,0)-p(1,0)), b=.46*(p(0,-1)-p(0,1));
    const k=127/hypot(a,b,1);
    normal.set([128+a*k,128+b*k,128+k,255],4*(y*W+x));
  }
  return {W,H,maps:{color,normal,orm}};
}

function alder() {
  const W=192,H=256,data=new Uint8ClampedArray(W*H*4);
  const {abs,round}=Math;
  const {n2}=Noise(4321), rand=Rand(931);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++) {
    const u=x/W-.5,v=y/H;
    const edge=abs(u),little=n2(u*19,v*33), rot=n2(u*6,v*8);
    const q=v*8-edge*(2.45-1.6*edge)*(1+.3*rot)+.28*Number(u<0)+little*.062;
    const crease=abs(q-round(q));
    const vein=smooth(.12,.021,crease)*(1-edge*1.9);
    const spine=smooth(.021,.007,edge);
    const fleck=smooth(.47,.67,rot+.28*little);
    const sun=192+19*little+28*rot+32*vein+59*spine+31*(rand()-.5)-78*fleck;
    const rim=smooth(.39,.5,edge);
    data.set([sun+3-41*rim,sun-15-71*rim,sun-22-58*rim,255],4*(y*W+x));
  }
  return {W,H,maps:{alder:data}};
}

const browser=await chromium.launch();
try {
  const page=await browser.newPage();
  for(const {W,H,maps} of [hide(),alder()]) for(const [name,data] of Object.entries(maps)) {
    const file=await page.evaluate(([w,h,name,buffer])=>{
      const c=document.createElement('canvas');
      c.width=w;c.height=h;
      const frame=new ImageData(Uint8ClampedArray.from(atob(buffer),c=>c.charCodeAt(0)),w,h);
      c.getContext('2d').putImageData(frame,0,0);
      return c.toDataURL('image/webp',name==='normal'?.92:.88).split(',')[1];
    },[W,H,name,Buffer.from(data).toString('base64')]);
    await writeFile(new URL('./'+name+'.webp',import.meta.url),Buffer.from(file,'base64'));
  }
} finally { await browser.close(); }
