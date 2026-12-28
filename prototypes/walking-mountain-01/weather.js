import * as T from 'three';
import {smooth} from '../valley-01/util.js';

const color=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

// Large ragged banks, then streaks pulling free of them. The upper
// surface catches light long before it reaches the floor of the pass.
const clouds=`
  uniform sampler2D uNoise;
  uniform float uTime;
  float billow(vec2 p) {
    vec4 shape=texture2D(uNoise,p);
    vec4 detail=texture2D(uNoise,p*2.7+.17*shape.gb+uTime*vec2(.0003,.0009));
    return shape.r*.62+shape.g*.15+detail.r*.17+detail.a*.08;
  }
`;

function cloudBank(scene,uniforms,z,y,scale,opacity,layer) {
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{...uniforms,uBank:{value:new T.Vector3(y,scale,opacity)}},
    vertexShader:`
      varying vec3 vP;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        vP=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      ${clouds}
      uniform vec3 uBank;
      varying vec3 vP;
      void main(){
        float h=(vP.y-uBank.x)/uBank.y;
        vec2 p=vec2(vP.x*.0012+vP.z*.0015,h*.197)+uTime*vec2(-.0038,.0006);
        float n=billow(p);
        float t=billow(p+vec2(-.019,.021));
        float body=n+.01-.44*abs(h+.28*sin(p.x*7.6));
        float a=smoothstep(.2,.48,body)*(1.-smoothstep(.85,1.48,abs(h)));
        float rim=smoothstep(.04,.282,n-t+.165*h);
        vec3 c=mix(vec3(.177,.272,.39),vec3(.66,.775,.82),.56+.42*h+.38*(n-.5));
        c=mix(c,vec3(1.46,1.10,.75),rim*.79);
        gl_FragColor=vec4(c,a*uBank.z);
        ${color}
      }`
  });
  const sheet=new T.Mesh(new T.PlaneGeometry(9000,scale*3),mat);
  sheet.position.set(0,y,z);
  sheet.renderOrder=layer;
  scene.add(sheet);
}

export function weather(scene,env) {
  const {shared}=env, time={value:0};
  const uniforms={uTime:time,uNoise:shared.uNoise,uSun:shared.uSunDir};
  cloudBank(scene,uniforms,-2660,637,436,.96,1);
  cloudBank(scene,uniforms,-2050,469,220,.94,2);
  cloudBank(scene,uniforms,-1659,376,121,.95,4);
  cloudBank(scene,uniforms,-1500,409,89,.63,5);
  cloudBank(scene,uniforms,-1431,514,54,.36,5);
  const sky=scene.getObjectByName('sky');
  sky.material.dispose();
  sky.material=new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 vD;
      void main(){
        vD=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      ${clouds}
      uniform vec3 uSun;
      varying vec3 vD;
      void main(){
        vec3 d=normalize(vD);
        float h=max(d.y,0.);
        float sun=max(dot(d,uSun),0.);
        vec3 sky=mix(vec3(.69,.78,.85),vec3(.069,.199,.39),smoothstep(.0,.82,h));
        vec2 q=d.xz/(h+.125)*vec2(.236,.355);
        vec2 drift=q+uTime*vec2(-.00078,.00026);
        float f=billow(drift);
        float shadow=billow(drift+vec2(-.023,.024));
        float edge=smoothstep(-.16,.22,f-shadow);
        float cover=smoothstep(.317,.62,f)*smoothstep(.05,.3,h);
        vec3 cl=mix(vec3(.08,.121,.18),vec3(.79,.81,.72),
          clamp(.27+.6*edge+(.56-f)*2.1,0.,1.));
        vec3 c=mix(sky,cl,cover);
        c+=vec3(1.,.693,.353)*(pow(sun,7.)*.39+pow(sun,33.)*.69+pow(sun,250.)*2.6);
        c+=vec3(9.,6.6,4.6)*smoothstep(.99954,.99983,sun);
        gl_FragColor=vec4(c,1.);
        ${color}
      }`
  });
  return (t,valley,eye)=>{
    time.value=t;
    const gust=smooth(2,12,t)*smooth(35,12,t);
    valley.overcast(eye.x,eye.z,.48+.37*gust,.08+.14*gust,300);
  };
}
