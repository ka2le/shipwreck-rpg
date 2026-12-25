// The valley on its sunniest day. Its shape, lake, falls and ship are the ones from the full world. Here
// they get clean colours, a painted sky and light from behind the pilot. The deep wood's own plants stay
// away, understory.js grows a friendlier wood in their place.
import * as THREE from 'three';
import { SHADE_HEAD, shade } from '../valley-sword-01/environment/leaf.js';
import { daylight } from './daylight.js';
import { createSky } from './sky.js';
import { createLandmarks } from './landmarks.js';
import { createUnderstory } from './understory.js';

const { ShaderLib, Color }=THREE;
export const haze='#cdeeff';
const color=c=>({value:new Color(c)});
function swap(shader,stage,tag,code) {
  if(!shader[stage].includes(tag)) console.warn('[woods] missing '+tag);
  shader[stage]=shader[stage].replace(tag,()=>code);
}

// Colours of the lie of the land, read from the tiles the valley already streams. vG: tread, wet, moss, sky.
const LAND=far=>`
  vec2 gp=vWP.xz; vec3 gN=normalize(vWN);
  vec3 wide=texture2D(uNoise,gp*.0117+.3).rgb, mid=texture2D(uNoise,gp*.061).rgb;
  vec3 c=mix(uGrassA,uGrassB,smoothstep(.36,.62,wide.r*.6+mid.g*.4));
  c=mix(c,uGrassC,smoothstep(.5,.72,mid.r*.7+wide.b*.3)*.55);
  ${far ? '' : `
  float fine=texture2D(uNoise,gp*.37+.1).g;
  c*=.94+.13*fine;
  float edge=vG.x+(mid.b-.5)*.3+(fine-.5)*.16;
  c*=1.-.24*smoothstep(.2,.42,edge); // the grass throws a little shade on the trail
  c=mix(c,mix(uPathA,uPathB,fine*.7+mid.r*.4),smoothstep(.43,.55,edge));`}
  float sand=smoothstep(-91.5,-92.7,vWP.y+(mid.g-.5)*.9);
  c=mix(c,uSand*(.93+.14*mid.r),sand);
  float steep=smoothstep(.8,.62,gN.y+(mid.r-.5)*.2);
  ${far ? `
  float woods=smoothstep(.42,.58,texture2D(uNoise,gp*.021+.6).r)*smoothstep(70.,-30.,vWP.y+60.*(wide.g-.5))*smoothstep(-90.,-82.,vWP.y);
  c=mix(c,uWood,woods*.7);
  steep=max(steep*smoothstep(-60.,0.,vWP.y),smoothstep(30.,110.,vWP.y+70.*(wide.r-.5)));` : ''}
  c=mix(c,mix(uRockA,uRockB,mid.r*.6+wide.g*.5),steep);
  ${far ? 'c=mix(c,vec3(.93,.97,1.),smoothstep(70.,190.,vWP.y+90.*(wide.b-.5)+60.*(gN.y-.6)));' : ''}
  diffuseColor.rgb=c;`;

function sunnyGround(scene,shared) {
  const tiles=scene.getObjectByName('valley-ground'), done=new Set();
  const paint={uGrassA:color('#3f9238'),uGrassB:color('#58a83c'),uGrassC:color('#86c24c'),uWood:color('#2f7d3d'),uPathA:color('#c99a5e'),uPathB:color('#e6c48c'),
    uSand:color('#e8d3a0'),uRockA:color('#8d86a8'),uRockB:color('#bdb5cc'),uHaze:color(haze),uHazeTop:color('#a9d8ff'),uUnder:{value:1}};
  function dress(m) {
    done.add(m);
    // Six levels of detail share one drawing. Each keeps the distances at which its corners settle.
    const probe={uniforms:{},vertexShader:ShaderLib.lambert.vertexShader,fragmentShader:ShaderLib.lambert.fragmentShader};
    m.onBeforeCompile(probe);
    const {uMorph}=probe.uniforms, far=m.name==='valley-far';
    m.customProgramCacheKey=()=>'sunny-'+far;
    m.fog=false;
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,shared,paint,{uMorph});
      swap(shader,'vertexShader','#include <common>',`#include <common>
        attribute float aMorph; attribute vec4 aGround; uniform vec2 uMorph; varying vec4 vG; varying vec3 vWP,vWN;
        ${HILLS}`);
      swap(shader,'vertexShader','#include <project_vertex>',`
        vec4 gw=modelMatrix*vec4(transformed,1.);
        gw.y=mix(gw.y,aMorph,smoothstep(uMorph.x,uMorph.y,distance(gw.xz,cameraPosition.xz)));
        gw.y=hillY(gw.xyz);
        vWP=gw.xyz; vWN=objectNormal; vG=aGround;
        vec4 mvPosition=viewMatrix*gw; gl_Position=projectionMatrix*mvPosition;`);
      swap(shader,'fragmentShader','#include <common>',`#include <common>
        varying vec4 vG; varying vec3 vWP,vWN; uniform sampler2D uNoise; ${SHADE_HEAD}
        uniform vec3 uGrassA,uGrassB,uGrassC,uWood,uPathA,uPathB,uSand,uRockA,uRockB,uHaze,uHazeTop;`);
      swap(shader,'fragmentShader','#include <map_fragment>',LAND(far));
      if(!far) swap(shader,'fragmentShader','#include <lights_fragment_begin>',shade('0.'));
      swap(shader,'fragmentShader','#include <colorspace_fragment>',`#include <colorspace_fragment>
        { float r=distance(vWP,cameraPosition);
          float f=.86*(1.-exp(-r*.0021))+.1*smoothstep(8.,120.,r);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,sRGBTransferOETF(vec4(mix(uHaze,uHazeTop,smoothstep(0.,260.,vWP.y)),1.)).rgb,f*mix(1.,.72,smoothstep(20.,420.,vWP.y))); }`);
    };
    m.needsUpdate=true;
  }
  return ()=>{ for(const tile of tiles.children) if(!done.has(tile.material)) dress(tile.material); };
}

// Honey-coloured timber with soft moss for the ship, the hollow tree and its roots. aBark: grain, shade, moss, tone.
export function timber({uNoise},{dark='#8f5f38',light='#dba76c',moss='#79b43f',mossy=1,side=THREE.FrontSide}={}) {
  const m=new THREE.MeshLambertMaterial({side}), own={uNoise,uDark:color(dark),uLight:color(light),uMoss:color(moss),uMossy:{value:mossy}};
  m.customProgramCacheKey=()=>'toy-timber';
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,own);
    shader.vertexShader='attribute vec4 aBark; varying vec4 vB; varying vec2 vGrain; varying vec3 vUpward,vSpot;\n'+shader.vertexShader;
    swap(shader,'vertexShader','#include <begin_vertex>',`#include <begin_vertex>
      vB=aBark; vGrain=uv; vUpward=mat3(modelMatrix)*objectNormal; vSpot=(modelMatrix*vec4(position,1.)).xyz;`);
    shader.fragmentShader='uniform sampler2D uNoise; uniform vec3 uDark,uLight,uMoss; uniform float uMossy; varying vec4 vB; varying vec2 vGrain; varying vec3 vUpward,vSpot;\n'+shader.fragmentShader;
    swap(shader,'fragmentShader','#include <map_fragment>',`
      float grain=texture2D(uNoise,vec2(vGrain.x*.31,vGrain.y*.045)).g, patches=texture2D(uNoise,vSpot.xz*.05+vSpot.y*.03).r;
      vec3 c=mix(uDark,uLight,smoothstep(.2,.85,grain*.75+vB.w*.45))*mix(.72,1.,smoothstep(.2,.9,vB.y));
      c=mix(c,uMoss*(.86+.3*patches),smoothstep(.42,.6,normalize(vUpward).y*.62+(patches-.5)*.9+vB.z*.25)*uMossy);
      diffuseColor.rgb=c;`);
  };
  return m;
}

// Smooth stone for the falls: warm lilac, a few broad bands and a lawn on every ledge.
export function bluff({uNoise},{side=THREE.FrontSide}={}) {
  const m=new THREE.MeshLambertMaterial({side}), own={uNoise,uDark:color('#8c82a6'),uLight:color('#cfc4d8'),uMoss:color('#6db53c')};
  m.customProgramCacheKey=()=>'toy-bluff';
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,own);
    shader.vertexShader='varying vec3 vUpward,vSpot;\n'+shader.vertexShader;
    swap(shader,'vertexShader','#include <begin_vertex>',`#include <begin_vertex>
      vUpward=mat3(modelMatrix)*objectNormal; vSpot=(modelMatrix*vec4(position,1.)).xyz;`);
    shader.fragmentShader='uniform sampler2D uNoise; uniform vec3 uDark,uLight,uMoss; varying vec3 vUpward,vSpot;\n'+shader.fragmentShader;
    swap(shader,'fragmentShader','#include <map_fragment>',`
      float broad=texture2D(uNoise,vSpot.xz*.021+vSpot.y*.017).r, band=.5+.5*sin(vSpot.y*1.9+broad*9.);
      vec3 c=mix(uDark,uLight,smoothstep(.25,.8,broad*.7+band*.34));
      diffuseColor.rgb=mix(c,uMoss,smoothstep(.72,.84,normalize(vUpward).y+(broad-.5)*.3));`);
  };
  return m;
}

// Turquoise water under a blue sky. The surface keeps its own waves, mirror and foam.
function sunnyWater(scene) {
  const waters=scene.getObjectByName('valley-waters'), tints={lake:[.02,.36,.42],beck:[.05,.42,.42],river:[.05,.42,.42]};
  let material;
  for(const m of waters.children) {
    const tint=m.geometry.attributes.aTint;
    if(!tint) continue;
    material=m.material;
    if(tints[m.name]) for(let i=0;i<tint.count;i++) tint.setXYZ(i,...tints[m.name]);
    tint.needsUpdate=true;
  }
  const change=(from,to)=>{
    if(!material.fragmentShader.includes(from)) console.warn('[woods] water: '+from);
    material.fragmentShader=material.fragmentShader.replace(from,to);
  };
  change('mix(vec3(.80,.835,.81), vec3(.35,.53,.76), smoothstep(0., .34, d.y))','mix(vec3(.72,.92,1.), vec3(.3,.66,1.), smoothstep(0., .34, d.y))');
  change('mix(c, vec3(.12,.27,.53), smoothstep(.28, .95, d.y))','mix(c, vec3(.1,.4,.85), smoothstep(.28, .95, d.y))');
  change('mix(vec3(.15,.22,.23), vec3(.60,.68,.78)','mix(vec3(.24,.55,.38), vec3(.62,.78,.96)');
  change('mix(vec3(.060,.080,.052), vT.rgb','mix(vec3(.35,.5,.33), vT.rgb');
  material.needsUpdate=true;
}

const away=['valley-cover','valley-forest-3d','valley-air','hollow-elder','moonbell-drifts','valley-cards',
  'bone-garden','warm-stones','lantern','nest','frozen-hollow','frozen-tarn','mineral-basins','far-fall'];

// Beyond the trail the mountains settle into low hills, and the sky opens up. The same for a shader and for planting.
const SPINE=[[178,-321],[25,-345],[60,-420],[92,-452],[53,-530]], FOOT=-86;
const HILLS=`float hillY(vec3 p){
  float d=1e9;
  ${SPINE.slice(1).map(([x,z],i)=>`{ vec2 a=vec2(${SPINE[i].map(v=>v.toFixed(1))}), e=vec2(${[x-SPINE[i][0],z-SPINE[i][1]].map(v=>v.toFixed(1))}), q=p.xz-a; d=min(d,length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))); }`).join(' ')}
  float k=smoothstep(34.,130.,d)*(1.-.5*smoothstep(700.,1800.,d));
  return p.y<${FOOT.toFixed(1)} ? p.y : ${FOOT.toFixed(1)}+(p.y-(${FOOT.toFixed(1)}))*(1.-.8*k);
}`;
export function hillY(x,y,z) {
  let d=1e9;
  for(let i=1;i<SPINE.length;i++) {
    const [ax,az]=SPINE[i-1], ex=SPINE[i][0]-ax, ez=SPINE[i][1]-az, t=Math.min(1,Math.max(0,((x-ax)*ex+(z-az)*ez)/(ex*ex+ez*ez)));
    d=Math.min(d,Math.hypot(x-ax-ex*t,z-az-ez*t));
  }
  const s=Math.min(1,Math.max(0,(d-34)/96)), k=s*s*(3-2*s);
  return y<FOOT ? y : FOOT+(y-FOOT)*(1-.8*k);
}
function sunnyValley(env) {
  const {scene,shared,renderer}=env, valley=scene.getObjectByName('wide-valley');
  for(const name of away) valley.getObjectByName(name)?.removeFromParent();
  const relics=[];
  valley.traverse(o=>{ if(/^relic-/.test(o.name)) relics.push(o); });
  for(const o of relics) o.removeFromParent();
  const lights=[];
  scene.traverse(o=>{ if(o.isLight || o.name==='sky' || o.name==='far-range') lights.push(o); });
  for(const o of lights) { o.removeFromParent(); if(o.isLight) o.castShadow=false; }
  const wood=timber(shared);
  valley.getObjectByName('meadow-hull').traverse(m=>{ if(m.isMesh) m.material=wood; });
  sunnyWater(scene);
  const ground=sunnyGround(scene,shared);
  const day=daylight(scene,env,{from:[.36,.76,.54],sun:3.5,sky:'#d9f1ff',ground:'#a9d37c',fill:2.6,shade:.5,size:1536});
  const sky=createSky({low:haze,mid:'#86cdff',top:'#3d9bf2',sun:[-.62,.34,-.7],shine:.55,turn:.08});
  scene.add(sky.dome);
  scene.background=new Color(haze);
  scene.fog=new THREE.FogExp2(haze,.0062);
  return {
    update(time,dt,camera) {
      ground();
      // The valley sets its own air every frame. Ours is clear, and turns to the colour of the sky far off.
      shared.uSunDir.value.copy(day.dir);
      shared.uFogP.value.set(.0016,.0075,-70,1);
      shared.uFogCool.value.setRGB(.62,.86,1.);
      shared.uFogWarm.value.setRGB(1.,.95,.8);
      day.update(camera.position,dt);
      sky.update(time,camera);
    }
  };
}

export async function woodland(env,world) {
  const {scene,breathe}=env, day=sunnyValley(env);
  await breathe();
  const plants=await createUnderstory(env,hillY);
  await breathe();
  const landmarks=createLandmarks(env);
  scene.getObjectByName('first-walk').removeFromParent(); // everything has been borrowed from it by now
  return {
    scene,eye:.86,look:{tone:THREE.NeutralToneMapping,exposure:1},
    update(s,time,dt,camera) {
      world.update(time,dt,camera,env.ahead(s+20));
      day.update(time,dt,camera);
      plants.update(s,time,camera);
      landmarks(camera);
    }
  };
}
