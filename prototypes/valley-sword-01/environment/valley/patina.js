import { smooth } from '../../../valley-01/util.js';
import { swap } from './ground.js';
import { LAKE } from './geography.js';

// Measure staining up from the actual bank, including the overturned bow.
// Sample a half-metre grid only where the material meets the ground.
export function bankStain(geometry,land,level) {
  const { position:p, aBark:coat }=geometry.attributes, heights=new Map();
  for (let i=0;i<p.count;i++) {
    const y=p.getY(i);
    if (y>level+2) continue;
    const x=Math.round(p.getX(i)*2), z=Math.round(p.getZ(i)*2), key=x*8192+z;
    if (!heights.has(key)) heights.set(key,land.height(x*.5,z*.5));
    const damp=smooth(.79,.005,y-heights.get(key));
    coat.setY(i,coat.getY(i)*(1-.47*damp));
    coat.setZ(i,coat.getZ(i)+.33*damp);
  }
  return geometry;
}

// Reuse the valley's textures, light, fog and shadows. Bone takes its small
// pits from the stone atlas and no longitudinal grain from the tree bark.
export function ivory(rock) {
  const m=rock.clone();
  m.customProgramCacheKey=()=>rock.customProgramCacheKey()+'-ivory';
  m.onBeforeCompile=(sh,renderer)=>{
    rock.onBeforeCompile(sh,renderer);
    sh.vertexShader='attribute vec4 aBark; varying vec4 vBone;\n'+sh.vertexShader;
    sh.fragmentShader='varying vec4 vBone;\n'+sh.fragmentShader;
    swap(sh,'vertexShader','vWP = gw.xyz;', 'vWP = gw.xyz; vBone = aBark;');
    swap(sh,'fragmentShader','diffuseColor.rgb = mix(cR, cM, mw);',`
      float polish=smoothstep(.15,.80,rk.r*.42 + bz.r*.46 + .25*vBone.w);
      vec2 chipUV=vWP.xz*vec2(.21,.17)+vWP.y*vec2(.047,-.076);
      vec4 chip=texture2D(uNoise,chipUV+.013*rk.gb);
      float stain=smoothstep(.40,.76,bz.b*.33+chip.r*.34+vBone.z*.45+rk.a*.16);
      float chalk=smoothstep(.19,.42,rk.r + .25*(bz.r-.5));
      float fissure=(1.-smoothstep(.007,.023+fwidth(chip.g)*.55,abs(chip.g-.5)))*smoothstep(.46,.69,chip.b);
      vec3 shell=mix(vec3(.32,.23,.143),vec3(.785,.708,.535),polish);
      shell*=mix(.60,1.,chalk)*mix(.34,1.,vBone.y)*(1.-.78*fissure);
      shell=mix(shell,shell*vec3(.47,.39,.255),stain);
      mw=smoothstep(.51,.86,vBone.z + .18*rWN.y + .76*(bz.g-.5) + .47*(bm.a-.45));
      diffuseColor.rgb=mix(shell,cM,mw*.86);
      rk.a *= .55+.45*vBone.y;`);
    swap(sh,'fragmentShader','rWN + bump*2.1','rWN + bump*mix(.40,1.8,mw)');
    swap(sh,'fragmentShader','#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.indirectDiffuse *= vBone.y;
      reflectedLight.directDiffuse *= smoothstep(.01,.78,vBone.y);`);
  };
  return m;
}

// The pale timber around snapped ends shows through remnants of the old
// blue-green strakes. Salt bleach above the tide mark, algae below.
export function driftwood(bark) {
  const m=bark.clone();
  m.customProgramCacheKey=()=>bark.customProgramCacheKey()+'-driftwood';
  m.onBeforeCompile=(sh,renderer)=>{
    bark.onBeforeCompile(sh,renderer);
    swap(sh,'fragmentShader','diffuseColor.rgb = mix(cB, cM, mw);',`
      float age=clamp(.17+.71*vB.w + (bz.r-.5)*.8,0.,1.);
      float fibre=smoothstep(.02,.84,bk.r*.74+.28*bz.b);
      vec3 plank=mix(vec3(.068,.032,.016),vec3(.32,.216,.127),fibre);
      plank=mix(plank,vec3(.38,.337,.261)*(.53+.63*fibre),age*.8);
      float paint=smoothstep(.43,.64,bz.g*.68+bm.a*.33+(bk.r-.5)*.47);
      if(vB.x>1.1) plank=mix(plank,vec3(.034,.144,.139)*(.46+.78*fibre),paint*.91);
      if(vB.x<0.) plank=mix(vec3(.031,.017,.011),vec3(.25,.095,.032),fibre*bz.b);
      float damp=smoothstep(${LAKE-.08},${LAKE+.65},vWP.y+.18*(bm.r-.5)+.47*(bz.b-.5));
      plank*=mix(vec3(.23,.30,.23),vec3(1.),damp)*mix(.36,1.,vB.y);
      mw=mix(.7,mw,damp);
      diffuseColor.rgb=mix(plank,cM,mw*.87);`);
    swap(sh,'fragmentShader','vec2(1. + vB.x, 1.)','vec2(.73,.59)');
    swap(sh,'fragmentShader','#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.directDiffuse *= .35+.65*vB.y;`);
  };
  return m;
}
