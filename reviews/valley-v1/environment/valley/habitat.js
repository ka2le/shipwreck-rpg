// Who grows where. woodland() is one density for trees, for the shade beneath them and for what the ground
// does under both. The same facts are painted into a small map that every plant reads at its root, so a
// bush that crosses a seam wears the colours of the side it stands on.
import * as THREE from 'three';
import { clamp, smooth } from '../../../../prototypes/valley-01/util.js';
import { LAKE, PLACES, VIEWS } from './geography.js';
import { swap } from './ground.js';

const { atan2, hypot, max } = Math;
const EYE={ x:-8.35, z:-68.5, y:-8.4 };

export function createWoodland({ noise:{ n2 }, lakeQ, season }) {
  const { elder, bones, hull, lantern, vents, hollow, fall, nest }=PLACES;
  // Open ground: x, z, radius, how much stays.
  const clear=[[elder.x,elder.z,24,0],[bones.x,bones.z,44,.06],[hull.x,hull.z-8,84,.05],[lantern.x,lantern.z,17,0],[vents.x,vents.z,40,.04],[hollow.x,hollow.z,25,.05],[fall.x,fall.z,40,0],[nest.x,nest.z,40,0],
    [8,-352,15,0],...VIEWS.map(v=>[v.x,v.z,13,0])];
  return function woodland(x,z,y) {
    const up=y-LAKE;
    if (up<.7 || y>84) return 0;
    let w=.52+.66*n2(x*.0088+7,z*.0088)+.34*n2(x*.027,z*.027+9)+.24*smooth(6,34,up);
    // The floor stays a meadow with groves standing about in it. High up, the wind has the last word.
    w-=.44*smooth(13,4,up);
    w*=smooth(70,42,y+9*n2(x*.017,z*.017+3));
    const s=season(x,z,0); if (s.autumn>0) w=max(w,s.autumn*(.80+.35*n2(x*.02,z*.02)));
    w*=(1-s.mineral)*(1-.9*s.hot);
    for (const [cx,cz,r,keep] of clear) { const d=hypot(x-cx,z-cz); if (d<r*1.45) w*=keep+(1-keep)*smooth(r*.85,r*1.45,d); }
    if (up<8) w*=smooth(1.02,1.24,lakeQ(x,z));
    if (z<-74 && z>-430) {
      // Leave the lake in view from the first overlook, over the heads of the trees on the spur.
      const d=hypot(x-EYE.x,z-EYE.z), a=atan2(x-EYE.x,EYE.z-z), see=smooth(-.26,-.17,a)*smooth(.46,.35,a);
      if (see>0 && y+14>EYE.y-.142*d) w*=1-.95*see;
    }
    return clamp(w,0,1);
  };
}

const MAP={ x:-640, z:-1480, step:5, nx:256, nz:320 };
// Red snow, green autumn, blue woodland, alpha bare stone.
export function* paintLand(land, woodland) {
  const { nx, nz, step }=MAP, data=new Uint8Array(nx*nz*4);
  for (let j=0,o=0; j<nz; j++) {
    for (let i=0; i<nx; i++,o+=4) {
      const x=MAP.x+(i+.5)*step, z=MAP.z+(j+.5)*step, p=land.probe(x,z), y=p.y, s=land.season(x,z,p.snow);
      data[o]=255*s.snow; data[o+1]=255*s.autumn; data[o+3]=255*max(s.mineral,s.hot);
      data[o+2]=255*woodland(x,z,y);
    }
    if (j%32===31) yield;
  }
  const t=new THREE.DataTexture(data,nx,nz,THREE.RGBAFormat);
  t.magFilter=t.minFilter=THREE.LinearFilter; t.needsUpdate=true; t.name='valley-seasons';
  return { uLand:{ value:t }, uLandR:{ value:new THREE.Vector4(MAP.x,MAP.z,1/(nx*step),1/(nz*step)) } };
}

export const LAND = /* glsl */`uniform sampler2D uLand; uniform vec4 uLandR;`;
// Leaves turn by their own clock: some gold, some red, a few still green.
export const TURN = /* glsl */`
vec3 turned(vec3 c, float who, float much){
  float l = dot(c, vec3(.30,.55,.15));
  vec3 a = mix(vec3(1.95,.36,.055), vec3(1.72,.92,.10), smoothstep(.18, .62, who));
  return mix(c, a*(l*1.65 + .012), much*smoothstep(1.02, .86, who));
}`;

const done=new WeakMap();
// The same material after a change of season. Trunks and stones only take the snow.
export function seasonal(base, seasons, { snow=1 }={}) {
  if (done.has(base)) return done.get(base);
  const m=base.clone(), key=base.customProgramCacheKey(), leafy=key.includes('leaf-'), rate=snow.toFixed(2);
  m.customProgramCacheKey=()=>key+'-season'+rate;
  m.onBeforeCompile=(shader,renderer)=>{
    base.onBeforeCompile(shader,renderer);
    Object.assign(shader.uniforms,seasons);
    const hash='float rnd = fract(sin(dot(org.xz, vec2(12.9898,78.233))) * 43758.5453);';
    shader.vertexShader=`${LAND} varying vec4 vSe;\n`+shader.vertexShader;
    swap(shader,'vertexShader',hash,`${hash}
      { vec3 at = (modelMatrix*vec4(org, 1.)).xyz; vSe = vec4(texture2D(uLand, (at.xz - uLandR.xy)*uLandR.zw).rgb, rnd); }`);
    shader.fragmentShader=`varying vec4 vSe; ${TURN}\n`+shader.fragmentShader;
    const lay=`diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80,.86,.94), smoothstep(.30, .75, vSe.x*${rate}*(.72 + .5*fract(vSe.w*7.3)) )*smoothstep(-.05, .62, normalize(vWN).y));`;
    if (leafy) swap(shader,'fragmentShader','#include <alphatest_fragment>',`diffuseColor.rgb = turned(diffuseColor.rgb, fract(vFx.x*.45 + vSe.w*1.7), vSe.y); ${lay}\n#include <alphatest_fragment>`);
    else swap(shader,'fragmentShader','#include <alphatest_fragment>',`${lay}\n#include <alphatest_fragment>`);
  };
  done.set(base,m);
  return m;
}
