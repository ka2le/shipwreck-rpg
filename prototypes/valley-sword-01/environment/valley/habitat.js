// Who grows where. woodland() is one density for trees, for the shade beneath them and for what the ground
// does under both. The same facts are painted into a small map that every plant reads at its root, so a
// bush that crosses a seam wears the colours of the side it stands on.
import * as THREE from 'three';
import { clamp, smooth } from '../../../valley-01/util.js';
import { LEAN } from '../leaf.js';
import { LAKE, PLACES, VIEWS } from './geography.js';
import { createForestPattern } from './forest-pattern.js';
import { swap } from './ground.js';

const { abs, atan2, floor, hypot, max, min, sqrt } = Math;
const EYE={ x:-8.35, z:-68.5, y:-8.4 };

// Far from every trail the woods close up and climb the slopes to a ragged tree line, well above the one that
// the passes keep. out: how far beyond the ground that is planted tree by tree, 0 inside and 1 outside.
export const OUTER={ x0:-632, x1:632, z0:-1470, z1:110 };
const slopeWood=(n2,x,z,y)=>smooth(212,78,y+36*n2(x*.0061,z*.0061+3)+16*n2(x*.021+5,z*.021))*clamp(.72+.75*n2(x*.0074+2,z*.0074),.12,1);
const outside=(x,z)=>smooth(-70,0,max(OUTER.x0-x,x-OUTER.x1,OUTER.z0-z,z-OUTER.z1));
// How far a place lies from the nearest trail, looked up in a coarse grid: 0 within 60 m and 1 from 170 m on.
function remoteness(trails) {
  const step=40, nx=36, nz=44, x0=-700, z0=-1540, grid=new Float32Array(nx*nz), points=trails.flatMap(line=>line.pts.filter((p,i)=>i%3===0));
  for (let j=0; j<nz; j++) for (let i=0; i<nx; i++) {
    const x=x0+i*step, z=z0+j*step; let d=1e9;
    for (const p of points) d=min(d,(p.x-x)**2+(p.z-z)**2);
    grid[j*nx+i]=sqrt(d);
  }
  return (x,z)=>{
    const u=clamp((x-x0)/step,0,nx-1.001), v=clamp((z-z0)/step,0,nz-1.001), i=floor(u), j=floor(v), a=u-i, b=v-j, o=j*nx+i;
    return smooth(60,170,(grid[o]*(1-a)+grid[o+1]*a)*(1-b)+(grid[o+nx]*(1-a)+grid[o+nx+1]*a)*b);
  };
}

export function createWoodland({ noise:{ n2 }, lakeQ, season, paint, trails }, dense=false, gaps=null) {
  const { elder, bones, hull, lantern, vents, hollow, fall, nest }=PLACES;
  // Open ground: x, z, radius, how much stays.
  const clear=[[elder.x,elder.z,24,0],[bones.x,bones.z,44,.06],[hull.x,hull.z-8,84,.05],[lantern.x,lantern.z,17,0],[vents.x,vents.z,40,.04],[hollow.x,hollow.z,25,.05],[fall.x,fall.z,40,0],[nest.x,nest.z,40,0],
    [8,-352,15,0],...VIEWS.map(v=>[v.x,v.z,paint ? 5 : 13,0])];
  if (paint) {
    clear[2]=[hull.x,hull.z-8,43,.07];
    clear.push([-81,-199,10,0],[-41,-140,6,0],[-68,-155,9,0]);
  }
  const remote=dense ? remoteness(trails) : ()=>0;
  const canopy=dense && paint && gaps ? createForestPattern(n2,gaps) : null;
  // wild=false leaves out what only grows because the place is remote.
  function woodland(x,z,y,wild=true) {
    const out=dense ? outside(x,z) : 0;
    if (out===0) return inside(x,z,y,wild);
    const slope=y-LAKE<.7 ? 0 : slopeWood(n2,x,z,y);
    return out===1 ? slope : inside(x,z,y,wild)*(1-out)+slope*out;
  }
  woodland.remote=remote;
  woodland.canopy=canopy;
  return woodland;
  function inside(x,z,y,wild) {
    const up=y-LAKE, far=wild && up>.7 ? remote(x,z) : 0;
    if (up<.7 || y>(paint ? 112 : 84) && !far) return 0;
    let w=.52+.66*n2(x*.0088+7,z*.0088)+.34*n2(x*.027,z*.027+9)+.24*smooth(6,34,up);
    // The floor stays a meadow with groves standing about in it. High up, the wind has the last word.
    w-=.44*smooth(13,4,up);
    if (paint) {
      const p=paint(x,z), variation=.42*n2(x*.018,z*.018+8)+.22*n2(x*.057,z*.057);
      w=w*(1-p.cover)+p.forest+p.cover*variation;
      w*=smooth(111,66,y+9*n2(x*.017,z*.017+3));
      if (far) w=max(w,far*slopeWood(n2,x,z,y));
    } else w*=smooth(70,42,y+9*n2(x*.017,z*.017+3));
    const s=season(x,z,0); if (s.autumn>0) w=max(w,s.autumn*(.80+.35*n2(x*.02,z*.02)));
    w*=(1-s.mineral)*(1-.9*s.hot);
    for (let i=0; i<clear.length; i++) {
      const c=clear[i], dx=x-c[0], dz=z-c[1], r=c[2], d2=dx*dx+dz*dz;
      if (d2<2.1025*r*r) w*=c[3]+(1-c[3])*smooth(r*.85,r*1.45,sqrt(d2));
    }
    if (up<8) w*=smooth(1.02,paint ? 1.12 : 1.24,lakeQ(x,z));
    if (z<-74 && z>-430) {
      // Leave the lake in view from the first overlook, over the heads of the trees on the spur.
      const d=hypot(x-EYE.x,z-EYE.z), a=atan2(x-EYE.x,EYE.z-z), see=smooth(-.26,-.17,a)*smooth(.46,.35,a);
      if (see>0 && y+14>EYE.y-.142*d) w*=1-(paint ? .72 : .95)*see;
    }
    w=clamp(w,0,1);
    return canopy ? w*canopy(x,z) : w;
  }
}

const MAP={ x:-640, z:-1480, step:5, nx:256, nz:320 };
// The first walk stands under its own great trees from end to end, whatever woodland() would have put there.
const roofed=(x,z)=>.95*smooth(56,42,abs(x))*smooth(-86,-72,z)*smooth(48,34,z);
// Red snow, green autumn, blue woodland, alpha bare stone. Blue also tells how much shade to expect where the
// shadow map does not reach.
export function* paintLand(land, woodland) {
  const { nx, nz, step }=MAP, data=new Uint8Array(nx*nz*4);
  for (let j=0,o=0; j<nz; j++) {
    for (let i=0; i<nx; i++,o+=4) {
      const x=MAP.x+(i+.5)*step, z=MAP.z+(j+.5)*step, p=land.probe(x,z), y=p.y, s=land.season(x,z,p.snow);
      data[o]=255*s.snow; data[o+1]=255*s.autumn; data[o+3]=255*max(s.mineral,s.hot);
      data[o+2]=255*max(woodland(x,z,y),roofed(x,z));
    }
    if (j%32===31) yield;
  }
  const t=new THREE.DataTexture(data,nx,nz,THREE.RGBAFormat);
  t.magFilter=t.minFilter=THREE.LinearFilter; t.needsUpdate=true; t.name='valley-seasons';
  return { uLand:{ value:t }, uLandR:{ value:new THREE.Vector4(MAP.x,MAP.z,1/(nx*step),1/(nz*step)) } };
}

// The same map read on this side: snow, autumn, woodland and bare stone at one place, as the shaders see them.
export function seasonAt({ uLand:{ value:{ image:{ data } } } }, x, z, out) {
  const { nx, nz, step }=MAP, u=clamp((x-MAP.x)/step-.5,0,nx-1.001), v=clamp((z-MAP.z)/step-.5,0,nz-1.001), i=Math.floor(u), j=Math.floor(v), a=u-i, b=v-j, o=(j*nx+i)*4;
  for (let k=0; k<4; k++) out[k]=((data[o+k]*(1-a)+data[o+4+k]*a)*(1-b)+(data[o+nx*4+k]*(1-a)+data[o+nx*4+4+k]*a)*b)/255;
  return out;
}

export const LAND = /* glsl */`uniform sampler2D uLand; uniform vec4 uLandR;`;
// Leaves turn by their own clock: some gold, some red, a few still green.
export const TURN = /* glsl */`
vec3 turned(vec3 c, float who, float much){
  float l = dot(c, vec3(.30,.55,.15));
  vec3 a = mix(vec3(1.95,.36,.055), vec3(1.72,.92,.10), smoothstep(.18, .62, who));
  return mix(c, a*(l*1.65 + .012), much*smoothstep(1.02, .86, who));
}`;
// Snow lies on what is broad, lit from above and out in the open. Between the twigs, beneath them and close to
// the stem the green stays, on the fullest bough as well. load: how much has fallen here, part: a number of the
// spray's own, up: its normal, tone: how light the leaf is, open: 0 at the stem and 1 outside.
export const SNOW = /* glsl */`
float snowLies(float load, float part, float up, float tone, float open){
  float k = smoothstep(.26, .82, load*(.78 + .44*fract(part*5.73)));
  return .84*k*smoothstep(-.10, .60, up)*smoothstep(.012, .088, tone + .03*k)*smoothstep(.12, .66, open);
}
vec3 snowOn(vec3 c, float tone, float lies){ return mix(c, mix(vec3(.38,.50,.68), vec3(.83,.885,.95), smoothstep(.012, .15, tone)), lies); }`;

const done=new WeakMap();
// The same material after a change of season. Trunks and stones only take the snow. sag: metres by which a
// loaded limb hangs lower at its end, where it also moves less in the wind.
export function seasonal(base, seasons, { snow=1, sag=0, autumn=1 }={}) {
  if (done.has(base)) return done.get(base);
  const m=base.clone(), key=base.customProgramCacheKey(), leafy=key.includes('leaf-'), rate=snow.toFixed(2);
  m.customProgramCacheKey=()=>key+'-season'+rate+(sag ? '-sag'+sag : '')+(autumn!==1 ? '-turn'+autumn : '');
  m.onBeforeCompile=(shader,renderer)=>{
    base.onBeforeCompile(shader,renderer);
    Object.assign(shader.uniforms,seasons);
    const hash='float rnd = fract(sin(dot(org.xz, vec2(12.9898,78.233))) * 43758.5453);';
    shader.vertexShader=`${LAND} varying vec4 vSe;\n`+shader.vertexShader;
    swap(shader,'vertexShader',hash,`${hash}
      { vec3 at = (modelMatrix*vec4(org, 1.)).xyz; vSe = vec4(texture2D(uLand, (at.xz - uLandR.xy)*uLandR.zw).rgb, rnd); }`);
    if (leafy && sag) swap(shader,'vertexShader',LEAN,`${LEAN.replace('*aFx.x; }','*aFx.x*(1. - .55*vSe.x);')} gw.y -= ${sag.toFixed(2)}*vSe.x*aFx.x; }`);
    shader.fragmentShader=`varying vec4 vSe; ${TURN} ${SNOW}\n`+shader.fragmentShader;
    const load=`vSe.x*${rate}*(.72 + .5*fract(vSe.w*7.3))`;
    if (leafy) swap(shader,'fragmentShader','#include <alphatest_fragment>',`
      if (vSe.x + vSe.y > .003) {
        float tone = dot(diffuseColor.rgb, vec3(.30,.55,.15));
        diffuseColor.rgb = turned(diffuseColor.rgb, fract(vFx.x*.45 + vSe.w*1.7), vSe.y*${autumn.toFixed(2)});
        diffuseColor.rgb = snowOn(diffuseColor.rgb, tone, snowLies(${load}, vFx.x, normalize(vWN).y, tone, vFx.z)*(gl_FrontFacing ? 1. : .3));
      }
      #include <alphatest_fragment>`);
    else swap(shader,'fragmentShader','#include <alphatest_fragment>',`
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80,.86,.94), smoothstep(.30, .75, ${load})*smoothstep(-.05, .62, normalize(vWN).y));
      #include <alphatest_fragment>`);
  };
  done.set(base,m);
  return m;
}
