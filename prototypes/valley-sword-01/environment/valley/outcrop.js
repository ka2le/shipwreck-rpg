// The same eroded escarpment at four resolutions (outcrop.py). The pivot
// sits on the main bench. In local space X runs along the ridge and Y up.
import * as THREE from 'three';
import model from './outcrop.gltf.json' with { type: 'json' };
import { SHADE_HEAD, letGo, shade } from '../leaf.js';
import { AIR_AT, swap, VALLEY_AIR } from './ground.js';
import { LAND } from './habitat.js';
import { flint, shale } from './shale.js';

// Embedded glTF buffers let the survey access the mesh synchronously before
// any rendering work. Each scene is one indexed primitive with its own buffer.
const levels = new Map();
function read(level) {
  if (levels.has(level)) return levels.get(level);
  const scene = model.scenes.find(s => s.name === level);
  const mesh = model.meshes[model.nodes[scene.nodes[0]].mesh];
  const { attributes, indices } = mesh.primitives[0];
  const view = id => model.bufferViews[model.accessors[id].bufferView];
  const uri = model.buffers[view(indices).buffer].uri;
  const bytes = Uint8Array.from(atob(uri.slice(uri.indexOf(',')+1)), c => c.charCodeAt(0));
  const array = (id, Type) => {
    const { byteOffset, byteLength } = view(id);
    return new Type(bytes.buffer, byteOffset, byteLength/Type.BYTES_PER_ELEMENT);
  };
  const data = {
    position: array(attributes.POSITION, Float32Array),
    normal: array(attributes.NORMAL, Float32Array),
    relief: array(attributes._RELIEF, Uint8Array),
    index: array(indices, Uint16Array),
  };
  levels.set(level, data);
  return data;
}

function geometry(level) {
  const { position, normal, relief, index } = read(level);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('aRelief', new THREE.BufferAttribute(relief, 4, true));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  return g;
}

const surveys = new Map();
// Looking down, a lip may conceal several other upward faces. Bin their
// projected triangles once. Only the highest intersection supports a foot.
// Share the detailed collision model across display settings and instances.
// Plant roots can optionally follow the reduced phone mesh. Neither
// surface changes with the caller's terrain seed.
export function surface(_noise, level='near') {
  if (surveys.has(level)) return surveys.get(level);
  const { position:p, index } = read(level);
  const n = 48, bins = Array.from({length:n*n}, () => []);
  const cell = x => Math.floor(x*20+n/2);
  for (let i=0; i<index.length; i+=3) {
    const a=3*index[i], b=3*index[i+1], c=3*index[i+2];
    const x=p[a], y=p[a+1], z=p[a+2];
    const bx=p[b]-x, bz=p[b+2]-z, cx=p[c]-x, cz=p[c+2]-z;
    const d=bz*cx-bx*cz;
    if (d<=0) continue;
    const t={ x,y,z, ux:-cz/d, uz:cx/d, uy:p[b+1]-y, vx:bz/d, vz:-bx/d, vy:p[c+1]-y };
    const x0=cell(Math.min(x,p[b],p[c])), x1=cell(Math.max(x,p[b],p[c]));
    const z0=cell(Math.min(z,p[b+2],p[c+2])), z1=cell(Math.max(z,p[b+2],p[c+2]));
    for (let j=z0; j<=z1; j++) for (let k=x0; k<=x1; k++) bins[j*n+k].push(t);
  }
  function sample(x,z) {
    const i=cell(x), j=cell(z);
    if (i<0 || i>=n || j<0 || j>=n) return -Infinity;
    let y=-Infinity;
    for (const t of bins[j*n+i]) {
      const dx=x-t.x, dz=z-t.z, u=t.ux*dx+t.uz*dz, v=t.vx*dx+t.vz*dz;
      if (u>=-1e-8 && v>=-1e-8 && u+v<=1.00000001) y=Math.max(y,t.y+t.uy*u+t.vy*v);
    }
    return y;
  }
  const survey = { sample, footprint: model.extras.footprint.map(([x,z]) => ({x,z})) };
  surveys.set(level,survey);
  return survey;
}

// Where shelves end: how far any is drawn, and how far one of a metre is, on top of a stretch that all have.
export const horizonOf = Q => Q.name==='phone' ? {end:400,span:26} : {end:580,span:38};
export const CLOSE = 90;

export function outcrop(env) {
  return {
    near: geometry(env.Q.name==='phone' ? 'light' : 'near'),
    mid: geometry('mid'), far: geometry('far'), material: stone(env), distant: stone(env,horizonOf(env.Q)),
  };
}

// Carving and lamination travel with each stone. Surface grain, water and
// colonisation are world-scaled, so even adjoining copies weather differently.
// Far off, the grain of rock and moss has blurred to its average and the hairlines have closed. The distant
// copy starts from there, at less than half the price.
const FACE = far => /* glsl */`
  vec3 axis = normalize(vWN);
  vec3 dx = dFdx(vWP), dy = dFdy(vWP);
  vec3 plane = normalize(cross(dx,dy));
  vec3 N = normalize(mix(axis,plane,.28));
  vec3 weight = N*N;
  weight *= weight;
  weight /= dot(weight,vec3(1.));
  vec4 climate = texture2D(uLand,(vWP.xz-uLandR.xy)*uLandR.zw);
  vec2 slope = vWP.xz + vWP.y*vec2(.52,-.68);
  vec4 cloud = texture2D(uNoise,slope*.042);
  vec4 grain = texture2D(uNoise,slope*.237+.081*cloud.rb);
  ${far ? 'vec4 rk = textureLod(uRock,vec2(.5),12.);' : `
  vec3 p = vWP*.49 + .19*(cloud.gba-.5) + .019*(grain.gba-.5);
  p.y += .34*vLocal.x-.23*vLocal.y;
  vec4 rx = texture2D(uRock,p.zy);
  vec4 ry = texture2D(uRock,p.xz+.36);
  vec4 rz = texture2D(uRock,p.xy+.73);
  vec4 rk = rx*weight.x + ry*weight.y + rz*weight.z;
  vec4 grit = flint(vWP,weight,vViewPosition.z);
  rk.r=clamp(rk.r+.58*grit.w,0.,1.);`}

  // Fast horizontal changes in tone where the soft seams retreat.
  float relief = vRelief.w + .091*vLocal.x - .11*vLocal.y;
  float bed = relief + (cloud.b-.5)*.084 + (grain.r-.5)*.035 + (rk.a-.5)*.009;
  float undercut = 1.-smoothstep(.006,.109,abs(bed+.302));
  float along = dot(vWP.xz,vec2(.663,.749));
  vec4 seam = texture2D(uNoise,vec2(along*.017,bed*1.63));
  float wash = texture2D(uNoise,vec2(along*.22, vWP.y*.031)+.063*cloud.rb).g;
  float flake = smoothstep(.38,.72,seam.a + (rk.a-.5)*.45);
  float clay = smoothstep(.27,.76,.44*seam.r+.56*cloud.g);
  float face = 1.-smoothstep(.46,.93,N.y);
  float shade = mix(.27,1.,vRelief.x)*(1.-.34*vRelief.z)*(1.-.31*undercut*face);
  float worn = clamp(vRelief.y*1.8 + .26*flake + .19*grain.g,0.,1.);

  ${far ? 'float split = 0., mouth = 0.;' : `
  // Split along the two faults carved in the mesh, and in thinner leaves
  // parallel to the shale seam. Chipping breaks the ends of the hairlines.
  vec2 fault = vLocal + vLocal.yx*vec2(.24,-.36) + vRelief.w*vec2(.24,-.15);
  vec3 strata = vec3(fault,relief)*vec3(3.43,4.61,8.35);
  vec3 cracks = strata + .64*cloud.bgr+.23*grain.gra+.057*(rk.r-.4);
  cracks.z += (bed-relief)*4.;
  vec3 width = fwidth(strata);
  vec3 edge = abs(fract(cracks)-.5);
  vec3 chips = smoothstep(vec3(.395),vec3(.635),cloud.arg*.42+grain.gbr*.58);
  chips.z *= face;
  vec3 open = (1.-smoothstep(vec3(.004),vec3(.028,.036,.061)+.47*width,edge))
             *(1.-smoothstep(vec3(.03),vec3(.23),width))*chips;
  float split = max(max(open.x,open.y),open.z);
  float mouth = dot(1.-smoothstep(vec3(.02),vec3(.17),edge),chips);`}
  // Cold slate on the high ridges, iron-rich faces below the copper wood.
  float oxide = smoothstep(.19,.79,clay+.21*climate.g-.26*vClimate.r-.16*vClimate.b);
  vec3 stone = mix(vec3(.058,.075,.096),vec3(.236,.145,.081),oxide);
  stone = mix(stone,mix(vec3(.178,.194,.204),vec3(.305,.247,.179),oxide),worn*.54);
  stone *= mix(.18,1.87,rk.r)*mix(.49,1.48,seam.g)*(.65+.61*grain.b);
  stone *= mix(1.,.45,smoothstep(.12,.62,climate.a));

  // Rain-darkened feet, lime left by seepage and crusts of pale lichen.
  float wet = clamp(.12+vClimate.b*(.85-vRelief.w*.49) - .55*(vRelief.w+.55)
                    + (wash-.5)*1.12 + (grain.r-.5)*.41,0.,1.);
  wet *= 1.-smoothstep(.39,.85,N.y)*.71;
  stone *= mix(vec3(1.),vec3(.33,.40,.41),wet);
  float lime = smoothstep(.58,.78,seam.b+(rk.a-.5)*.47)*smoothstep(.46,.65,wash);
  stone += lime*vec3(.126,.106,.074);
  ${far ? '' : `
  float vein = abs(fract(3.47*bed+.41*cloud.b+.059*grain.g+.063*(rk.r-.5))-.5);
  float rimWidth = .006+.024*seam.b;
  float calcite = (1.-smoothstep(rimWidth*.3,rimWidth,vein))*face*smoothstep(.35,.68,grain.b);
  stone += vec3(.32,.288,.207)*calcite*(.48+rk.r)*(1.-wet*.76);
  stone *= 1.-.52*smoothstep(.5,.72,wash)*wet*(1.-seam.g);`}
  ${far ? 'vec4 moss = textureLod(uMoss,vec2(.5),12.);' : `
  vec3 turf = vWP*1.19+.106*grain.bgr;
  vec4 moss = texture2D(uMoss,turf.zy+.27)*weight.x + texture2D(uMoss,turf.xz)*weight.y
            + texture2D(uMoss,turf.xy+.66)*weight.z;`}
  float flecks = smoothstep(.67,.75,grain.g+.46*(moss.a-.5)+.28*(rk.r-.47)+.32*(cloud.r-.5));
  vec3 lichen = mix(vec3(.351,.198,.053),vec3(.21,.29,.19),smoothstep(.25,.62,cloud.r));
  stone = mix(stone,lichen*(.47+rk.r),flecks*.76*shade);
  stone *= (1.-.71*split)*max(.46,1.-.32*mouth);

  // The sheltered side of a pocket holds growth. The exposed edge erodes
  // back to bare chalk, and upward surfaces collect snow in the high country.
  float growth = .43*vClimate.g + .51*N.y + 1.21*(cloud.r-.5) + .59*(grain.b-.5)
                + .51*(moss.a-.45) - .39*(rk.a-.5) + .13*wet - worn*.29 + .09*mouth;
  float green = smoothstep(.39,.55,growth)*(1.-climate.a*.81)*smoothstep(-.32,.42,N.y);
  stone *= 1.-.45*smoothstep(.23,.41,growth)*smoothstep(-.3,.33,N.y);
  vec3 mat = mix(vec3(.012,.025,.006),mix(vec3(.095,.139,.029),vec3(.17,.142,.037),cloud.g),moss.r);
  mat *= mix(.54,1.47,grain.r)*mix(.59,1.34,cloud.b)*(1.-.14*split)*(.73+.59*rk.r);
  mat = mix(mat,mat*vec3(1.68,.74,.34),climate.g);
  // Snow breaks on the lip of an exposed face and collects above it.
  float snow = smoothstep(.12,.62,vClimate.r)*smoothstep(.16,.42,axis.y)*smoothstep(.81,1.07,
      axis.y + .46*vClimate.r + .62*(cloud.g-.5) + .56*(grain.r-.5) + .78*(rk.a-.5) - .24*worn);
  vec3 drift = mix(vec3(.24,.38,.55),vec3(.68,.77,.89),cloud.b)*(.86+.26*grain.r);
  diffuseColor.rgb = mix(mix(stone,mat,green),drift,snow);
`;

const NORMAL = far => far ? /* glsl */`
  normal = normalize(mat3(viewMatrix)*mix(N,normalize(N+(grain.rgb-.5)*.41),snow));
` : /* glsl */`
  vec3 tooth = vec3(0.,rx.b-.5,rx.g-.5)*weight.x + vec3(ry.g-.5,0.,ry.b-.5)*weight.y
             + vec3(rz.g-.5,rz.b-.5,0.)*weight.z;
  tooth = mix(tooth,vec3(moss.g-.5,0.,moss.b-.5),green) + grit.xyz*.48;
  // Derive a world-space bevel from the chipped lip itself.
  vec3 bevel = sign(.5-fract(cracks))*chips*smoothstep(vec3(.004),vec3(.037),edge)
             *(1.-smoothstep(vec3(.035),vec3(.091),edge))*.16;
  vec3 grad = dot(bevel,dFdx(strata))*cross(dy,plane)+dot(bevel,dFdy(strata))*cross(plane,dx);
  tooth += grad/max(length(cross(dx,dy)),length(grad)*3.1+.000001);
  tooth = mix(tooth,(grain.rgb-.5)*.19,snow);
  normal = normalize(mat3(viewMatrix)*(N+2.04*(tooth-N*dot(N,tooth))));
`;

const LIGHT = /* glsl */`
  #include <lights_fragment_end>
  float openSky = mix(.48,1.,smoothstep(-.6,.62,N.y));
  reflectedLight.indirectDiffuse *= shade*openSky*(.67+.55*rk.a+.23*worn);
  reflectedLight.directDiffuse *= mix(.24,1.,shade);
  reflectedLight.indirectDiffuse += diffuseColor.rgb*vec3(.066,.093,.132)*(1.-openSky);
  #if NUM_DIR_LIGHTS > 0
    vec3 eye = normalize(vViewPosition);
    float gloss = pow(max(dot(normal,normalize(eye+directLight.direction)),0.),51.);
    float rim = pow(1.-clamp(dot(normal,eye),0.,1.),4.);
    float shine = wet*(1.-green)*(1.-snow)*shade;
    reflectedLight.indirectDiffuse += vec3(.064,.102,.136)*rim*shine;
    reflectedLight.directDiffuse += directLight.color*(.077*shine+.013*snow)*gloss;
  #endif
`;

function stone({shared,tex,seasons},far=false) {
  const material = new THREE.MeshLambertMaterial();
  material.name = far ? 'valley-shelf-far' : 'valley-shelf';
  material.customProgramCacheKey = () => material.name;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,shared,seasons,{
      uUnder:{value:.4}, uRock:{value:shale(tex.rock)}, uMoss:{value:tex.moss},
    });
    const varyings = 'varying vec3 vWP, vWN, vClimate; varying vec2 vLocal; varying vec4 vRelief, vAir;'+(far ? ' varying float vStay;' : '');
    swap(shader,'vertexShader','#include <common>',`#include <common>
      ${varyings}
      attribute vec4 aRelief; ${VALLEY_AIR} ${AIR_AT}`);
    // Three's stock instance normal assumes orthogonal axes. Bedding dip
    // shears the matrix, so transform normals by the full inverse transpose.
    swap(shader,'vertexShader','#include <defaultnormal_vertex>',`
      mat4 stoneWorld = modelMatrix * instanceMatrix;
      vWN = normalize(transpose(inverse(mat3(stoneWorld)))*objectNormal);
      vec3 transformedNormal = mat3(viewMatrix)*vWN;`);
    // Instance colour carries snow, moss potential and site wetness in RGB.
    swap(shader,'vertexShader','#include <begin_vertex>',`#include <begin_vertex>
      vWP = (stoneWorld*vec4(transformed,1.)).xyz;
      vLocal = position.xz;
      vRelief = vec4(aRelief.xyz,position.y);
      vClimate = instanceColor.rgb; vAir = airAt(vWP);${far ? `
      { float size = 1.16*max(length(instanceMatrix[0].xz),length(instanceMatrix[2].xz));
        float end = min(${far.end.toFixed(1)}, ${CLOSE.toFixed(1)} + ${far.span.toFixed(1)}*size);
        vStay = 1. - smoothstep(end*.8,end*.98,distance(instanceMatrix[3].xyz,cameraPosition)); }` : ''}`);
    swap(shader,'fragmentShader','#include <common>',`#include <common>
      ${varyings}
      uniform sampler2D uRock, uMoss, uNoise;
      ${far ? '' : flint(tex.rock)}
      ${LAND}
      ${SHADE_HEAD}`);
    swap(shader,'fragmentShader','#include <color_fragment>',(far ? letGo('vStay') : '')+FACE(far));
    swap(shader,'fragmentShader','#include <normal_fragment_maps>',NORMAL(far));
    swap(shader,'fragmentShader','#include <lights_fragment_begin>',shade('climate.b'));
    swap(shader,'fragmentShader','#include <lights_fragment_end>',LIGHT);
    swap(shader,'fragmentShader','#include <tonemapping_fragment>',`
      gl_FragColor.rgb = gl_FragColor.rgb*vAir.a + vAir.rgb;
      #include <tonemapping_fragment>`);
  };
  return material;
}
