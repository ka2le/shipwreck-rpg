import * as T from 'three';
import { Rand, TAU } from '../valley-01/util.js';

// One half of the blade, from the petiole up to the point. Keep the
// lobes asymmetric and notch the teeth along the outside of each arc.
const birch=[[0,21],[14,23],[30,29],[43,38],[46,46],[42,55],[32,66],[21,75],[9,86],[0,98]];
const maple=[[0,24],[19,19],[15,26],[28,23],[25,28],[41,28],[33,37],[20,42],
  [27,45],[46,49],[42,53],[48,67],[35,64],[36,70],[25,63],[17,53],
  [17,67],[22,76],[15,74],[14,85],[8,82],[0,99]];

function blade(shape,r) {
  const edge=new Path2D();
  edge.moveTo(...shape[0]);
  for(const s of [1,-1]) {
    const points=shape.map(([x,y])=>[x*s,y+x*r.range(-.055,.055)]);
    if(s===-1) points.reverse();
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[u,v]=points[i];
      const n=Math.ceil(Math.hypot(u-x,v-y)/(shape===birch?4:6));
      for(let j=1;j<=n;j++) {
        const f=j/n;
        edge.lineTo(x+(u-x)*(f-.36/n)-s*r.range(.45,1.9),y+(v-y)*(f-.36/n)-.9);
        edge.lineTo(x+(u-x)*f,y+(v-y)*f);
      }
    }
  }
  edge.closePath();
  return edge;
}

function paint(c,id,r) {
  const flower=id===2;
  const edge=flower
    ? new Path2D('M-6 3 C-19 9 -51 53 -41 76 Q-35 95 -14 96 Q-5 97 4 91 Q8 99 19 96 C66 87 36 17 -6 3Z')
    : blade(id?maple:birch,r);
  const line=(path,w,style)=>{
    c.strokeStyle=style;c.lineWidth=w;c.stroke(path);
  };
  if(!flower) {
    const stalk=new Path2D('M-3 2 Q-.5 8 0 25');
    line(stalk,2.1,'#641ae4');
    line(stalk,1.15,'#cb7820');
  }
  c.save();
  c.clip(edge);
  // Pack density, raised veins and russet stains in the colour channels.
  const dye=c.createLinearGradient(-17,11,14,92);
  dye.addColorStop(0,flower?'#7900de':'#920055');
  dye.addColorStop(.60,flower?'#e91035':'#d20008');
  dye.addColorStop(1,flower?'#fc5300':'#b100b9');
  c.fillStyle=dye;
  c.fillRect(-50,0,100,100);
  if(!flower) {
    for(let i=0;i<115;i++){
      const x=r.range(-42,42),y=r.range(20,88),w=r.range(.4,14);
      const spot=c.createRadialGradient(x,y,0,x,y,w);
      const hue=r.pick(['92,0,155','255,17,5','220,30,3','88,0,198']);
      spot.addColorStop(0,'rgba('+hue+',.62)');
      spot.addColorStop(1,'rgba('+hue+',0)');
      c.fillStyle=spot;
      c.fillRect(x-w,y-w,w*2,w*2);
    }
    for(let i=0;i<236;i++){
      c.fillStyle=r()<.2?'#f04813a0':'#4800d676';
      c.beginPath(); c.arc(r.range(-47,47),r.range(23,97),.09+.92*r()**4,0,TAU); c.fill();
    }
  }
  function vein(x,y,u,v,bend,w) {
    const rib=new Path2D();
    rib.moveTo(x,y);
    rib.quadraticCurveTo(.5*(x+u)+bend,.5*(y+v)-Math.abs(bend),u,v);
    line(rib,2.8*w,'rgba(61,1,118,.2)');
    line(rib,w,'rgba(233,225,17,.75)');
  }
  if(flower) {
    for(let i=-12;i<=12;i++) vein(.2*i,4,4*i,101,2.1*i,r.range(.16,.57));
  } else {
    vein(0,20,0,98,1,1.13);
    for(const s of [-1,1]){
      const branches=id ? [[24,44,28],[26,47,66],[30,26,66],[46,18,76],[61,12,84]] :
        [[26,42,37],[34,47,49],[42,43,59],[51,36,68],[59,27,73],[67,20,80],[74,12,87]];
      for(const [a,w,b] of branches){
        const y=a+r.range(-.8,.8);
        for(let i=1;i<6;i++) {
          const k=i/6,x=w*s*k;
          vein(x,y+(b-y)*k-1,x+w*.17*s,y+(b-y)*k+7,s,.28);
        }
        vein(0,y,s*w,b,2*s,.83-.004*a);
      }
    }
  }
  line(edge,2.1,flower?'#ffcd10':'#eb9d28');
  c.restore();
}

export function paintLeaf(id) {
  const canvas=document.createElement('canvas'),r=Rand(214+id);
  canvas.width=canvas.height=256;
  const c=canvas.getContext('2d');
  c.translate(128,256); c.scale(2.56,-2.56);
  paint(c,id,r);
  const map=new T.CanvasTexture(canvas);
  map.anisotropy=2;
  return map;
}
