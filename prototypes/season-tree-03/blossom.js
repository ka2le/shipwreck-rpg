import * as T from 'three';
import { Rand, TAU } from '../valley-01/util.js';

// Four small sprays. Each starts at the same pivot as a leaf, so the flower
// stems stay seated on the real spurs when the wind lifts their tips.
export function blossomMap() {
  const rand=Rand(690);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const g=canvas.getContext('2d');
  g.lineCap='round';

  function disc(x,y,r,c) {
    g.fillStyle=c;
    g.beginPath(); g.arc(x,y,r,0,TAU); g.fill();
  }
  function bloom(x,y,r) {
    g.save();
    g.translate(x,y);
    g.rotate(rand()*TAU);
    g.scale(r,r*rand.range(.76,1));
    for(let i=0;i<5;i++){
      g.rotate(TAU/5);
      const petal=g.createRadialGradient(.1,.24,0,0,.32,.78);
      petal.addColorStop(0,'#a92148');
      petal.addColorStop(.33,rand.pick(['#ea6b89','#ff9e9a','#ef7e92']));
      petal.addColorStop(.89,rand.pick(['#fff9e4','#fff4ed','#ffc8c2','#ffddd8']));
      petal.addColorStop(1,'#ffecdb');
      g.fillStyle=petal;
      g.beginPath(); g.moveTo(0,0);
      g.bezierCurveTo(-.52,.23,-.76,1.22,-.08,.96);
      g.lineTo(-.01,.88); g.lineTo(.08,.98);
      g.bezierCurveTo(.75,1.16,.52,.21,0,0);
      g.fill();
      g.lineWidth=.016;
      g.strokeStyle='#ac2b5b67';
      for(const d of [-.24,0,.24]){
        g.beginPath(); g.moveTo(0,.15); g.quadraticCurveTo(d,.55,d*.89,.79); g.stroke();
      }
    }
    disc(0,0,.22,'#ac2453');
    for(let i=0;i<12;i++){
      g.rotate(2.4);
      const y=rand.range(.08,.38);
      g.strokeStyle='#ffcb9c'; g.lineWidth=.019;
      g.beginPath(); g.moveTo(0,0); g.lineTo(.03,y); g.stroke();
      disc(.03,y,.048,i%2?'#ffe496':'#ffb837');
    }
    g.restore();
  }

  for(const [x,y] of [[0,0],[512,0],[0,512],[512,512]]) {
    g.save(); g.translate(x,y);
    const parts=[[266,356,rand.range(104,141)],[124,246,rand.range(76,110)],
      [384,rand.range(215,330),rand.range(77,102)],[172,121,rand.range(30,53)],[325,111,42]];
    for(const [cx,cy] of parts){
      g.strokeStyle='#8c5340'; g.lineWidth=11;
      g.beginPath(); g.moveTo(256,0); g.quadraticCurveTo(238,91,cx,cy); g.stroke();
    }
    for(const [cx,cy,r] of parts.reverse()){
      if(r>60 || rand()<.35) bloom(cx,cy,r);
      else {
        disc(cx,cy,r,'#ad2c54');
        disc(cx-r*.1,cy+r*.22,.79*r,'#f86084');
        disc(cx-r*.24,cy+r*.47,.39*r,'#ffbfba');
      }
    }
    g.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.flipY=false;
  map.colorSpace=T.SRGBColorSpace;
  return map;
}
