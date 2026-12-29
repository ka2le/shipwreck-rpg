import {BufferGeometry,Color,Float32BufferAttribute,Mesh} from 'three';
import {Rand,TAU} from '../../../valley-01/util.js';

const {cos,sin,max,floor}=Math;

// Interpolate the actual two triangles of a close tile (valley/tiles.js).
// Millimetre-deep marks would disappear between heightfield samples.
export function tileFloor({world,quality}) {
  const step=quality==='high'?.375:quality==='phone'?.75:.5;
  const samples=new Map();
  function at(i,j) {
    const key=i*32768+j;
    if(!samples.has(key)) samples.set(key,world.land.height(i*step,j*step));
    return samples.get(key);
  }
  return (x,z)=>{
    const i=floor(x/step),j=floor(z/step),u=x/step-i,v=z/step-j;
    const b=at(i+1,j),c=at(i,j+1);
    return u+v<=1 ? at(i,j)*(1-u-v)+b*u+c*v : at(i+1,j+1)*(u+v-1)+b*(1-v)+c*(1-u);
  };
}

// A single indexed mesh per run or shed, including earth thrown up by
// the hoof and the dark, chipped lip under each loose plate.
export function relief(floorAt,material,seed) {
  const random=Rand(seed), color=new Color(), pos=[],rgb=[],index=[];
  function rings(x,z,yaw,outline,profile) {
    const n=outline.length, c=cos(yaw),s=sin(yaw);
    for(const [row,[r,h,tint]] of profile.entries()) {
      const first=pos.length/3;
      for(const [j,[side,along,ridge,light]] of outline.entries()) {
        const u=x+r*(c*side+s*along), v=z+r*(c*along-s*side);
        pos.push(u,floorAt(u,v)+h+(h<0?0:ridge*r),v);
        color.setHex(tint).multiplyScalar(light);
        rgb.push(color.r,color.g,color.b);
        if(!row) continue;
        const a=first+j,b=first+(j+1)%n;
        index.push(a-n,a,b,b,b-n,a-n);
      }
    }
  }

  function print({x,z,bull,yaw,snow}) {
    const height=bull?.021:.019, size=random.range(.94,1.08);
    const [pit,wall,edge,soil]=snow ? [0x45607b,0x71879f,0xd3e0ee,0x91a7bc]
      : [0x1d1410,0x432d1b,0x765633,0x45381d];
    const spread=(bull?.078:.041)*size;
    for(const side of [-1,1]) {
      const shape=[];
      for(let j=0;j<14;j++) {
        const a=TAU*j/14, toe=cos(a), width=random.range(.92,1.1)-(bull?.19:.43)*toe;
        shape.push([sin(a)*width*(bull?.066:.032)*size,
          toe*(bull?.167:.099)*size,random.range(-.009,.008),random.range(.61,1.26)]);
      }
      rings(x+cos(yaw)*side*spread,z-sin(yaw)*side*spread,yaw-side*(bull?.04:.13),shape,[
        [0,.005,pit],[.65,.008,pit],[.89,.01,wall],[1,height,edge],[1.43,-.002,soil]
      ]);
    }
    // Crumbs pushed out at the toe point in the direction of travel.
    for(let i=0;i<4;i++) {
      const u=random.range(-1.6,1.6)*spread,v=random.range(2.2,3.2)*spread;
      const r=random.range(.009,.028),shape=[];
      for(let j=0;j<5;j++) shape.push([r*sin(j*TAU/5),r*cos(j*TAU/5),0,random.range(.65,1.2)]);
      rings(x+u*cos(yaw)+v*sin(yaw),z+v*cos(yaw)-u*sin(yaw),yaw,shape,[[0,r,edge],[1,-.002,soil]]);
    }
  }

  // Ventback flank armour. A slate keel, rust at the flexible joints,
  // and a band of horn worn pale around the projecting point.
  function scale({x,z,yaw,rust}) {
    const shape=[],size=random.range(.76,1.13)*(rust?.77:1), nick=Math.floor(random()*32);
    for(let j=0;j<32;j++) {
      const a=TAU*j/32, along=cos(a), edge=size*(j===nick?.77:random.range(.94,1.04));
      const tip=max(along,0);
      shape.push([.181*sin(a)*(1-.41*tip)*edge,(.207*along+.104*tip**6)*edge,
        size*(.026*tip**6+.007*along**6+random.range(-.009,.003)),
        random.range(.56,1.14)+.49*along**14]);
    }
    const crown=rust?0xaa6843:0x465f71,side=rust?0x783c28:0x253b4f;
    rings(x,z,yaw,shape,[
      [0,.062*size,crown],[.33,.055*size,crown],[.57,.046*size,crown],
      [.81,.032*size,side],[.917,.027*size,side],[.97,.022*size,0x887963],
      [1,.013*size,0x594d3d],[1.12,-.008,0x201f24]
    ]);
  }

  function chips(x,z,yaw) {
    for(let i=0;i<34;i++) {
      const a=yaw+random.range(-.92,.92), d=random.range(.58,1.34), shape=[];
      const width=random.range(.007,.033), length=random.range(.037,.135);
      for(let j=0;j<7;j++) {
        const side=sin(j*TAU/7),tip=cos(j*TAU/7);
        shape.push([side*width,tip*length,.037*tip**4,random.range(.58,1.15)]);
      }
      rings(x+sin(a)*d,z+cos(a)*d,random()*TAU,shape,[[0,.013,0xffd48a],[1,.007,0x9b5826],[1,-.005,0x653412]]);
    }
  }

  function mesh() {
    if(!index.length) return;
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(pos,3));
    g.setAttribute('color',new Float32BufferAttribute(rgb,3));
    g.setIndex(index);
    g.computeVertexNormals();
    const m=new Mesh(g,material);
    m.receiveShadow=true;
    return m;
  }
  return {print,scale,chips,mesh};
}
