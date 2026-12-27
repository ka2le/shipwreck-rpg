import * as T from 'three';
import { Rand, TAU } from '../valley-01/util.js';

// Draw into the three spray cells of the valley oak. On these cards the
// stem grows down the atlas from the middle of the top edge of each cell.
export function sprays() {
  const rand=Rand(3847);
  function paint() {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=1024;
    return canvas.getContext('2d');
  }
  const blossom=paint(), twig=paint();
  twig.lineCap='round';
  function stroke(a,b,width,tone) {
    twig.strokeStyle=tone;
    twig.lineWidth=width;
    twig.beginPath();
    twig.moveTo(...a); twig.lineTo(...b);
    twig.stroke();
  }
  function flower(x,y,r) {
    const c=blossom;
    c.save();
    c.translate(x,y);
    c.rotate(rand()*TAU);
    c.scale(r,r*rand.range(.54,1));
    const petal=c.createRadialGradient(0,0,.06,0,0,.94);
    petal.addColorStop(0,'#a62444');
    petal.addColorStop(.4,'#e67286');
    petal.addColorStop(1,rand.pick(['#ffe1cf','#fff1e0','#ffd8d2','#ffb9b7']));
    c.fillStyle=petal;
    for(let i=0;i<5;i++) {
      c.rotate(TAU/5);
      c.beginPath(); c.moveTo(0,0);
      c.bezierCurveTo(-.55,.47,-.51,1.20,-.03,.96);
      c.bezierCurveTo(.47,1.16,.52,.45,0,0);
      c.fill();
    }
    for(let i=0;i<9;i++) {
      c.rotate(2.4);
      c.fillStyle=i%2?'#ffe7a0':'#ffb74e';
      c.beginPath(); c.arc(0,rand.range(.04,.31),.047,0,TAU); c.fill();
    }
    c.restore();
  }

  for(const [u,v] of [[768,0],[256,512],[768,512]]) {
    let a=[u,v+2];
    for(let j=0;j<7;j++) {
      const t=j/6, b=[u+rand.range(-14,14),v+58+j*68];
      stroke(a,b,16-t*7,'#6d5647');
      stroke([a[0]-3,a[1]],[b[0]-3,b[1]],8-t*3,'#efe9de');
      for(const side of [-1,1]) {
        const reach=rand.range(118,197)*(1-.83*t*t);
        const outer=[b[0]+side*reach,b[1]+rand.range(70,136)*(1-.8*t*t)];
        const mid=[b[0]+side*reach*.53,b[1]+(outer[1]-b[1])*.35];
        stroke(b,mid,11,'#755347');
        stroke(mid,outer,6,'#785b45');
        stroke([b[0],b[1]-2],[mid[0],mid[1]-2],6,'#e9f8ff');
        for(const [x,y] of [mid,outer]) {
          const end=[x-19*side,y+rand.range(19,43)];
          stroke([x,y],end,3,'#70523b');
          for(let k=0;k<3;k++) {
            const r=rand.range(11,32);
            flower(x+rand.range(-27,27),Math.min(y+rand.range(-14,28),v+479),r);
          }
        }
      }
      flower(...b,rand.range(26,38));
      a=b;
    }
  }
  return [blossom,twig].map(ctx=>{
    const texture=new T.CanvasTexture(ctx.canvas);
    texture.flipY=false;
    texture.colorSpace=T.SRGBColorSpace;
    return texture;
  });
}
