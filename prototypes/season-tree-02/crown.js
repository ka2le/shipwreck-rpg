import * as T from 'three';
import { AIR } from '../valley-01/materials.js';
import { sprays } from './sprays.js';

// The shadow and colour passes share the same opening buds and leaf fall.
// Earlier and later shoots are scattered through the entire tree. Each
// responds to one blend, independent of where the shoot itself points.
const dress=/* glsl */`
  uniform vec4 season;
  uniform sampler2D blooms,wood;
  varying vec2 vShoot;
  vec4 dress(vec4 blade,vec2 coord){
    vec4 stem=texture2D(wood,coord);
    vec4 flower=texture2D(blooms,coord);
    float spring=season.x, fall=season.z, frost=season.w;
    float seed=vShoot.y;
    float opening=smoothstep(.14,1.,spring+.68*(seed-.5));
    float shed=smoothstep(.04,.65,frost+.64*(seed-.5));
    float leaf=blade.a*(1.-shed)*(1.-opening*.82);
    float bud=flower.a*opening*(1.-shed);
    float gold=smoothstep(.08,.99,seed+.10*sin(vShoot.x*12.));
    float russet=smoothstep(.0,.88,fall+.27*(.45-seed));
    vec3 green=blade.rgb*mix(vec3(.94,1.23,.65),vec3(1.69,1.48,.69),seed);
    vec3 orange=mix(vec3(2.42,.13,.022),vec3(3.18,1.17,.032),gold)*(blade.g+.012);
    vec3 leaves=mix(green,orange,russet);
    vec3 flowers=flower.rgb*mix(vec3(.86,.43,.54),vec3(1.1,.99,1.),gold);
    vec3 bark=mix(stem.rgb*vec3(.39,.21,.15),mix(vec3(.064,.061,.079),vec3(.91,.97,1.17),.10+.9*stem.g),frost);
    vec3 c=mix(bark,leaves,smoothstep(.12,.33,leaf));
    c=mix(c,flowers,smoothstep(.12,.33,bud));
    return vec4(c,max(max(leaf,bud),stem.a));
  }
`;

export function crown(mesh,shared,season) {
  const {map}=mesh.material;
  const [blossom,twig]=sprays();
  const uniforms={ season, blooms:{value:blossom}, wood:{value:twig} };
  mesh.geometry.setAttribute('aWind',mesh.geometry.attributes.uv1);
  mesh.material=new T.ShaderMaterial({
    side:T.DoubleSide, vertexColors:true, lights:true,
    uniforms:{ ...T.UniformsUtils.clone(T.UniformsLib.lights),...shared,...uniforms,leafMap:{value:map} },
    vertexShader:/* glsl */`
      attribute vec2 aWind;
      uniform float uTime;
      uniform vec3 uSunC;
      varying vec2 vUv,vShoot;
      varying vec3 vLit,vP;
      ${AIR}
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
        uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
      #endif
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        float phase=aWind.y*6.2832;
        float swing=sin(phase+p.x*.45+p.z*.33-uTime*1.21);
        float flutter=sin(phase*1.9+p.y*2.+3.1*uTime);
        p+=aWind.x*vec3(.059*swing+.016*flutter,.018*flutter,.044*swing-.013*flutter);
        float sun=.57;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec4 sc=directionalShadowMatrix[0]*vec4(p,1.);
          if(all(lessThan(abs(sc.xy-.5),vec2(.5)))) sun=texture(directionalShadowMap[0],vec3(sc.xy,sc.z-.001));
        #endif
        float through=max(dot(normalize(p-cameraPosition),uSunDir),0.);
        float face=abs(dot(normalize(mat3(modelMatrix)*normal),uSunDir));
        float sky=clamp(.17+.034*position.y+.075*length(position.xz)+.17*aWind.x,.26,1.);
        vec3 skylight=mix(vec3(.31,.37,.49),vec3(1.16,1.25,1.33),sky);
        vLit=color*(skylight*sky+sun*uSunC*(.20+.21*face+.5*through*through*through));
        vUv=uv;
        vP=p;
        vShoot=aWind;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:/* glsl */`
      varying vec2 vUv;
      varying vec3 vLit,vP;
      uniform sampler2D leafMap;
      ${AIR}
      ${dress}
      void main(){
        vec4 c=dress(texture2D(leafMap,vUv),vUv);
        if(c.a < .24) discard;
        gl_FragColor=vec4(groveAir(c.rgb*vLit,vP),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  // Three copies these from the surface onto the depth pass on every draw.
  mesh.material.map=map;
  mesh.material.alphaTest=.32;
  const shadow=mesh.customDepthMaterial=new T.MeshDepthMaterial({
    depthPacking:T.RGBADepthPacking,map,alphaTest:.32,side:T.DoubleSide
  });
  shadow.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='attribute vec2 aWind; varying vec2 vShoot;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vShoot=aWind;');
    shader.fragmentShader=dress+shader.fragmentShader
      .replace('#include <map_fragment>','diffuseColor=dress(texture2D(map,vMapUv),vMapUv);');
  };
}
