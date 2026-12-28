import * as T from 'three';
import {Geo} from '../valley-01/util.js';

// Each runnel spills from a point on the moving rim. The arc leaves in
// the direction of the stream, but gravity stays vertical as it tilts.
export function falls(mountain,edge,{shared}) {
  const geo=new Geo({stream:4});
  for(const [angle,width,speed] of [
    [2.67,21,8],[2.46,42,10],[2.39,17,9],[1.77,20,9],[1.69,32,8],[1.65,14,8],
    [.95,37,13],[.90,21,11],[.87,18,12],[.62,16,10]
  ]) {
    const lip=edge(angle);
    const start=geo.count;
    const steps=34;
    for(let i=0;i<=steps;i++) for(const s of [-1,1]) {
      geo.v(lip.x,lip.y,lip.z,0,1,0,s,i/steps,
        [Math.cos(angle),Math.sin(angle),width,speed]);
      if(i && s===1) {
        const k=start+i*2;
        geo.tri(k-2,k-1,k);
        geo.tri(k-1,k+1,k);
      }
    }
  }
  const time={value:0};
  const sheets=new T.Mesh(geo.build(),new T.ShaderMaterial({
    uniforms:{uNoise:shared.uNoise,uTime:time},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec4 stream;
      uniform float uTime;
      varying vec4 vDrop;
      void main(){
        float age=uv.y*15.;
        float wobble=sin(1.64*(uTime-age)+position.z)+.49*cos(1.2*(uTime-age));
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        vec2 dir=stream.xy;
        p.xz+=dir*(age*stream.w-6.);
        p.y+=4.-4.9*age*age;
        float width=stream.z*(.58+.088*wobble+.094*age);
        p.xz+=vec2(dir.y,-dir.x)*uv.x*width;
        p.x+=age*(.66*wobble+.48*age);
        vDrop=vec4(uv.x,age,p.y,position.x);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec4 vDrop;
      uniform sampler2D uNoise;
      uniform float uTime;
      void main(){
        float x=vDrop.x,age=vDrop.y;
        vec2 q=vec2(x*.65+vDrop.w*.011,(age-uTime)*.16);
        vec4 n=texture2D(uNoise,q);
        vec4 thread=texture2D(uNoise,q*vec2(.72,.37)+.067*n.gb);
        float center=max(0.,1.-abs(x+.16*(n.b-.5)));
        float a=smoothstep(.05,.74,center)*smoothstep(.39,.73,n.r*.51+thread.r*.67);
        a+=.19*smoothstep(.25,.91,center);
        a*=smoothstep(395.,657.,vDrop.z)*(1.-smoothstep(5.,13.,age));
        vec3 c=mix(vec3(.39,.61,.72),vec3(1.43,1.52,1.53),.14+thread.g*.81);
        gl_FragColor=vec4(c,min(.85,a));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sheets.frustumCulled=false;
  sheets.renderOrder=3;
  mountain.add(sheets);
  return t=>time.value=t;
}
