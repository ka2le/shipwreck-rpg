import * as T from 'three';
import { Geo, Rand, TAU, lerp, place, smooth, sweep } from '../valley-01/util.js';
import { blade } from '../valley-01/foliage.js';

const bell = x => Math.exp(-x*x);
const seam = x => 13.42 + 1.64*(x/8)**2 + .12*Math.sin(.63*x);
const arch = x => Math.max(0,1-(x/8.4)**2);

// Sculpt a continuous bank from the cheek to the brow. The whorl of
// wrinkles, the lash roots and the moss all sample this same surface.
function socket(noise,x,y) {
  const u = x/8.4, w = arch(x), eye = smooth(1.11,.88,Math.abs(u));
  const t = y-seam(x), ripple = noise.fbm(.56*x,1.17*y);
  const fold = t - 4.07*w**.76 + ripple*.16;
  const crease = t + 1.52*w + .24*ripple;
  const line = t + .025*ripple;
  const wrinkle = Math.sin(17*fold+3*ripple) * bell(fold/1.35)
    + Math.sin(17*crease+3*ripple) * bell(crease);
  const furrows = bell((fold+.52+ripple*.16)/.097)+.52*bell((fold+.8+ripple*.22)/.081)
    + bell((crease+.36)/.12)+.43*bell((t-.36-w-.55*ripple)/.086);
  const globe = 2.26*bell((t-1.6*w)/2.86)*w;
  const lid = .31*bell((t-.36)/.39) - .31*bell(line/.108)
    - .62*bell(fold/.31) + .36*bell((t+.44)/.41) - .29*bell(crease/.26);
  const brow = 1.33*bell((fold-1.19)/1.07);
  const bed = -10.52 - .012*x*x - .083*(y-13)**2;
  const z = bed + globe + lid*eye + brow + .038*wrinkle - .114*furrows + ripple*(1.55-eye*1.35)
    + 1.03*noise.fbm(.23*x,.28*y)*(1-eye);
  const ageing = noise.fbm(x*.37,y*.53);
  const moss = smooth(.32,.68, Math.max(smooth(-.2,.92,fold),smooth(-.02,-1.62,crease),
    1-eye)+ageing*.88+ripple*.49);
  const shade = (1-.93*bell(line/.145)*eye)*(1-.72*bell(fold/.31)*eye)
    * (1-.5*bell(crease/.25)*eye)*(1-.43*furrows);
  return {z,moss,shade,wrinkle,ripple};
}

export function eyelid(scene,noise,tex,mats) {
  const r = Rand(9932);
  const face = new T.Group();
  scene.add(face);
  const skin = new Geo({color:3}), points = [], colors = [], tufts = [], fronds = [];
  const rows = 169, cols = 215;
  for(let i=0;i<rows;i++) for(let j=0;j<cols;j++) {
    const x=lerp(-14,14,j/(cols-1)), y=lerp(5,22,i/(rows-1));
    const {z,moss,shade,wrinkle,ripple} = socket(noise,x,y);
    points.push(x,y,z);
    const ash = (.77+.53*ripple+.077*wrinkle)*shade;
    const warmth = bell((y-seam(x)-.46)/.6)*arch(x);
    colors.push([
      ash*lerp(.242+warmth*.092,.063,moss),
      ash*lerp(.154-warmth*.024,.125,moss),
      ash*lerp(.089-warmth*.046,.023,moss)
    ]);
    if(moss>.44 && z>-14 && r()<.1) {
      const s=r.range(.18,.67);
      tufts.push(place(x,y,z-.13,r()*TAU,s,null,0,s*r.range(.41,1.3),s*.67));
      const thicket = noise.fbm(.34*x,.27*y);
      if(r()<.22+thicket*.58)fronds.push(place(x,y,z+.03,r()*TAU,r.range(.43,1.66)));
    }
  }
  skin.surface(rows,cols,points,false,(i,j)=>[j*.053,i*.058],(i,j)=>[colors[i*cols+j]]);
  const weathered = new T.MeshPhongMaterial({
    vertexColors:true,bumpMap:tex.earth,bumpScale:.13,specular:0x161509,shininess:8
  });
  weathered.onBeforeCompile = shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float mottling = texture2D(bumpMap,vBumpMapUv).r;
      float grain = texture2D(bumpMap,vBumpMapUv*4.).r;
      diffuseColor.rgb *= .4+1.01*mottling+.68*grain;
    `);
  };
  const cheek = new T.Mesh(skin.build(),weathered);
  cheek.castShadow=cheek.receiveShadow=true;
  face.add(cheek);
  const carpet = new T.MeshLambertMaterial({bumpMap:tex.moss,bumpScale:.086});
  carpet.onBeforeCompile = shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float fuzz = texture2D(bumpMap,vBumpMapUv*1.75).r;
      diffuseColor.rgb *= .24 + fuzz*1.68;
    `);
  };
  const moss = new T.InstancedMesh(new T.IcosahedronGeometry(1,0),carpet,tufts.length);
  tufts.forEach((m,i)=>{
    moss.setMatrixAt(i,m);
    moss.setColorAt(i,new T.Color().setRGB(r.range(.038,.142),r.range(.069,.17),.019));
  });
  const tendrils = new Geo();
  for(let i=0;i<64;i++) {
    const x=r.range(-8,8), y=seam(x)-1.81*arch(x)-r.range(.57,1.36);
    const z=socket(noise,x,y).z;
    const length=r.range(.56,2.81), path=[];
    for(let n=0;n<=8;n++) {
      const t=n/8, dx=.09*Math.sin(x*5+t*8);
      const p=new T.Vector3(x+dx,y-t*length,z+Math.sqrt(t)*.43);
      path.push(p);
      if(n%2 && r()<.73)fronds.push(place(p.x,p.y,p.z,r()*TAU,r.range(.13,.41)));
    }
    sweep(tendrils,path,t=>.047*(1-t)+.008,4,(t,u)=>[u,t],()=>[]);
  }
  face.add(new T.Mesh(tendrils.build(),new T.MeshLambertMaterial({color:0x49552b})));
  const fern = new Geo({aFx:4});
  for(let i=0;i<5;i++) {
    blade(fern,i%2?'frondA':'frondB',{yaw:i*TAU/5,L:r.range(.51,1.23),
      W:.33,p0:r.range(.18,.96),curl:r.range(1.63,2.77),rows:5,fold:-.09,rnd:r()});
  }
  const fringePlants = new T.InstancedMesh(fern.build(),mats.fern,fronds.length);
  fronds.forEach((m,i)=>fringePlants.setMatrixAt(i,m));
  moss.receiveShadow=fringePlants.receiveShadow=true;
  face.add(moss,fringePlants);

  // Two uneven rows of tapered, downward-curled lashes. The outer ones
  // sweep toward the temples. The dark waterline stays sealed throughout.
  const lashes = new Geo();
  const rim = [];
  for(let i=0;i<=164;i++) {
    const x=i*.1-8.2, y=seam(x);
    rim.push(new T.Vector3(x,y,socket(noise,x,y+.17).z-.04));
  }
  const uv = (t,u,length)=>[u,length];
  sweep(lashes,rim,t=>.055+.064*Math.sin(t*Math.PI),8,uv,()=>[]);
  for(let i=0;i<113;i++) {
    const x=-8+16*(i+r())/113, y=seam(x)+r.range(.05,.17);
    const z=socket(noise,x,y).z-.09;
    const size=r.range(.77,1.44)*(1.36-.61*Math.abs(x/8));
    const flare=x*.12+r.range(-.24,.24), curl=r.range(.86,1.27);
    const thick=r.range(.045,.101);
    const path=[];
    for(let n=0;n<=9;n++) {
      const t=n/9;
      path.push(new T.Vector3(x+flare*t*size,y-size*(t*curl-.26*t**4),
        z+size*(.74*t+.38*t**3)));
    }
    sweep(lashes,path,t=>thick*(1-t**1.5)+.003,5,uv,()=>[]);
  }
  const fringe = new T.Mesh(lashes.build(),new T.MeshPhongMaterial({
    color:0x281712,shininess:13,specular:0x292019
  }));
  fringe.castShadow=fringe.receiveShadow=true;
  face.add(fringe);
  return face;
}
