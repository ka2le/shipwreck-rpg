import * as T from 'three';
import {Rand} from '../valley-01/util.js';

export function atmosphere(scene,weather,clock,noise) {
  const sky=new T.Mesh(new T.SphereGeometry(160,28,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{weather,noise:{value:noise}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D noise;
      uniform vec4 weather;
      void main(){
        vec3 dir=normalize(ray);
        float h=max(.01,dir.y);
        vec3 tint=mix(vec3(.1,.45,.82),vec3(.32,.44,.68),weather.w);
        vec3 haze=mix(vec3(1.03,1.16,1.29),vec3(1.85,.88,.34),weather.z);
        vec3 c=mix(haze,tint,smoothstep(.07,.82,h));
        vec2 uv=dir.xz/(h+.12);
        float clouds=texture2D(noise,uv*.17).r+texture2D(noise,uv*.49).g*.36;
        c=mix(c,haze*1.45,smoothstep(.76,1.14,clouds));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  scene.add(sky);

  // The same breeze carries spring blossom, seeds, copper leaves and snow.
  const r=Rand(865);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:3600},()=>r()),3));
  const flecks=new T.Points(geo,new T.ShaderMaterial({
    uniforms:{clock,weather},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock;
      uniform vec4 weather;
      varying vec4 tint;
      void main(){
        vec3 size=vec3(23.,12.,23.);
        vec3 p=position*size+clock*vec3(.47,-.39-.52*position.x,.054);
        p+=.36*sin(vec3(.86,1.27,.68)*clock+position.zxy*20.);
        vec3 origin=cameraPosition-size*.5;
        p=origin+mod(p-origin,size);
        float d=distance(cameraPosition,p);
        float a=smoothstep(.3,1.9,d)*(1.-smoothstep(8.,11.5,d))*smoothstep(.0,.32,p.y);
        a*=smoothstep(position.y-.05,position.y+.01,.06+.21*weather.x+.19*weather.z+.72*weather.w);
        vec3 c=mix(vec3(1.6,1.5,.85),vec3(2.2,.88,1.03),weather.x);
        c=mix(c,vec3(1.17,.23+.24*position.z,.017),weather.z);
        c=mix(c,vec3(1.13,1.33,1.56),weather.w);
        tint=vec4(c,a);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp((17.+22.*weather.z+11.*weather.x)/d,1.5,19.);
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        vec2 xy=gl_PointCoord-.5;
        gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.24,.5,length(xy))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  flecks.frustumCulled=false;
  scene.add(flecks);
}
