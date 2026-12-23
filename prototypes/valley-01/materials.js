// Every lit surface is a MeshLambertMaterial with layered GLSL injected: cheap enough for
// integrated GPUs, while wetness, moss, leaf translucency and moist air are all hand-shaded.
import * as THREE from 'three';
import { SUN } from './layout.js';

export function createShared(tex) {
  return {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(SUN.x, SUN.y, SUN.z).normalize() },
    uFogCool: { value: new THREE.Color().setRGB(0.36, 0.47, 0.5) },
    uFogWarm: { value: new THREE.Color().setRGB(1.05, 0.84, 0.54) },
    uFogP: { value: new THREE.Vector4(0.0115, 0.02, 0, 0.4) }, // density, height falloff, base y, near dimming
    uNoise: { value: tex.noise },
    uField: { value: null },
    uFieldR: { value: new THREE.Vector4(0, 0, 1, 1) },
  };
}

const VERT = /* glsl */`
varying vec3 vWP; varying vec3 vWN;
uniform float uTime;
float groveGust(vec2 p){ return .58 + .42*sin(dot(p, vec2(.19,.13)) - uTime*.62 + 1.7*sin(p.y*.11 + uTime*.17)); }
`;

export const AIR = /* glsl */`
uniform vec3 uSunDir; uniform vec3 uFogCool; uniform vec3 uFogWarm; uniform vec4 uFogP;
vec3 groveAir(vec3 c, vec3 wp){
  vec3 d = wp - cameraPosition; float r = length(d); vec3 v = d / max(r, .001);
  float dy = d.y * uFogP.y;
  float I = abs(dy) < .001 ? 1. : (1. - exp(-dy)) / dy;
  float dens = uFogP.x * exp(-(cameraPosition.y - uFogP.z) * uFogP.y) * clamp(I, 0., 6.);
  float f = min(1. - exp(-r * dens), .96);
  float s = clamp(dot(v, uSunDir), 0., 1.); s *= s;
  vec3 fc = mix(uFogCool, uFogWarm, s*s*.8 + s*.12) * mix(uFogP.w, 1., smoothstep(6., 62., r));
  return mix(c, fc, f);
}
`;

const FRAG = /* glsl */`
varying vec3 vWP; varying vec3 vWN;
uniform float uTime; uniform sampler2D uNoise;
${AIR}
mat3 groveFrame(vec3 N, vec3 p, vec2 uv){
  vec3 a = dFdx(p), b = dFdy(p); vec2 u = dFdx(uv), v = dFdy(uv);
  vec3 bp = cross(b, N), ap = cross(N, a);
  vec3 T = bp*u.x + ap*v.x, B = bp*u.y + ap*v.y;
  float m = inversesqrt(max(max(dot(T,T), dot(B,B)), 1e-20));
  return mat3(T*m, B*m, N);
}
`;

function inject(src, tag, code, key) {
  if (!src.includes(tag)) { console.warn(`[grove] shader hook "${tag}" not found for ${key}`); return src; }
  return src.replace(tag, () => code);
}

function patch(mat, key, shared, o) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, o.uniforms || {});
    let v = sh.vertexShader, f = sh.fragmentShader;
    v = inject(v, '#include <common>', `#include <common>\n${VERT}\n${o.vHead || ''}`, key);
    v = inject(v, '#include <project_vertex>', `
      vec4 gw = vec4(transformed, 1.);
      vec3 gn = objectNormal; vec3 org = vec3(0.);
      #ifdef USE_INSTANCING
        gw = instanceMatrix * gw; gn = mat3(instanceMatrix) * gn; org = instanceMatrix[3].xyz;
      #endif
      gw = modelMatrix * gw; vWN = normalize(mat3(modelMatrix) * gn);
      float rnd = fract(sin(dot(org.xz, vec2(12.9898,78.233))) * 43758.5453);
      ${o.vMove || ''}
      vWP = gw.xyz;
      vec4 mvPosition = viewMatrix * gw;
      gl_Position = projectionMatrix * mvPosition;`, key);
    if (o.vShadow) v = inject(v, '#include <worldpos_vertex>', `#include <worldpos_vertex>\n${o.vShadow}`, key);
    f = inject(f, '#include <common>', `#include <common>\n${FRAG}\n${o.fHead || ''}`, key);
    if (o.fColor) f = inject(f, '#include <map_fragment>', o.fColor, key);
    if (o.fAlpha) f = inject(f, '#include <alphatest_fragment>', `${o.fAlpha}\n#include <alphatest_fragment>`, key);
    if (o.fNormal) f = inject(f, '#include <normal_fragment_maps>', o.fNormal, key);
    if (o.fLight) f = inject(f, '#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n{${o.fLight}}`, key);
    if (o.fAmb) f = inject(f, '#include <lights_fragment_end>', `#include <lights_fragment_end>\n{${o.fAmb}}`, key);
    f = inject(f, '#include <tonemapping_fragment>', 'gl_FragColor.rgb = groveAir(gl_FragColor.rgb, vWP);\n#include <tonemapping_fragment>', key);
    sh.vertexShader = v; sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'grove-' + key;
  return mat;
}

export function createMaterials(tex, shared, Q, msaa) {
  const LOW = Q.name !== 'high', def = LOW ? '#define GROVE_LOW\n' : '';
  const T = (t) => ({ value: t });
  const M = {};

  // ---- forest floor: mud, gravel, drifted litter, moss and standing rain ----
  M.ground = patch(new THREE.MeshLambertMaterial(), 'ground' + LOW, shared, {
    uniforms: { uLitter: T(tex.litter), uLitterN: T(tex.litterN), uMoss: T(tex.moss), uEarth: T(tex.earth) },
    vHead: 'attribute vec4 aGround; varying vec4 vG;',
    vMove: 'vG = aGround;',
    // The canopy's shadow is baked; swaying the *lookup* makes the dapples breathe for free.
    vShadow: `#ifdef USE_SHADOWMAP
      { float g = groveGust(worldPosition.xz);
        worldPosition.xz += vec2(sin(uTime*.9 + worldPosition.x*.35), sin(uTime*.73 + worldPosition.z*.41 + 1.3)) * .045 * g; }
    #endif`,
    fHead: `${def}varying vec4 vG;
      uniform sampler2D uLitter, uLitterN, uMoss, uEarth;
      vec3 groveEnv(vec3 r){
        float gap = exp(-r.x*r.x*7.) * smoothstep(-.1, -.8, r.z);
        vec3 sky = mix(vec3(.78,.86,.88), vec3(.34,.5,.72), clamp(r.y*1.3, 0., 1.));
        float lv = texture2D(uNoise, r.xz/(r.y + .4)*.55).a + (texture2D(uMoss, r.xz/(r.y + .4)*.6).a - .4)*.5;
        return mix(vec3(.02,.032,.018), sky, clamp(smoothstep(.52,.7,lv) + gap, 0., 1.));
      }`,
    fColor: `
      vec2 gp = vWP.xz;
      vec4 gLit = texture2D(uLitter, gp*.416), gLN = texture2D(uLitterN, gp*.416);
      vec4 gMs = texture2D(uMoss, gp*1.21 + .37), gEa = texture2D(uEarth, gp*.71);
      vec3 gMac = texture2D(uNoise, gp*.047).rgb;
      float litW = smoothstep(.34, .60, 1. - vG.x*.80 + (gMac.r - .5)*.9 + (gLit.a - .5)*.5 - .12);
      float mosW = smoothstep(.44, .70, vG.z + (gMac.g - .5)*.75 + (gMs.a - .45)*.4 - (gLit.a - .5)*litW*.55);
      vec3 cE = mix(vec3(.022,.0155,.011), vec3(.118,.088,.061), gEa.r);
      vec3 cL = gLit.rgb*mix(.72, 1.2, gMac.b);
      vec3 cM = mix(vec3(.012,.024,.006), mix(vec3(.088,.132,.026), vec3(.142,.136,.032), gMac.b), gMs.r);
      vec3 cG = mix(mix(cE, cL, litW), cM, mosW);
      float damp = clamp(vG.y*1.1 + (gMac.r - .5)*.5 + vG.x*.3, 0., 1.);
      float pud = smoothstep(.70, .80, vG.y + (.45 - gEa.a)*.38 - litW*.05);
      float dampW = damp*(1. - mosW*.65);
      cG *= mix(1., .56, dampW);
      diffuseColor.rgb = mix(cG, vec3(.011,.010,.007), pud*.86);`,
    fNormal: `
      vec2 gN2 = mix(mix(gEa.gb, gLN.gb, litW), gMs.gb, mosW)*2. - 1.;
      gN2 *= (1. - pud)*1.1;
      vec3 gNw = normalize(vWN); gNw = normalize(vec3(gNw.x + gN2.x, gNw.y, gNw.z + gN2.y));
      gNw = normalize(mix(gNw, vec3(sin(uTime*1.1 + gp.x*9.)*.006, 1., cos(uTime*.9 + gp.y*11.)*.006), pud));
      normal = normalize((viewMatrix*vec4(gNw, 0.)).xyz);`,
    fLight: `
      vec3 V = normalize(vViewPosition), H = normalize(directLight.direction + V);
      float NH = max(dot(normal, H), 0.), NV = max(dot(normal, V), 0.);
      float F = .03 + .97*pow(1. - NV, 5.);
      float g = mix(dampW*.6, 1., pud);
      reflectedLight.directDiffuse += directLight.color*g*mix(pow(NH, 30.)*.05, pow(NH, 380.)*1.1, pud);
      vec3 Rw = reflect(normalize(vWP - cameraPosition), gNw); Rw.y = abs(Rw.y);
      reflectedLight.directDiffuse += groveEnv(Rw)*F*g*mix(.42, 1., pud);
      float rim = pow(1. - NV, 3.)*mosW; // light caught in moss fuzz
      reflectedLight.directDiffuse += directLight.color*cM*rim*.22;`,
    fAmb: 'reflectedLight.indirectDiffuse *= vG.w*(.55 + .6*mix(mix(gEa.a, gLit.a, litW), gMs.a, mosW));',
  });

  // ---- bark, roots, logs ----
  M.bark = patch(new THREE.MeshLambertMaterial(), 'bark' + LOW, shared, {
    uniforms: { uBark: T(tex.bark), uMoss: T(tex.moss) },
    vHead: 'attribute vec4 aBark; varying vec4 vB; varying vec2 vUv0;', // aBark: scale blend, AO, moss, tint
    vMove: 'vB = aBark; vUv0 = uv;',
    fHead: `${def}varying vec4 vB; varying vec2 vUv0; uniform sampler2D uBark, uMoss;`,
    fColor: `
      // Where fins flare the grain is split into finer copies. The higher ridge wins each crossing,
      // so scales interlock and never fade through one another.
      vec4 b1 = texture2D(uBark, vUv0), b2 = texture2D(uBark, vUv0*vec2(2.,1.4) + vec2(0.,.31)), fiber = texture2D(uBark, vUv0*vec2(4.,2.) + vec2(.09,.43));
      float g1 = smoothstep(.3, .7, clamp(vB.x*2., 0., 1.) + (b2.a - b1.a)*.3), g2 = smoothstep(.3, .7, clamp(vB.x*2. - 1., 0., 1.) + (fiber.a - b2.a)*.3);
      vec4 bk = mix(mix(b1, b2, g1), fiber, g2);
      bk.r = clamp(bk.r*.82 + fiber.r*.24 - .045,0.,1.);
      bk.gb += (fiber.gb-.5)*.24;
      vec2 mu = vWP.xz*1.13 + vWP.y*vec2(.93,.71);
      vec4 bm = texture2D(uMoss, mu);
      vec3 bz = texture2D(uNoise, vWP.xz*.11 + vWP.y*vec2(.052,.083)).rgb;
      vec3 bWN = normalize(vWN);
      float mw = smoothstep(.44, .76, bWN.y*.40 + vB.z + (bz.g - .5)*.95 + (bm.a - .45)*.35 - bk.a*.24 + .08);
      vec3 cB = mix(vec3(.019,.0135,.010), vec3(.094,.072,.052), smoothstep(.08, .52, bk.r));
      cB = mix(cB, vec3(.212,.187,.152), smoothstep(.5, .92, bk.r))*mix(.7, 1.22, bz.r)*(.82 + .36*vB.w);
      float li = smoothstep(.60, .72, bz.b + (bk.a - .5)*.28);
      cB = mix(cB, mix(vec3(.15,.185,.135), vec3(.27,.285,.225), bm.r), li*.5);
      vec3 cM = mix(vec3(.011,.022,.006), mix(vec3(.082,.125,.024), vec3(.15,.142,.032), bz.b), bm.r);
      diffuseColor.rgb = mix(cB, cM, mw);`,
    fNormal: `
      { vec3 N0 = normalize(vNormal);
        mat3 fr = groveFrame(N0, -vViewPosition, vUv0);
        vec2 n1 = (bk.gb*2. - 1.)*(1. - mw*.8)*vec2(1. + vB.x, 1.);
        vec3 nn = N0 + (fr[0]*n1.x + fr[1]*n1.y)*1.15;
        #ifndef GROVE_LOW
          mat3 fm = groveFrame(N0, -vViewPosition, mu);
          vec2 n2 = (bm.gb*2. - 1.)*mw; nn += (fm[0]*n2.x + fm[1]*n2.y)*.9;
        #endif
        normal = normalize(nn); }`,
    fLight: `
      vec3 V = normalize(vViewPosition), H = normalize(directLight.direction + V);
      float NV = max(dot(normal, V), 0.), NH = max(dot(normal, H), 0.);
      reflectedLight.directDiffuse += directLight.color*pow(NH, 22.)*.030*(1. - mw)*bk.a;
      float wrap = clamp(dot(normal, directLight.direction)*.6 + .4, 0., 1.);
      reflectedLight.directDiffuse += directLight.color*cM*mw*(pow(1. - NV, 3.)*.35 + wrap*.05);`,
    fAmb: `reflectedLight.indirectDiffuse *= vB.y*mix(.42 + .75*bk.a, .6 + .55*bm.a, mw);
      float fr0 = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 4.);
      reflectedLight.indirectDiffuse += vec3(.10,.135,.15)*fr0*.32*vB.y;`,
  });

  // ---- stone ----
  M.rock = patch(new THREE.MeshLambertMaterial(), 'rock' + LOW, shared, {
    uniforms: { uRock: T(tex.rock), uMoss: T(tex.moss) },
    fHead: `${def}uniform sampler2D uRock, uMoss;`,
    fColor: `
      // Stone is seen from every side at walking distance: three projections, so no face smears.
      vec3 rWN = normalize(vWN), rp = vWP*1.04, rw = rWN*rWN; rw *= rw; rw /= rw.x + rw.y + rw.z;
      vec4 rX = texture2D(uRock, rp.zy), rY = texture2D(uRock, rp.xz + .31), rZ = texture2D(uRock, rp.xy + .67);
      vec4 rk = rX*rw.x + rY*rw.y + rZ*rw.z;
      vec4 bm = texture2D(uMoss, vWP.xz*1.1 + vWP.y*vec2(.9,.7));
      vec3 bz = texture2D(uNoise, vWP.xz*.17 + vWP.y*vec2(.09,.12)).rgb;
      float mw = smoothstep(.50, .74, rWN.y*.62 + (bz.g - .5)*1.1 + (bm.a - .45)*.4 - (rk.a - .5)*.3 + .08);
      vec3 cR = mix(vec3(.022,.023,.024), vec3(.205,.20,.19), rk.r)*mix(.65, 1.15, bz.r);
      cR = mix(cR, vec3(.25,.26,.20), smoothstep(.62,.7,bz.b + (rk.a-.5)*.2)*.5);
      vec3 cM = mix(vec3(.011,.022,.006), mix(vec3(.085,.128,.025), vec3(.145,.14,.032), bz.b), bm.r);
      diffuseColor.rgb = mix(cR, cM, mw);`,
    fNormal: `
      { vec3 bump = vec3(0., rX.b - .5, rX.g - .5)*rw.x + vec3(rY.g - .5, 0., rY.b - .5)*rw.y + vec3(rZ.g - .5, rZ.b - .5, 0.)*rw.z;
        bump = mix(bump, vec3(bm.g - .5, 0., bm.b - .5), mw);
        normal = normalize((viewMatrix*vec4(rWN + bump*2.1, 0.)).xyz); }`,
    fLight: `
      vec3 V = normalize(vViewPosition), H = normalize(directLight.direction + V);
      reflectedLight.directDiffuse += directLight.color*pow(max(dot(normal, H), 0.), 40.)*.07*(1. - mw);
      reflectedLight.directDiffuse += directLight.color*cM*mw*pow(1. - max(dot(normal, V), 0.), 3.)*.3;`,
    fAmb: 'reflectedLight.indirectDiffuse *= (.45 + .7*mix(rk.a, bm.a, mw))*(.62 + .38*smoothstep(-.5,.5,rWN.y));',
  });

  // ---- anything leafy ----
  // aFx: x flex 0..1, y per-part random, z occlusion, w emissive
  const leafy = (key, o) => {
    const solid = !!o.solid;
    const mat = solid
      ? new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
      : new THREE.MeshLambertMaterial({ map: o.map, alphaTest: o.alphaTest || 0.45, side: THREE.DoubleSide, alphaToCoverage: msaa && Q.a2c });
    const defs = `${o.field ? '#define GROVE_FIELD\n' : ''}${o.fade ? '#define GROVE_FADE\n' : ''}${o.boughs ? '#define GROVE_BOUGH\n' : ''}`;
    const uniforms = {
      uWind: T(new THREE.Vector4(...o.wind)), // lateral, frequency, vertical, flutter
      uFade: T(new THREE.Vector3(...(o.fade || [0, 1, 0]))),
      uFieldK: T(o.field || 0),
      uLoose: T(o.joined ? 0 : 1), // joined plants share one wind phase, or leaves would drift off their stems
      uTintA: T(new THREE.Color().setRGB(...o.tintA)), uTintB: T(new THREE.Color().setRGB(...o.tintB)),
      uTrans: T(new THREE.Vector4(...o.trans)), uAmb: T(o.amb || 1), uGloss: T(o.gloss || 0),
    };
    if (!solid) uniforms.uMapSize = T(new THREE.Vector2(o.map.image.width, o.map.image.height));
    if (o.boughs) Object.assign(uniforms, o.boughs);
    const close = !!o.close && Q.close; // read relief and undersides from the close atlas
    return patch(mat, `leaf-${solid}-${!!o.field}-${!!o.fade}-${!!o.boughs}-${close}`, shared, {
      uniforms,
      vHead: `${defs}
        attribute vec4 aFx; varying vec3 vFx; varying float vEm;
        ${solid ? 'attribute vec3 aCol; varying vec3 vCol;' : ''}
        uniform vec4 uWind; uniform vec3 uFade; uniform float uFieldK, uLoose;
        #ifdef GROVE_FIELD
          uniform sampler2D uField; uniform vec4 uFieldR;
        #endif
        #ifdef GROVE_BOUGH
          attribute vec4 aBr; uniform vec4 uBough[3]; uniform vec3 uBoughP[3];
        #endif`,
      vMove: `
        vFx = vec3(mix(rnd, aFx.y, .4), rnd, aFx.z); vEm = aFx.w; ${solid ? 'vCol = aCol;' : ''}
        #ifdef GROVE_FADE
          float keep = 1. - smoothstep(uFade.x, uFade.y, distance(org.xz, cameraPosition.xz) + rnd*uFade.z);
          gw.xyz = org + (gw.xyz - org)*keep;
        #endif
        #ifdef GROVE_BOUGH
        { int bi = int(aBr.x + .5); vec4 st = uBough[bi]; vec3 rel = gw.xyz - uBoughP[bi];
          float an = st.x*(.45 + .55*aBr.y)*step(.0005, aBr.y), ca = cos(an), sa = sin(an);
          rel = vec3(ca*rel.x + sa*rel.z, rel.y + st.y*aBr.y*aBr.y, ca*rel.z - sa*rel.x);
          rel.xz += normalize(vec2(rel.z, -rel.x) + 1e-5)*st.z*aBr.z*.032; // leaves trail the wood
          rel += vec3(sin(uTime*11. + aBr.w*40.), cos(uTime*13. + aBr.w*31.), sin(uTime*9. + aBr.w*23.))*aBr.z*st.w*.022;
          gw.xyz = uBoughP[bi] + rel; }
        #endif
        { float ph = (aFx.y*uLoose + rnd)*6.2832, g = groveGust(gw.xz);
          float s1 = sin(uTime*uWind.y + ph + dot(gw.xz, vec2(.35,.27)));
          float s2 = sin(uTime*uWind.y*2.7 + ph*1.9 + gw.y*2.);
          vec3 mv = vec3(vec2(.83,.55)*(s1*.65 + s2*.3 + .35)*uWind.x, sin(uTime*uWind.y*.8 + ph*1.3)*uWind.z).xzy;
          mv += vec3(s2, sin(uTime*7.1 + ph*5. + gw.x*9.), -s2)*uWind.w;
          gw.xyz += mv*g*aFx.x; }
        #ifdef GROVE_FIELD
        { vec2 fuv = (mix(org.xz, gw.xz, .6) - uFieldR.xy)*uFieldR.zw;
          vec4 fd = texture2D(uField, fuv); float b = min(aFx.x*uFieldK, 1.2);
          gw.xz += fd.xy*b; gw.y -= (length(fd.xy)*.55 + fd.z*.25)*b; }
        #endif`,
      fHead: `${def}${close ? '#define GROVE_CLOSE\n' : ''}varying vec3 vFx; varying float vEm; ${solid ? 'varying vec3 vCol;' : 'uniform vec2 uMapSize;'}
        uniform vec3 uTintA, uTintB; uniform vec4 uTrans; uniform float uAmb, uGloss;`,
      fColor: `${solid ? 'diffuseColor.rgb = vCol;' : '#include <map_fragment>'}
        #ifdef GROVE_CLOSE
          float gH = dot(diffuseColor.rgb, vec3(.35,.5,.15)); vec2 gDh = vec2(dFdx(gH), dFdy(gH));
          if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, gH*vec3(.96,1.12,.78), .42); // leaves are paler beneath
        #endif
        diffuseColor.rgb *= mix(uTintA, uTintB, vFx.x)*mix(.62, 1., vFx.z);`,
      // Keep foliage from evaporating in the distance: raise coverage with mip level.
      fAlpha: solid ? null : `{ vec2 q = vMapUv*uMapSize, a = dFdx(q), b = dFdy(q);
        diffuseColor.a *= 1. + max(0., .5*log2(max(dot(a,a), dot(b,b)) + 1e-6))*.24; }`,
      // Ribs are painted light and the blade between them quilted, so tone doubles as height. It costs
      // no extra fetch, and lets go by five metres where the relief would only shimmer.
      fNormal: `normal = normalize(vNormal);
        #ifdef GROVE_CLOSE
        { float k = .003*(1. - smoothstep(1.5, 5., vViewPosition.z));
          vec3 p = -vViewPosition, sx = dFdx(p), sy = dFdy(p), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          normal = normalize(max(abs(det), 1e-12)*normal - sign(det)*k*(gDh.x*r1 + gDh.y*r2)); }
        #endif`,
      fLight: `
        vec3 L = directLight.direction, V = normalize(vViewPosition);
        float NL = dot(normal, L), VL = max(dot(-V, L), 0.);
        reflectedLight.directDiffuse += directLight.color*diffuseColor.rgb*uTrans.rgb*uTrans.a
          *(.10 + .22*max(-NL, 0.) + .80*VL*VL*VL)*RECIPROCAL_PI;
        float S = pow(abs(dot(normal, normalize(L + V))), 34.);
        reflectedLight.directDiffuse += directLight.color*S*uGloss;`,
      fAmb: `reflectedLight.indirectDiffuse *= uAmb*mix(.32, 1., vFx.z);
        float fr0 = pow(1. - abs(dot(normal, normalize(vViewPosition))), 4.);
        reflectedLight.indirectDiffuse += vec3(.09,.125,.14)*fr0*uGloss*6.*vFx.z;
        totalEmissiveRadiance += diffuseColor.rgb*vEm;`,
    });
  };

  const warm = [1.5, 1.32, 0.5];
  M.canopy = leafy('canopy', { map: tex.sprays, wind: [0.09, 0.8, 0.05, 0.012], tintA: [0.78, 0.86, 0.8], tintB: [1.2, 1.1, 0.88], trans: [...warm, 2.7], amb: 1.48, gloss: 0.012, alphaTest: 0.42 });
  M.shrub = leafy('shrub', { map: tex.plants, field: 0.45, wind: [0.05, 1.15, 0.03, 0.01], tintA: [0.74, 0.86, 0.84], tintB: [1.18, 1.08, 0.82], trans: [...warm, 2.2], amb: 1.15, gloss: 0.02 });
  M.fern = leafy('fern', { map: tex.plants, field: 0.95, wind: [0.045, 0.95, 0.05, 0.004], tintA: [0.76, 0.9, 0.86], tintB: [1.24, 1.1, 0.78], trans: [...warm, 2.5], amb: 1.1, gloss: 0.022, alphaTest: 0.4 });
  M.carpet = leafy('carpet', { map: tex.plants, field: 0.5, fade: Q.fadeSmall, wind: [0.008, 1.5, 0.006, 0.002], tintA: [0.72, 0.92, 0.88], tintB: [1.2, 1.12, 0.86], trans: [...warm, 1.6], gloss: 0.02 });
  M.fallen = leafy('fallen', { map: tex.plants, fade: Q.fadeSmall, wind: [0, 1, 0, 0], tintA: [0.55, 0.5, 0.5], tintB: [1.15, 1.05, 0.95], trans: [1.2, 0.9, 0.5, 0.9], gloss: 0.05 });
  M.hanging = leafy('hanging', { map: tex.plants, wind: [0.17, 0.72, 0.01, 0.006], tintA: [0.82, 0.9, 0.86], tintB: [1.12, 1.08, 0.9], trans: [1.35, 1.25, 0.8, 2.2], amb: 1.25, gloss: 0.004 });
  // Within reach: modelled leaves on the close atlas.
  const near = { map: tex.leaves, close: true, alphaTest: 0.4 };
  M.trail = leafy('trail', { ...near, wind: [.009, 1.35, .005, .005], tintA: [.82,.93,.84], tintB: [1.42,1.23,.76], trans: [...warm, 2.65], amb: 1.31, gloss: .024 });
  M.spray = leafy('spray', { ...near, joined: true, wind: [0.05, 0.95, 0.04, 0.007], tintA: [0.78, 0.9, 0.82], tintB: [1.26, 1.14, 0.8], trans: [...warm, 2.65], amb: 1.36, gloss: 0.02 });
  M.leaf = leafy('leaf', { ...near, joined: true, field: 0.5, wind: [0.045, 1.15, 0.028, 0.008], tintA: [0.74, 0.88, 0.82], tintB: [1.2, 1.1, 0.8], trans: [...warm, 2.2], amb: 1.18, gloss: 0.022 });
  M.pinna = leafy('pinna', { ...near, joined: true, field: 0.95, wind: [0.045, 0.95, 0.05, 0.004], tintA: [0.8, 0.94, 0.86], tintB: [1.26, 1.12, 0.78], trans: [...warm, 2.5], amb: 1.12, gloss: 0.02 });
  M.ivy = leafy('ivy', { ...near, wind: [0.012, 1.2, 0.004, 0.003], tintA: [0.84, 0.94, 0.86], tintB: [1.5, 1.3, 0.8], trans: [...warm, 1.8], amb: 1.2, gloss: 0.026 });
  M.epiphyte = leafy('epiphyte', { map: tex.plants, wind: [0.022, 1, 0.022, 0.003], tintA: [0.8, 0.94, 0.82], tintB: [1.22, 1.12, 0.78], trans: [...warm, 2.5], amb: 1.2, gloss: 0.02, alphaTest: 0.4 });
  M.moss = leafy('moss', { solid: true, field: 0.1, fade: Q.fadeMoss, wind: [0.002, 1.6, 0, 0], tintA: [0.78, 0.92, 0.8], tintB: [1.3, 1.12, 0.74], trans: [...warm, 1.4], amb: 1.15, gloss: 0.004 });
  M.grass = leafy('grass', { solid: true, field: 1.05, fade: Q.fadeGrass, wind: [0.07, 2.1, 0.01, 0.008], tintA: [0.75, 0.9, 0.85], tintB: [1.25, 1.12, 0.8], trans: [...warm, 2.0], gloss: 0.03 });
  M.solid = leafy('solid', { solid: true, field: 0.7, wind: [0.03, 1.3, 0.02, 0], tintA: [0.88, 0.94, 0.98], tintB: [1.1, 1.05, 0.98], trans: [1.1, 1.1, 1, 1.6], gloss: 0.02 });
  M.makeBough = (uniforms) => leafy('bough', { ...near, boughs: uniforms, wind: [0.018, 1.35, 0.016, 0.005], tintA: [0.88, 0.94, 0.84], tintB: [1.3, 1.16, 0.82], trans: [...warm, 2.7], amb: 1.15, gloss: 0.03 });
  return M;
}
