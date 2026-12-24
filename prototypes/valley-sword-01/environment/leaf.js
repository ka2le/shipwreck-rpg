// The air that crosses the whole walk, and relatives of the valley's leaf materials.
// Both are laid over finished materials, so the first grove's own files stay as they are.
import * as THREE from 'three';

// Gusts travel across the hill as ragged fronts, with quiet air between them.
export const GUST = /* glsl */`uniform vec3 uStorm;
float groveGust(vec2 p){
  float a = dot(p, vec2(.83,.55)), c = dot(p, vec2(-.55,.83));
  float ragged = 1.15*sin(c*.16 + uTime*.071) + .55*sin(c*.39 - uTime*.13 + a*.08);
  float front = .5 + .5*sin(a*.36 - uTime*.93 + ragged);
  float lull = .5 + .5*sin(a*.062 - uTime*.155 + c*.047 + 1.9);
  float eddy = sin(a*1.07 - uTime*2.71 + 1.8*sin(c*.71 + uTime*.31));
  float downburst = uStorm.z*(1.-smoothstep(3.,21.,distance(p,uStorm.xy)));
  return max(.1, .2 + .95*front*front*(.38 + .62*lull) + .085*eddy*(.4 + front) + .48*downburst);
}`;

// Stems lean with the front, ring at their own pace and recover in the lull. Leaves only start to
// flutter once there is enough air to lift them.
const SWAY = /* glsl */`{ float ph = (aFx.y*uLoose + rnd)*6.2832, g = groveGust(gw.xz), w = uTime*uWind.y*(.88 + .24*rnd);
          float s1 = sin(w + ph - dot(gw.xz, vec2(.30,.20)));
          float s2 = sin(w*2.7 + ph*1.9 + gw.y*2.);
          float s3 = cos(w*1.31 + ph*1.7 - gw.z*.4);
          float lean = g*.82 - .16 + s1*.38 + s2*.14*g;
          vec2 lat = (vec2(.83,.55)*lean + vec2(-.55,.83)*(s3*.27 + s2*.1))*uWind.x;
          vec3 mv = vec3(lat.x, sin(w*.8 + ph*1.3)*uWind.z - max(lean, 0.)*uWind.x*.2, lat.y);
          mv += vec3(s2, sin(uTime*7.1 + ph*5. + gw.x*9.), -s2)*uWind.w*(.4 + 1.1*g*g);
          gw.xyz += mv*(.3 + .7*g)*aFx.x; }`;

const CALM = /float groveGust\(vec2 p\)\{[^}]*\}/;
const FROM = '{ float ph = (aFx.y*uLoose', TO = 'gw.xyz += mv*g*aFx.x; }';

function stir(material) {
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    let v = shader.vertexShader;
    if (!CALM.test(v)) console.warn(`[grove] wind hook not found for ${key}`);
    v = v.replace(CALM, () => GUST);
    const a = v.indexOf(FROM), b = a < 0 ? -1 : v.indexOf(TO, a);
    if (b >= 0) v = v.slice(0, a) + SWAY + v.slice(b + TO.length);
    shader.vertexShader = v;
  };
  material.customProgramCacheKey = () => key + '-breeze';
  return material;
}

// Call once, straight after createMaterials and before anything clones or compiles them.
export function breeze(mats) {
  for (const m of Object.values(mats)) if (m.isMaterial) stir(m);
  const bough = mats.makeBough;
  mats.makeBough = (uniforms) => stir(bough(uniforms));
  return mats;
}

// A relative of a leaf material: the same program with its own atlas, sway, tone and distance.
// Overrides replace uniforms. They never write through to the material they came from.
export function kin(base, { map, alphaTest, fade, wind, tintA, tintB, trans, amb, gloss, field } = {}) {
  const m = base.clone(), own = {}, value = (v) => ({ value: v });
  if (map) { m.map = map; own.uMapSize = value(new THREE.Vector2(map.image.width, map.image.height)); }
  if (alphaTest !== undefined) m.alphaTest = alphaTest;
  if (fade) own.uFade = value(new THREE.Vector3(...fade));
  if (wind) own.uWind = value(new THREE.Vector4(...wind)); // lateral, frequency, vertical, flutter
  if (tintA) own.uTintA = value(new THREE.Color().setRGB(...tintA));
  if (tintB) own.uTintB = value(new THREE.Color().setRGB(...tintB));
  if (trans) own.uTrans = value(new THREE.Vector4(...trans));
  if (amb !== undefined) own.uAmb = value(amb);
  if (gloss !== undefined) own.uGloss = value(gloss);
  if (field !== undefined) own.uFieldK = value(field);
  // The third flag in a leaf key says that its program already shrinks plants with distance.
  const key = base.customProgramCacheKey(), add = !!fade && !/leaf-\w+-\w+-true/.test(key);
  m.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer);
    Object.assign(shader.uniforms, own);
    if (add) shader.vertexShader = '#define GROVE_FADE\n' + shader.vertexShader;
  };
  m.customProgramCacheKey = () => key + (add ? '-fade' : '');
  return m;
}
