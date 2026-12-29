// How far off the camps of the valley can be seen, in metres, and from where a plainer copy of the same model
// is enough: [from, size of the smallest thing on it], which is about one pixel there.
// view and steps apply to the other animals streamed by hollowWildlife.
const SIGHT={
  extra:{ cinder:140,rats:80,bloom:130,vent:188,snails:78, small:[[22,.021],[56,.05]],large:[[45,.045],[93,.08],[140,.13]],
    view:200,steps:[[55,.045],[105,.09],[158,.14]] },
  high:{ cinder:112,rats:64,bloom:104,vent:150,snails:62, small:[[17,.021],[44,.05]],large:[[36,.045],[74,.08],[112,.13]],
    view:160,steps:[[44,.045],[84,.09],[126,.14]] },
  low:{ cinder:86,rats:50,bloom:80,vent:118,snails:48, small:[[11,.021],[27,.052]],large:[[24,.05],[48,.1],[84,.18]],
    view:125,steps:[[28,.06],[56,.12],[90,.19]] },
  phone:{ cinder:44,rats:30,bloom:42,vent:60,snails:26, small:[[7,.024],[16,.06]],large:[[14,.07],[30,.15]],
    view:70,steps:[[16,.1],[34,.2]] },
};
export const sightFor=({quality,extraHigh})=>extraHigh ? SIGHT.extra : SIGHT[quality] ?? SIGHT.low;
// How many camps of one kind can be in view at once. More than the nearest is only needed where they stand
// closer together than they can be seen.
export const CROWD={ high:{cinder:3,rats:2,bloom:2}, low:{cinder:3,rats:2,bloom:2}, phone:{} };

// Let a finished material go by the same screen door as the animals.
export function dissolve(material,coverage) {
  const compile=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
    compile.call(material,shader,renderer);
    shader.uniforms.uCoverage=coverage;
    shader.fragmentShader='uniform float uCoverage;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      if (uCoverage < 1. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))) > uCoverage) discard;`);
  };
  material.customProgramCacheKey=()=>key+'-dissolve';
  return material;
}
