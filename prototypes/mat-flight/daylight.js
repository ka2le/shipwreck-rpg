// A clear morning for the valley: blue sky, soft white clouds, sunlit haze and a brighter lake. Other games
// share the valley, so the colours change in its finished shaders, on this page only.
import { Material } from 'three';

const colours=[
  // The sky from the horizon upwards, also where the lake mirrors it.
  ['vec3(.80,.835,.81)','vec3(.60,.83,1.)'],
  ['vec3(.35,.53,.76)','vec3(.17,.47,.95)'],
  ['vec3(.12,.27,.53)','vec3(.05,.23,.72)'],
  // Fewer clouds with a white crown and a pale blue belly.
  ['smoothstep(.47, .74, n)','smoothstep(.53, .76, n)'],
  ['vec3(.60,.655,.71)','vec3(.80,.89,1.)'],
  ['vec3(1.12,1.03,.90)','vec3(1.25,1.22,1.17)'],
  // The haze over the far shore and the mountains, and the shore's reflection.
  ['vec3(.50,.615,.70)','vec3(.42,.67,.92)'],
  ['*min(1., .15 + .85*uFogP.x/.0011)',''], // it keeps its strength when thinHaze takes from the near one
  ['vec3(.15,.22,.23), vec3(.60,.68,.78)','vec3(.15,.31,.25), vec3(.56,.75,.94)'],
  // Fresher moss and grass on the ground.
  ['mix(vec3(.088,.132,.026), vec3(.142,.136,.032)','mix(vec3(.112,.23,.029), vec3(.20,.27,.038)'],
  // Deeper water glows a little from below.
  ['mix(vec3(.060,.080,.052), vT.rgb, smoothstep(.05, 1.5, depth))','(mix(vec3(.060,.080,.052), vT.rgb, smoothstep(.05, 1.5, depth))+vec3(.0,.075,.105)*smoothstep(.1,2.,depth))']
];

export function clearDay(scene) {
  const day=text=>colours.reduce((t,[from,to])=>t.replaceAll(from,to),text), seen=new Set();
  // Haze is worked out at the corners of the ground and the far trees, so both stages carry colours.
  const brighten=shader=>{ for(const stage of ['vertexShader','fragmentShader']) shader[stage]=day(shader[stage]); };
  function dress(m) {
    if(!m || seen.has(m)) return;
    seen.add(m);
    if(m.isShaderMaterial) { brighten(m); return; }
    if(m.onBeforeCompile===Material.prototype.onBeforeCompile) return;
    const compile=m.onBeforeCompile, key=m.customProgramCacheKey();
    m.onBeforeCompile=(shader,renderer)=>{ compile.call(m,shader,renderer); brighten(shader); };
    m.customProgramCacheKey=()=>key+'-clear-day';
  }
  // The ground and the far trees also change into materials that nothing wears yet.
  scene.traverse(({material,userData})=>{ dress(material); userData.materials?.forEach(dress); });
}

// The valley sets its haze for every picture. This is less of it, and bluer.
export function thinHaze({uFogP,uFogCool}) {
  uFogP.value.x*=.65;
  uFogCool.value.setRGB(.42,.68,.92);
}
