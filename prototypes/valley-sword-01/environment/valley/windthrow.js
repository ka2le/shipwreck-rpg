// The same bark as the standing trees, worn through in places. The grain
// coordinate has already been bent around old branch sockets by the mesh.
import { swap } from './ground.js';

export function windthrow(base) {
  const m=base.clone(), key=base.customProgramCacheKey()+'-windthrow';
  m.customProgramCacheKey=()=>key;
  m.onBeforeCompile=(shader,renderer)=>{
    base.onBeforeCompile(shader,renderer);
    shader.vertexShader='attribute vec3 aKnot; varying vec3 vKnot;\n'+shader.vertexShader;
    shader.fragmentShader='varying vec3 vKnot;\n'+shader.fragmentShader;
    swap(shader,'vertexShader','#include <begin_vertex>','#include <begin_vertex>\n vKnot = aKnot;');
    swap(shader,'fragmentShader','diffuseColor.rgb = mix(cB, cM, mw);',`
      vec4 streak = texture2D(uNoise, vUv0*vec2(.88,.52));
      vec4 pores = texture2D(uNoise, vUv0*vec2(4.5,2.1));
      float exposed = smoothstep(.34,.63,vB.x + (streak.b-.5)*.8 + (pores.r-.5)*.38 - (b1.a-.35)*.28);
      float water = smoothstep(.36,.8, bz.r + (streak.g-.5)*.64 + (1.-vB.y)*.65);
      vec3 dry = mix(vec3(.122,.061,.029),vec3(.245,.167,.105),smoothstep(.21,.83,bz.b+streak.b*.27));
      float fibre = .42*streak.r + .27*pores.a + .31*fiber.r;
      dry *= .10 + 1.64*fibre;
      dry *= .49 + .65*smoothstep(.04,.57,b2.r + (pores.b-.5)*.67);
      dry = mix(dry,vec3(.029,.013,.007),smoothstep(.16,.76,vB.w + (pores.g-.5)*.27));
      vec3 timber = mix(cB*vec3(.95,.76,.61),dry,exposed);

      // The pith of a broken bough shows through the surrounding growth.
      // Grain runs around the scar, with a darker rim and a few fine rings.
      float radial = length(vKnot.xy)+.21*(streak.r-.5)+.095*(pores.a-.5);
      float socket = (1.-smoothstep(.62,1.34,radial))*smoothstep(.83,1.,vKnot.z);
      float bands = sin(radial*42.+streak.g*3.)*.085 + sin(radial*15.)*.10;
      vec3 knot = mix(vec3(.026,.010,.005),vec3(.194,.11,.056),smoothstep(.42,.83,radial));
      knot *= .37+fibre+bands;
      timber = mix(timber,knot,socket);
      timber *= mix(vec3(1.),vec3(.44,.52,.57),water);
      mw = smoothstep(.48,.72,bWN.y*.26 + vB.z + (bz.g-.5)*1.15 + (bm.a-.43)*.49 + (streak.b-.5)*.33);
      diffuseColor.rgb = mix(timber, cM, mw) * mix(.1,1.,vB.y);
      bk.gb = mix(b1.gb + .4*(fiber.gb-.5),vec2(.5)+(fiber.gb-.5)*.35,exposed);
      bk.a = mix(b1.a, fibre, exposed);`);
    swap(shader,'fragmentShader','#include <lights_fragment_end>',`#include <lights_fragment_end>
      float sheen = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
      reflectedLight.indirectDiffuse += vec3(.12,.17,.21)*sheen*water*(1.-mw)*vB.y;
      reflectedLight.directDiffuse *= mix(.18,1.,vB.y);`);
  };
  return m;
}
