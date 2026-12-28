// The pools sit on the same broad shelf. They share one reflection and
// rise as a unit with the soil just beyond their banks.
import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { AIR } from '../valley-01/materials.js';
import { Geo } from '../valley-01/util.js';
import { waterTile } from '../valley-sword-01/environment/water.js';
import { pools, poolLevel, poolRise } from './land.js';

const stillWater={
  name:'Still water',
  uniforms:Reflector.ReflectorShader.uniforms,
  vertexShader:`
    attribute float aDepth;
    uniform mat4 textureMatrix;
    varying vec4 vMirror;
    varying vec3 vP;
    varying float vDepth;
    void main() {
      vDepth=aDepth;
      vP=(modelMatrix*vec4(position,1.)).xyz;
      vMirror=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
    }`,
  fragmentShader:`
    uniform sampler2D tDiffuse, uWater, uNoise;
    uniform float uTime;
    varying vec4 vMirror;
    varying vec3 vP;
    varying float vDepth;
    ${AIR}
    void main(){
      vec2 p=vP.xz;
      vec4 a=texture2D(uWater,p*.29+uTime*vec2(.017,-.011));
      vec4 b=texture2D(uWater,p.yx*.72+uTime*vec2(-.023,.014));
      vec2 ripple=(a.gb-.5)*.117+(b.bg-.5)*.074;
      vec3 N=normalize(vec3(ripple.x,1.,ripple.y)), V=normalize(cameraPosition-vP);
      float nv=clamp(dot(N,V),0.,1.);
      float fresnel=.14+.81*pow(1.-nv,3.);
      #ifdef MIRROR
        vec2 uv=vMirror.xy/vMirror.w;
        vec3 reflection=texture2D(tDiffuse,uv+ripple*.19).rgb;
      #else
        vec3 R=reflect(-V,N);
        float sky=smoothstep(.22,.40,R.y+.63*(texture2D(uNoise,R.xz*.78+R.y*.13).r-.5));
        vec3 reflection=mix(vec3(.026,.054,.03),vec3(.5,.72,.93),sky);
      #endif
      float depth=max(0.,vDepth);
      float shade=texture2D(uNoise,p*.086).r;
      float depthFade=1.-exp(-depth*(2.45+1.6*(1.-nv)));
      vec3 c=mix(vec3(.062,.36,.29),vec3(.006,.092,.103),depthFade)*(.45+shade+a.a*.6);
      float glint=pow(max(dot(N,normalize(uSunDir+V)),0.),520.);
      c=mix(c,min(reflection,vec3(2.)),fresnel)+vec3(5.,3.8,2.1)*glint;
      float alpha=(depthFade*.94+(1.-depthFade)*fresnel)*smoothstep(0.,.065,depth);
      gl_FragColor=vec4(groveAir(c,vP),alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
};

export function tarns({root,terrain,shared,seed,Q,renderer}, {fragmentShader,texture}={}) {
  const shader=fragmentShader ? {...stillWater,fragmentShader} : stillWater;
  const geo=new Geo({aDepth:1}), level=poolLevel;
  for(const p of pools) {
    const n=77, points=[], depths=[];
    for(let i=0;i<n;i++) for(let j=0;j<n;j++) {
      const x=p.x+(j-38)*.17, z=p.z-(i-38)*.14;
      points.push(x,-z,0);
      const depth=terrain.shore(x,z)<1.22 ? level-terrain.height(x,z) : -.25;
      depths.push(depth);
    }
    geo.surface(n,n,points,false,()=>[0,0],(i,j)=>[[depths[i*n+j]]]);
  }
  let water;
  if(Q.mirror && renderer.extensions.has('EXT_color_buffer_float')) {
    water=new Reflector(geo.build(),{shader,textureWidth:Q.mirror,textureHeight:Q.mirror,multisample:0});
    water.material.defines.MIRROR=1;
    const reflect=water.onBeforeRender;
    water.onBeforeRender=function(renderer,scene,camera) {
      // Only trees, banks, rocks and the vista need a second drawing.
      this.getReflectionCamera(camera).layers.disable(1);
      reflect.call(this,renderer,scene,camera);
    };
  } else {
    water=new T.Mesh(geo.build(),new T.ShaderMaterial({...shader,uniforms:{}}));
  }
  Object.assign(water.material.uniforms,shared,{uWater:{value:texture ?? waterTile(seed,128)}});
  water.name='Tarns';
  water.rotation.x=-Math.PI*.5;
  water.material.transparent=true;
  water.material.depthWrite=false;
  root.add(water);
  return (t,eye)=>{
    water.position.y=level+poolRise*t;
    // The ridge hides both tarns throughout the initial climb.
    water.visible=eye.y>water.position.y && (eye.z<14 || Math.abs(eye.x)>12);
  };
}
