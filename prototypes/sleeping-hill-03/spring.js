import { smooth } from '../valley-01/util.js';
import { AIR } from '../valley-01/materials.js';
import { swap } from '../valley-sword-01/environment/valley/ground.js';
import { waterTile } from '../valley-sword-01/environment/water.js';
import { poolLevel, poolRise } from '../sleeping-hill-02/land.js';
import { tarns } from '../sleeping-hill-02/water.js';

// A crooked channel cut across the slope to the west. A spit of gravel
// separates two deeper pockets to the east. One contour drives the mesh,
// plants, wet soil and water, including the shallow coves behind the rocks.
export function shoreline(x,z,noise) {
  if(Math.abs(x)>16 || z>1 || z< -14) return 3;
  const west=x<0;
  let u=x+(west?6.6:-6.2), v=z+(west?6.9:6);
  u+=.45*noise.n2(x*.26,z*.23);
  v+=.36*noise.n2(x*.36,z*.28+57);
  const bay=(dx,dz,rx,rz,k)=>Math.hypot((u-dx)/rx,(v-dz+k*(u-dx))/rz);
  const hollow=west
    ? Math.min(bay(-.57,.14,4.76,2.52,.41),bay(2,-1.62,2.65,2.10,-.18),bay(-2.66,-.75,1.72,1.34,.4))
    : Math.min(bay(-1,-.7,3.54,2.87,.12),bay(1.86,.42,2.92,2.26,-.33),bay(-1.3,1.76,2.04,1.46,-.26));
  const spur=west?bay(.88,1.9,1.16,2.32,-.34):bay(.31,2.4,1.12,2.8,.26);
  const d=hollow+.52*smooth(1.18,0,spur)+.106*noise.n2(x*.81,z*.73)+.048*noise.n2(x*1.7,z*2);
  // Keep the entire wet margin on the level, uniformly moving shelf.
  return Math.max(d,1.22-(Math.abs(x)-.85)*.45,1.23+(z+1.6)*.5);
}

const surface=`
  uniform sampler2D tDiffuse, uWater, uNoise;
  uniform float uTime;
  varying vec4 vMirror;
  varying vec3 vP;
  varying float vDepth;
  ${AIR}
  void main() {
    float depth=max(0.,vDepth);
    vec2 p=vP.xz;
    vec4 a=texture2D(uWater,p*.29+uTime*vec2(.017,-.011));
    vec4 b=texture2D(uWater,p.yx*.83+uTime*vec2(-.023,.014)+.076*(a.bg-.5));
    vec3 gust=texture2D(uNoise,p*.086+uTime*vec2(-.006,.002)).rgb;
    vec2 ripple=((a.gb-.5)*.136+(b.bg-.5)*.087)*(.56+.67*gust.g)*smoothstep(.0,.24,depth);
    vec3 N=normalize(vec3(ripple.x,1.,ripple.y)),V=normalize(cameraPosition-vP);
    float nv=clamp(dot(N,V),0.,1.);
    float fresnel=.065+.9*pow(1.-nv,3.4);
    #ifdef MIRROR
      vec2 uv=vMirror.xy/vMirror.w;
      vec3 reflection=texture2D(tDiffuse,uv+ripple*.157).rgb;
    #else
      vec3 R=reflect(-V,N);
      float sky=smoothstep(.22,.40,R.y+.63*(texture2D(uNoise,R.xz*.78+R.y*.13).r-.5));
      vec3 reflection=mix(vec3(.026,.054,.03),vec3(.5,.72,.93),sky);
    #endif
    float loss=1.-exp(-depth*(1.28+1.3*(1.-nv)));
    vec3 colour=mix(vec3(.078,.255,.164),vec3(.003,.051,.056),smoothstep(.01,.81,depth));
    colour*=.52+.71*gust.r+.55*a.a;
    float glint=pow(max(dot(N,normalize(uSunDir+V)),0.),690.);
    float alpha=mix(fresnel,1.,loss);
    vec3 c=mix(colour,min(reflection,vec3(2.)),fresnel/max(.001,alpha));
    c+=vec3(5.,3.8,2.1)*glint;
    gl_FragColor=vec4(groveAir(c,vP),alpha*smoothstep(0.,.047,depth));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function spring(env) {
  const texture=waterTile(env.seed,env.Q.name==='phone'?128:256);
  const water=tarns(env,{fragmentShader:surface,texture});
  const level={value:poolLevel};
  const ground=env.mats.ground, compile=ground.onBeforeCompile;
  ground.customProgramCacheKey=()=>'wet-shelf';
  ground.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    Object.assign(shader.uniforms,{uSpring:{value:texture},uLevel:level});
    shader.fragmentShader='uniform sampler2D uSpring; uniform float uLevel;\n'+shader.fragmentShader;
    swap(shader,'fragmentShader','vec3 cG = mix(',`
      vec4 grit=texture2D(uEarth,gp*2.7+.23);
      cE*=.79+grit.r*1.02;
      cM*=mix(vec3(.64,.8,.78),vec3(1.27,1.09,.85),gMac.r);
      vec3 cG = mix(`);
    swap(shader,'fragmentShader','gN2 *= (1. - pud)*1.1;',`
      gN2+=(grit.gb-.5)*.52*(1.-mosW);
      gN2*=(1.-pud)*1.26;`);
    // The projected light follows the same ripples as the reflection.
    swap(shader,'fragmentShader','cG *= mix(1., .56, dampW);',`
      cG*=mix(1.,.57,dampW);
      if(vG.y>.12) {
        float below=uLevel-vWP.y;
        vec4 wave=texture2D(uSpring,gp*.29+uTime*vec2(.017,-.011));
        vec3 sand=mix(vec3(.021,.017,.011),vec3(.24,.182,.119),grit.r*.53+gEa.r*.47);
        float net=smoothstep(.01,.23,below)*(1.-smoothstep(.19,.9,below));
        sand*=mix(1.,.56+wave.a*3.1,net);
        cG=mix(cG,sand,smoothstep(.15,.55,vG.y)*smoothstep(-.17,.12,below+.09*(gEa.a-.5)));
      }`);
  };
  return (t,eye)=>{
    level.value=poolLevel+poolRise*t;
    water(t,eye);
  };
}
