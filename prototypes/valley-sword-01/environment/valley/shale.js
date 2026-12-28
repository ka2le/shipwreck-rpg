// One seamless stone cut, in the grove's tone / tangent normal / height format.
// The long cracks are the boundaries of broken plates. Some close up, some
// reopen for a few centimetres and others have filled with pale calcite.
import * as T from 'three';
import { Noise, Rand, smooth } from '../../../valley-01/util.js';

const { abs, floor, sqrt }=Math;
const cache=new WeakMap();

function joints(R,cols,rows) {
  const sites=Float32Array.from({length:cols*rows*2},()=>R.range(.08,.92));
  return (x,y)=>{
    const X=floor(x), Y=floor(y);
    let first=9, second=9;
    for (let j=Y-1;j<=Y+1;j++) for(let i=X-1;i<=X+1;i++) {
      const k=2*((i+cols)%cols+cols*((j+rows)%rows));
      const u=x-i-sites[k], v=y-j-sites[k+1], d=u*u+v*v;
      if(d<first) { second=first; first=d; }
      else if(d<second) second=d;
    }
    return sqrt(second)-sqrt(first);
  };
}

export function shale(base) {
  if(cache.has(base)) return cache.get(base);
  const size=base.anisotropy>1 ? 512 : 256, mask=size-1;
  const {tile}=Noise(3178), R=Rand(943), fissure=joints(R,5,8);
  const data=new Uint8ClampedArray(size*size*4), heights=new Float32Array(size*size);
  for(let y=0,k=0;y<size;y++) for(let x=0;x<size;x++,k++) {
    const u=x/size, v=y/size;
    const broad=tile(u*3+.4,v*4,3,4), ripple=tile(u*11,v*17,11,17);
    const chip=tile(u*46+3,v*73,46,73), grit=tile(u*147,v*156,147,156);
    const fleck=R()-.5;
    const bent=v+.046*broad+.009*ripple+.002*chip;
    const fold=tile(u*6,bent*37+.33*ripple,6,37);
    const ledge=tile(u*13+1,bent*19-.44*broad,13,19);
    const flake=smooth(-.09,.042,ledge+.14*chip+.085*grit);
    const line=fissure(u*5+.08*ripple+.03*chip,8*bent+.14*broad+.016*grit);
    const seam=smooth(.14,0,line)*smooth(-.32,.19,ripple-.36*broad);
    const quartz=smooth(.058,0,line)*smooth(.12,.42,broad-ripple);
    const pit=smooth(.39,.69,grit+.29*chip+.19*fleck);
    const band=smooth(.057,0,abs(ledge+.13*fold)) * smooth(-.3,.16,chip-broad);
    const h=.44+.125*broad+.074*ledge+.045*fold+.086*flake+.033*chip+.019*grit
      -.19*seam-.054*band-.08*pit+.034*quartz+.011*fleck;
    heights[k]=h;
    data[4*k]=255*(h+.12*fold+.087*chip+.12*grit+.14*fleck-.22*seam-.19*band+.36*quartz-.17*pit);
    data[4*k+3]=255*h;
  }
  for(let y=0,k=0;y<size;y++) for(let x=0;x<size;x++,k++) {
    const a=heights[y*size+((x-1)&mask)]-heights[y*size+((x+1)&mask)];
    const b=heights[((y-1)&mask)*size+x]-heights[((y+1)&mask)*size+x];
    const f=127/sqrt(a*a+b*b+.042);
    data[4*k+1]=127.5+a*f;
    data[4*k+2]=127.5+b*f;
  }
  const t=new T.DataTexture(new Uint8Array(data.buffer),size,size);
  t.name='shale';
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.magFilter=T.LinearFilter;
  t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true;
  t.anisotropy=base.anisotropy;
  t.needsUpdate=true;
  base.addEventListener('dispose',()=>{ t.dispose(); cache.delete(base); });
  cache.set(base,t);
  return t;
}

// Only the last few strides need the fine broken grains. Their scale is
// independent of the size and tilt of the formation or its bedding.
export const flint = texture => texture.anisotropy<=1
  ? 'vec4 flint(vec3 p,vec3 w,float d){ return vec4(0.); }'
  : /* glsl */`
  vec4 flint(vec3 p,vec3 w,float d){
    p*=2.14;
    vec3 x=dFdx(p), y=dFdy(p);
    if(d>10.) return vec4(0.);
    vec3 a=textureGrad(uRock,p.zy+.19,x.zy,y.zy).rgb-.5;
    vec3 b=textureGrad(uRock,p.xz+.87,x.xz,y.xz).rgb-.5;
    vec3 c=textureGrad(uRock,p.xy+.44,x.xy,y.xy).rgb-.5;
    vec3 slope=vec3(0.,a.b,a.g)*w.x+vec3(b.g,0.,b.b)*w.y+vec3(c.g,c.b,0.)*w.z;
    return vec4(slope,dot(vec3(a.r,b.r,c.r),w))*(1.-smoothstep(3.,10.,d));
  }
`;
