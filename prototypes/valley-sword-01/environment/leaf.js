// What the whole walk shares: the air that crosses it, the way its leaves let go with distance and lean from
// something falling, the way its shade carries on past the shadow map, and relatives of the valley's leaf
// materials. All of it is laid over finished materials, so the first grove's own files stay as they are.
import * as THREE from 'three';
import { SLOTS } from './dodge.js';

// A whirlpool in the sky drags the air round with it. uGale is its eye on the ground, how hard it blows and how
// far. Two long arms of wind turn with it. uShock is where something heavy came down, how far the blow has
// spread and its force. Both give a push that a stem follows by its height above its own root.
export const GALE = /* glsl */`uniform vec4 uGale, uShock;
vec2 galeAt(vec2 p){
  vec2 push = vec2(0.);
  if (uGale.z > 0.) {
    vec2 d = p - uGale.xy; float r = length(d) + .5; d /= r;
    float a = uTime*2.3 - r*.055, arms = (d.x*d.x - d.y*d.y)*cos(a) + 2.*d.x*d.y*sin(a);
    push = (vec2(-d.y, d.x)*.92 - d*.34)*uGale.z*(.60 + .32*arms + .12*sin(uTime*4.3 + p.x*.31 + p.y*.23))
      *smoothstep(0., 12., r)*(1. - smoothstep(.5*uGale.w, uGale.w, r));
  }
  if (uShock.w > 0.) {
    vec2 d = p - uShock.xy; float r = length(d) + .3, x = (r - uShock.z)*.22;
    push += d*(uShock.w*exp(-x*x)*(.55 + 1.3*x)/r);
  }
  return push;
}
float bendAt(float tall){ tall = max(tall, 0.); return .07*tall*tall/(tall + 5.); }`;

// Gusts travel across the hill as ragged fronts, with quiet air between them.
export const GUST = /* glsl */`${GALE}
float groveGust(vec2 p){
  float a = dot(p, vec2(.83,.55)), c = dot(p, vec2(-.55,.83));
  float ragged = 1.15*sin(c*.16 + uTime*.071) + .55*sin(c*.39 - uTime*.13 + a*.08);
  float front = .5 + .5*sin(a*.36 - uTime*.93 + ragged);
  float lull = .5 + .5*sin(a*.062 - uTime*.155 + c*.047 + 1.9);
  float eddy = sin(a*1.07 - uTime*2.71 + 1.8*sin(c*.71 + uTime*.31));
  float downburst = uGale.z*(1. - smoothstep(.4*uGale.w, uGale.w, distance(p, uGale.xy)));
  return max(.1, .2 + .95*front*front*(.38 + .62*lull) + .085*eddy*(.4 + front) + .48*downburst);
}
vec2 passingFront(float g){
  return vec2(.83,.55)*max(g - .24, 0.)*(1. - smoothstep(0., .5, uGale.z));
}`;

// Stems lean with the front, ring at their own pace and recover in the lull. Leaves only start to
// flutter once there is enough air to lift them.
export const LEAN = 'gw.xyz += mv*(.3 + .7*g)*aFx.x; }';
export const SWAY = (blade) => /* glsl */`vec2 blown = galeAt(gw.xz);
        { float ph = (aFx.y*uLoose + rnd)*6.2832, g = groveGust(gw.xz), w = uTime*uWind.y*(.88 + .24*rnd);
          float s1 = sin(w + ph - dot(gw.xz, vec2(.30,.20)));
          float s2 = sin(w*2.7 + ph*1.9 + gw.y*2.);
          float s3 = cos(w*1.31 + ph*1.7 - gw.z*.4);
          float lean = g*.82 - .16 + s1*.38 + s2*.14*g;
          vec2 lat = (vec2(.83,.55)*lean*(1. - .6*uGale.z) + blown*1.7 + vec2(-.55,.83)*(s3*.27 + s2*.1))*uWind.x;
          vec3 mv = vec3(lat.x, sin(w*.8 + ph*1.3)*uWind.z - max(lean, 0.)*uWind.x*.2, lat.y);
          mv += vec3(s2, sin(uTime*7.1 + ph*5. + gw.x*9.), -s2)*uWind.w*(.4 + 1.1*g*g);
          ${blade ? `vec2 sweep = passingFront(g);
          mv.xz += sweep*uWind.x;
          vFx.z *= 1. + .24*sweep.x*aFx.x;` : ''}
          ${LEAN}`;

// A pressed blade fans out along its natural curve. Its tip follows the
// passing foot, then lifts more slowly as the pressure in the turf fades.
// Measure the fold from this tuft's root, so a short blade can't stretch
// all the way across a boot or plunge below the soil.
const FOLD = /* glsl */`float fold = min(1., fd.a*1.38);
          vec2 lay = gw.xz - org.xz;
          lay *= inversesqrt(dot(lay, lay) + .018);
          float height = max(0., gw.y - org.y);
          gw.xz += height*b*(.93*fd.xy + .5*fold*lay);
          gw.y -= height*min(.87, fold*b);
          vFx.z *= 1. - .32*fold*b;`;

// Whatever is about to land pushes the free ends of the plants around it outward. Roots have no flex and
// stay where they are. With nothing in the air the loop ends before it begins.
export const DODGE_HEAD = `uniform vec4 uDodge[${SLOTS}]; uniform int uDodgeN;\n`;
const DODGE = /* glsl */`
        for (int i = 0; i < ${SLOTS}; i++) {
          if (i >= uDodgeN) break;
          #ifdef USE_INSTANCING
            vec2 dv = mix(org.xz, gw.xz, .5) - uDodge[i].xy;
          #else
            vec2 dv = gw.xz - uDodge[i].xy;
          #endif
          float da = length(dv), db = uDodge[i].z*(1. - smoothstep(.1, 1., da/(uDodge[i].w*uDodgeK.y)))*uDodgeK.x*aFx.x;
          gw.xz += dv*(db/max(da, .08)); gw.y -= abs(db)*.36;
        }`;

// The trees of the first two groves are built of many parts. Each part goes with the air by where it is and how
// high above the soil, so that stem, limb, moss and leaf stay together. uSoil holds the height of that soil.
export const SOIL = [-64, -100, 128, 140], PLACE = 'vWP = gw.xyz;';
const FIELD = '/*gale*/';
export const bent = (push) => `${FIELD}if (uGale.z + uShock.w > 0. && gw.z > ${SOIL[1]}.) {
        float soil = textureLod(uSoil, (gw.xz - vec2(${SOIL[0]}., ${SOIL[1]}.))/vec2(${SOIL[2]}., ${SOIL[3]}.), 0.).r;
        gw.xz += ${push}*bendAt(gw.y - soil - .8)*smoothstep(${SOIL[1]}., ${SOIL[1] + 6}., gw.z);
      }${FIELD}`;
// A tree with a root of its own answers to that instead (valley/forest.js).
export function rootless(shader) {
  shader.vertexShader = shader.vertexShader.replace(/\/\*gale\*\/[\s\S]*?\/\*gale\*\//, '');
}

// Distance takes whole leaves, each at a moment of its own and always at full size. Nothing is scaled, so a
// plant keeps its place, height and outline while it thins out past the reach of the eye. uNear does the
// same at the other end, for the light model that stands in for a close one.
const SHRINK = /#ifdef GROVE_FADE\s+float keep[\s\S]*?#endif/;
const THIN = /* glsl */`{ float fadeAt = distance(org.xz, cameraPosition.xz) + rnd*uFade.z;
          float stays = (1. - smoothstep(uFade.x, uFade.y, fadeAt))*smoothstep(uNear.x, uNear.y, fadeAt);
          float turn = uWhole > .5 ? rnd : uWhole < -.5 ? aFx.y : fract(aFx.y*7.31 + rnd*3.17);
          vKeep = clamp((stays*1.14 - turn)/.14, 0., 1.); }`;
const PLACED = 'gl_Position = projectionMatrix * mvPosition;';
// A leaf erodes from its edge over its own short moment. What has no painted edge goes by a grain that is
// fixed to the world, so nothing crawls across it as the camera moves.
const ERODE = 'if (vKeep < 1.) diffuseColor.a = min(diffuseColor.a, 1.)*mix(.34, 1., vKeep);\n#include <alphatest_fragment>';
const GRAIN = 'fract(sin(dot(floor(vWP*70.), vec3(12.9898, 78.233, 37.719)))*43758.5453)';

// One shadow map follows the walker, so most of what is in view lies outside it. There the light settles on
// what the wood lets through on average. The change is spread over the outer part of the map, fades with it
// and never shows an edge. uShadeU and uShadeV turn a place into the map's own plane, 1 at its rim.
export const SHADE_HEAD = 'uniform sampler2D uWoods; uniform vec4 uWoodsR, uShadeU, uShadeV; uniform vec2 uShadeK; uniform float uUnder;\n';
export const WOOD = 'textureLod(uWoods, (vWP.xz - uWoodsR.xy)*uWoodsR.zw, 0.).b';
export const shade = (wood = WOOD) => /* glsl */`#include <lights_fragment_begin>
#if NUM_DIR_LIGHTS > 0
{ vec2 shQ = vec2(dot(vWP, uShadeU.xyz) + uShadeU.w, dot(vWP, uShadeV.xyz) + uShadeV.w);
  float shAway = smoothstep(uShadeK.x, 1., length(shQ*shQ));
  if (receiveShadow && shAway > 0.) {
    vec3 shWas = directLight.color;
    directLight.color = mix(shWas, directionalLights[0].color*mix(1., uUnder, ${wood}*uShadeK.y), shAway);
    reflectedLight.directDiffuse += (directLight.color - shWas)*saturate(dot(normal, directLight.direction))*diffuseColor.rgb*RECIPROCAL_PI;
  } }
#endif`;

const value = (v) => ({ value: v });
// Uniforms that every material here reads and that belong to the walk instead of to one of them.
export const surroundings = (fullWorld = false) => ({
  ...(fullWorld && { uTreetop: value(.14) }),
  uShadeU: value(new THREE.Vector4()), uShadeV: value(new THREE.Vector4()), uShadeK: value(new THREE.Vector2(.97, 0)),
  uWoods: value(null), uWoodsR: value(new THREE.Vector4(0, 0, 1, 1)),
  uDodge: value(Array.from({ length: SLOTS }, () => new THREE.Vector4(0, 0, 0, 1))), uDodgeN: value(0),
  uGale: value(new THREE.Vector4(0, 0, 0, 1)), uShock: value(new THREE.Vector4()), uSoil: value(null),
});
const STILL = surroundings();

// under: the share of the sun that reaches a family in the deep wood, beyond the shadow map.
// dodge: how far its free ends give way in metres, and how much wider than the impact it notices one.
// aloft: part of a tree or fastened to one, so it leans as the tree does.
const aloft = true, TRAIT = {
  ground: { under: .34 }, bark: { under: .42, aloft }, rock: { under: .4 },
  canopy: { under: .62, dodge: [.5, 2.6], aloft }, hanging: { under: .5, dodge: [.36, 1.8], aloft }, epiphyte: { under: .5, dodge: [.15, 1.5], aloft },
  spray: { under: .5, dodge: [.34, 1.8], aloft }, trail: { under: .5, dodge: [0, 1], aloft }, ivy: { under: .45, dodge: [.04, 1.2], aloft }, bough: { under: .45, dodge: [0, 1], aloft },
  shrub: { under: .42, dodge: [.44, 1.2] }, leaf: { under: .42, dodge: [.44, 1.2], aloft },
  fern: { under: .38, dodge: [.6, 1.1] }, pinna: { under: .38, dodge: [.6, 1.1] },
  carpet: { dodge: [.17, 1] }, fallen: { dodge: [0, 1] }, moss: { dodge: [.02, 1], aloft }, grass: { dodge: [.36, 1.05] }, solid: { dodge: [.26, 1], whole: 1, aloft },
};

const CALM = /float groveGust\(vec2 p\)\{[^}]*\}/;
const FROM = '{ float ph = (aFx.y*uLoose', TO = 'gw.xyz += mv*g*aFx.x; }';

function swap(shader, stage, from, to, key) {
  const src = shader[stage], hit = typeof from === 'string' ? (src.includes(from) ? from : null) : src.match(from)?.[0];
  if (!hit) { console.warn(`[grove] ${stage} hook "${from}" not found for ${key}`); return; }
  shader[stage] = src.replace(hit, () => to);
}

function stir(material, { under = .36, dodge = [.2, 1], whole = 0, aloft = false } = {}, blade = false) {
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  // The first flag of a leaf key says that it has no painted edge, the third that it fades with distance.
  const leafy = key.includes('grove-leaf-'), bare = key.includes('grove-leaf-true'), fades = /leaf-\w+-\w+-true/.test(key);
  const own = { uUnder: value(under) };
  if (leafy) Object.assign(own, { uNear: value(new THREE.Vector2(-2, -1)), uWhole: value(whole), uDodgeK: value(new THREE.Vector2(...dodge)) });
  if (leafy && !fades) own.uFade = value(new THREE.Vector3(1e5, 2e5, 0));
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    Object.assign(shader.uniforms, own);
    for (const name in STILL) if (!shader.uniforms[name]) shader.uniforms[name] = STILL[name];
    swap(shader, 'vertexShader', CALM, GUST, key);
    if (leafy) {
      const v = shader.vertexShader, a = v.indexOf(FROM), b = a < 0 ? -1 : v.indexOf(TO, a);
      if (b < 0) console.warn(`[grove] sway hook not found for ${key}`);
      else shader.vertexShader = v.slice(0, a) + SWAY(blade) + DODGE + v.slice(b + TO.length);
      if (blade) swap(shader, 'vertexShader', 'gw.xz += fd.xy*b; gw.y -= (length(fd.xy)*.55 + fd.z*.25)*b;', FOLD, key);
      swap(shader, 'vertexShader', SHRINK, THIN, key);
      swap(shader, 'vertexShader', PLACED, `${PLACED}\n      if (vKeep <= 0.) gl_Position = vec4(2., 2., 2., 1.);`, key);
      shader.vertexShader = `${DODGE_HEAD}uniform vec2 uNear, uDodgeK; uniform float uWhole; varying float vKeep;\n` + shader.vertexShader;
      if (!bare) swap(shader, 'fragmentShader', '#include <alphatest_fragment>', ERODE, key);
      // Solid blades have no painted edge. Even those born with uFade
      // (grass, rushes, moss) need the fractional part of the transition.
      else swap(shader, 'fragmentShader', '#include <alphatest_fragment>', `if (vKeep < 1. && ${GRAIN} > vKeep) discard;\n#include <alphatest_fragment>`, key);
      shader.fragmentShader = 'varying float vKeep;\n' + shader.fragmentShader;
    }
    if (aloft) {
      swap(shader, 'vertexShader', PLACE, `${bent(leafy ? 'blown' : 'galeAt(gw.xz)')}\n      ${PLACE}`, key);
      shader.vertexShader = 'uniform sampler2D uSoil;\n' + shader.vertexShader;
    }
    swap(shader, 'fragmentShader', '#include <lights_fragment_begin>', shade(), key);
    shader.fragmentShader = SHADE_HEAD + shader.fragmentShader;
  };
  material.customProgramCacheKey = () => key + '-breeze' + (aloft ? '-aloft' : '') + (blade ? '-blade' : '');
  return material;
}

// Call once, straight after createMaterials and before anything clones or compiles them.
export function breeze(mats, fullWorld = false) {
  for (const [name, m] of Object.entries(mats)) if (m.isMaterial) stir(m, TRAIT[name], fullWorld && name === 'grass');
  const bough = mats.makeBough;
  mats.makeBough = (uniforms) => stir(bough(uniforms), TRAIT.bough);
  return mats;
}

// A relative of a leaf material: the same program with its own atlas, sway, tone and distance.
// Overrides replace uniforms. They never write through to the material they came from.
// fade is [from, to, spread] and near [from, to] in metres. A vector is shared as it is, so that one owner
// can move the distance of several relatives together.
export function kin(base, { map, alphaTest, fade, near, whole, dodge, under, wind, tintA, tintB, trans, amb, gloss, field } = {}) {
  const m = base.clone(), own = {}, vec = (v, V) => value(v.isVector2 || v.isVector3 ? v : new V(...v));
  // The shader raises coverage with the mip level by size. An atlas that keeps its own coverage says so.
  if (map) { m.map = map; own.uMapSize = value(map.userData?.covered ? new THREE.Vector2() : new THREE.Vector2(map.image.width, map.image.height)); }
  if (alphaTest !== undefined) m.alphaTest = alphaTest;
  if (fade) own.uFade = vec(fade, THREE.Vector3);
  if (near) own.uNear = vec(near, THREE.Vector2);
  if (whole !== undefined) own.uWhole = value(whole); // 1: plant by plant, 0: leaf by leaf, -1: by the part's own number
  if (dodge) own.uDodgeK = vec(dodge, THREE.Vector2);
  else if (field === 0) own.uDodgeK = value(new THREE.Vector2(0, 1)); // what no foot can bend, no wind of a fall will
  if (under !== undefined) own.uUnder = value(under);
  if (wind) own.uWind = value(new THREE.Vector4(...wind)); // lateral, frequency, vertical, flutter
  if (tintA) own.uTintA = value(new THREE.Color().setRGB(...tintA));
  if (tintB) own.uTintB = value(new THREE.Color().setRGB(...tintB));
  if (trans) own.uTrans = value(new THREE.Vector4(...trans));
  if (amb !== undefined) own.uAmb = value(amb);
  if (gloss !== undefined) own.uGloss = value(gloss);
  if (field !== undefined) own.uFieldK = value(field);
  const key = base.customProgramCacheKey();
  m.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer);
    Object.assign(shader.uniforms, own);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

// What has no painted edge lets go by a grain that is fixed to the world and coarser the farther off it is.
export const letGo = (keep) => /* glsl */`if (${keep} < 1.) {
        float grain = exp2(floor(log2(420./max(distance(vWP, cameraPosition), 1.))));
        if (fract(sin(dot(floor(vWP*grain), vec3(12.9898, 78.233, 37.719)))*43758.5453) >= ${keep}) discard;
      }`;

// Wood and stone have no leaves to lose. Past their range they give way by that grain. range is [from, to, spread] in metres, or a vector to share. Where sizes differ, sized
// counts in lengths of the instance's own first axis instead, or in a measure of its own, so that each goes at the
// same size in the picture.
export function melt(base, range, sized = false) {
  const m = base.clone(), key = base.customProgramCacheKey() + '-melt' + (sized ? '-' + sized : ''), uMelt = value(range.isVector3 ? range : new THREE.Vector3(...range));
  m.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer);
    shader.uniforms.uMelt = uMelt;
    swap(shader, 'vertexShader', 'vWP = gw.xyz;', `vWP = gw.xyz; vMelt = 1. - smoothstep(uMelt.x, uMelt.y, distance(org.xz, cameraPosition.xz)${sized ? '/' + (sized === true ? 'length(instanceMatrix[0].xyz)' : sized) : ''} + rnd*uMelt.z);`, key);
    shader.vertexShader = 'uniform vec3 uMelt; varying float vMelt;\n' + shader.vertexShader;
    swap(shader, 'fragmentShader', '#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      ${letGo('vMelt')}`, key);
    shader.fragmentShader = 'varying float vMelt;\n' + shader.fragmentShader;
  };
  m.customProgramCacheKey = () => key;
  return m;
}
