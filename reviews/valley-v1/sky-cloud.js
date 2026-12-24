import * as T from 'three';
import { Rand, TAU, smooth } from '../../prototypes/valley-01/util.js';

// A rotating wall of low cloud, with a much deeper, still blue eye.
// The wind shears the billows into long arms and strips off threads of spray.
export function whirlpool(shared,phone) {
  const age={value:0}, strength={value:0};
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{age,strength,uNoise:shared.uNoise,uSunDir:shared.uSunDir},
    vertexShader:/* glsl */`
      varying vec2 p;
      uniform float age;
      void main(){
        p=position.xy;
        float r=length(p);
        float crown=3.1*(1.-smoothstep(.012,.19,r))+7.*smoothstep(.08,.63,r);
        crown+=r*(1.4*sin(9.*p.x+4.*p.y+age*.64)+.9*cos(15.*p.y-age));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x*34.,crown,p.y*34.,1.);
      }`,
    fragmentShader:/* glsl */`
      uniform float age,strength;
      uniform vec3 uSunDir;
      uniform sampler2D uNoise;
      varying vec2 p;
      vec2 turn(vec2 v,float angle){
        float s=sin(angle), c=cos(angle);
        return mat2(c,s,-s,c)*v;
      }
      void main(){
        float r=length(p);
        // Twist the texture coordinates themselves. No polar texture seam.
        float bend=2.8*log(.085+r)-age*.53;
        vec2 q=turn(p,bend);
        vec3 n=texture2D(uNoise,q*.78+.017*age).rgb-.5;
        vec2 eddy=turn(q,.38*n.y+.09*n.z);
        vec4 grit=texture2D(uNoise,eddy*2.7-age*.011);
        vec3 curl=texture2D(uNoise,turn(p,-age*.16)*4.+n.rb*.21).rgb-.5;
        float wisp=texture2D(uNoise,p*12.+curl.xy*.13-age*.035).r-.5;
        float arm=cos(3.*atan(eddy.y,eddy.x+.00001)+1.4*n.x);
        float ridge=.47+.16*arm+n.x*.49+(grit.r-.5)*.36+curl.g*.42+wisp*.22;
        float radius=r+n.z*.22+grit.g*.046+curl.r*.06;
        float cover=(1.-smoothstep(.31,.98,radius))*smoothstep(.10,.56,ridge);
        float lip=smoothstep(.038,.19,radius+.065*ridge);
        float sun=.5+.5*dot(normalize(p+vec2(.0001)),uSunDir.xz);
        float light=smoothstep(.22,.91,ridge+.16*sun)*(.35+.65*lip);
        vec3 c=mix(vec3(.012,.036,.055),vec3(.50,.64,.71),light);
        c+=vec3(.92,.73,.47)*smoothstep(.61,.93,ridge)*(.23+.94*sun)*lip;
        c=mix(vec3(.004,.011,.022)+.021*grit.b,c,smoothstep(.018,.11,r));
        c+=vec3(.16,.47,.47)*exp(-49.*abs(r-.069-.032*n.g))*(.49+.51*arm);
        gl_FragColor=vec4(c,strength*mix(1.,cover,smoothstep(.14,.57,r)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const cloud=new T.Mesh(new T.RingGeometry(.0001,1,80,32),material);
  cloud.name='The falling tide';
  cloud.renderOrder=-2;
  cloud.frustumCulled=false;
  // Brine is pulled into the throat first. It fans out into fine slanted
  // strands near the ground, fading before the forest floor on steep slopes.
  const random=Rand(613), data=[];
  for(let i=0;i<(phone?520:1250);i++) {
    const a=TAU*random(), r=random(), start=random();
    data.push(a,r,start,a,r,start);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(data,3));
  const spray=new T.LineSegments(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{age},
    vertexShader:/* glsl */`
      uniform float age;
      varying float wet;
      void main(){
        float speed=.59+.22*position.y;
        float f=fract(age*speed+position.z);
        float t=f+.008*float(gl_VertexID%2);
        float a=position.x+age*1.26+t*1.5;
        float r=(.24+position.y*position.y)*(3.+3.7*t);
        vec3 v=vec3(r*cos(a)+t*t*.87,-21.5*t*t,r*sin(a)+t*t*.57);
        wet=smoothstep(.42,2.4,age)*(1.-smoothstep(5.,7.1,age))*
          (1.-smoothstep(.92,1.,f))*(.26+.26*position.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:/* glsl */`
      varying float wet;
      void main(){
        gl_FragColor=vec4(.71,.91,1.,wet);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  spray.frustumCulled=false;
  cloud.add(spray);
  cloud.visible=false;
  return {
    cloud,
    update(t) {
      age.value=t;
      strength.value=smooth(0,1.55,t)*(1-smooth(6.6,10.3,t));
      cloud.visible=strength.value>0;
      spray.visible=t<7.1;
    }
  };
}
