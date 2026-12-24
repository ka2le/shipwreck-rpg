// What the landmarks share. One weathered surface serves old timber, bone and heartwood; one stone wears the
// heat or the snow of the ground it stands in. Both are laid over the grove's own bark and rock.
import * as THREE from 'three';
import { kin } from '../leaf.js';
import { swap } from './ground.js';
import { LAND } from './habitat.js';

const colour = c => ({ value:new THREE.Vector3(...c) });

// Bark's relief and moss with other colours. Its second vertex value also darkens hollows in direct light
// past the reach of the one shadow map, where a doorway would otherwise shine.
export function weathered(bark, { dark, light, moss=1 }) {
  const m=bark.clone(), key=bark.customProgramCacheKey(), own={ uDark:colour(dark), uLight:colour(light), uMossy:{ value:moss } };
  m.customProgramCacheKey=()=>key+'-weathered';
  m.onBeforeCompile=(shader,renderer)=>{
    bark.onBeforeCompile(shader,renderer);
    Object.assign(shader.uniforms,own);
    shader.fragmentShader='uniform vec3 uDark, uLight; uniform float uMossy;\n'+shader.fragmentShader;
    swap(shader,'fragmentShader','diffuseColor.rgb = mix(cB, cM, mw);',`
      mw *= uMossy;
      vec3 cW = mix(uDark, uLight, smoothstep(.06, .80, bk.r*.9 + (vB.w - .5)*.5))*mix(.80, 1.14, bz.r);
      cW = mix(cW*vec3(.46,.50,.44), cW, smoothstep(.12, .72, vB.y + (bz.b - .5)*.5));
      diffuseColor.rgb = mix(cW, cM, mw);`);
    swap(shader,'fragmentShader','#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.directDiffuse *= mix(1., vB.y*vB.y, smoothstep(24., 52., vViewPosition.z));`);
  };
  return m;
}

// Alpha of the season map is bare stone: hot basalt here. Red is snow.
export function crag(rock, seasons) {
  const m=rock.clone(), key=rock.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-crag';
  m.onBeforeCompile=(shader,renderer)=>{
    rock.onBeforeCompile(shader,renderer);
    Object.assign(shader.uniforms,seasons);
    shader.fragmentShader=LAND+'\n'+shader.fragmentShader;
    swap(shader,'fragmentShader','diffuseColor.rgb = mix(cR, cM, mw);',`
      vec4 land = texture2D(uLand, (vWP.xz - uLandR.xy)*uLandR.zw);
      float heat = smoothstep(.12, .62, land.a);
      vec3 cH = mix(vec3(.0135,.013,.0145), vec3(.142,.130,.122), rk.r)*mix(.68, 1.16, bz.r);
      cH = mix(cH, vec3(.36,.215,.07), smoothstep(.56, .80, bz.b + (rk.a - .5)*.35)*smoothstep(.1, .7, rWN.y)*.42);
      mw *= 1. - .93*smoothstep(.72, .97, land.a);
      diffuseColor.rgb = mix(mix(cR, cH, heat), cM, mw);
      float lie = smoothstep(.34, .72, land.r)*smoothstep(.18, .62, rWN.y + (bz.g - .5)*.4 + (rk.a - .5)*.2);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.79,.855,.94), lie);`);
  };
  return m;
}

export function still(group, geometry, material, name, { cast=true, order=0 }={}) {
  const m=new THREE.Mesh(geometry,material);
  m.name=name; m.castShadow=cast; m.receiveShadow=true; m.renderOrder=order; m.matrixAutoUpdate=false; group.add(m);
  return m;
}

// Set out by hand: more of something the first walk already grew. A lighter tier may have none of it. The
// first walk's own plants let go early on the way down. These come in leaf by leaf from 40 m, well inside the
// distance at which their landmark puts them away as a whole.
const distant=new WeakMap();
export function copies(root, group, name, list, { cast=false, order=1 }={}) {
  const source=root.children.find(m=>m.isInstancedMesh && m.name===name);
  if (!source || !list.length) return null;
  if (!distant.has(source.material)) distant.set(source.material,kin(source.material,{ fade:[25,40,6] }));
  const m=new THREE.InstancedMesh(source.geometry,distant.get(source.material),list.length);
  list.forEach((q,i)=>m.setMatrixAt(i,q));
  m.name='relic-'+name; m.castShadow=cast; m.receiveShadow=true; m.renderOrder=order; m.matrixAutoUpdate=false; m.computeBoundingSphere();
  group.add(m);
  return m;
}
