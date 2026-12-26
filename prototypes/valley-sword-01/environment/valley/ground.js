// The valley's ground. One program shades every distance, so near and far tiles cannot disagree. Close up
// it uses the grove's own litter, moss and earth. Far off the same textures give way to their averages,
// and beyond half a kilometre the slopes take on the light and haze of the first vista.
import * as THREE from 'three';
import { AIR } from '../../../valley-01/materials.js';
import { GUST, SHADE_HEAD, shade } from '../leaf.js';

// Air for anything seen across the valley. Within a stone's throw it is exactly the grove's.
export const VALLEY_AIR = /* glsl */`${AIR}
vec3 valleyAir(vec3 c, vec3 wp){
  vec3 d = wp - cameraPosition; float r = length(d.xz);
  vec3 near = groveAir(c, wp);
  float f = mix(.86, .30, smoothstep(-60., 450., wp.y));
  f = mix(f*.72, f, smoothstep(690., 1860., r))*smoothstep(60., 690., r);
  float s = clamp(dot(normalize(d), uSunDir), 0., 1.); s *= s;
  vec3 far = mix(c, mix(vec3(.50,.615,.70), vec3(1.02,.88,.66), s*s*.7 + s*.14), f);
  return mix(near, far, smoothstep(150., 430., r));
}
`;

const swap=(shader,stage,from,to)=>{
  if (!shader[stage].includes(from)) console.warn(`[valley] shader hook "${from}" not found`);
  shader[stage]=shader[stage].replace(from,()=>to);
};
export { swap };

// Snow, leaves, lime and basalt lie over the grove's floor in that order of claim. vG: tread, wet, moss,
// open sky. vL: snow, autumn, stone (above one half lime, below it basalt), woodland.
const COLOUR = far => /* glsl */`
  vec2 gp = vWP.xz; float gd = distance(vWP, cameraPosition);
  ${far ? `
  vec4 gLit = textureLod(uLitter, vec2(.5), 12.), gLN = vec4(.5), gMs = textureLod(uMoss, vec2(.5), 12.), gEa = textureLod(uEarth, vec2(.5), 12.);
  gLN.a = 1.; gMs.gb = vec2(.5); gEa.gb = vec2(.5);` : `
  vec4 gLit = texture2D(uLitter, gp*.416), gLN = texture2D(uLitterN, gp*.416), gMs = texture2D(uMoss, gp*1.21 + .37), gEa = texture2D(uEarth, gp*.71);`}
  vec4 gMac = texture2D(uNoise, gp*.047), gFar = texture2D(uNoise, gp*.0063 + .21);
  vec3 gN = normalize(vWN), gA = abs(gN);
  vec3 gX = dFdx(vWP), gY = dFdy(vWP);
  // Rock exposed along switchbacks and stream cuts blends through corners.
  // The bedding dips across all three planes, including a vertical wall.
  vec3 stoneP = vWP*${far ? '.054' : '.64'} + .21*(gMac.rgb-.5);
  stoneP.y += .14*stoneP.x - .21*stoneP.z;
  float faceX = smoothstep(-.4,.4,gA.x-gA.z);
  vec4 rT = texture2D(uRock,stoneP.xz), rS = mix(texture2D(uRock,stoneP.xy+.39),texture2D(uRock,stoneP.zy+.73),faceX);
  float top = smoothstep(.45, .8, gA.y); vec4 rk = mix(rS, rT, top);

  float fall = vL.y, lime = clamp(vL.z*2. - 1., 0., 1.), hot = clamp(1. - vL.z*2., 0., 1.);
  float litW = smoothstep(.34, .60, 1. - vG.x*.80 + (gMac.r - .5)*.9 + (gLit.a - .5)*.5 - .12 + fall*.30);
  float mosW = smoothstep(.44, .70, vG.z + (gMac.g - .5)*.75 + (gMs.a - .45)*.4 - (gLit.a - .5)*litW*.55)*(1. - fall*.74);
  vec3 cE = mix(vec3(.022,.0155,.011), vec3(.118,.088,.061), gEa.r);
  vec3 cL = gLit.rgb*mix(.72, 1.2, gMac.b);
  float lt = dot(cL, vec3(.4,.4,.2));
  cL = mix(cL, mix(vec3(.62,.15,.024), vec3(.78,.40,.05), smoothstep(.32, .68, gMac.g + (gLit.a - .5)*.7))*(.07 + lt*2.7), fall*.92);
  vec3 cM = mix(vec3(.012,.024,.006), mix(vec3(.088,.132,.026), vec3(.142,.136,.032), gMac.b), gMs.r);
  cM *= mix(vec3(.80,1.02,.90), vec3(1.24,1.08,.80), gFar.g);
  vec3 cG = mix(mix(cE, cL, litW), cM, mosW);

  float shore = smoothstep(.60, .84, vG.y);
  float stones = smoothstep(.34, .60, shore*.92 + (gEa.a - .47)*.95)*(1. - mosW*.5);
  cG = mix(cG, mix(vec3(.019,.018,.016), mix(vec3(.205,.18,.15), vec3(.185,.195,.19), gFar.b), gEa.r*gEa.r*1.2), stones);
  float steep = 1.-smoothstep(.66, .87, gN.y + (rk.a - .5)*.24 + (gMac.r - .5)*.20);
  vec2 wind = mat2(.31,.18,-.21,.43)*gp;
  vec4 grain = texture2D(uNoise,wind + .86*gMac.rb + .45*rk.ar);
  float bed = vWP.y + .14*vWP.x - .21*vWP.z + 3.8*gFar.r + 1.47*gMac.b + .64*rk.a;
  vec4 seam = texture2D(uNoise, vec2(dot(gp,vec2(.032,.023)),bed*.14));
  float joint = (1.-smoothstep(.015,.055+fwidth(bed)*.17,abs(fract(bed*.38+seam.g*.47)-.5)))*smoothstep(.43,.64,seam.a);
  vec3 cR = mix(vec3(.024,.025,.029), vec3(.215,.206,.198), rk.r)*mix(.57, 1.32, seam.r);
  cR *= mix(vec3(.65,.76,.88),vec3(1.37,1.17,.92),seam.b)*(1.-.57*joint);
  cR = mix(cR, cM*.9, smoothstep(.54, .76, gMac.g - (rk.a - .5)*.5)*smoothstep(.25, .6, gN.y)*.72);
  cG = mix(cG, cR, steep);

  // Lime lays thin steps along each level and stains where the water runs slowest.
  float limeW = smoothstep(.28, .62, lime + (rk.a - .5)*.45);
  float runoff = smoothstep(.44,.77,gMac.g + .16*sin(vWP.y*23. + rk.a*3. + gMac.r*9.) + .18*(grain.a-.5));
  vec3 cT = mix(vec3(.51,.42,.29), vec3(.43,.17,.047), runoff);
  cT = mix(cT, vec3(.74,.725,.64), smoothstep(.46, .74, gFar.r + (rk.r - .5)*.5 - shore*.09))*(.34 + .92*rk.r);
  cT *= mix(vec3(1.),vec3(.60,.75,.66),shore*runoff)*(.76+.46*grain.g);
  cG = mix(cG, cT, limeW);
  float hotW = smoothstep(.30, .66, hot + (rk.a - .5)*.5);
  vec3 cB = mix(vec3(.017,.0155,.0155), vec3(.150,.130,.115), rk.r);
  cB += vec3(.070,.022,.006)*smoothstep(.70, 1., sin(dot(gp, vec2(3.2,5.)) + rk.r*4. + gMac.g*8.))*rk.a;
  cG = mix(cG, cB, hotW);
  steep = max(steep, max(limeW, hotW)*.8);

  float damp = clamp(vG.y*1.1 + (gMac.r - .5)*.5 + vG.x*.3, 0., 1.), dampW = damp*(1. - mosW*.65)*(1. - steep*.55);
  // At mountain scale the snow hangs in sheltered gullies below the skyline.
  // Do not magnify near-field detail or repeat one texture up a whole slope.
  vec4 snowFlow = texture2D(uNoise,gp*vec2(.0087,.0049)+vWP.y*vec2(.0013,-.00087));
  float drift = (grain.g-.5)*.28 + (gMac.a-.5)*.46 + (seam.b-.5)*.37 + (snowFlow.r-.5)*.34;
  float mountain = smoothstep(128.,390.,gd)*smoothstep(8.,104.,vWP.y);
  drift=mix(drift,(snowFlow.r-.5)*1.04+(gFar.b-.5)*.41+.36*(gMac.g-.5)-.12,mountain);
  float cover = smoothstep(.36, .62, vL.x*1.14 + (gN.y - .74)*1.75 + drift - .08 - vG.x*.14)*smoothstep(.0,.32,vL.x);
  dampW *= 1. - cover;
  // Broad patches differ a little and the packed middle of a trail stays paler, as in the wood above.
  cG *= mix(vec3(.80,.85,.90), vec3(1.17,1.10,.98), gFar.a*.4 + gMac.r*.6)*(1. + .20*vG.x*(1. - dampW))*mix(1., .56, dampW);
  // Packed snow keeps the path legible against fresh drifts even in direct sun.
  vec3 cS = mix(vec3(.24,.38,.55), vec3(.68,.77,.89), gMac.b)*(.82 + .28*drift + .16*(grain.a-.5));
  float packedPath = smoothstep(.04,1.03,vG.x + .45*drift + .25*(grain.b-.5));
  cS = mix(cS, mix(vec3(.072,.11,.17), vec3(.23,.32,.45), grain.r*.64+rk.a*.36), packedPath);
  diffuseColor.rgb = mix(cG, cS, cover);
  // What the light settles on where the one shadow map lets go of the woodland floor (see shade in leaf.js).
  float wooded = vL.w*(1. - cover*.45);`;

export function floorMaterial({ tex, shared }, { far, morph, fine }) {
  const m=new THREE.MeshLambertMaterial(), uMorph={ value:new THREE.Vector2(...morph) };
  m.name=far ? 'valley-far' : 'valley-floor';
  m.customProgramCacheKey=()=>m.name+(fine ? '-fine' : '');
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared,{ uMorph, uUnder:{value:.34}, uLitter:{value:tex.litter}, uLitterN:{value:tex.litterN}, uMoss:{value:tex.moss}, uEarth:{value:tex.earth}, uRock:{value:tex.rock} });
    swap(shader,'vertexShader','#include <common>',`#include <common>
      attribute float aMorph; attribute vec4 aGround; attribute vec4 aLand; uniform vec2 uMorph; uniform float uTime;
      varying vec4 vG; varying vec4 vL; varying vec3 vWP; varying vec3 vWN; ${GUST}`);
    swap(shader,'vertexShader','#include <project_vertex>',`
      vec4 gw = modelMatrix*vec4(transformed, 1.);
      gw.y = mix(gw.y, aMorph, smoothstep(uMorph.x, uMorph.y, distance(gw.xz, cameraPosition.xz)));
      vWP = gw.xyz; vWN = objectNormal; vG = aGround; vL = aLand;
      vec4 mvPosition = viewMatrix*gw; gl_Position = projectionMatrix*mvPosition;`);
    if (!far) swap(shader,'vertexShader','#include <worldpos_vertex>',`#include <worldpos_vertex>
      #ifdef USE_SHADOWMAP
      { float g = groveGust(worldPosition.xz);
        worldPosition.xz += vec2(sin(uTime*.9 + worldPosition.x*.35), sin(uTime*.73 + worldPosition.z*.41 + 1.3))*.045*g; }
      #endif`);
    swap(shader,'fragmentShader','#include <common>',`#include <common>
      varying vec4 vG; varying vec4 vL; varying vec3 vWP; varying vec3 vWN;
      uniform float uTime; uniform sampler2D uNoise, uLitter, uLitterN, uMoss, uEarth, uRock; ${SHADE_HEAD} ${VALLEY_AIR}`);
    swap(shader,'fragmentShader','#include <map_fragment>',COLOUR(far));
    swap(shader,'fragmentShader','#include <normal_fragment_maps>',`
      vec2 gN2 = mix(mix(mix(gEa.gb, gLN.gb, litW), gMs.gb, mosW), gEa.gb, stones)*2. - 1.;
      gN2 = mix(mix(gN2, (rT.gb*2. - 1.)*.95, steep*top), (grain.gb - .5)*(.24 + .21*packedPath) + (gMac.gb - .5)*.32, cover);
      vec3 gNw = gN + vec3(gN2.x, 0., gN2.y)*1.1;
      ${far ? '' : `{ vec2 w = (rS.gb*2. - 1.)*steep*(1. - top)*(1. - cover); gNw += vec3(w.x*(1.-faceX), w.y, w.x*faceX); }`}
      gNw = normalize(gNw);
      normal = normalize((viewMatrix*vec4(gNw, 0.)).xyz);`);
    swap(shader,'fragmentShader','#include <lights_fragment_begin>',`${shade('wooded')}
      { vec3 V = normalize(vViewPosition), H = normalize(directLight.direction + V);
        float NH = max(dot(normal, H), 0.), NV = max(dot(normal, V), 0.), F = .03 + .97*pow(1. - NV, 5.);
        reflectedLight.directDiffuse += directLight.color*(dampW*.032*pow(NH, 30.) + limeW*(1. - cover)*.05*pow(NH, 60.) + cover*.07*pow(NH, 26.));
        reflectedLight.directDiffuse += vec3(.42,.55,.66)*F*(dampW*.16 + limeW*.10)*(1. - vL.w*.7);
        reflectedLight.directDiffuse += directLight.color*cM*mosW*(1. - steep)*(1. - cover)*pow(1. - NV, 3.)*.20;
        ${fine && !far ? `
        // Single crystals catch the sun and go out again as the eye moves.
        float gl = texture2D(uNoise, gp*5.3 + normalize(vWP - cameraPosition).xz*.5).b*texture2D(uNoise, gp*3.7 - .3).g;
        reflectedLight.directDiffuse += directLight.color*cover*smoothstep(.44, .52, gl)*.42*(1. - smoothstep(4., 15., gd));` : ''}
      }`);
    swap(shader,'fragmentShader','#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.indirectDiffuse *= vG.w*(.58 + .58*mix(mix(mix(gEa.a, gLit.a, litW), gMs.a, mosW), .75, max(steep, cover)));`);
    swap(shader,'fragmentShader','#include <tonemapping_fragment>',`
      ${far ? `
      { float reach = smoothstep(430., 900., distance(vWP.xz, cameraPosition.xz));
        if (reach > 0.) {
          vec2 uv = vWP.xz*.0035 + vWP.y*vec2(.0057,.004)+.19*(snowFlow.rb-.5);
          vec2 ux = gX.xz*.0035 + gX.y*vec2(.0057,.004), uy = gY.xz*.0035 + gY.y*vec2(.0057,.004);
          vec4 a = textureGrad(uNoise,uv,ux,uy), b = textureGrad(uNoise,uv*3.7 + .3,ux*3.7,uy*3.7);
          float vy = (vWP.y + 3.)/3.; vec2 k = (a.gb - .5)*1.2 + (b.gb - .5)*.56;
          vec3 N = normalize(gN + vec3(k.x, 0., k.y)*smoothstep(-20., 24., vy));
          float ice = max(cover*.9, smoothstep(.02, .30, (vy - 58.)/120. + (gN.y - .56)*1.25 + (a.r - .5)*.6 + (b.r - .5)*.25));
          float wood = (1. - smoothstep(16., 60., vy + (a.r - .5)*56.))*(1. - ice);
          vec3 c = mix(mix(vec3(.062,.070,.088), vec3(.215,.212,.222), a.r*.45 + b.r*.55), vec3(.80,.855,.93), ice);
          // Low ground keeps its own colours, so meadow, leaf and lime can be picked out from the heights.
          vec3 low = mix(vec3(.014,.034,.029), vec3(.045,.08,.05), b.a);
          c = mix(c, mix(low, diffuseColor.rgb, clamp(max(max(fall, max(limeW, hotW)), 1. - vL.w), 0., 1.)*smoothstep(4., -12., vy)*.85), wood);
          c *= vec3(.32,.44,.64)*(.55 + .45*N.y) + vec3(1.62,1.36,1.06)*max(dot(N, vec3(-.7434,.4420,.5023)), max(dot(N, uSunDir), 0.)*.62);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, c, reach);
        } }` : ''}
      gl_FragColor.rgb = valleyAir(gl_FragColor.rgb, vWP);
      #include <tonemapping_fragment>`);
  };
  return m;
}
