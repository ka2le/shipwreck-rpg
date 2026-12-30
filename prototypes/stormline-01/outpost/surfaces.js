import * as T from 'three';
import { canvasMap } from '../rifle/finish.js';

function random(seed) {
  return ()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
}

function scars(ctx,w,h,rand,count,grain) {
  for(let i=0;i<count;i++) {
    const x=rand()*w, y=rand()*h;
    const length=rand()**3*(grain?90:46)+1;
    const slope=grain ? rand()-.5 : (rand()-.5)*length;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(x+length,y+slope);
    ctx.strokeStyle=i%4 ? '#32201555' : '#fffad2ad';
    ctx.lineWidth=.25+rand()**4*1.6;
    ctx.stroke();
  }
}

// Cut each board from a different part of a flitch. Deflect the latewood
// bands around the knots, then cut through them with a few straight gouges.
function sawnGrain(ctx,w,h) {
  const rand=random(556), pixels=ctx.createImageData(w,h);
  const fibre=Float32Array.from({length:4096},()=>rand()-.5);
  const knots=Array.from({length:6},(_,i)=>[w*(.09+.82*rand()),(i+.35+rand()*.28)*h/6,11+rand()*14]);
  const {sin,cos,abs}=Math;
  for(let y=0,k=0;y<h;y++) {
    const [kx,ky,r]=knots[Math.floor(y*6/h)];
    const t=(y*6/h)%1;
    for(let x=0;x<w;x++) {
      const dx=(x-kx)*.37, dy=y-ky, d=(dx*dx+dy*dy)/(r*r);
      const knot=Math.max(0,1.3-d);
      const u=x*.008, v=y+.7*sin(u*2+y*.07)+3.6*sin(.4*u+y*.025)+dy*3/(d+.65);
      const ring=sin(v*.45+sin(v*.11)+.34*sin(u+v*.08));
      const thread=fibre[Math.floor(v*1.65+1024)];
      const joint=1-Math.min(1,Math.min(t,1-t)*7);
      const edge=1-Math.min(1,Math.min(x,w-x)/145);
      const l=213+22*cos(v*.094-u*.46)+8*sin(v*1.9+u*3)+34*(rand()-.5)
        +thread*62-52*Math.max(0,ring)**6-knot*(54+29*cos(d*19))
        -joint*(56+25*cos(u*3.1))-edge*53;
      pixels.data[k++]=l+6;
      pixels.data[k++]=l-2;
      pixels.data[k++]=l-9-abs(thread)*8;
      pixels.data[k++]=255;
    }
  }
  ctx.putImageData(pixels,0,0);
  for(let i=0;i<300;i++) {
    const x=rand()*w,y=rand()*h;
    const r=rand()*60+7;
    const stain=ctx.createRadialGradient(x,y,0,x,y,r);
    stain.addColorStop(0,i%5?'#40241548':'#eee7ce67');
    stain.addColorStop(1,'#56361e00');
    ctx.fillStyle=stain;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  scars(ctx,w,h,rand,6500,true);
  scars(ctx,w,h,rand,500,false);
}

function patina(ctx,w,h) {
  const rand=random(27), pixels=ctx.createImageData(w,h);
  for(let i=0;i<pixels.data.length;i+=4) {
    const l=207+46*rand()-85*rand()**38;
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=l;
    pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  for(let i=0;i<120;i++) {
    const x=rand()*w,y=rand()*h,r=rand()*60+7;
    const haze=ctx.createRadialGradient(x,y,0,x,y,r);
    haze.addColorStop(0,i%3?'#39251346':'#1038356a');
    haze.addColorStop(1,'#56361e00');
    ctx.fillStyle=haze;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  scars(ctx,w,h,rand,1100,false);
}

function pennant(ctx,w,h) {
  const rand=random(653);
  const dye=ctx.createLinearGradient(0,0,0,h);
  dye.addColorStop(0,'#742515');
  dye.addColorStop(.21,'#ed662c');
  dye.addColorStop(.78,'#bb3816');
  dye.addColorStop(1,'#67281a');
  ctx.fillStyle=dye;
  ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#ffdc8a';
  ctx.lineWidth=5;
  ctx.strokeRect(17,14,w-34,h-28);
  ctx.setLineDash([5,4]);
  ctx.lineWidth=2;
  ctx.strokeRect(24,22,w-48,h-44);
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(w/2,h*.45);
  ctx.beginPath();
  ctx.arc(0,0,76,0,Math.PI*2);
  ctx.lineWidth=9;
  ctx.stroke();
  for(let i=0;i<4;i++) {
    ctx.fillStyle='#ffe8a6';
    ctx.beginPath();
    ctx.moveTo(0,-29);
    ctx.lineTo(-38,-51);
    ctx.lineTo(0,i%2?-146:-113);
    ctx.lineTo(38,-51);
    ctx.fill();
    ctx.rotate(Math.PI/2);
  }
  ctx.restore();
  for(let i=0;i<h;i+=3) {
    ctx.fillStyle=i%2?'#21000025':'#ffce861b';
    ctx.fillRect(0,i,w,1);
  }
  scars(ctx,w,h,rand,700,true);
}

export function finishes() {
  const grain=canvasMap(1536,768,sawnGrain), oxide=canvasMap(512,512,patina);
  const banner=canvasMap(320,512,pennant);
  oxide.wrapS=oxide.wrapT=T.RepeatWrapping;
  const surface=(map,metalness,roughness,bumpScale)=>new T.MeshStandardMaterial({
    vertexColors:true,map,metalness,roughness,roughnessMap:map,bumpMap:map,bumpScale
  });
  const cloth=surface(banner,.02,.98,.014);
  cloth.side=T.DoubleSide;
  const materials={
    plank:surface(grain,.03,.98,.022), paint:surface(oxide,.36,.69,.012),
    fitting:surface(oxide,.69,.52,.011), cloth,
    lens:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  };
  return {materials,dispose() {
    for(const m of Object.values(materials)) m.dispose();
    for(const map of [grain,oxide,banner]) map.dispose();
  }};
}
