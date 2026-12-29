// The valley's ground. One program shades every distance, so near and far tiles cannot disagree. Close up
// it uses the grove's own litter, moss and earth. Far off the same textures give way to their averages,
// and beyond half a kilometre the slopes take on the light and haze of the first vista.
import * as THREE from 'three';
import { AIR } from '../../../valley-01/materials.js';
import { GUST, SHADE_HEAD, shade } from '../leaf.js';

// Air for anything seen across the valley. Within a stone's throw it is exactly the grove's.
export const VALLEY_AIR = /* glsl */`${AIR}
vec3 valleyAir(vec3 c, vec3 wp){
  vec3 d = wp - cameraPosition, near = c; float r = length(d.xz);
  if (r < 430.) near = groveAir(c, wp);
  if (r > 150.) {
    float f = mix(.86, .30, smoothstep(-60., 450., wp.y));
    f = mix(f*.72, f, smoothstep(690., 1860., r))*smoothstep(60., 690., r)*min(1., .15 + .85*uFogP.x/.0011);
    float s = clamp(dot(normalize(d), uSunDir), 0., 1.); s *= s;
    vec3 far = mix(c, mix(vec3(.50,.615,.70), vec3(1.02,.88,.66), s*s*.7 + s*.14), f);
    near = mix(near, far, smoothstep(150., 430., r));
  }
  return near;
}
`;

const swap=(shader,stage,from,to)=>{
  if (!shader[stage].includes(from)) console.warn(`[valley] shader hook "${from}" not found`);
  shader[stage]=shader[stage].replace(from,()=>to);
};
export { swap };

// The same air worked out at the corners of a surface: what it adds in rgb and what it lets through in a.
// Haze changes slowly across a tile or a tree, and an integrated GPU has far fewer corners than pixels.
export const AIR_AT = /* glsl */`
vec4 airAt(vec3 wp){ vec3 a = valleyAir(vec3(0.), wp); return vec4(a, valleyAir(vec3(1.), wp).g - a.g); }
`;

// What a tile can hold. Most tiles are plain soil or lie wholly under snow, and leaving out what they do not
// have saves an integrated GPU a third of the ground's cost. Every kind agrees with "full" where they meet.
export const FLOORS = {
  soil: { soil:1 }, rocky: { soil:1, rock:1 }, snow: { snow:1 }, mixed: { soil:1, rock:1, snow:1 },
  full: { soil:1, rock:1, snow:1, stone:1 },
};

// Snow, leaves, lime and basalt lie over the grove's floor in that order of claim. vG: tread, wet, moss,
// open sky. vL: snow, autumn, stone (above one half lime, below it basalt), woodland.
// Each layer is fetched, laid over what is there and forgotten before the next: colour in cG, tangent slope
// and height in nh, the slope of a wall in wall.
const COLOUR = (far, { soil, rock, stone, snow }, gravel, fullWorld) => /* glsl */`
  vec2 gp = vWP.xz; float gd = distance(vWP, cameraPosition), fall = vL.y;
  float steep = 0., limeW = 0., hotW = 0., cover = ${soil ? '0.' : '1.'}, dampW = 0.;
  vec3 gN = normalize(vWN), nh = vec3(0., 0., .75), wall = vec3(0.), cG = vec3(0.), cM = vec3(0.);
  vec4 rk = vec4(.5), gMac = texture2D(uNoise, gp*.047), gFar = texture2D(uNoise, gp*.0063 + .21);
  ${far ? 'vec3 gX = dFdx(vWP), gY = dFdy(vWP);' : ''}
  ${soil ? `
  float mosW;
  { vec4 e = ${far ? 'textureLod(uEarth, vec2(.5), 12.)' : 'texture2D(uEarth, gp*.71)'}, l = ${far ? 'textureLod(uLitter, vec2(.5), 12.)' : 'texture2D(uLitter, gp*.416)'}, m = ${far ? 'textureLod(uMoss, vec2(.5), 12.)' : 'texture2D(uMoss, gp*1.21 + .37)'};
    ${far ? 'e.gb = m.gb = vec2(.5);' : ''}
    float litW = smoothstep(.34, .60, 1. - vG.x*.80 + (gMac.r - .5)*.9 + (l.a - .5)*.5 - .12 + fall*.30);
    l.rgb *= mix(.72, 1.2, gMac.b);
    l.rgb = mix(l.rgb, mix(vec3(.62,.15,.024), vec3(.78,.40,.05), smoothstep(.32, .68, gMac.g + (l.a - .5)*.7))*(.07 + dot(l.rgb, vec3(.4,.4,.2))*2.7), fall*.92);
    cG = mix(mix(vec3(.022,.0155,.011), vec3(.118,.088,.061), e.r), l.rgb, litW);
    nh = mix(e.gba, vec3(${far ? 'vec2(.5)' : 'texture2D(uLitterN, gp*.416).gb'}, l.a), litW);
    mosW = smoothstep(.44, .70, vG.z + (gMac.g - .5)*.75 + (m.a - .45)*.4 - (l.a - .5)*litW*.55)*(1. - fall*.74);
    cM = mix(vec3(.012,.024,.006), mix(vec3(.088,.132,.026), vec3(.142,.136,.032), gMac.b), m.r)*mix(vec3(.80,1.02,.90), vec3(1.24,1.08,.80), gFar.g);
    cG = mix(cG, cM, mosW); nh = mix(nh, m.gba, mosW);
    float stones = smoothstep(.34, .60, smoothstep(.60, .84, vG.y)*.92 + (e.a - .47)*.95)*(1. - mosW*.5);
    cG = mix(cG, mix(vec3(.019,.018,.016), mix(vec3(.205,.18,.15), vec3(.185,.195,.19), gFar.b), e.r*e.r*1.2), stones);
    nh.xy = mix(nh.xy, e.gb, stones);
    ${gravel ? `
    // The abandoned loops have dried to a light sandy loam. The pale
    // stones on a modern bar still carry the stain of the high water.
    if (abs(vGravel)>.01) {
      float bar = smoothstep(.08,.81,abs(vGravel)+.32*(e.a-.5)+.2*(gMac.g-.5));
      vec3 sand = mix(vec3(.096,.071,.047),vec3(.39,.335,.245),e.r);
      sand *= (.73+.57*gMac.r)*mix(vec3(.89,.99,1.),vec3(1.09,.94,.79),gFar.b);
      cG = mix(cG,sand,bar);
      nh = mix(nh,e.gba,bar);
      mosW *= 1.-bar;
    }` : ''}
  }` : ''}
  ${rock || snow ? `vec3 stoneP = vWP*${far ? '.054' : '.64'} + .21*(gMac.rgb-.5);` : ''}
  ${rock ? `
  // Rock exposed along switchbacks and stream cuts blends through corners.
  // The bedding dips across all three planes, including a vertical wall.
  float top = smoothstep(.45, .8, abs(gN.y));
  { stoneP.y += .14*stoneP.x - .21*stoneP.z;
    float faceX = smoothstep(-.4,.4,abs(gN.x)-abs(gN.z));
    rk = mix(texture2D(uRock,stoneP.xy+.39),texture2D(uRock,stoneP.zy+.73),faceX);
    vec2 w = (rk.gb*2. - 1.)*(1. - top); wall = vec3(w.x*(1. - faceX), w.y, w.x*faceX);
    vec4 rT = texture2D(uRock,stoneP.xz); rk = mix(rk, rT, top); rk.gb = rT.gb;
  }` : snow ? 'rk = texture2D(uRock,stoneP.xz);' : ''}
  ${rock || snow ? `
  float bed = vWP.y + .14*vWP.x - .21*vWP.z + 3.8*gFar.r + 1.47*gMac.b + .64*rk.a;
  vec4 seam = texture2D(uNoise, vec2(dot(gp,vec2(.032,.023)),bed*.14));` : ''}
  ${rock ? `
  { steep = 1.-smoothstep(.66, .87, gN.y + (rk.a - .5)*.24 + (gMac.r - .5)*.20);
    float joint = (1.-smoothstep(.015,.055+fwidth(bed)*.17,abs(fract(bed*.38+seam.g*.47)-.5)))*smoothstep(.43,.64,seam.a);
    vec3 cR = mix(vec3(.024,.025,.029), vec3(.215,.206,.198), rk.r)*mix(.57, 1.32, seam.r);
    cR *= mix(vec3(.65,.76,.88),vec3(1.37,1.17,.92),seam.b)*(1.-.57*joint);
    cR = mix(cR, cM*.9, smoothstep(.54, .76, gMac.g - (rk.a - .5)*.5)*smoothstep(.25, .6, gN.y)*.72);
    cG = mix(cG, cR, steep);
  }` : ''}
  ${stone || snow ? 'vec4 grain = texture2D(uNoise,mat2(.31,.18,-.21,.43)*gp + .86*gMac.rb + .45*rk.ar);' : ''}
  ${stone ? `
  // Lime lays thin steps along each level and stains where the water runs slowest.
  float lime = vL.z*2. - 1.;
  if (abs(lime) > .04) {
    limeW = smoothstep(.28, .62, lime + (rk.a - .5)*.45);
    float shore = smoothstep(.60, .84, vG.y), runoff = smoothstep(.44,.77,gMac.g + .16*sin(vWP.y*23. + rk.a*3. + gMac.r*9.) + .18*(grain.a-.5));
    vec3 cT = mix(vec3(.51,.42,.29), vec3(.43,.17,.047), runoff);
    cT = mix(cT, vec3(.74,.725,.64), smoothstep(.46, .74, gFar.r + (rk.r - .5)*.5 - shore*.09))*(.34 + .92*rk.r);
    cT *= mix(vec3(1.),vec3(.60,.75,.66),shore*runoff)*(.76+.46*grain.g);
    cG = mix(cG, cT, limeW);
    hotW = smoothstep(.30, .66, (rk.a - .5)*.5 - lime);
    vec3 cB = mix(vec3(.017,.0155,.0155), vec3(.150,.130,.115), rk.r);
    cB += vec3(.070,.022,.006)*smoothstep(.70, 1., sin(dot(gp, vec2(3.2,5.)) + rk.r*4. + gMac.g*8.))*rk.a;
    cG = mix(cG, cB, hotW);
    steep = max(steep, max(limeW, hotW)*.8);
  }` : ''}
  ${rock ? 'nh.xy = mix(nh.xy, rk.gb*.95 + .025, steep*top); wall *= steep;' : ''}
  ${snow ? `
  // At mountain scale the snow hangs in sheltered gullies below the skyline.
  // Do not magnify near-field detail or repeat one texture up a whole slope.
  float snowFlow = texture2D(uNoise,gp*vec2(.0087,.0049)+vWP.y*vec2(.0013,-.00087)).r;
  float drift = (grain.g-.5)*.28 + (gMac.a-.5)*.46 + (seam.b-.5)*.37 + (snowFlow-.5)*.34;
  drift = mix(drift,(snowFlow-.5)*1.04+(gFar.b-.5)*.41+.36*(gMac.g-.5)-.12,smoothstep(128.,390.,gd)*smoothstep(8.,104.,vWP.y));
  ${soil ? 'cover = smoothstep(.36, .62, vL.x*1.14 + (gN.y - .74)*1.75 + drift - .08 - vG.x*.14)*smoothstep(.0,.32,vL.x);' : ''}` : ''}
  ${soil ? `
  // Broad patches differ a little and the packed middle of a trail stays paler, as in the wood above.
  dampW = clamp(vG.y*1.1 + (gMac.r - .5)*.5 + vG.x*.3, 0., 1.)*(1. - mosW*.65)*(1. - steep*.55)*(1. - cover);
  ${gravel ? 'dampW *= 1.-.91*max(0.,vGravel);' : ''}
  cG *= mix(vec3(.80,.85,.90), vec3(1.17,1.10,.98), gFar.a*.4 + gMac.r*.6)*(1. + .20*vG.x*(1. - dampW))*mix(1., .56, dampW);
  cM *= mosW*(1. - steep)*(1. - cover); nh = vec3(nh.xy*2. - 1., mix(nh.z, .75, max(steep, cover)));` : ''}
  ${snow ? `
  // Packed snow keeps the path legible against fresh drifts even in direct sun.
  { float packedPath = smoothstep(.04,1.03,vG.x + .45*drift + .25*(grain.b-.5));
    vec3 cS = mix(vec3(.24,.38,.55), vec3(.68,.77,.89), gMac.b)*(.82 + .28*drift + .16*(grain.a-.5));
    cS = mix(cS, mix(vec3(.072,.11,.17), vec3(.23,.32,.45), grain.r*.64+rk.a*.36), packedPath);
    cG = mix(cG, cS, cover); wall *= 1. - cover;
    nh.xy = mix(nh.xy, (grain.gb - .5)*(.24 + .21*packedPath) + (gMac.gb - .5)*.32, cover);
  }` : ''}
  ${far && !fullWorld ? `
  // Seen from afar, the floor between the crowns of a wood lies in their shade.
  float hush = vL.w*smoothstep(80., 260., gd);
  cG *= 1. - .46*hush; ${soil ? 'cG = mix(cG, vec3(.017,.032,.015) + fall*vec3(.055,.012,-.006), .55*hush*(1. - cover)*(1. - .7*steep));' : ''}` : ''}
  diffuseColor.rgb = cG;
  // What the light settles on where the one shadow map lets go of the woodland floor (see shade in leaf.js).
  float wooded = vL.w*(1. - cover*.45);`;

// Lean the canopy toward the light by about one tree radius. The ground and the
// plants consult the same five-metre woodland survey. Leave the outside slopes
// to their own planting rather than stretching the last texel up the mountains.
// The map and the canopy supply complementary shares of the same sunlight.
const CANOPY = /* glsl */`
  vec2 pane = vec2(dot(vWP, uShadeU.xyz) + uShadeU.w, dot(vWP, uShadeV.xyz) + uShadeV.w);
  float broad = max(smoothstep(uShadeK.x, 1., length(pane*pane)), smoothstep(52., 86., gd));
  float sunlight = 1.;
  if (broad > 0.) {
    vec2 uv = (gp + uSunDir.xz*8. - uWoodsR.xy)*uWoodsR.zw;
    vec2 border = min(uv, 1. - uv);
    float survey = smoothstep(0., .03, min(border.x, border.y));
    float trees = mix(vL.w, textureLod(uWoods, uv, 0.).b, .52*survey);
    float canopy = mix(trees, smoothstep(.16, .91, trees + (gMac.r - .5)*.24), .54);
    sunlight = mix(1., uUnder, canopy*(1. - cover*.45)*uShadeK.y);
  }
  ${THREE.ShaderChunk.lights_fragment_begin.replace(/getShadow\( directionalShadowMap[^)]*\)/,
    sample=>`(broad >= 1. ? sunlight : mix(${sample}, sunlight, broad))`)}`;

export function floorMaterial({ tex, shared }, { far, morph, fine, kind='full', highSnow=false, gravel=false, fullWorld=false }) {
  const m=new THREE.MeshLambertMaterial(), uMorph={ value:new THREE.Vector2(...morph) };
  m.name=far ? 'valley-far' : 'valley-floor';
  const has=FLOORS[kind];
  m.customProgramCacheKey=()=>`${m.name}-${kind}${fine ? '-fine' : ''}${highSnow ? '-snowcaps' : ''}${gravel ? '-gravel' : ''}${fullWorld ? '-canopy' : ''}`;
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared,{ uMorph, uUnder:{value:.34}, uLitter:{value:tex.litter}, uLitterN:{value:tex.litterN}, uMoss:{value:tex.moss}, uEarth:{value:tex.earth}, uRock:{value:tex.rock} });
    swap(shader,'vertexShader','#include <common>',`#include <common>
      ${gravel ? 'attribute float aGravel; varying float vGravel;' : ''}
      attribute float aMorph; attribute vec4 aGround; attribute vec4 aLand; uniform vec2 uMorph; uniform float uTime;
      varying vec4 vG, vL, vAir; varying vec3 vWP, vWN; ${GUST} ${VALLEY_AIR} ${AIR_AT}`);
    swap(shader,'vertexShader','#include <project_vertex>',`
      vec4 gw = modelMatrix*vec4(transformed, 1.);
      gw.y = mix(gw.y, aMorph, smoothstep(uMorph.x, uMorph.y, distance(gw.xz, cameraPosition.xz)));
      vWP = gw.xyz; vWN = objectNormal; vG = aGround; vL = aLand; vAir = airAt(vWP);
      ${gravel ? 'vGravel = aGravel;' : ''}
      vec4 mvPosition = viewMatrix*gw; gl_Position = projectionMatrix*mvPosition;`);
    if (!far) swap(shader,'vertexShader','#include <worldpos_vertex>',`#include <worldpos_vertex>
      #ifdef USE_SHADOWMAP
      ${fullWorld ? 'if (distance(vWP, cameraPosition) < 86.)' : ''} { float g = groveGust(worldPosition.xz);
        worldPosition.xz += vec2(sin(uTime*.9 + worldPosition.x*.35), sin(uTime*.73 + worldPosition.z*.41 + 1.3))*.045*g; }
      #endif`);
    swap(shader,'fragmentShader','#include <common>',`#include <common>
      ${gravel ? 'varying float vGravel;' : ''}
      varying vec4 vG, vL, vAir; varying vec3 vWP, vWN; uniform vec3 uSunDir;
      uniform float uTime; uniform sampler2D uNoise, uLitter, uLitterN, uMoss, uEarth, uRock; ${SHADE_HEAD}`);
    swap(shader,'fragmentShader','#include <map_fragment>',COLOUR(far,has,gravel,fullWorld));
    swap(shader,'fragmentShader','#include <normal_fragment_maps>',`
      normal = normalize((viewMatrix*vec4(normalize(gN + vec3(nh.x, 0., nh.y)*1.1${far ? '' : ' + wall'}), 0.)).xyz);`);
    swap(shader,'fragmentShader','#include <lights_fragment_begin>',`${fullWorld ? CANOPY : shade('wooded')}
      { vec3 V = normalize(vViewPosition), H = normalize(directLight.direction + V);
        float NH = max(dot(normal, H), 0.), graze = 1. - max(dot(normal, V), 0.), graze2 = graze*graze, sheen = pow(NH, 26.);
        ${has.snow ? 'reflectedLight.directDiffuse += directLight.color*cover*.07*sheen;' : ''}
        ${has.soil ? `sheen *= NH*NH*NH*NH;
        reflectedLight.directDiffuse += directLight.color*(dampW*.032*sheen + limeW*(1. - cover)*.05*sheen*sheen + cM*graze2*graze*.20);
        reflectedLight.directDiffuse += vec3(.42,.55,.66)*(.03 + .97*graze2*graze2*graze)*(dampW*.16 + limeW*.10)*(1. - vL.w*.7);` : ''}
        ${fine && !far && has.snow ? `
        // Single crystals catch the sun and go out again as the eye moves.
        float gl = texture2D(uNoise, gp*5.3 + normalize(vWP - cameraPosition).xz*.5).b*texture2D(uNoise, gp*3.7 - .3).g;
        reflectedLight.directDiffuse += directLight.color*cover*smoothstep(.44, .52, gl)*.42*(1. - smoothstep(4., 15., gd));` : ''}
      }`);
    swap(shader,'fragmentShader','#include <lights_fragment_end>',`#include <lights_fragment_end>
      reflectedLight.indirectDiffuse *= vG.w*(.58 + .58*nh.z);`);
    swap(shader,'fragmentShader','#include <tonemapping_fragment>',`
      ${far ? `
      { float reach = smoothstep(430., 900., distance(vWP.xz, cameraPosition.xz));
        if (reach > 0.) {
          vec2 uv = vWP.xz*.0035 + vWP.y*vec2(.0057,.004)+.19*(texture2D(uNoise,gp*vec2(.0087,.0049)+vWP.y*vec2(.0013,-.00087)).rb-.5);
          vec2 ux = gX.xz*.0035 + gX.y*vec2(.0057,.004), uy = gY.xz*.0035 + gY.y*vec2(.0057,.004);
          vec4 a = textureGrad(uNoise,uv,ux,uy), b = textureGrad(uNoise,uv*3.7 + .3,ux*3.7,uy*3.7);
          float vy = (vWP.y + 3.)/3.; vec2 k = (a.gb - .5)*1.2 + (b.gb - .5)*.56;
          vec3 N = normalize(gN + vec3(k.x, 0., k.y)*smoothstep(-20., 24., vy));
          float ice = max(cover*.9, smoothstep(.02, .30, (vy - 58.)/120. + (gN.y - .56)*1.25 + (a.r - .5)*.6 + (b.r - .5)*.25));
          ${highSnow ? `
          // Carry the cuts between distant vertices. Snow sits on the
          // shoulders, spilling in narrow ribbons down the steep slate.
          if (vWP.y>165.) {
            float cap = smoothstep(165.,295.,vWP.y);
            vec3 face = normalize(cross(gX,gY));
            mat3x2 bedding = mat3x2(.026,.0015,0.,.005,.014,-.0012);
            vec4 slate = textureGrad(uRock,bedding*vWP+.08*b.gb,bedding*gX,bedding*gY);
            float scarp = 1.-smoothstep(.42,.85,gN.y);
            float grade = mix(gN.y,face.y,.24)+(.62+.52*scarp)*(slate.r-.49)+.49*(a.r-.5)+.38*(b.r-.5);
            float snow = smoothstep(.27,.44,grade+(vWP.y-312.)*.0007-.07*scarp);
            ice = mix(ice,snow,.86*cap);
            N = normalize(mix(N,face,.29*cap)+vec3((slate.gb-.5)*(.82+.55*scarp),0.)*cap);
          }` : ''}
          ice *= 1. - .30*vL.w;
          float wood = max(1. - smoothstep(16., 60., vy + (a.r - .5)*56.), vL.w)*(1. - ice);
          vec3 c = mix(mix(vec3(.062,.070,.088), vec3(.215,.212,.222), a.r*.45 + b.r*.55), vec3(.80,.855,.93), ice);
          // Low ground keeps its own colours, so meadow, leaf and lime can be picked out from the heights.
          vec3 low = mix(vec3(.014,.034,.029), vec3(.045,.08,.05), b.a);
          c = mix(c, mix(low, diffuseColor.rgb, clamp(max(max(fall, max(limeW, hotW)), 1. - vL.w), 0., 1.)*smoothstep(4., -12., vy)*.85), wood);
          c *= 1. - .42*vL.w;
          c *= vec3(.32,.44,.64)*(.55 + .45*N.y) + vec3(1.62,1.36,1.06)*max(dot(N, vec3(-.7434,.4420,.5023)), max(dot(N, uSunDir), 0.)*.62);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, c, reach);
        } }` : ''}
      gl_FragColor.rgb = gl_FragColor.rgb*vAir.a + vAir.rgb;
      #include <tonemapping_fragment>`);
  };
  return m;
}
