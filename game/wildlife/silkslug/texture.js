import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping
} from 'three';
import {Noise, Rand, TAU, clamp, smooth} from '../../../prototypes/valley-01/util.js';

const {sin,cos,abs}=Math;

// Two seamless little relief maps, painted once for all of them. The same highs that catch the light
// along the mantle also carry the brightest, almost white flecks.
const kept=new Map();
function once(name,phone,paint) {
  const key=name+phone;
  if(!kept.has(key)) kept.set(key,paint());
  return kept.get(key);
}
function relief(n,pixel) {
  const d=new Uint8ClampedArray(n*n*4);
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const k=4*(i+n*j);
    pixel(d,k,i/n,j/n);
    d[k+3]=255;
  }
  const map=new DataTexture(new Uint8Array(d.buffer),n,n);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=LinearMipmapLinearFilter;
  map.magFilter=LinearFilter;
  map.anisotropy=4;
  map.needsUpdate=true;
  return map;
}

export const nacre=phone=>once('nacre',phone,()=>mantle(phone));
function mantle(phone) {
  const noise=Noise(284), r=Rand(221);
  return relief(phone?128:256,(data,i,u,t)=>{
    const x=TAU*u, z=TAU*t;
    const wash=noise.tile(u*8,t*7,8,7);
    const pearl=noise.tile(u*39,t*33,39,33);
    const stream=z*17+2.7*cos(2*x+sin(z))+.83*sin(5*x+3*z)+2.4*wash+.23*pearl;
    const line=cos(stream)+.41*sin(3*stream+5*wash)+.29*sin(5*stream+pearl*3);
    const glint=smooth(.3,.55,pearl+.07*sin(6*stream))**2;
    const base=191+22*line+29*pearl+95*glint+r.range(-18,18);
    data[i]=base-51*wash;
    data[i+1]=base-4+34*wash;
    data[i+2]=base+13+21*wash;
  });
}

export const slate=phone=>once('slate',phone,()=>stone(phone));
function stone(phone) {
  const noise=Noise(3176), r=Rand(6523);
  return relief(phone?128:256,(data,i,u,t)=>{
    const grain=noise.tfbm(u,t,3,5);
    const seam=sin(t*TAU*3+grain*5+sin(TAU*u));
    const vein=smooth(.95,1,seam)*smooth(.05,.4,grain);
    const s=clamp(127+158*grain+76*vein+14*abs(seam)+r.range(-24,24),40,251);
    data[i]=s;
    data[i+1]=s;
    data[i+2]=s+4;
  });
}
