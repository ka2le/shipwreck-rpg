// Run node game/wildlife/alarmcaller/bake.mjs to rebuild both material maps.
// Grayscale values modulate the vertex-painted feather groups on the bird.
import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chromium'});
try {
  const page=await browser.newPage();
  const maps=await page.evaluate(()=>{
    let seed=38481;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const {abs,sin,cos,min,max,PI}=Math;
    const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
    const save=()=>canvas.toDataURL('image/webp',.94).split(',')[1];
    function paint(w,h,fn) {
      canvas.width=w; canvas.height=h;
      const image=ctx.createImageData(w,h);
      for(let j=0;j<h;j++) for(let i=0;i<w;i++){
        image.data.set([...fn(i/w,j/h),255],4*(j*w+i));
      }
      ctx.putImageData(image,0,0);
      ctx.lineCap='round';
    }
    function stroke(x,y,tx,ty,width,color) {
      ctx.lineWidth=width; ctx.strokeStyle=color;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(tx,ty); ctx.stroke();
    }
    // Top half, longitudinal undercoat. Lower half, a flight feather on
    // the left and a barred rectrix on the right, quill to tip downwards.
    paint(512,512,(x,y)=>{
      if(y<.5) {
        const a=y+.009*sin(x*9+y*21)+.006*cos(x*15-y*31);
        const v=196+11*sin(627*a)+13*cos(450*a+x*10)+9*sin(a*1320)+44*(random()-.5);
        return [v,v,v];
      }
      const u=(x% .5)*4-1, t=2*y-1;
      const s=t-.137*abs(u)-.022*sin(10*u+13*t)-random()*.008;
      const side=u>0?1:-1;
      const bar=x>.5?min(1,max(0,9*sin((s+.061*abs(u))*41))):0;
      const v=187-25*abs(u)+side*12+16*sin(s*874)+14*cos(192*s)+37*(random()-.5)+55*abs(u)**10;
      return [v*(1-.52*bar),v*(1-.63*bar),v*(1-.65*bar)];
    });
    for(let i=0;i<6100;i++){
      const x=random()*530-30, y=random()*256;
      stroke(x,y,x+random()*54,y+sin(x*.024+y*.188)*3+random()*2,.45+random(),
        random()<.48?'#3a271538':'#fffcdd76');
    }
    for(const x of [128,384]){
      for(let i=0;i<1250;i++){
        const s=random()<.5?1:-1;
        const y=random()*256+228, r=128*random();
        stroke(x+s*r,y,x+s*min(127,r+48),y+.24*min(127-r,48)+random()*3,
          random()*1.5,random()<.58?'#13050355':'#ffffef50');
      }
      stroke(x-3,256,x,511,5,'#30171192');
      stroke(x,256,x,511,3,'#fff6d8d0');
    }
    const feathers=save();

    // Gular skin. Dark capillaries run in both directions from the seam
    // under the breast. The mandible sits at the top of the map.
    paint(1024,512,(u,v)=>{
      const a=2*PI*u;
      const skin=26*(random()-.5)+4*sin(76*a+sin(25*v))*cos(v*53)+
        3*sin(145*a+sin(62*v)+2*sin(8*a))+3*sin(97*v);
      const pleat=sin(a*25+1.5*cos(24*v+a*5)+.57*sin(9*a+12*v));
      const fold=(1-v)**3*(pleat*40-54+22*cos(a*14+v*5));
      const light=32*sin(.82*v*PI)+8*cos(7*a+4*v)+skin;
      return [176+light+fold+v*20,13+light*.59+fold*.36+v*v*45,25+light*.46+fold*.22];
    });
    function vein(x,y,angle,size,width,depth) {
      for(let i=0;i<25;i++){
        angle+=.68*(random()-.5);
        const u=x+cos(angle)*size/25,v=y+sin(angle)*size/25;
        if(v>509||v<4||u<2||u>1022) break;
        const r=width*(1-.035*i);
        stroke(x,y+1,u,v+1,r*1.6,'#ff815e29');
        stroke(x,y,u,v,r*1.6,'#760a1f30');
        stroke(x,y,u,v,r,depth>1?'#56051aae':'#720b20bb');
        x=u; y=v;
        if(depth>0 && i%6===2) vein(x,y,angle+(random()<.5?1:-1)*(.48+random()),
          size*(.32+.25*random()),width*.69,depth-1);
      }
    }
    for(const sign of [-1,1]){
      const x=sign>0 ? 90 : 934;
      for(let i=0;i<9;i++) vein(x,127+i*38,(sign<0?PI:0)+(i-4)*sign*.101,
        327+random()*173,1.9+random()*1.7,3);
    }
    for(let i=0;i<27;i++) vein(15+i*36,12,PI*.39+random()*.22*PI,180+random()*211,1.85,2);
    for(let i=0;i<176;i++) vein(random()*1024,random()*512,random()*PI*2,50+random()*85,1.0,1);
    return {feathers,gular:save()};
  });
  for(const [name,map] of Object.entries(maps)){
    await writeFile(new URL('./'+name+'.webp',import.meta.url),Buffer.from(map,'base64'));
  }
} finally {
  await browser.close();
}
